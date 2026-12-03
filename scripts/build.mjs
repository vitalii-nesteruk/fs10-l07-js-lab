import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
await build({entryPoints:[path.join(root,'src/app.js')],bundle:true,format:'iife',target:['es2020'],outfile:path.join(root,'app.js'),minify:true,legalComments:'eof'});
const html=await fs.readFile(path.join(root,'src/index.html'),'utf8');
if(!html.includes('src="../app.js"'))throw new Error('Шаблон src/index.html має підключати готовий ../app.js.');
await fs.writeFile(path.join(root,'index.html'),html.replace('src="../app.js"','src="./app.js"').replace('href="../async.html"','href="./async.html"').replace('  <!-- У src теж запускаємо готову збірку; build переписує шлях для кореня. -->\n',''));
await fs.copyFile(path.join(root,'src/styles.css'),path.join(root,'styles.css'));
await fs.copyFile(path.join(root,'src/favicon.svg'),path.join(root,'favicon.svg'));
const lock=JSON.parse(await fs.readFile(path.join(root,'package-lock.json'),'utf8'));
const packages=Object.keys(lock.packages).filter(name=>name.startsWith('node_modules/')&&!name.slice(13).includes('/node_modules/')).map(name=>name.slice(13)).sort();
const notices=[];
for(const name of packages){try{const p=path.join(root,'node_modules',name);const candidates=['LICENSE','LICENSE.txt','LICENSE.md'];for(const file of candidates){try{notices.push(name+'\n'+await fs.readFile(path.join(p,file),'utf8'));break}catch{}}}catch{}}
await fs.writeFile(path.join(root,'THIRD-PARTY-LICENSES.txt'),notices.join('\n\n----------------\n\n'));
console.log('Built index.html, styles.css and app.js in the repository root.');
