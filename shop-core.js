globalThis.FashionShop=(()=>{
 const money=n=>(n/100).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})+' GEL';
 const enrich=products=>products.map(p=>({...p,sku:'DEMO-'+p.id,description:'Демонстрационная модель. Фотография иллюстративная; характеристики не описывают реальный товар.',composition:p.id===4?'Тестовый состав: искусственная кожа':'Тестовый состав: 70% хлопок, 30% полиэстер',images:[p.image],variants:(p.id===4?['ONE SIZE']:p.id===5?['104','110','116']:p.id===6?['38','39','40']:['S','M','L']).flatMap((size,i)=>['Чёрный','Каменный'].map((color,c)=>({id:`${p.id}-${i}-${c}`,size,color,stock:i===2&&c===1?0:3,status:i===2&&c===1?'unavailable':c?'preorder':'stock',eta:c?'Тестовый срок: 2–3 дня':'Тестовый срок: 1 день'})))}));
 const filter=(products,f={})=>products.filter(p=>(!f.category||f.category==='Все'||p.category===f.category)&&(!f.segment||p.segment===f.segment)&&(!f.brand||p.brand===f.brand)&&(!f.subcategory||p.subcategory===f.subcategory)&&(!f.collection||p[f.collection])&&(!f.budget||p.price<=Number(f.budget)*100)&&(!f.min||p.price>=Number(f.min)*100)&&(!f.max||p.price<=Number(f.max)*100)&&(!f.query||(p.name+' '+p.sku).toLowerCase().includes(f.query.toLowerCase()))&&(!f.favorites||f.favorites.includes(p.id))&&p.variants.some(v=>(!f.size||v.size===f.size)&&(!f.color||v.color===f.color)&&(!f.status||v.status===f.status)));
 function normalize(lines,products){const out=[];if(!Array.isArray(lines))return out;for(const l of lines.slice(0,200)){const p=products.find(p=>p.id===l?.productId),v=p?.variants.find(v=>v.id===l?.variantId);if(!v||v.status==='unavailable'||!Number.isSafeInteger(l.quantity)||l.quantity<1)continue;const prior=out.find(l=>l.variantId===v.id),quantity=Math.min(v.stock,l.quantity+(prior?.quantity||0));if(prior)prior.quantity=quantity;else out.push({productId:p.id,variantId:v.id,quantity});}return out;}
 function add(lines,products,productId,variantId,quantity=1){const p=products.find(p=>p.id===productId),v=p?.variants.find(v=>v.id===variantId);if(!v||v.status==='unavailable'||!Number.isSafeInteger(quantity)||quantity<1)throw Error('Выберите доступный вариант');const clean=normalize(lines,products);if((clean.find(l=>l.variantId===variantId)?.quantity||0)+quantity>v.stock)throw Error('Достигнут тестовый лимит количества');return normalize([...clean,{productId,variantId,quantity}],products);}
 const total=(lines,products)=>normalize(lines,products).reduce((sum,l)=>sum+products.find(p=>p.id===l.productId).price*l.quantity,0);
 function cartChoices(variants,size='',color=''){
  const available=variants.filter(v=>v.stock>0&&v.status!=='unavailable');
  const sizes=[...new Set(available.map(v=>v.size))];
  const selectedSize=sizes.includes(size)?size:sizes.length===1?sizes[0]:'';
  const matching=available.filter(v=>!selectedSize||v.size===selectedSize);
  const colors=[...new Set(matching.map(v=>v.color))];
  const selectedColor=colors.includes(color)?color:(matching.find(v=>v.status==='stock')||matching[0])?.color||'';
  return {sizes,colors,size:selectedSize,color:selectedColor,variant:matching.find(v=>v.size===selectedSize&&v.color===selectedColor)};
 }
 return {money,enrich,filter,normalize,add,total,cartChoices};
})();
