import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {instrument} from '../src/instrument.js';
import {workerRuntime} from '../src/executor.js';
import {lessons} from '../src/lessons.js';

function run(source){
  let result;
  const context={postMessage:value=>{if(value.kind==='complete')result=JSON.parse(JSON.stringify(value));}};
  context.self=context;
  vm.runInNewContext('('+workerRuntime.toString()+')('+JSON.stringify(instrument(source))+')',context,{timeout:1000});
  return result;
}
const globals=result=>Object.fromEntries(result.steps.at(-1).variables.filter(v=>v.scope==='глобальна').map(v=>[v.name,v]));

for(const lesson of lessons)test('Base example: '+lesson.id,()=>{const result=run(lesson.code);assert.equal(result.error,null);assert.ok(result.steps.length>0);assert.ok(result.logs.length>0);});
test('Values, assignment and original line mapping',()=>{
  const result=run('const capacity = 12;\nlet registered = 8;\nregistered = registered + 1;\nconst seats = capacity - registered;');
  assert.equal(globals(result).seats.value,'3');
  assert.equal(result.steps[1].variables.find(v=>v.name==='registered').value,'8');
  assert.equal(result.steps[2].variables.find(v=>v.name==='registered').value,'9');
  assert.equal(result.steps[2].line,3);
});
test('Truthful JS types, null and strings',()=>{
  const result=run('const price = "120"; const open = true; const nothing = null; const notSet = undefined; const sum = price + 1;');
  const values=globals(result);assert.equal(values.price.type,'string');assert.equal(values.open.type,'boolean');assert.equal(values.nothing.type,'object');assert.equal(values.nothing.kind,'null');assert.equal(values.notSet.type,'undefined');assert.equal(values.sum.value,'1201');
});
test('Function params, return and caller values',()=>{
  const result=run(lessons.find(l=>l.id==='functions').code);
  const firstCall=result.steps.find(s=>s.event==='call');
  assert.equal(firstCall.variables.find(v=>v.name==='capacity').value,'12');
  assert.deepEqual(result.steps.filter(s=>s.event==='return').map(s=>s.returned.value),['4','5']);
  assert.equal(globals(result).first.value,'4');assert.equal(globals(result).second.value,'5');
});
test('Block scope disappears after if',()=>{
  const result=run('let answer=0; if (true) { const hidden = 3; answer = hidden; } console.log(answer);');
  assert.ok(result.steps.some(s=>s.variables.some(v=>v.name==='hidden')));
  assert.ok(!result.steps.at(-1).variables.some(v=>v.name==='hidden'));
});
test('Array history is copied, not retroactively mutated',()=>{
  const result=run('const values=[1]; values.push(2);');
  assert.equal(result.steps[0].variables[0].items.length,1);
  assert.equal(result.steps[1].variables[0].items.length,2);
});
test('Loop state captures each value and accumulating sum',()=>{
  const result=run(lessons.find(l=>l.id==='loops').code);
  const iterations=result.steps.filter(s=>s.label==='Повторення циклу');
  assert.deepEqual(iterations.map(s=>s.variables.find(v=>v.name==='score').value),['5','8','10']);
  assert.equal(globals(result).sum.value,'23');
});
test('For / while / arrow / implicit returns remain executable',()=>{
  const result=run('const double = x => x * 2; let sum=0; for(let i=0;i<3;i++){sum += double(i);} let count=2; while(count>0){count--;} function empty(){} const end=empty();');
  assert.equal(result.error,null);assert.equal(globals(result).sum.value,'6');assert.equal(globals(result).count.value,'0');assert.equal(globals(result).end.type,'undefined');
});
test('Runtime and syntax errors remain understandable',()=>{
  const result=run('const a=1;\na=2;');assert.equal(result.error.name,'TypeError');assert.equal(result.error.line,2);
  assert.throws(()=>instrument('const = ;'),/Синтаксис/);
  assert.throws(()=>instrument('async function f() {}'),/синхронну/);
  assert.throws(()=>instrument('const __jslab_tick = 1;'),/зарезервовано/);
});
test('Infinite loop hits finite trace limit',()=>{const result=run('while(true) {}');assert.ok(result.error);assert.equal(result.steps.length,240);});
test('All challenge solutions pass',()=>{
  const solutions={
    variables:lessons[0].code.replace('let registered = 8','let registered = 9'),
    types:lessons[1].code.replace('"120"','120').replace('"true"','true'),
    operators:lessons[2].code.replace('quantity = 3','quantity = 4'),
    conditions:lessons[3].code.replace('registered = 12','registered = 11'),
    functions:lessons[4].code+'\nconst third = freePlaces(10,7); console.log(third);',
    arrays:lessons[5].code.replace('[5, 8, 10]','[9, 8, 10]'),
    loops:lessons[6].code.replace('[5, 8, 10]','[5, 8, 10, 7]'),
    'array-methods':lessons[7].code.replace('>= 10','>= 8'),
    objects:lessons[8].code.replace('members + 1','members + 2'),
    closures:lessons[9].code.replace('count = 0','count = 5'),
    context:lessons[10].code.replace('bind(web)','bind(robotics)')
  };
  for(const lesson of lessons){const result=run(solutions[lesson.id]);assert.equal(result.error,null,lesson.id);assert.equal(lesson.check(globals(result),result),true,lesson.id);}
});
