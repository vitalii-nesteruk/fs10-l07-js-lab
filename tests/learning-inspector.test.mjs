import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {cssLanguage} from '@codemirror/lang-css';
import {guides} from '../src/lesson-guides.js';
import {instrument} from '../src/instrument.js';
import {workerRuntime} from '../src/executor.js';
import {formatCss} from '../src/css-format.js';
import {pageCss,legacyPageCss,pageHtml,pageJs} from '../src/workshop-defaults.js';
import {buildSourceLinks,htmlLinks,markHtml,cssLinks,jsLinks,relatedSource} from '../src/source-links.js';

for(const [topic,guide] of Object.entries(guides))for(const item of guide.cases)test('Learning case: '+topic+'/'+item.id,()=>{
  let result;const context={postMessage:value=>{if(value.kind==='complete')result=value;}};context.self=context;
  vm.runInNewContext('('+workerRuntime.toString()+')('+JSON.stringify(instrument(item.code))+')',context,{timeout:1500});
  assert.equal(result.error?.name,item.expectedError,topic+'/'+item.id);assert.ok(result.logs.length);
});

test('CSS formatter preserves syntax including strings, comments, data URLs and @media',()=>{
  const css='/* Пояснення */ .a { content: "a; }  b"; background: url("data:image/svg+xml;a;b"); width: calc(100% - 2px); } @media (max-width: 520px) { .a { color: red; } }';
  const formatted=formatCss(css);
  assert.equal(cssLanguage.parser.parse(formatted).toString(),cssLanguage.parser.parse(css).toString());
  assert.match(formatted,/\n  content:/);assert.match(formatted,/"a; }  b"/);assert.equal(formatCss(formatted),formatted);
  assert.equal(cssLanguage.parser.parse(pageCss).toString(),cssLanguage.parser.parse(legacyPageCss).toString());
  assert.ok(pageCss.split('\n').length>100);
});

test('HTML mapping marks nested, repeated and void elements without changing source ranges',()=>{
  const source='<main>\n<p>Один</p><p>Два <b>три</b></p><img src="x">\n</main>';
  const links=htmlLinks(source);assert.equal(links.length,5);
  const second=links.filter(n=>n.tag==='p')[1];assert.equal(source.slice(second.from,second.to),'<p>Два <b>три</b></p>');
  const marked=markHtml(source,links);assert.equal((marked.match(/data-jslab-source=/g)||[]).length,5);assert.ok(marked.includes('src="x"'));
});

test('Related CSS observes media conditions and matches selectors, not every rule',()=>{
  const links={html:[{key:'e1'}],css:cssLinks('button { color: red; }\n@media (max-width: 520px) { button { color: blue; } }\np { margin: 0; }'),js:[]};
  const element={id:'join-button',getAttribute:()=> 'e1',matches:s=>s==='button'};
  const wide=relatedSource(element,links,{media:()=>false,supports:()=>true});assert.equal(wide.css.length,1);assert.equal(wide.html.length,1);
  const narrow=relatedSource(element,links,{media:()=>true,supports:()=>true});assert.equal(narrow.css.length,2);assert.ok(narrow.css[1].line>1);
});

test('Inspector skips container and nested selectors and checks supports conditions',()=>{
  const links={html:[],css:cssLinks('@container (width > 300px) { button { color:red; } } @supports (display:grid) { button { color:blue; } } .card { button { margin:0; } }'),js:[]};
  const element={id:'',getAttribute:()=>null,matches:s=>s==='button'};
  assert.equal(relatedSource(element,links,{media:()=>true,supports:()=>false}).css.length,0);
  assert.equal(relatedSource(element,links,{media:()=>true,supports:()=>true}).css.length,1);
});

test('JS links find direct selectors, bound element usage and handlers while avoiding shadowed parameters',()=>{
  const code='const button = document.querySelector("#join");\nbutton.addEventListener("click", () => { console.log("ok"); });\nfunction other(button) { button.disabled = true; }\nconst box = { button: 1 };\nconsole.log(box.button);\ndocument.getElementById("title").textContent = "Hi";';
  const links=jsLinks(code),join=links.filter(l=>l.selector==='#join');assert.equal(join.length,2);
  assert.match(code.slice(join[1].from,join[1].to),/addEventListener/);assert.equal(links.filter(l=>l.elementId==='title').length,1);
  assert.deepEqual(jsLinks('const broken = ;'),[]);
});

test('Training page element maps back to HTML, active CSS and JS event source',()=>{
  const links=buildSourceLinks({html:pageHtml,css:pageCss,js:pageJs});
  const node=links.html.find(l=>pageHtml.slice(l.from,l.to).startsWith('<button id="join-button"'));
  const element={id:'join-button',getAttribute:()=>node.key,matches:s=>['*','button','#join-button'].includes(s)};
  const related=relatedSource(element,links,{media:()=>false,supports:()=>true});
  assert.equal(related.html.length,1);assert.ok(related.css.some(l=>l.selector==='button'));
  assert.ok(related.js.some(l=>pageJs.slice(l.from,l.to).includes('addEventListener')));
});
