import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const context=vm.createContext({});vm.runInContext(readFileSync(new URL('../shop-core.js',import.meta.url),'utf8'),context);
const shop=context.FashionShop,products=shop.enrich([{id:1,name:'Пальто',price:38901,category:'Женщинам',segment:'elite',image:'elite.jpg',look:true},{id:2,name:'Жакет',price:18900,category:'Женщинам',segment:'contemporary',image:'contemporary.jpg',look:true}]);
test('selection to cart: exact variant, merging, limits, unavailable variants',()=>{let cart=shop.add([],products,1,'1-0-0');cart=shop.add(cart,products,1,'1-0-0');assert.equal(cart.length,1);assert.equal(cart[0].quantity,2);cart=shop.add(cart,products,1,'1-0-1');assert.equal(cart.length,2);assert.throws(()=>shop.add(cart,products,1,'1-0-0',2));assert.throws(()=>shop.add(cart,products,1,'1-2-1'));assert.throws(()=>shop.add(cart,products,1,'bad'));assert.throws(()=>shop.add(cart,products,1,'1-0-0',-1));assert.equal(shop.total(cart,products),116703);});
test('persisted state drops corrupt and stale lines; clamps duplicates',()=>{const lines=[null,{productId:99,variantId:'bad',quantity:3},{productId:1,variantId:'1-0-0',quantity:999},{productId:1,variantId:'1-0-0',quantity:2},{productId:1,variantId:'1-1-0',quantity:1.5}];const clean=shop.normalize(JSON.parse(JSON.stringify(lines)),products);assert.equal(clean.length,1);assert.equal(clean[0].quantity,3);assert.equal(shop.normalize({},products).length,0);assert.equal(shop.total([],products),0);});
test('combined filters require same matching size/color/availability variant',()=>{assert.equal(shop.filter(products,{size:'L',color:'Каменный',status:'stock'}).length,0);assert.equal(shop.filter(products,{query:'паль',segment:'elite',min:300,max:400,size:'M',color:'Чёрный',status:'stock'}).length,1);assert.equal(shop.filter(products,{favorites:[]}).length,0);assert.equal(shop.filter(products,{favorites:[2],collection:'look'}).length,1);assert.equal(shop.filter(products,{max:100}).length,0);});

test('cart choices select an available color without guessing between different sizes',()=>{
 const variants=[
  {id:'a',size:'S',color:'stone',status:'preorder',stock:1},
  {id:'b',size:'M',color:'black',status:'stock',stock:2},
  {id:'c',size:'S',color:'black',status:'unavailable',stock:0},
 ];
 const choices=shop.cartChoices;
 assert.equal(choices(variants).variant,undefined);
 assert.equal(choices(variants).color,'black');
 assert.equal(choices(variants,'S','black').variant.id,'a');
 assert.equal(choices(variants,'M').variant.id,'b');
 assert.equal(choices([variants[0]]).size,'S');
 assert.equal(choices([variants[2]]).sizes.length,0);
});
