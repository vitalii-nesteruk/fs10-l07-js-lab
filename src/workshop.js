import {basicSetup} from 'codemirror';
import {EditorView,keymap,Decoration} from '@codemirror/view';
import {Prec,StateEffect,StateField} from '@codemirror/state';
import {javascript} from '@codemirror/lang-javascript';
import {html as htmlLanguage} from '@codemirror/lang-html';
import {css as cssLanguage} from '@codemirror/lang-css';
import {indentWithTab} from '@codemirror/commands';
import {zipSync,strToU8} from 'fflate';
import {attachEditorInput,preferPlainEditor} from './editor-input.js';
import {instrument} from './instrument.js';
import {inspectConnections,previewDocument} from './page-preview.js';
import {pageHtml,legacyPageHtml,pageCss,legacyPageCss,pageJs,scenarios} from './workshop-defaults.js';
import {formatCss} from './css-format.js';
import {buildSourceLinks} from './source-links.js';

const sourceMarks=StateEffect.define();
const sourceField=StateField.define({create:()=>Decoration.none,update(value,tr){
  value=value.map(tr.changes);
  for(const effect of tr.effects)if(effect.is(sourceMarks)){
    const starts=new Set();
    for(const range of effect.value){let n=tr.state.doc.lineAt(Math.min(range.from,tr.state.doc.length)).number;const end=tr.state.doc.lineAt(Math.min(Math.max(range.from,range.to-1),tr.state.doc.length)).number;for(;n<=end;n++)starts.add(tr.state.doc.line(n).from);}
    value=Decoration.set([...starts].sort((a,b)=>a-b).map(from=>Decoration.line({class:'source-linked-line'}).range(from)));
  }return value;
},provide:field=>EditorView.decorations.from(field)});

export function initWorkshop(){
  const $=id=>document.getElementById(id),make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const defaults={html:pageHtml,css:pageCss,js:pageJs};
  let drafts={...defaults},file='js',active=false,initialized=false,changing=false,plain=false,autoTimer=null,frame=null,runId=null,errorCount=0,logCount=0,currentScenario='base',connectedJs=true;
  const editors={},inputs={};
  try{const saved=JSON.parse(localStorage.getItem('fs10-page-lab-v1'));for(const key of ['html','css','js'])if(typeof saved?.[key]==='string'&&saved[key].length<60000)drafts[key]=saved[key];}catch{}
  if(drafts.css===legacyPageCss)drafts.css=pageCss;
  else if(drafts.css===legacyPageCss.replace('max-width: 520px','max-width: 600px'))drafts.css=formatCss(drafts.css);
  if(drafts.html===legacyPageHtml)drafts.html=pageHtml;
  let inspectEnabled=false,inspectDirty=false,links={html:[],css:[],js:[]},selectedLinks=null;
  function sendInspector(){frame?.contentWindow?.postMessage({channel:'jslab-inspect',runId,enabled:inspectEnabled&&!inspectDirty},'*');}
  function showMarks(scroll=false){
    for(const key of ['html','css','js']){
      const ranges=selectedLinks?.[key]||[];
      const effects=[sourceMarks.of(ranges)];if(scroll&&key===file&&ranges.length)effects.push(EditorView.scrollIntoView(Math.min(ranges[0].from,editors[key].state.doc.length),{y:'start',yMargin:45}));
      editors[key].dispatch({effects});inputs[key].setHighlights(ranges,scroll&&key===file);
    }
  }
  function clearInspection(message){selectedLinks=null;$('inspect-links').replaceChildren();$('inspect-links').hidden=!inspectEnabled;if(inspectEnabled)$('inspect-links').append(make('p','inspect-help','Тут з’являться посилання на рядки HTML, CSS та JS.'));$('inspect-release').hidden=true;$('inspect-selection').textContent=message;if(Object.keys(editors).length===3)queueMicrotask(()=>showMarks());}
  function inspected(message){
    if(!inspectEnabled||inspectDirty)return;
    if(message.pinned){$('inspect-release').hidden=false;$('inspect-selection').textContent+=' · вибір зафіксовано';return;}
    if(!links.html.some(link=>link.key===message.key))return;
    selectedLinks={};
    for(const key of ['html','css','js']){const requested=new Set((message.related?.[key]||[]).map(link=>link.key));selectedLinks[key]=links[key].filter(link=>requested.has(link.key));}
    $('inspect-release').hidden=true;$('inspect-selection').textContent=String(message.element).slice(0,100);
    const groups=['html','css','js'].map(key=>{const group=make('div','inspect-file');group.append(make('strong','',key==='html'?'index.html':key==='css'?'styles.css':'app.js'));
      const rows=selectedLinks[key];if(!rows.length)group.append(make('p','','Прямих збігів немає.'));
      for(const link of rows.slice(0,12)){const title='Рядок '+link.line+(link.selector?' · '+link.selector:'');const button=make('button','inspect-link',title);button.type='button';button.addEventListener('click',()=>{setFile(key);showMarks(true);});group.append(button);}
      if(rows.length>12)group.append(make('p','','Ще '+(rows.length-12)+' збігів підсвічено в редакторі.'));return group;});
    $('inspect-links').replaceChildren(...groups);$('inspect-links').hidden=false;showMarks(true);
  }
  function persist(){try{localStorage.setItem('fs10-page-lab-v1',JSON.stringify(drafts));$('page-save-status').textContent='Усі три файли збережено тут';}catch{$('page-save-status').textContent='Локальне збереження недоступне';}}
  function changed(key,value){
    if(changing)return;drafts[key]=value;persist();$('page-run-status').textContent='Є незастосовані зміни';
    inspectDirty=true;clearInspection('Онови сторінку, щоб зв’язки відповідали змінам.');sendInspector();
    clearTimeout(autoTimer);if($('page-auto').checked&&active)autoTimer=setTimeout(apply,800);
  }
  for(const key of ['html','css','js']){
    const host=$('page-editor-'+key);
    const view=new EditorView({parent:host,doc:drafts[key],extensions:[basicSetup,sourceField,key==='html'?htmlLanguage():key==='css'?cssLanguage():javascript(),
      EditorView.contentAttributes.of({'aria-label':'Редактор '+key.toUpperCase(),spellcheck:'false'}),
      Prec.highest(keymap.of([{key:'Mod-Enter',run:()=>{apply();return true;}},{key:'Escape',run:()=>{$('page-apply').focus();return true;}},indentWithTab])),
      EditorView.updateListener.of(update=>{if(update.docChanged)changed(key,update.state.doc.toString());})]});
    editors[key]=view;
    inputs[key]=attachEditorInput(view,host,{label:'Редактор '+key.toUpperCase(),onRun:apply,onEscape:()=>$('page-apply').focus()});
    if(inputs[key].plain)plain=true;
  }
  function setFile(key){
    file=key;for(const name of ['html','css','js']){$('page-editor-'+name).hidden=name!==key;$('file-tab-'+name).setAttribute('aria-selected',String(name===key));}
    editors[key].requestMeasure();$('page-file-hint').textContent=key==='html'?'index.html: знайди link і script у head та id елементів у body.':key==='css'?'styles.css: зміни кольори, Grid, Flexbox або правило @media.':'app.js: зміни дані, функцію чи обробник події. Ctrl / ⌘ + Enter — оновити.';
    $('page-format').hidden=key!=='css';showMarks(true);
  }
  function setPlain(value){plain=value;for(const input of Object.values(inputs))input.setPlain(value);$('page-simple').textContent=value?'З підсвічуванням':'Простий редактор';$('page-simple').setAttribute('aria-pressed',String(value));}
  function replace(key,value){changing=true;editors[key].dispatch({changes:{from:0,to:editors[key].state.doc.length,insert:value}});changing=false;drafts[key]=value;}
  function appendLog(text,level='log',line){
    if(logCount++>=100)return;
    const row=make('div','console-row '+level);row.append(make('span','console-arrow',level==='error'?'!':'›'),make('span','',(line?'Рядок '+line+': ':'')+text));$('page-console-output').append(row);$('page-console-count').textContent=logCount+' повідомлень';
  }
  function error(error){
    errorCount++;$('page-error-box').hidden=false;
    const tip=/toFixed/.test(error.message)?'toFixed працює з числом. Перевір, чи не взято registered в лапки.':/constant/i.test(error.message)?'const не дозволяє переприсвоювати змінну. Для лічильника, що змінюється, потрібен let.':/null/.test(error.message)?'querySelector не знайшов елемент. Звір id в HTML і селектор у JS.':'';
    $('page-error-box').textContent=(error.line?(error.exactLine?'JS, рядок ':'Останній спостережений рядок: ')+error.line+'. ':'')+(error.name||'Error')+': '+error.message+(tip?'\n'+tip:'');
    $('page-run-status').textContent='Помилка JS — подивись пояснення';appendLog((error.name||'Error')+': '+error.message+(error.line?' ('+(error.exactLine?'рядок ':'останній спостережений рядок ')+error.line+')':''),'error');
  }
  function apply(){
    clearTimeout(autoTimer);errorCount=0;logCount=0;$('page-console-output').replaceChildren();$('page-console-count').textContent='0 повідомлень';$('page-error-box').hidden=true;$('page-values').replaceChildren();
    if(['html','css','js'].some(key=>drafts[key].length>60000)){error({name:'Limit',message:'Для одного файла залиш до 60 000 символів.'});return;}
    const connected=inspectConnections(drafts.html);
    connectedJs=connected.js;
    $('connection-css').classList.toggle('missing',!connected.css);$('connection-js').classList.toggle('missing',!connected.js);
    $('connection-css').textContent=connected.css?'✓ styles.css':'✕ styles.css не підключено';$('connection-js').textContent=connected.js?'✓ app.js':'✕ app.js не підключено';
    let program=null,compileError=null;
    if(connected.js){try{program=instrument(drafts.js);}catch(e){compileError={name:'SyntaxError',line:e.line,message:e.message,exactLine:true};}}
    inspectDirty=false;links=buildSourceLinks(drafts);if(!connected.css)links.css=[];if(!connected.js||compileError)links.js=[];clearInspection(inspectEnabled?'Наведи на елемент сторінки або перейди до нього клавішею Tab.':'Наведи на елемент після ввімкнення режиму.');
    runId=crypto.randomUUID?.()||String(Date.now())+Math.random();
    const next=make('iframe');next.id='page-preview';next.title='Тренувальна сторінка — живий перегляд';next.setAttribute('sandbox','allow-scripts allow-forms');next.setAttribute('referrerpolicy','no-referrer');
    next.srcdoc=previewDocument({html:drafts.html,css:drafts.css,program,runId,links});
    $('page-preview-host').replaceChildren(next);frame=next;initialized=true;
    $('page-run-status').textContent=connected.js?'Оновлення сторінки…':'HTML готовий, JS не підключено';
    if(compileError)error(compileError);
    if(!connected.css)appendLog('HTML не підключає styles.css. Додай link у head, якщо хочеш застосувати файл CSS.','warn');
    if(!connected.js)appendLog('HTML не підключає app.js. Додай script src="app.js" defer у head, щоб запустити JS.','warn');
  }
  window.addEventListener('message',event=>{
    if(!frame||event.source!==frame.contentWindow||event.data?.channel!=='jslab-page'||event.data.runId!==runId)return;
    const message=event.data;
    if(message.kind==='inspect')inspected(message);
    if(message.kind==='ready')sendInspector();
    if(message.kind==='ready'&&!errorCount)$('page-run-status').textContent=connectedJs?'Сторінка готова — натисни її кнопки':'HTML готовий, JS не підключено';
    if(message.kind==='log')appendLog(message.text,message.level,message.line);
    if(message.kind==='warning')appendLog(message.text,'warn');
    if(message.kind==='error')error(message);
    if(message.kind==='values'){
      const rows=(Array.isArray(message.values)?message.values:[]).slice(0,24).map(v=>{const row=make('div','variable-row');row.append(make('span','variable-name',v.name),make('span','variable-value',v.value),make('span','type-tag '+v.type,v.type));return row;});
      $('page-values').replaceChildren(...rows);
    }
  });
  for(const key of ['html','css','js'])$('file-tab-'+key).addEventListener('click',()=>setFile(key));
  $('page-apply').addEventListener('click',apply);
  $('page-focus').addEventListener('click',()=>inputs[file].focus());
  $('page-format').addEventListener('click',()=>{replace('css',formatCss(drafts.css));changed('css',drafts.css);});
  $('page-inspect').addEventListener('click',()=>{inspectEnabled=!inspectEnabled;$('page-inspect').setAttribute('aria-pressed',String(inspectEnabled));$('inspect-button-label').textContent=inspectEnabled?'Вимкнути наведення':'Увімкнути наведення';clearInspection(inspectDirty?'Спочатку онови сторінку.':inspectEnabled?'Наведи на елемент; натисни, щоб зафіксувати вибір.':'Режим вимкнено — кнопки сторінки знову виконують свої дії.');sendInspector();});
  $('inspect-release').addEventListener('click',()=>{clearInspection('Наведи на інший елемент.');sendInspector();});
  $('page-simple').addEventListener('click',()=>{setPlain(!plain);inputs[file].focus();});
  $('page-auto').addEventListener('change',()=>{clearTimeout(autoTimer);if($('page-auto').checked)apply();});
  $('page-clear-console').addEventListener('click',()=>{logCount=0;$('page-console-output').replaceChildren();$('page-console-count').textContent='0 повідомлень';});
  $('page-reset').addEventListener('click',()=>{if(!confirm('Повернути початкові HTML, CSS і JS? Твої зміни в цих трьох файлах буде замінено.'))return;for(const key of ['html','css','js'])replace(key,defaults[key]);currentScenario='base';$('page-scenario').value='base';$('page-scenario-description').textContent=scenarios[0].description;persist();apply();});
  for(const scenario of scenarios){const option=make('option','',scenario.title);option.value=scenario.id;$('page-scenario').append(option);}
  $('page-scenario-description').textContent=scenarios[0].description;
  $('page-scenario').addEventListener('change',()=>{
    const chosen=scenarios.find(s=>s.id===$('page-scenario').value);
    if(drafts.js!==pageJs&&!confirm('Замінити лише JS готовим дослідом? HTML і CSS залишаться твоїми.')){$('page-scenario').value=currentScenario;return;}
    currentScenario=chosen.id;
    replace('js',chosen.apply());$('page-scenario-description').textContent=chosen.description;setFile('js');persist();apply();
  });
  for(const [id,narrow] of [['preview-wide',false],['preview-mobile',true]])$(id).addEventListener('click',()=>{$('page-preview-host').classList.toggle('narrow-preview',narrow);$('preview-wide').setAttribute('aria-pressed',String(!narrow));$('preview-mobile').setAttribute('aria-pressed',String(narrow));});
  $('page-download').addEventListener('click',()=>{
    const archive=zipSync({'index.html':strToU8(drafts.html),'styles.css':strToU8(drafts.css),'app.js':strToU8(drafts.js)},{level:6});
    const url=URL.createObjectURL(new Blob([archive],{type:'application/zip'}));const a=make('a');a.href=url;a.download='moja-trenuvalna-storinka.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
  });
  setPlain(plain);setFile('js');
  return {activate(){active=true;setPlain(preferPlainEditor());for(const view of Object.values(editors))view.requestMeasure();if(!initialized)apply();},deactivate(){active=false;clearTimeout(autoTimer);},apply};
}
