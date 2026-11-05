// The learner program never runs in the UI document.
export function workerRuntime(program){
  const hostPost=self.postMessage.bind(self);
  const NativeFunction=Function;
  const steps=[],logs=[],stack=[];
  let currentLine=1,ticks=0;
  const forbidden=()=>{throw new Error('У цьому досліді мережа, таймери й додаткові Worker вимкнені. Використовуй синхронний JavaScript.');};
  for(const name of ['fetch','XMLHttpRequest','WebSocket','Worker','SharedWorker','importScripts','setTimeout','setInterval','queueMicrotask']){
    try{Object.defineProperty(self,name,{value:forbidden,writable:false,configurable:false});}catch{}
  }
  try{Object.defineProperty(self,'postMessage',{value:()=>{},writable:false,configurable:false});}catch{}
  function serial(value,depth=0,seen=new WeakSet()){
    const type=typeof value;
    if(value===null)return {type:'object',kind:'null',value:'null'};
    if(type==='undefined')return {type,value:'undefined'};
    if(type==='string')return {type,value:value.slice(0,500)};
    if(type==='number')return {type,value:Number.isNaN(value)?'NaN':Object.is(value,-0)?'-0':String(value)};
    if(type==='boolean'||type==='bigint'||type==='symbol')return {type,value:String(value)+(type==='bigint'?'n':'')};
    if(type==='function')return {type,value:value.name||'анонімна функція'};
    if(depth>2)return {type,kind:Array.isArray(value)?'array':'object',value:'…'};
    if(seen.has(value))return {type,kind:'object',value:'[повторне посилання]'};
    seen.add(value);
    if(Array.isArray(value))return {type,kind:'array',value:'Array('+value.length+')',items:value.slice(0,12).map(v=>serial(v,depth+1,seen)),length:value.length};
    const descriptors=Object.getOwnPropertyDescriptors(value);
    return {type,kind:'object',value:'Об’єкт',entries:Object.keys(descriptors).slice(0,10).map(key=>[key,'value' in descriptors[key]?serial(descriptors[key].value,depth+1,seen):{type:'accessor',value:'get/set'}])};
  }
  function snapshot(getters){
    const result=[];
    for(const name of Object.keys(getters).slice(0,35)){
      const [scope,get]=getters[name];
      try{result.push({name,scope,...serial(get())});}catch{}
    }
    return result;
  }
  function tick(line){currentLine=line;if(++ticks>3000)throw new Error('Забагато повторень. Перевір умову циклу або зменш набір даних.');}
  function record(line,label,getters,extra={}){
    currentLine=line;
    if(steps.length>=240)throw new Error('Дослід зупинено після 240 кроків. Зменш цикл або розділи код на коротші приклади.');
    steps.push({line,label,variables:snapshot(getters),stack:[...stack],logCount:logs.length,...extra});
    if(steps.length%30===0)hostPost({kind:'progress',steps,logs});
  }
  function enter(name,line,getters){
    if(stack.length>=30)throw new Error('Забагато вкладених викликів функції. Перевір умову завершення.');
    stack.push(name);record(line,'Виклик функції '+name,getters,{event:'call',functionName:name});
  }
  function leave(value,line,getters){
    const name=stack[stack.length-1]||'функція';
    record(line,'Функція '+name+' повернула значення',getters,{event:'return',functionName:name,returned:serial(value)});
    stack.pop();return value;
  }
  const consoleProxy={};
  for(const level of ['log','info','warn','error','table'])consoleProxy[level]=(...values)=>{
    if(logs.length>=60)throw new Error('Досягнуто межі 60 повідомлень у консолі.');
    logs.push({level,line:currentLine,values:values.slice(0,10).map(v=>serial(v))});
  };
  try{
    new NativeFunction('__jslab_tick','__jslab_record','__jslab_enter','__jslab_return','console','"use strict";\n'+program)(tick,record,enter,leave,consoleProxy);
    hostPost({kind:'complete',steps,logs,error:null});
  }catch(error){hostPost({kind:'complete',steps,logs,error:{name:error?.name||'Error',message:String(error?.message||error).slice(0,600),line:currentLine}});}
}

function bridgeRuntime(){
  let worker=null,blobUrl=null,runId=null;
  addEventListener('message',event=>{
    if(event.source!==parent)return;
    if(event.data?.action==='stop'){worker?.terminate();if(blobUrl)URL.revokeObjectURL(blobUrl);return;}
    if(event.data?.action!=='run')return;
    runId=event.data.runId;
    blobUrl=URL.createObjectURL(new Blob([event.data.worker],{type:'text/javascript'}));
    try{
      worker=new Worker(blobUrl);
      worker.onmessage=e=>parent.postMessage({channel:'jslab',runId,...e.data},'*');
      worker.onerror=e=>{e.preventDefault();parent.postMessage({channel:'jslab',runId,kind:'complete',steps:[],logs:[],error:{name:'WorkerError',message:e.message||'Не вдалося запустити ізольований код.'}},'*');};
    }catch(e){parent.postMessage({channel:'jslab',runId,kind:'complete',steps:[],logs:[],error:{name:'WorkerError',message:e.message}},'*');}
  });
  parent.postMessage({channel:'jslab',kind:'ready'},'*');
}

export function execute(program,{onProgress=()=>{},timeout=1600}={}){
  const frame=document.createElement('iframe');
  frame.hidden=true;
  frame.setAttribute('sandbox','allow-scripts');
  frame.setAttribute('referrerpolicy','no-referrer');
  frame.title='Ізольоване виконання JavaScript';
  const policy="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; worker-src blob:; connect-src 'none'; form-action 'none'; base-uri 'none'";
  frame.srcdoc='<meta http-equiv="Content-Security-Policy" content="'+policy+'"><script>('+bridgeRuntime.toString()+')();</scr'+'ipt>';
  const runId=crypto.randomUUID?.()||String(Date.now())+Math.random();
  let resolvePromise,timer,finished=false,partial={steps:[],logs:[]};
  const promise=new Promise(resolve=>{resolvePromise=resolve;});
  const cleanup=()=>{clearTimeout(timer);window.removeEventListener('message',listen);frame.contentWindow?.postMessage({action:'stop'},'*');frame.remove();};
  function finish(result){if(finished)return;finished=true;cleanup();resolvePromise(result);}
  function listen(event){
    if(event.source!==frame.contentWindow||event.data?.channel!=='jslab')return;
    const data=event.data;
    if(data.kind==='ready'){
      frame.contentWindow.postMessage({action:'run',runId,worker:'('+workerRuntime.toString()+')('+JSON.stringify(program)+');'},'*');
      return;
    }
    if(data.runId!==runId)return;
    if(data.kind==='progress'){partial={steps:data.steps,logs:data.logs};onProgress(partial);}
    if(data.kind==='complete')finish({steps:data.steps,logs:data.logs,error:data.error});
  }
  window.addEventListener('message',listen);
  document.body.append(frame);
  timer=setTimeout(()=>finish({...partial,error:{name:'TimeoutError',message:'Код перевищив час виконання. Перевір, чи завершується цикл або виклик функції.'}}),timeout);
  return {promise,stop:()=>finish({...partial,error:{name:'Stopped',message:'Виконання зупинено.'}})};
}
