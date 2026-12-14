import test from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {createVisitorStore} from '../visitor-store.mjs';import {createServer} from '../server.mjs';
test('anonymous browser counts persist, concurrent reloads deduplicate and a new session only increases visits',async()=>{const dir=await mkdtemp(path.join(os.tmpdir(),'terramap-visits-'));try{let time=1_000_000;const file=path.join(dir,'visitors.json');let store=createVisitorStore(file,{now:()=>time});const first=await store.record();assert.equal(first.visitors,1);assert.equal(first.visits,1);await Promise.all(Array.from({length:15},()=>store.record(first.cookie)));assert.deepEqual(await store.get(),{visitors:1,visits:1});store=createVisitorStore(file,{now:()=>time});assert.deepEqual(await store.get(),{visitors:1,visits:1});time+=30*60*1000;assert.equal((await store.record(first.cookie)).visits,2);assert.equal((await store.record('forged')).visitors,2);const raw=await readFile(file,'utf8');assert(!raw.includes(first.cookie));await writeFile(file,'invalid');await assert.rejects(()=>store.record(first.cookie));assert.equal(await readFile(file,'utf8'),'invalid');}finally{await rm(dir,{recursive:true,force:true});}});
test('counter API requires same-origin POST and does not count read-only requests',async()=>{const dir=await mkdtemp(path.join(os.tmpdir(),'terramap-http-'));const server=createServer({visitorFile:path.join(dir,'visitors.json')});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;try{let r=await fetch(base+'/api/visits');assert.deepEqual(await r.json(),{visitors:0,visits:0});r=await fetch(base+'/api/visits',{method:'POST',headers:{origin:'https://example.com'}});assert.equal(r.status,403);r=await fetch(base+'/api/visits',{method:'POST',headers:{origin:base}});assert.equal(r.status,200);const cookie=r.headers.get('set-cookie');assert.match(cookie,/HttpOnly/);assert.deepEqual(await r.json(),{visitors:1,visits:1});r=await fetch(base+'/api/visits',{method:'POST',headers:{origin:base,cookie:cookie.split(';')[0]}});assert.deepEqual(await r.json(),{visitors:1,visits:1});r=await fetch(base+'/var/visitors.json');assert.equal(r.status,404);}finally{await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true});}});

test('HTTPS proxy requires the canonical origin and upgrades returning visitor cookies to Secure',async t=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'terramap-tls-'));
 const publicOrigin='https://192.0.2.1';
 const visitorFile=path.join(dir,'visitors.json');
 const returning=await createVisitorStore(visitorFile).record();
 const server=createServer({visitorFile,publicOrigin});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 t.after(async()=>{await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true});});
 const post=origin=>fetch('http://127.0.0.1:'+server.address().port+'/api/visits',{
  method:'POST',headers:{origin,cookie:'terramap_visitor='+returning.cookie}
 });
 for(const origin of ['http://192.0.2.1','http://192.0.2.1:30020','https://example.com']) {
  assert.equal((await post(origin)).status,403);
 }
 const response=await post(publicOrigin);
 assert.equal(response.status,200);
 assert.match(response.headers.get('set-cookie'),/HttpOnly; SameSite=Lax; Secure/);
 assert.deepEqual(await response.json(),{visitors:1,visits:1});
});
