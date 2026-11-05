import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {instrument} from '../src/instrument.js';
import {pageRuntime} from '../src/page-preview.js';
import {pageHtml,pageCss,pageJs,scenarios} from '../src/workshop-defaults.js';

class Element{
  constructor(){this.textContent='';this.value='';this.disabled=false;this.listeners={};}
  addEventListener(name,callback){this.listeners[name]=callback;}
}
function sandbox(source=pageJs){
  const names=['registered-count','status','join-button','capacity','budget','reset-count','theme-button','greeting-form','student-name','greeting'];
  const nodes=Object.fromEntries(names.map(id=>[id,new Element()]));
  const classes=new Set(),messages=[],events={};
  const context={Element,performance:{now:()=>0},setInterval:()=>0,setTimeout:callback=>{callback();return 0;},console:{},parent:{postMessage:message=>messages.push(message)},addEventListener:(name,callback)=>{events[name]=callback;},document:{addEventListener:()=>{},querySelector:selector=>nodes[selector.slice(1)]||null,body:{classList:{toggle:name=>classes.has(name)?classes.delete(name):classes.add(name)}}}};
  context.window=context;
  vm.createContext(context);
  vm.runInContext('('+pageRuntime.toString()+')(' + JSON.stringify('unit-run') + ');',context);
  let error=null;
  try{vm.runInContext(instrument(source),context,{timeout:1000});}catch(e){error=e;}
  return {nodes,classes,messages,error};
}
test('Training HTML has semantic structure and genuine file connections',()=>{
  for(const tag of ['header','nav','main','section','article','aside','footer','form'])assert.match(pageHtml,new RegExp('<'+tag+'[ >]'));
  assert.match(pageHtml,/href="styles.css"/);assert.match(pageHtml,/src="app.js" defer/);assert.match(pageCss,/@media \(max-width: 520px\)/);
});
test('DOM initial rendering and events work together',()=>{
  const model=sandbox();assert.equal(model.error,null);
  assert.equal(model.nodes['registered-count'].textContent,'8');assert.equal(model.nodes.status.textContent,'Є вільні місця: 4');
  model.nodes['join-button'].listeners.click();
  assert.equal(model.nodes['registered-count'].textContent,'9');assert.equal(model.nodes.status.textContent,'Є вільні місця: 3');assert.equal(model.nodes.budget.textContent,'450 грн');
  for(let i=0;i<3;i++)model.nodes['join-button'].listeners.click();
  assert.equal(model.nodes['join-button'].disabled,true);assert.equal(model.nodes.status.textContent,'Місць немає');
  model.nodes['reset-count'].listeners.click();assert.equal(model.nodes['registered-count'].textContent,'8');
  model.nodes['theme-button'].listeners.click();assert.equal(model.classes.has('sunny'),true);
});
test('Form uses submitted value and prevents navigation',()=>{
  const model=sandbox();model.nodes['student-name'].value='  Алекс  ';let prevented=false;
  model.nodes['greeting-form'].listeners.submit({preventDefault(){prevented=true;}});
  assert.equal(prevented,true);assert.equal(model.nodes.greeting.textContent,'Привіт, Алекс!');
});
test('String type causes native TypeError, while const error occurs on click',()=>{
  const text=sandbox(scenarios.find(s=>s.id==='string').apply());assert.equal(text.error.name,'TypeError');assert.match(text.error.message,/toFixed/);
  const constant=sandbox(scenarios.find(s=>s.id==='const').apply());assert.equal(constant.error,null);
  assert.throws(()=>constant.nodes['join-button'].listeners.click(),/constant/i);
});
test('Missing return is a logical error; arrow version preserves this example',()=>{
  const missing=sandbox(scenarios.find(s=>s.id==='return').apply());assert.equal(missing.error,null);assert.equal(missing.nodes.status.textContent,'Місць немає');
  assert.ok(missing.messages.some(m=>m.kind==='log'&&m.text.includes('undefined')));
  const arrow=sandbox(scenarios.find(s=>s.id==='arrow').apply());assert.equal(arrow.error,null);assert.equal(arrow.nodes.status.textContent,'Є вільні місця: 4');
});
test('Invalid selector produces an actual null-related TypeError',()=>{
  const model=sandbox(scenarios.find(s=>s.id==='selector').apply());assert.equal(model.error.name,'TypeError');assert.match(model.error.message,/null/);
});
test('Page execution guard stops an instrumented infinite loop',()=>{
  const model=sandbox('while (true) {}');assert.equal(model.error.name,'RangeError');assert.match(model.error.message,/забагато повторень/);
});
