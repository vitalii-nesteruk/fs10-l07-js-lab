import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parse} from 'acorn';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');

test('Both HTML entry points load the ready bundle as a valid classic script',async()=>{
  const bundle=path.join(root,'app.js');
  for(const entry of ['index.html','src/index.html']){
    const file=path.join(root,entry);
    const html=await fs.readFile(file,'utf8');
    const scripts=[...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>/g)];
    assert.equal(scripts.length,1,entry+' must have one startup script');
    const loaded=path.resolve(path.dirname(file),scripts[0][1]);
    assert.equal(loaded,bundle,entry+' must load the bundled app, not src/app.js');
  }
  const ready=await fs.readFile(bundle,'utf8');
  assert.doesNotThrow(()=>parse(ready,{ecmaVersion:'latest',sourceType:'script'}),'Ready app.js must not contain unbundled module imports');
});
