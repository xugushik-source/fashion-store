import assert from 'node:assert/strict';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {randomBytes,scryptSync} from 'node:crypto';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const dir=await mkdtemp(join(tmpdir(),'fashion-worker-test-'));
const base='https://fashion-local.example';
const username='fashion-test',password=randomBytes(24).toString('hex'),salt=randomBytes(16).toString('hex');
const credential=salt+':'+scryptSync(password,salt,64).toString('hex');
let simulator,cookie='';
async function stop(){if(simulator){await simulator.dispose();simulator=null;}}
async function start({enableTestOrders=true}={}){
 simulator=new Miniflare({...convertV4MiniflareOptions({
  host:'127.0.0.1',port:0,
  modules:true,scriptPath:'.cf-build/bundle/worker.js',
  compatibilityDate:'2026-12-07',compatibilityFlags:['nodejs_compat'],
  durableObjects:{FASHION_STORE:{className:'FashionStore',useSQLite:true}},

  assets:{directory:'.cf-build/public',binding:'ASSETS',routerConfig:{has_user_worker:true},run_worker_first:['/api/*','/assets/uploads/*']},
  bindings:{FASHION_OWNER_NAME:username,FASHION_OWNER_CREDENTIAL:credential,...enableTestOrders&&{FASHION_TEST_ORDERS:'enable'}}
 }),resourcePersistencePath:dir});
 await simulator.ready;
}
const call=(path,method='GET',body)=>simulator.dispatchFetch(base+path,{method,headers:{Origin:base,...cookie&&{Cookie:cookie},...body&&{'Content-Type':'application/json'}},...body&&{body:JSON.stringify(body)}});
async function json(path,method='GET',body,status=200){
 const r=await call(path,method,body);const text=await r.text();assert.equal(r.status,status,path+': '+text.slice(0,300));return JSON.parse(text);
}
async function login() {
 const r=await call('/api/login','POST',{username,password});
 assert.equal(r.status,200,await r.text());
 assert.match(r.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/);
 assert.match(r.headers.get('set-cookie'),/Secure/);
 cookie=r.headers.get('set-cookie').split(';')[0];
}
try {
 await start();
 assert.match(await (await call('/')).text(),/FASHION/);
 const admin=await call('/admin');assert.equal(admin.status,200);assert.match(await admin.text(),/Вход администратора/);
 const health=await json('/api/health');assert.equal(health.demo,true);
 assert.equal((await call('/backend/database.mjs')).status,404);
 const p=await json('/api/catalog');
 assert.deepEqual([...new Set(p.map(x=>x.segment))].sort(),['contemporary','elite','everyday']);
 assert.equal((await call('/api/admin/orders')).status,401);
 const line=p.find(x=>x.segment==='contemporary');
 const order={requestKey:'cloudflare-local-smoke-test-001',customer:{name:'Тест',phone:'123456789'},receiving:'pickup',split:'separate',consent:true,lines:[{productId:line.id,variantId:line.variants[0].id,quantity:1}]};
 const receipt=await json('/api/orders','POST',order,201); assert.equal(receipt.total,line.price);
 assert.equal((await json('/api/orders','POST',order,201)).number,receipt.number);
 await login();
 const {orders}=await json('/api/admin/orders');assert.equal(orders.length,1);
 const id=orders[0].id;
 await json('/api/admin/orders/'+id+'/status','PUT',{status:'confirmed'});
 const demoFile=await readFile('assets/hero.jpg');
 const uploaded=await json('/api/admin/media','POST',{base64:demoFile.toString('base64')},201);
 cookie='';
 await stop();await start();await login();
 const after=(await json('/api/admin/orders')).orders;
 assert.equal(after.length,1);assert.equal(after[0].id,id);assert.equal(after[0].status,'confirmed');
 const uploadedResponse=await call('/assets/'+uploaded.image);
 assert.equal(uploadedResponse.status,200);
 assert.deepEqual(Buffer.from(await uploadedResponse.arrayBuffer()),demoFile);
 await stop(); await start({enableTestOrders:false});
 await json('/api/orders','POST',order,503);
 console.log('Cloudflare local: 3 sections, protected admin, order idempotency, restart persistence (orders, statuses, photos).');
} finally {await stop();await rm(dir,{recursive:true,force:true});}
