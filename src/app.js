import {basicSetup} from 'codemirror';
import {EditorView,Decoration,keymap} from '@codemirror/view';
import {StateField,StateEffect,Compartment,Prec} from '@codemirror/state';
import {javascript} from '@codemirror/lang-javascript';
import {indentWithTab} from '@codemirror/commands';
import {lessons} from './lessons.js';
import {guides} from './lesson-guides.js';
import {instrument} from './instrument.js';
import {execute} from './executor.js';
import {attachEditorInput,preferPlainEditor} from './editor-input.js';
import {initWorkshop} from './workshop.js';

const $=id=>document.getElementById(id);
const make=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
const STORAGE='fs10-js-lab-v1';
let saved={drafts:{},completed:[]};
try{const value=JSON.parse(localStorage.getItem(STORAGE));if(value&&typeof value==='object')saved={drafts:value.drafts||{},completed:Array.isArray(value.completed)?value.completed:[]};}catch{}
let lesson=lessons[0],activeCase=null,data=null,index=-1,busy=false,outdated=false,session=null,playing=null,runVersion=0,programmatic=false,fontSize=16;
const markLine=StateEffect.define();
const marked=StateField.define({
  create:()=>Decoration.none,
  update(value,tr){value=value.map(tr.changes);for(const effect of tr.effects)if(effect.is(markLine)){const line=effect.value.line;if(line&&line<=tr.state.doc.lines){const position=tr.state.doc.line(line).from;value=Decoration.set([Decoration.line({class:effect.value.error?'trace-error-line':'trace-line'}).range(position)]);}else value=Decoration.none;}return value;},
  provide:field=>EditorView.decorations.from(field)
});
const font=new Compartment();
const editor=new EditorView({
  doc:'',parent:$('editor'),extensions:[basicSetup,javascript(),marked,font.of(EditorView.theme({'&':{fontSize:fontSize+'px'}})),
    EditorView.contentAttributes.of({'aria-label':'Код JavaScript. Зміни приклад і натисни Запустити.','spellcheck':'false'}),
    Prec.highest(keymap.of([{key:'Mod-Enter',run:()=>{runCode();return true;}},{key:'Escape',run:()=>{$('run-button').focus();return true;}},indentWithTab])),
    EditorView.updateListener.of(update=>{if(update.docChanged&&!programmatic){outdated=true;stopPlayback();saveDraft();$('run-status').textContent='Зміни ще не запущено';$('run-status').classList.remove('error-status');$('check-feedback').textContent='Запусти змінений код, потім перевір дослід.';$('check-feedback').className='';updateControls();}})
  ]
});
const editorInput=attachEditorInput(editor,$('editor'),{label:'Код JavaScript',onRun:runCode,onEscape:()=>$('run-button').focus(),toggleButton:$('simple-editor'),focusButton:$('focus-editor')});

function persist(){try{localStorage.setItem(STORAGE,JSON.stringify(saved));$('save-status').textContent='Збережено в цьому браузері';}catch{$('save-status').textContent='Локальне збереження недоступне';}}
function draftKey(){return lesson.id+(activeCase?'/'+activeCase.id:'');}
function saveDraft(){saved.drafts[draftKey()]=editor.state.doc.toString();persist();}
function selectCase(id){
  activeCase=guides[lesson.id]?.cases.find(item=>item.id===id)||null;
  $('case-description').textContent=activeCase?.description||'Основний дослід із перевіркою. Додаткові приклади мають власні чернетки: перемикання не стирає твій код.';
  $('experiment-title').textContent=activeCase?'Що спостерігати й змінити':'Спробуй самостійно';
  $('experiment-text').textContent=activeCase?.expectation||lesson.experiment;
  document.querySelector('.experiment-check').hidden=!!activeCase;$('hint-details').hidden=!!activeCase;
  const baseline=activeCase?.code||lesson.code;
  const draft=typeof saved.drafts[draftKey()]==='string'?saved.drafts[draftKey()]:baseline;
  programmatic=true;editor.dispatch({changes:{from:0,to:editor.state.doc.length,insert:draft},effects:markLine.of({line:null})});programmatic=false;
  runCode();
}
function nav(){
  const items=lessons.map((item,n)=>{const button=make('button','lesson-nav-button'+(item.id===lesson.id?' active':''));button.type='button';button.dataset.lesson=item.id;button.setAttribute('aria-current',item.id===lesson.id?'page':'false');button.append(make('span','nav-number',String(n+1).padStart(2,'0')),make('span','',item.title));if(saved.completed.includes(item.id)){const done=make('span','done-mark','✓');done.title='Цей дослід уже виконано раніше';button.append(done);}button.addEventListener('click',()=>{location.hash=item.id;});return button;});
  $('lesson-nav').replaceChildren(...items);
}
function setLesson(id){
  const next=lessons.find(item=>item.id===id)||lessons[0];
  if(session)session.stop();runVersion++;stopPlayback();lesson=next;activeCase=null;data=null;index=-1;busy=false;outdated=false;
  $('lesson-count').textContent='Дослід '+String(lessons.indexOf(lesson)+1).padStart(2,'0')+' / '+String(lessons.length).padStart(2,'0');
  $('lesson-title').textContent=lesson.title;$('lesson-subtitle').textContent=lesson.subtitle;$('lesson-explanation').textContent=lesson.explanation;
  $('lesson-points').replaceChildren(...(guides[lesson.id]?.points||[]).flatMap(([title,text])=>[make('dt','',title),make('dd','',text)]));
  $('lesson-guide').open=false;
  $('lesson-case').replaceChildren(...[{id:'',title:'Основний дослід'},...(guides[lesson.id]?.cases||[])].map(item=>{const option=make('option','',item.title);option.value=item.id;return option;}));
  $('experiment-text').textContent=lesson.experiment;$('hint-text').textContent=lesson.hint;$('hint-details').open=false;
  $('mdn-link').href=lesson.mdn;$('info-link').href=lesson.info;
  $('check-feedback').textContent='Зміни код і перевір свою ідею.';$('check-feedback').className='';
  nav();selectCase('');
}
$('lesson-case').addEventListener('change',()=>selectCase($('lesson-case').value));
function formatValue(v){
  if(!v)return 'undefined';
  if(v.type==='string')return JSON.stringify(v.value);
  if(v.type==='function')return 'ƒ '+v.value;
  if(v.kind==='array')return '['+(v.items||[]).map(formatValue).join(', ')+(v.length>(v.items||[]).length?', …':'')+']';
  if(v.kind==='object'&&v.entries)return '{ '+v.entries.map(([k,value])=>k+': '+formatValue(value)).join(', ')+' }';
  return v.value;
}
function renderVariables(step){
  if(!step?.variables.length){$('variables').replaceChildren(make('p','empty-state',data?.error?'Спочатку виправ помилку й запусти ще раз.':'На цьому кроці ще немає оголошених значень.'));return;}
  const previous=index>0?data.steps[index-1].variables:[];
  const rows=step.variables.map(variable=>{
    const before=previous.find(v=>v.name===variable.name&&v.scope===variable.scope);
    const changed=!before||JSON.stringify(before)!==JSON.stringify(variable);
    const row=make('div','variable-row'+(changed?' changed':''));
    const name=make('div','variable-name',variable.name);
    if(variable.scope!=='глобальна')name.append(make('span','variable-scope',variable.scope));
    row.append(name,make('div','variable-value',formatValue(variable)),make('span','type-tag '+variable.type,variable.type+(variable.kind==='array'?' · масив':variable.kind==='null'?' · null':'')));
    if(variable.kind==='array'&&variable.items?.length){const items=make('div','array-items');variable.items.forEach((value,i)=>{const cell=make('div','array-item');cell.append(make('small','',String(i)),make('span','',formatValue(value)));items.append(cell);});row.append(items);}
    return row;
  });
  $('variables').replaceChildren(...rows);
}
function renderConsole(step){
  const count=step?step.logCount:data?.logs.length||0;
  const logs=(data?.logs||[]).slice(0,count);
  $('console-count').textContent=logs.length+' повідомлень';
  $('console-output').replaceChildren(...(logs.length?logs.map(log=>{const row=make('div','console-row '+log.level);row.append(make('span','console-arrow','›'),make('span','',log.values.map(formatValue).join('  ')));return row;}):[make('p','empty-state','На цьому кроці console.log ще нічого не вивів.')]));
  const error=data?.error;$('error-box').hidden=!error;
  if(error){let tip='';if(error.name==='ReferenceError')tip='Перевір, чи оголошена змінна та чи збігаються великі й малі літери.\n';if(error.name==='TypeError')tip='Перевір тип значення й те, чи не переприсвоюєш const.\n';$('error-box').textContent=(error.line?'Рядок '+error.line+'. ':'')+tip+error.message;}
}
function render(){
  const step=data?.steps[index];
  $('step-count').textContent=data?.steps.length?'Крок '+(index+1)+' з '+data.steps.length:'Ще немає кроків';
  $('step-range').max=String(Math.max(0,(data?.steps.length||1)-1));$('step-range').value=String(Math.max(0,index));
  $('step-label').textContent=step?'Рядок '+step.line+' · '+step.label:'Запусти код, щоб побачити значення.';
  $('function-event').hidden=!step?.stack.length&&!step?.returned;
  if(step?.returned)$('function-event').textContent='return у '+step.functionName+': '+formatValue(step.returned);
  else if(step?.stack.length)$('function-event').textContent='Зараз у функції: '+step.stack.join(' / ');
  editor.dispatch({effects:markLine.of({line:data?.error?.line||step?.line||null,error:!!data?.error})});
  renderVariables(step);renderConsole(step);updateControls();
}
function updateControls(){
  const has=!!data?.steps.length&&!outdated&&!busy;
  $('run-button').disabled=busy;$('stop-button').hidden=!busy;
  $('first-step').disabled=!has||index===0;$('prev-step').disabled=!has||index===0;
  $('next-step').disabled=!has||index>=data.steps.length-1;$('play-steps').disabled=!has;
  $('step-range').disabled=!has;$('check-button').disabled=busy;
}
function stopPlayback(){if(playing)clearInterval(playing);playing=null;$('play-steps').textContent='▶';$('play-steps').setAttribute('aria-label','Відтворити кроки');}
function selectStep(value){stopPlayback();index=Math.max(0,Math.min(data.steps.length-1,value));render();}
async function runCode(){
  if(session)session.stop();stopPlayback();const version=++runVersion;
  const source=editor.state.doc.toString();let program;
  try{program=instrument(source);}catch(error){busy=false;outdated=false;data={steps:[],logs:[],error:{name:'SyntaxError',message:error.message,line:error.line}};index=-1;$('run-status').textContent='Потрібне виправлення';$('run-status').classList.add('error-status');render();return;}
  busy=true;outdated=false;data=null;index=-1;$('run-status').textContent='Виконується…';$('run-status').classList.remove('error-status');render();
  session=execute(program);
  const result=await session.promise;
  if(version!==runVersion)return;
  busy=false;session=null;data=result;index=result.steps.length-1;outdated=editor.state.doc.toString()!==source;
  $('run-status').textContent=outdated?'Зміни ще не запущено':result.error?'Потрібне виправлення':'Виконано';
  $('run-status').classList.toggle('error-status',!!result.error);render();
}
function finalVariables(){return Object.fromEntries((data?.steps.at(-1)?.variables||[]).filter(v=>v.scope==='глобальна').map(v=>[v.name,v]));}

$('run-button').addEventListener('click',runCode);
$('stop-button').addEventListener('click',()=>session?.stop());
$('first-step').addEventListener('click',()=>selectStep(0));
$('prev-step').addEventListener('click',()=>selectStep(index-1));
$('next-step').addEventListener('click',()=>selectStep(index+1));
$('step-range').addEventListener('input',event=>selectStep(Number(event.target.value)));
$('play-steps').addEventListener('click',()=>{
  if(playing){stopPlayback();return;}
  if(index>=data.steps.length-1)index=-1;
  $('play-steps').textContent='Ⅱ';$('play-steps').setAttribute('aria-label','Призупинити кроки');
  playing=setInterval(()=>{index++;if(index>=data.steps.length){index=data.steps.length-1;stopPlayback();}render();},700);
});
$('reset-button').addEventListener('click',()=>{
  const baseline=activeCase?.code||lesson.code;
  if(editor.state.doc.toString()!==baseline&&!confirm('Повернути початковий код вибраного прикладу? Твої зміни в ньому буде замінено.'))return;
  programmatic=true;editor.dispatch({changes:{from:0,to:editor.state.doc.length,insert:baseline}});programmatic=false;
  saveDraft();$('check-feedback').textContent='Початковий приклад повернуто.';$('check-feedback').className='';runCode();
});
$('download-button').addEventListener('click',()=>{
  const url=URL.createObjectURL(new Blob([editor.state.doc.toString()],{type:'text/javascript;charset=utf-8'}));const a=make('a');a.href=url;a.download='js-lab-'+lesson.id+'.js';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
for(const [button,delta] of [['font-smaller',-1],['font-larger',1]])$(button).addEventListener('click',()=>{fontSize=Math.max(12,Math.min(24,fontSize+delta));editor.dispatch({effects:font.reconfigure(EditorView.theme({'&':{fontSize:fontSize+'px'}}))});editorInput.textarea.style.fontSize=fontSize+'px';});
$('check-button').addEventListener('click',async()=>{
  if(outdated||!data)await runCode();
  if(busy||!data)return;
  const passed=!data.error&&lesson.check(finalVariables(),data);
  $('check-feedback').textContent=passed?lesson.success:data.error?'Спочатку виправ помилку виконання. Підказка є над дослідом.':'Ще не зовсім. Порівняй останні значення з умовою досліду або відкрий підказку.';
  $('check-feedback').classList.toggle('success',passed);
  if(passed&&!saved.completed.includes(lesson.id)){saved.completed.push(lesson.id);persist();nav();}
});
const dialog=$('help-dialog');
$('help-button').addEventListener('click',()=>{stopPlayback();dialog.showModal();});
for(const id of ['close-help','start-learning'])$(id).addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
const workshop=initWorkshop();
function route(){
  const page=location.hash==='#page'||location.hash==='#page-pane';
  $('basics-pane').hidden=page;$('page-pane').hidden=!page;
  $('mode-basics').setAttribute('aria-selected',String(!page));$('mode-page').setAttribute('aria-selected',String(page));
  document.querySelector('.skip-link').href=page?'#page-pane':'#workspace';
  if(page){session?.stop();runVersion++;stopPlayback();workshop.activate();}
  else{workshop.deactivate();editorInput.setPlain(preferPlainEditor(),false);if(location.hash!=='#workspace')setLesson(location.hash.slice(1));editor.requestMeasure();}
}
$('mode-basics').addEventListener('click',()=>{location.hash=lesson.id;});
$('mode-page').addEventListener('click',()=>{location.hash='page';});
window.addEventListener('hashchange',route);
window.addEventListener('pagehide',()=>{session?.stop();stopPlayback();});
route();
