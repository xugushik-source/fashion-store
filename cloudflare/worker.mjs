import {DurableObject} from 'cloudflare:workers';
import {createApplication} from '../backend/application.mjs';
import {initDatabase} from '../backend/database.mjs';
import {seedProducts} from '../backend/seed-products.mjs';
import demoProducts from '../.cf-build/seed.json' with {type:'json'};
import {ObjectDatabase} from './sqlite.mjs';

const UPLOAD=/^assets\/uploads\/[a-f0-9]{32}\.(jpg|png|webp)$/;
const CHUNK=256*1024;
const missing=()=>Object.assign(new Error('Not found'),{code:'ENOENT'});

function objectFiles(db,assets) {
  return {
    async read(req,file) {
      if(UPLOAD.test(file)) {
        const chunks=db.prepare('SELECT data FROM media_chunks WHERE file=? ORDER BY part').all(file);
        if(!chunks.length) throw missing();
        return Buffer.concat(chunks.map(({data})=>Buffer.from(data)));
      }
      const url=new URL('/'+file,req.url);
      const response=await assets.fetch(new Request(url,{method:'GET'}));
      if(!response.ok) throw missing();
      return new Uint8Array(await response.arrayBuffer());
    },
    async write(file,bytes) {
      if(!UPLOAD.test(file)) throw new Error('Некорректное имя фотографии');
      db.transactionSync(()=>{
        const insert=db.prepare('INSERT INTO media_chunks(file,part,data) VALUES (?,?,?)');
        for(let offset=0,part=0;offset<bytes.length;offset+=CHUNK,part++) insert.run(file,part,bytes.subarray(offset,offset+CHUNK));
      });
    }
  };
}
function bootstrapOwner(db,{FASHION_OWNER_NAME:username,FASHION_OWNER_CREDENTIAL:credential}) {
  if(!username&&!credential) return;
  if(!/^[a-zA-Z0-9_-]{3,50}$/.test(username||'') || !/^[a-f0-9]{32}:[a-f0-9]{128}$/.test(credential||'')) throw new Error('Invalid owner setup');
  const [salt,hash]=credential.split(':');
  if(!db.prepare("SELECT username FROM users WHERE role='owner' LIMIT 1").get()) {
    db.prepare("INSERT INTO users(username,hash,salt,role) VALUES(?,?,?,'owner')").run(username,hash,salt);
  }
}
export class FashionStore extends DurableObject {
  constructor(ctx,env) {
    super(ctx,env);
    const db=new ObjectDatabase(ctx.storage);
    initDatabase(db);
    db.exec('CREATE TABLE IF NOT EXISTS media_chunks(file TEXT NOT NULL,part INTEGER NOT NULL,data BLOB NOT NULL,PRIMARY KEY(file,part));');
    seedProducts(db,demoProducts);
    bootstrapOwner(db,env);
    const files=objectFiles(db,env.ASSETS);
    this.ordersEnabled=env.FASHION_TEST_ORDERS==='enable' && Boolean(db.prepare("SELECT username FROM users WHERE role='owner' LIMIT 1").get());
    this.handle=createApplication(db,{secure:true,files});
  }
  fetch(req) {
    if(req.method==='POST' && ['/api/orders','/api/admin/orders'].includes(new URL(req.url).pathname) && !this.ordersEnabled) {
      return Response.json({error:'Приём заказов выключен. Это демонстрационная версия.'},{status:503,headers:{'Cache-Control':'no-store'}});
    }
    const ip=req.headers.get('CF-Connecting-IP')||'unavailable';
    return this.handle(req,ip);
  }
}
export default {
  async fetch(req,env) {
    const url=new URL(req.url);
    if(url.pathname.startsWith('/api/')||url.pathname.startsWith('/assets/uploads/')) {
      return env.FASHION_STORE.getByName('fashion-v1').fetch(req);
    }
    if(url.pathname==='/admin') {
      if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
      return Response.redirect(new URL('/admin.html',url),302);
    }
    return env.ASSETS.fetch(req);
  }
};
