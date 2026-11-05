import {markHtml,inspectionRuntime,relatedSource} from './source-links.js';

export function pageRuntime(runId){
  const send=value=>parent.postMessage({channel:'jslab-page',runId,...value},'*');
  const now=performance.now.bind(performance),later=setTimeout.bind(window),repeat=setInterval.bind(window);
  let line=1,ticks=0,depth=0,deadline=now()+350,pending=false,values=[],logs=0;
  const reset=()=>{deadline=now()+350;ticks=0;depth=0;};
  repeat(reset,100);
  for(const name of ['click','submit','input','change','keydown'])document.addEventListener(name,reset,true);
  function valueOf(value,seen=new WeakSet(),level=0){
    const type=typeof value;
    if(value===null)return {type:'object',value:'null'};
    if(type==='string')return {type,value:JSON.stringify(value.slice(0,250))};
    if(type==='function')return {type,value:'ƒ '+(value.name||'анонімна')};
    if(type!=='object')return {type,value:String(value)+(type==='bigint'?'n':'')};
    if(value instanceof Element)return {type,value:'<'+value.tagName.toLowerCase()+(value.id?'#'+value.id:'')+'>'};
    if(level>1||seen.has(value))return {type,value:'…'};
    seen.add(value);
    if(Array.isArray(value))return {type,value:'['+value.slice(0,8).map(x=>valueOf(x,seen,level+1).value).join(', ')+(value.length>8?', …':'')+']'};
    return {type,value:'{ '+Object.keys(value).slice(0,5).join(', ')+' }'};
  }
  function flush(){pending=false;send({kind:'values',values});}
  function record(at,label,getters){
    line=at;values=[];
    for(const name of Object.keys(getters).slice(0,24)){
      try{values.push({name,scope:getters[name][0],...valueOf(getters[name][1]())});}catch{}
    }
    if(!pending){pending=true;later(flush,0);}
  }
  function tick(at){
    line=at;
    if(++ticks>12000||now()>deadline)throw new RangeError('Дослід зупинено: забагато повторень або довгий виклик. Перевір умову завершення.');
  }
  function enter(name,at,getters){tick(at);if(++depth>60)throw new RangeError('Забагато вкладених викликів функції.');record(at,name,getters);}
  function leave(value,at,getters){record(at,'return',getters);depth=Math.max(0,depth-1);return value;}
  for(const [name,value] of Object.entries({__jslab_tick:tick,__jslab_record:record,__jslab_enter:enter,__jslab_return:leave}))Object.defineProperty(window,name,{value,writable:false,configurable:false});
  for(const level of ['log','info','warn','error','table'])console[level]=(...args)=>{
    if(logs++>=80)return;
    send({kind:'log',level,line,text:args.slice(0,10).map(x=>valueOf(x).value).join('  ')});
  };
  window.alert=value=>console.info('alert:',value);
  addEventListener('error',event=>{
    event.preventDefault();send({kind:'error',name:event.error?.name||'Error',line,message:String(event.error?.message||event.message).slice(0,650)});flush();
  });
  addEventListener('unhandledrejection',event=>{event.preventDefault();send({kind:'error',name:'PromiseError',line,message:String(event.reason).slice(0,650)});});
  addEventListener('securitypolicyviolation',event=>send({kind:'warning',text:'Пісочниця заблокувала зовнішній ресурс або небезпечний спосіб запуску: '+event.violatedDirective}));
  addEventListener('load',()=>{send({kind:'ready'});flush();});
}

const localFile=(path,name)=>new RegExp('(?:^|/)'+name.replace('.','\\.')+'(?:[?#].*)?$').test(path||'');
export function inspectConnections(html){
  const doc=new DOMParser().parseFromString(html,'text/html');
  return {css:[...doc.querySelectorAll('link[rel="stylesheet"]')].some(n=>localFile(n.getAttribute('href'),'styles.css')),js:[...doc.querySelectorAll('script[src]')].some(n=>localFile(n.getAttribute('src'),'app.js'))};
}

export function previewDocument({html,css,program,runId,links={html:[],css:[],js:[]}}){
  const doc=new DOMParser().parseFromString(markHtml(html,links.html),'text/html');
  const nonce=runId.replace(/[^a-zA-Z0-9]/g,'');
  for(const node of doc.querySelectorAll('iframe,object,embed,base,meta[http-equiv],link[rel="preload"],link[rel="modulepreload"]'))node.remove();
  for(const node of doc.querySelectorAll('*'))for(const attribute of [...node.attributes])if(/^on/i.test(attribute.name)||['srcdoc','ping','target','formaction'].includes(attribute.name))node.removeAttribute(attribute.name);
  for(const link of doc.querySelectorAll('link[rel="stylesheet"]')){
    if(localFile(link.getAttribute('href'),'styles.css')){const style=doc.createElement('style');style.textContent=css.replace(/<\/style/gi,'<\\/style');link.replaceWith(style);}else link.remove();
  }
  for(const script of doc.querySelectorAll('script'))script.remove();
  const policy=doc.createElement('meta');policy.httpEquiv='Content-Security-Policy';
  policy.content="default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; worker-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'";
  doc.head.prepend(policy);
  const runtime=doc.createElement('script');runtime.setAttribute('nonce',nonce);runtime.textContent='('+pageRuntime.toString()+')('+JSON.stringify(runId)+');';doc.head.append(runtime);
  const inspector=doc.createElement('script');inspector.setAttribute('nonce',nonce);inspector.textContent=('('+inspectionRuntime.toString()+')('+JSON.stringify(runId)+','+JSON.stringify(links)+','+relatedSource.toString()+');').replace(/<\/script/gi,'<\\/script');doc.head.append(inspector);
  if(program!==null){const script=doc.createElement('script');script.setAttribute('nonce',nonce);script.textContent=program.replace(/<\/script/gi,'<\\/script')+'\n//# sourceURL=js-lab-student-app.js';doc.body.append(script);}
  return '<!DOCTYPE html>\n'+doc.documentElement.outerHTML;
}
