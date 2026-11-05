import {EditorView} from '@codemirror/view';
import {StateEffect} from '@codemirror/state';

// A native textarea is an explicit, synchronised fallback for embedded browsers.
export function attachEditorInput(view,host,{label,onRun,onEscape,toggleButton,focusButton}){
  const area=document.createElement('textarea');
  area.className='plain-editor';area.setAttribute('aria-label',label+' — простий редактор');
  area.spellcheck=false;area.autocapitalize='off';area.autocomplete='off';area.value=view.state.doc.toString();
  area.wrap='off';
  area.hidden=true;host.append(area);
  const highlights=document.createElement('div');highlights.className='plain-highlights';highlights.setAttribute('aria-hidden','true');highlights.hidden=true;host.append(highlights);
  let ranges=[];
  function paint(){
    highlights.hidden=!plain||!ranges.length;highlights.replaceChildren();
    if(highlights.hidden)return;
    const style=getComputedStyle(area),height=parseFloat(style.lineHeight),padding=parseFloat(style.paddingTop);
    highlights.style.height=area.clientHeight+'px';
    for(const range of ranges){
      const first=view.state.doc.lineAt(Math.min(range.from,view.state.doc.length)).number,last=view.state.doc.lineAt(Math.min(Math.max(range.from,range.to-1),view.state.doc.length)).number;
      const mark=document.createElement('div');mark.className='plain-source-mark';mark.style.top=padding+(first-1)*height-area.scrollTop+'px';mark.style.height=(last-first+1)*height+'px';highlights.append(mark);
    }
  }
  area.addEventListener('scroll',paint);
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(paint).observe(area);
  let plain=false;
  function focus(){if(plain)area.focus();else view.focus();}
  function setPlain(value,remember=true){
    plain=value;area.hidden=!plain;view.dom.hidden=plain;
    if(toggleButton){toggleButton.textContent=plain?'З підсвічуванням':'Простий редактор';toggleButton.setAttribute('aria-pressed',String(plain));}
    if(remember)try{localStorage.setItem('fs10-editor-plain',String(plain));}catch{}
    if(!plain)view.requestMeasure();
    paint();
  }
  area.addEventListener('input',()=>{
    const value=area.value;
    if(value!==view.state.doc.toString())view.dispatch({changes:{from:0,to:view.state.doc.length,insert:value}});
  });
  area.addEventListener('keydown',event=>{
    if((event.ctrlKey||event.metaKey)&&event.key==='Enter'){event.preventDefault();onRun();}
    if(event.key==='Escape'){event.preventDefault();onEscape?.();}
    if(event.key==='Tab'){
      event.preventDefault();area.setRangeText('  ',area.selectionStart,area.selectionEnd,'end');area.dispatchEvent(new Event('input',{bubbles:true}));
    }
  });
  view.dispatch({effects:StateEffect.appendConfig.of(EditorView.updateListener.of(update=>{
    if(update.docChanged&&area.value!==update.state.doc.toString())area.value=update.state.doc.toString();
  }))});
  toggleButton?.addEventListener('click',()=>{setPlain(!plain);focus();});
  focusButton?.addEventListener('click',focus);
  host.addEventListener('click',event=>{if(event.target===host||event.target===view.dom)focus();});
  setPlain(preferPlainEditor(),false);
  return {focus,setPlain,get plain(){return plain;},textarea:area,setHighlights(value,scroll=false){ranges=value;if(scroll&&plain&&ranges.length){const row=view.state.doc.lineAt(Math.min(ranges[0].from,view.state.doc.length)).number;area.scrollTop=Math.max(0,(row-3)*parseFloat(getComputedStyle(area).lineHeight));}paint();}};
}

export function preferPlainEditor(){
  try{const saved=localStorage.getItem('fs10-editor-plain');if(saved!==null)return saved==='true';}catch{}
  return location.protocol==='file:';
}
