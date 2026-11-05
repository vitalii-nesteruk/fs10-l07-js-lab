import {htmlLanguage} from '@codemirror/lang-html';
import {cssLanguage} from '@codemirror/lang-css';
import {parse} from 'acorn';

const lineAt=(text,offset)=>text.slice(0,offset).split('\n').length;
const range=(text,from,to)=>({from,to,line:lineAt(text,from),endLine:lineAt(text,Math.max(from,to-1))});

export function htmlLinks(source){
  const nodes=[];
  htmlLanguage.parser.parse(source).iterate({enter(ref){
    if(!['OpenTag','SelfClosingTag'].includes(ref.name))return;
    const node=ref.node,tag=node.getChild('TagName');if(!tag)return;
    const parent=node.parent;
    nodes.push({key:'e'+node.from,tag:source.slice(tag.from,tag.to),insert:tag.to,...range(source,node.from,parent?.name==='Element'?parent.to:node.to)});
  }});
  return nodes;
}

export function markHtml(source,nodes){
  for(const node of [...nodes].reverse())source=source.slice(0,node.insert)+' data-jslab-source="'+node.key+'"'+source.slice(node.insert);
  return source;
}

export function cssLinks(source){
  const rules=[];
  cssLanguage.parser.parse(source).iterate({enter(ref){
    if(ref.name!=='RuleSet')return;
    const block=ref.node.getChild('Block');if(!block)return;
    const selector=source.slice(ref.from,block.from).trim(),conditions=[];let supported=true;
    for(let p=ref.node.parent;p;p=p.parent){
      if(p.name==='MediaStatement'||p.name==='SupportsStatement'){
        const b=p.getChild('Block');if(b)conditions.push({kind:p.name==='MediaStatement'?'media':'supports',text:source.slice(p.from,b.from).replace(/^@\w+\s*/,'').trim()});
      }else if(p.name==='RuleSet'||p.name==='ContainerStatement'||(p.name==='AtRule'&&!/^@layer\b/.test(source.slice(p.from,p.to))))supported=false;
    }
    rules.push({key:'c'+ref.from,selector,conditions,supported,...range(source,ref.from,ref.to)});
  }});
  return rules;
}

// Прямі статичні DOM-зв’язки. Це не аналіз усіх залежностей програми.
export function jsLinks(source){
  let ast;try{ast=parse(source,{ecmaVersion:'latest',sourceType:'script'});}catch{return [];}
  const queries=[],bindings=new Map(),nodes=[];
  function visit(node,ancestors=[]){
    if(!node||typeof node!=='object'||!node.type)return;
    nodes.push({node,ancestors});
    for(const [key,value] of Object.entries(node)){
      if(key==='start'||key==='end')continue;
      if(Array.isArray(value))value.forEach(child=>visit(child,[...ancestors,node]));
      else if(value?.type)visit(value,[...ancestors,node]);
    }
  }
  visit(ast);
  const statement=parents=>[...parents].reverse().find(n=>n.type.endsWith('Statement')||n.type==='VariableDeclaration');
  const literal=node=>node?.type==='Literal'&&typeof node.value==='string'?node.value:node?.type==='TemplateLiteral'&&!node.expressions.length?node.quasis[0].value.cooked:null;
  for(const {node,ancestors} of nodes){
    if(node.type!=='CallExpression'||node.callee?.type!=='MemberExpression'||node.callee.computed||node.callee.object?.name!=='document')continue;
    const method=node.callee.property.name,text=literal(node.arguments[0]);
    if(text===null||!['querySelector','querySelectorAll','getElementById'].includes(method))continue;
    const stmt=statement(ancestors);if(!stmt)continue;
    const selector=method==='getElementById'?null:text;
    const query={selector,elementId:method==='getElementById'?text:null,...range(source,stmt.start,stmt.end),key:'j'+stmt.start};queries.push(query);
    const declarator=[...ancestors].reverse().find(n=>n.type==='VariableDeclarator');
    const declaration=[...ancestors].reverse().find(n=>n.type==='VariableDeclaration');
    // Лише пряме присвоєння верхнього рівня: локальні імена можуть затінюватися.
    if(declarator?.init===node&&declarator.id.type==='Identifier'&&ast.body.includes(declaration))bindings.set(declarator.id.name,query);
  }
  for(const {node,ancestors} of nodes){
    if(node.type!=='Identifier'||!bindings.has(node.name))continue;
    const p=ancestors.at(-1),stmt=statement(ancestors);if(!stmt)continue;
    if(p?.type==='VariableDeclarator'&&p.id===node)continue;
    if(p?.type==='MemberExpression'&&p.property===node&&!p.computed)continue;
    if(p?.type==='Property'&&p.key===node&&!p.computed&&!p.shorthand)continue;
    const shadowed=ancestors.some(n=>/Function/.test(n.type)&&n.params?.some(param=>param.name===node.name))||ancestors.some(n=>n.type==='BlockStatement'&&n.body.some(s=>s.type==='VariableDeclaration'&&s.declarations.some(d=>d.id.name===node.name)));
    if(shadowed)continue;
    queries.push({...bindings.get(node.name),...range(source,stmt.start,stmt.end),key:'j'+stmt.start});
  }
  return [...new Map(queries.map(q=>[q.key+'|'+q.selector+'|'+q.elementId,q])).values()];
}

export function buildSourceLinks({html,css,js}){
  return {html:htmlLinks(html),css:cssLinks(css),js:jsLinks(js)};
}

// Ті ж правила використовуються у preview. Функція не має зовнішніх залежностей.
export function relatedSource(element,links,environment){
  const matches=selector=>{try{return element.matches(selector);}catch{return false;}};
  return {
    html:links.html.filter(link=>link.key===element.getAttribute('data-jslab-source')),
    css:links.css.filter(link=>link.supported&&matches(link.selector)&&link.conditions.every(c=>c.kind==='media'?environment.media(c.text):environment.supports(c.text))),
    js:links.js.filter(link=>link.elementId!==null?element.id===link.elementId:matches(link.selector))
  };
}

export function inspectionRuntime(runId,links,findRelated){
  let enabled=false,pinned=false,current=null,overlay=null;
  const send=value=>parent.postMessage({channel:'jslab-page',runId,kind:'inspect',...value},'*');
  function draw(){
    if(!overlay||!current)return;
    const rect=current.getBoundingClientRect();Object.assign(overlay.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'});
  }
  function select(target){
    if(!enabled||pinned||!(target instanceof Element))return;
    const element=target.closest('[data-jslab-source]');if(!element||element===current)return;
    current=element;
    if(!overlay){overlay=document.createElement('div');overlay.setAttribute('aria-hidden','true');Object.assign(overlay.style,{position:'fixed',pointerEvents:'none',zIndex:'2147483647',border:'2px solid #b68b22',background:'rgba(236,196,75,.12)',boxSizing:'border-box'});document.documentElement.append(overlay);}
    overlay.hidden=false;draw();
    const related=findRelated(element,links,{media:text=>matchMedia(text).matches,supports:text=>CSS.supports(text)});
    send({element:element.tagName.toLowerCase()+(element.id?'#'+element.id:''),key:element.getAttribute('data-jslab-source'),related,pinned:false});
  }
  addEventListener('message',event=>{
    if(event.source!==parent||event.data?.channel!=='jslab-inspect'||event.data.runId!==runId)return;
    enabled=!!event.data.enabled;pinned=false;current=null;if(overlay)overlay.hidden=true;
  });
  document.addEventListener('pointermove',event=>select(event.target),true);
  document.addEventListener('focusin',event=>select(event.target),true);
  document.addEventListener('click',event=>{
    if(!enabled)return;
    const wasPinned=pinned;
    if(!pinned)select(event.target);
    event.preventDefault();event.stopImmediatePropagation();
    if(current&&!wasPinned){pinned=true;send({pinned:true});}
  },true);
  addEventListener('scroll',draw,true);
  addEventListener('resize',()=>{if(!enabled||!current)return;const element=current,wasPinned=pinned;current=null;pinned=false;select(element);pinned=wasPinned;if(pinned)send({pinned:true});});
}
