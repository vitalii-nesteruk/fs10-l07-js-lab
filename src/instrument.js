import {parse} from 'acorn';
import {generate} from 'astring';

const id=name=>({type:'Identifier',name});
const lit=value=>({type:'Literal',value});
const expression=expression=>({type:'ExpressionStatement',expression});
const call=(name,args=[])=>({type:'CallExpression',callee:id(name),arguments:args,optional:false});
const block=body=>({type:'BlockStatement',body});
const nodeLine=node=>node.loc?.start.line||1;

function patternNames(node){
  if(!node)return [];
  if(node.type==='Identifier')return [node.name];
  if(node.type==='RestElement')return patternNames(node.argument);
  if(node.type==='AssignmentPattern')return patternNames(node.left);
  if(node.type==='ArrayPattern')return node.elements.flatMap(patternNames);
  if(node.type==='ObjectPattern')return node.properties.flatMap(p=>patternNames(p.value||p.argument));
  return [];
}
function directNames(body){
  return body.flatMap(n=>n.type==='VariableDeclaration'?n.declarations.flatMap(d=>patternNames(d.id)):(n.type==='FunctionDeclaration'||n.type==='ClassDeclaration')&&n.id?[n.id.name]:[]);
}
function hoistedNames(node){
  const result=[];
  function walk(n){
    if(!n||typeof n!=='object')return;
    if(/Function/.test(n.type||'')||n.type==='ArrowFunctionExpression')return;
    if(n.type==='VariableDeclaration'&&n.kind==='var')result.push(...n.declarations.flatMap(d=>patternNames(d.id)));
    for(const value of Object.values(n))if(Array.isArray(value))value.forEach(walk);else if(value&&typeof value==='object')walk(value);
  }
  walk(node);return result;
}
const context=(parent,names,scope)=>[...parent.filter(item=>!names.includes(item.name)),...names.map(name=>({name,scope}))];
const capture=ctx=>({type:'ObjectExpression',properties:ctx.map(({name,scope})=>({
  type:'Property',kind:'init',method:false,shorthand:false,computed:false,key:lit(name),
  value:{type:'ArrayExpression',elements:[lit(scope),{type:'ArrowFunctionExpression',id:null,params:[],generator:false,async:false,expression:true,body:id(name)}]}
}))});
const tick=line=>expression(call('__jslab_tick',[lit(line)]));
const record=(line,label,ctx)=>expression(call('__jslab_record',[lit(line),lit(label),capture(ctx)]));

export function instrument(source){
  if(source.length>30000)throw new Error('Для одного досліду залиш до 30 000 символів коду.');
  let ast;
  try{ast=parse(source,{ecmaVersion:'latest',sourceType:'script',locations:true});}
  catch(e){const error=new Error('Синтаксис: '+e.message.replace(/\s*\(\d+:\d+\)$/,''));error.line=e.loc?.line;throw error;}
  const unsupported=new Set(['ImportExpression','ClassDeclaration','ClassExpression','WithStatement','TryStatement','SwitchStatement','AwaitExpression','YieldExpression']);
  function validate(n){
    if(!n||typeof n!=='object')return;
    if(n.type==='Identifier'&&n.name.startsWith('__jslab'))throw Object.assign(new Error('Імена __jslab зарезервовано лабораторією.'),{line:nodeLine(n)});
    if(n.type==='Identifier'&&n.name==='Promise')throw Object.assign(new Error('Promise та асинхронні задачі поки не входять у цей режим. Спробуй синхронний приклад без Promise.'),{line:nodeLine(n)});
    if(unsupported.has(n.type)||n.async||n.generator)throw Object.assign(new Error('Цей перегляд кроків підтримує синхронну базу JS: змінні, вирази, if/else, функції, масиви та цикли. Класи, try/switch, async і модулі залишимо для іншого режиму.'),{line:nodeLine(n)});
    for(const [key,value] of Object.entries(n))if(key!=='loc'){if(Array.isArray(value))value.forEach(validate);else if(value&&typeof value==='object')validate(value);}
  }
  validate(ast);
  function changeExpr(n,ctx){
    if(!n||typeof n!=='object')return n;
    if(/FunctionExpression/.test(n.type)||n.type==='ArrowFunctionExpression')return changeFunction(n,ctx);
    for(const [key,value] of Object.entries(n)){
      if(key==='loc')continue;
      if(Array.isArray(value))n[key]=value.map(v=>v?.type?changeExpr(v,ctx):v);
      else if(value?.type)n[key]=changeExpr(value,ctx);
    }
    return n;
  }
  function changeFunction(n,parent){
    const name=n.id?.name||'анонімна функція';
    const params=n.params.flatMap(patternNames);
    const body=n.body.type==='BlockStatement'?n.body:block([{type:'ReturnStatement',argument:n.body,loc:n.body.loc}]);
    const names=[...new Set([...params,...directNames(body.body),...hoistedNames(body)])];
    const ctx=context(parent,names,name);
    const entries=changeList(body.body,ctx,true);
    body.body=[expression(call('__jslab_enter',[lit(name),lit(nodeLine(n)),capture(ctx)])),...entries,
      expression(call('__jslab_return',[id('undefined'),lit(body.loc?.end.line||nodeLine(n)),capture(ctx)]))];
    n.body=body;
    if(n.type==='ArrowFunctionExpression')n.expression=false;
    return n;
  }
  function label(n){
    if(n.type==='VariableDeclaration')return 'Значення '+n.declarations.flatMap(d=>patternNames(d.id)).join(', ');
    if(n.type==='FunctionDeclaration')return 'Оголошено функцію '+n.id.name;
    if(n.type==='IfStatement')return 'Перевірено умову if';
    if(n.type==='ExpressionStatement'&&n.expression.type==='CallExpression'&&n.expression.callee.type==='MemberExpression'&&n.expression.callee.object.name==='console')return 'Виведення в консоль';
    if(n.type==='BreakStatement')return 'Вихід із циклу';
    if(n.type==='ContinueStatement')return 'Наступне повторення';
    return 'Виконано рядок '+nodeLine(n);
  }
  function asBody(n,ctx,inFn){return block(changeStatement(n,ctx,inFn));}
  function changeStatement(n,ctx,inFn){
    const line=nodeLine(n);
    if(n.type==='BlockStatement'){
      const local=context(ctx,directNames(n.body),'блок');
      n.body=changeList(n.body,local,inFn);return [n];
    }
    if(n.type==='FunctionDeclaration')return [changeFunction(n,ctx),record(line,label(n),ctx)];
    if(n.type==='ReturnStatement'){
      return [tick(line),{...n,argument:call('__jslab_return',[changeExpr(n.argument||id('undefined'),ctx),lit(line),capture(ctx)])}];
    }
    if(n.type==='BreakStatement'||n.type==='ContinueStatement')return [record(line,label(n),ctx),n];
    if(n.type==='IfStatement'){
      n.test=changeExpr(n.test,ctx);n.consequent=asBody(n.consequent,ctx,inFn);
      if(n.alternate)n.alternate=asBody(n.alternate,ctx,inFn);
    }else if(['ForStatement','ForOfStatement','ForInStatement','WhileStatement','DoWhileStatement'].includes(n.type)){
      const declaration=n.init?.type==='VariableDeclaration'?n.init:n.left?.type==='VariableDeclaration'?n.left:null;
      const loop=context(ctx,declaration?declaration.declarations.flatMap(d=>patternNames(d.id)):[],'цикл');
      for(const key of ['init','test','update','left','right'])if(n[key])n[key]=changeExpr(n[key],loop);
      if(n.test)n.test={type:'SequenceExpression',expressions:[call('__jslab_tick',[lit(line)]),n.test]};
      n.body=asBody(n.body,loop,inFn);
      n.body.body.unshift(record(line,'Повторення циклу',loop));
    }else if(n.type==='LabeledStatement')throw Object.assign(new Error('Мітки циклів у цьому навчальному режимі поки не підтримуються.'),{line});
    else n=changeExpr(n,ctx);
    return [tick(line),n,record(line,label(n),ctx)];
  }
  function changeList(body,ctx,inFn){return body.flatMap(n=>changeStatement(n,ctx,inFn));}
  const globals=context([], [...new Set([...directNames(ast.body),...hoistedNames(ast)])], 'глобальна');
  ast.body=changeList(ast.body,globals,false);
  return generate(ast);
}
