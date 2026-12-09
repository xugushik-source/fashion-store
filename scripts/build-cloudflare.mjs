import vm from 'node:vm';
import {readFile,writeFile,mkdir,copyFile,readdir,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
const root=resolve(import.meta.dirname,'..');
const build=resolve(root,'.cf-build');
const assets=resolve(build,'public');
await rm(build,{recursive:true,force:true});
await mkdir(resolve(assets,'assets'),{recursive:true});
const publicFiles=['index.html','admin.html','app.js','shop.js','shop-core.js','loader.js','collections.js','content.js','recent.js','i18n.js','translation-core.js','locales.json','operations.js','checkout.js','admin.js','style.css','admin.css'];
await Promise.all(publicFiles.map(name=>copyFile(resolve(root,name),resolve(assets,name))));
for (const name of await readdir(resolve(root,'assets'))) {
  if (/^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(name)) await copyFile(resolve(root,'assets',name),resolve(assets,'assets',name));
}
const context=vm.createContext({});
vm.runInContext(await readFile(resolve(root,'shop-core.js'),'utf8'),context);
const source=await readFile(resolve(root,'app.js'),'utf8');
const start=source.indexOf('FashionShop.enrich(['),end=source.indexOf(']);',start)+2;
if(start<0||end<2)throw Error('Demo catalog expression not found');
const products=vm.runInContext(source.slice(start,end),context);
await writeFile(resolve(build,'seed.json'),JSON.stringify(products));
