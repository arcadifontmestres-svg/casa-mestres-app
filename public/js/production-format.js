(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ProductionFormat=api})(typeof window==='object'?window:globalThis,()=>{
 'use strict';
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const number=v=>Number(String(v??'').replace(',','.'));
 const unit=v=>({l:'L',litre:'L',litres:'L',litro:'L',litros:'L',ml:'ml',kg:'kg',g:'g',u:'unitat',unitat:'unitat',unitats:'unitat',ració:'racions',racions:'racions'}[String(v||'').trim().toLowerCase()]||String(v||'').trim());
 const dimensions={L:['volume',1],ml:['volume',.001],kg:['mass',1],g:['mass',.001],unitat:['count',1],racions:['servings',1]};
 function convert(q,from,to){from=unit(from);to=unit(to);if(from===to)return number(q);const a=dimensions[from],b=dimensions[to];if(!a||!b||a[0]!==b[0])throw new Error('Les unitats de producció i envasat no són compatibles.');return number(q)*a[1]/b[1]}
 function parsePack(text,defaultUnit){
  // Only a single unambiguous quantity is inferred. Free-text instructions stay visible.
  const value=String(text||'').trim(),matches=[...value.matchAll(/(?:\d+(?:[.,]\d+)?|[.,]\d+)/g)];
  if(matches.length!==1)return null;
  const match=value.match(/(?:^|\s)(\d+(?:[.,]\d+)?|[.,]\d+)\s*(ml|kg|g|l|litres?|litros?|unitats?|u|racions?)?\s*(?:$|per\b|\/)/i);
  if(!match)return null;
  const qty=number(match[1]),u=unit(match[2]||defaultUnit);
  if(!(qty>0)||!u)return null;
  try{return convert(qty,u,defaultUnit)}catch{return null}
 }
 function reference(recipe,type){const y=number(type==='dish'?recipe.servings:recipe.yield);if(!(y>0))return null;if(type==='base'&&((number(recipe.yieldMin)>0&&y<number(recipe.yieldMin))||(number(recipe.yieldMax)>0&&y>number(recipe.yieldMax))))return null;return y}
 function packs(quantity,packQty){
  const q=number(quantity),p=number(packQty);if(!(q>0)||!(p>0))throw new Error('Indica una quantitat d’envasat superior a zero.');
  const count=Math.ceil(q/p-1e-9);if(count>1000)throw new Error('El càlcul supera 1.000 etiquetes. Revisa la mida de l’envàs.');
  return Array.from({length:count},(_,i)=>Number(Math.min(p,q-i*p).toFixed(6)));
 }
 const fmt=v=>number(v).toLocaleString('ca-ES',{maximumFractionDigits:6});
 function expiryDate(date,life){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(date||'')))return null;
  const start=new Date(date+'T00:00:00Z');
  if(!Number.isFinite(start.getTime())||start.toISOString().slice(0,10)!==date)return null;
  const words={un:1,una:1,uno:1,dos:2,dues:2,tres:3,quatre:4,cuatro:4,cinc:5,cinco:5,sis:6,seis:6,set:7,siete:7,vuit:8,ocho:8,nou:9,nueve:9,deu:10,diez:10,onze:11,once:11,dotze:12,doce:12};
  const normalized=String(life||'').trim().toLowerCase().replace(/\s+/g,' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const match=normalized.match(/^(\d+|[a-z]+)\s+(dia|dies|dias|setmana|setmanes|semana|semanas|mes|mesos|messos|meses|any|anys|ano|anos)$/);
  if(!match)return null;
  const qty=/^\d+$/.test(match[1])?Number(match[1]):words[match[1]];
  if(!Number.isSafeInteger(qty)||qty<=0||qty>36600)return null;
  const result=new Date(start),unit=match[2];
  if(/^(any|ano)/.test(unit)){
   const months=qty*12,day=start.getUTCDate();
   result.setUTCDate(1);result.setUTCMonth(result.getUTCMonth()+months);
   const last=new Date(result);last.setUTCMonth(last.getUTCMonth()+1);last.setUTCDate(0);
   result.setUTCDate(Math.min(day,last.getUTCDate()));
  }else result.setUTCDate(result.getUTCDate()+qty*(/^mes/.test(unit)?30:/^(set|sem)/.test(unit)?7:1));
  return Number.isFinite(result.getTime())&&result.getUTCFullYear()<=9999?result.toISOString().slice(0,10):null;
 }
 function registerHTML(r,packing){
  const a=r.execution||{},blank=v=>v===undefined||v===null||v===''?'________________':esc(v);
  const cell=(title,value)=>`<td><b>${title}</b><p>${blank(value)}</p></td>`;
  return `<header><h2>${esc(r.centreName||r.companyName||'')}</h2><h1>REGISTRE DE PRODUCCIÓ</h1><p>Estat: ${esc(r.status||'Programada')} · Les dades reals es completen durant l’elaboració.</p></header>
   <table><tr>${cell('ELABORACIÓ',r.item)}${cell('DATA PROGRAMADA',r.date)}${cell('LOT',r.lot)}</tr><tr>${cell('Codi de recepta',r.recipeCode||r.itemId)}${cell('Responsable',r.responsible)}${cell('Partida',r.station)}</tr></table>
   <h3>INGREDIENTS · SEGONS FITXA MESTRA</h3><table><thead><tr><th>Ingredient / producte</th><th>Q. prevista</th><th>Q. real</th><th>Lot MP / observacions</th></tr></thead><tbody>${(r.ingredients||[]).map((x,i)=>`<tr><td>${esc(x.productName)}</td><td>${x.quantityPending?'Quantitat pendent a la recepta':x.asNeeded?'SCP / segons necessitat':fmt(x.qty)+' '+esc(x.unit)}</td><td>${blank(a.ingredients?.[i]?.actualQty)}</td><td>${blank(a.ingredients?.[i]?.lot)}</td></tr>`).join('')}</tbody></table>
   <h3>RESULTAT DE PRODUCCIÓ</h3><p><b>Quantitat a produir:</b> ${r.quantity==null?'Pendent':fmt(r.quantity)+' '+esc(r.unit)} · <b>Rendiment de referència:</b> ${r.recipeYield?fmt(r.recipeYield):'—'} ${esc(r.unit)}</p>
   <table><tr>${cell('Data real',a.date)}${cell('Hora inici',a.start)}${cell('Hora final',a.end)}${cell('Rendiment real ('+esc(r.unit)+')',a.actualYield)}</tr><tr>${cell('N. envasos reals',a.packCount)}${cell('Pes/volum previst per envàs',r.packQty?fmt(r.packQty)+' '+r.unit:r.packText)}${cell('Merma real ('+esc(r.unit)+')',a.waste)}${cell('Etiquetes previstes',packing?.length)}</tr></table>
   <h3>INCIDÈNCIES, MERMES I DESVIACIONS DEL LOT</h3><table><tr>${cell('Descripció / causa',a.incident)}</tr><tr>${cell('Acció aplicada',a.action)}</tr><tr>${cell('Observacions',a.notes||r.notes)}</tr></table>
   <h3>VERIFICACIÓ I ARXIU</h3><table><tr>${cell('Verificat per',a.verifiedBy)}${cell('Data de verificació',a.verifiedDate)}${cell('Signatura','')}</tr></table>
   <h3>ELABORACIÓ I CONSERVACIÓ</h3><p class="multiline">${esc(r.process||'No informada')}</p><p><b>Envasat:</b> ${esc(r.packText||'No informat')} · <b>Conservació:</b> ${esc(r.conservation||'No informada')}</p>${r.life?`<p><b>Vida útil segons fitxa:</b> ${esc(r.life)}</p>`:''}`;
 }
 function plannedPacks(r){try{return Number(r.quantity)>0&&Number(r.packQty)>0?packs(r.quantity,r.packQty):null}catch{return null}}
 function labelPacks(r){
  const a=r.execution||{},actual=Boolean(a.date)||['Realitzada','Completada','Finalitzada'].includes(r.status),count=Number(a.packCount);
  if(actual){
   if(Number.isInteger(count)&&count>0&&count<=1000)return Array(count).fill(null);
   try{if(Number(a.actualYield)>0&&Number(r.packQty)>0)return Array(packs(a.actualYield,r.packQty).length).fill(null)}catch{}
   return [null];
  }
  return plannedPacks(r)||[null];
 }
 function labelRecord(record,state={}){
  const r={...record};
  const collection=r.recipeType==='dish'?(state.dishes||[]):r.recipeType==='base'?(state.bases||[]):[...(state.bases||[]),...(state.dishes||[])];
  const company=x=>x.companyId||'company_casa_mestres';
  const candidates=collection.filter(x=>company(x)===company(r)&&(!x.centreId||x.scope==='COMPANY'||x.scope==='CORPORATE'||x.centreId===r.centreId));
  const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
  const unique=items=>items.length===1?items[0]:null;
  const byId=r.itemId?candidates.filter(x=>x.id===r.itemId):[];
  const byCode=norm(r.recipeCode)?candidates.filter(x=>norm(x.code)===norm(r.recipeCode)):[];
  const name=norm(r.item||r.itemName);
  const byName=name?candidates.filter(x=>norm(x.name)===name):[];
  const recipe=byId.length?unique(byId):byCode.length?unique(byCode):unique(byName);
  if(!recipe)return r;
  for(const key of ['life','conservation','packText']){
   if(!String(r[key]??'').trim()&&String(recipe[key]??'').trim())r[key]=recipe[key];
  }
  return r;
 }
 function documentHTML(r,label=false){
  const packing=label?labelPacks(r):plannedPacks(r);
  const title=label?'Etiquetes de producció':'Fitxa de producció';
  const actual=Boolean(r.execution?.date)||['Realitzada','Completada','Finalitzada'].includes(r.status),productionDate=r.execution?.date||(actual?null:r.date),limit=expiryDate(productionDate,r.life);
  const text=label?packing.map(q=>`<section class="label"><div class="label-content"><h2>${esc(r.item)}</h2><p><b>Lot:</b> ${esc(r.lot)}</p><p><b>Data límit${actual?'':' prevista'}:</b> ${limit?limit.split('-').reverse().join('/'):'Pendent de definir'}</p><p>${q==null?'<b>Envàs:</b> '+esc(r.packText||'________'):'<b>Contingut previst:</b> '+fmt(q)+' '+esc(r.unit)}</p><p><b>Conservació:</b> ${esc(r.conservation||'No informada')}</p></div></section>`).join(''):'';
  // Explicit sheets keep each adhesive at its physical size, including a partial last sheet.
  const sheets=label?text.match(/<section class="label">[\s\S]*?<\/section>/g):null;
  const content=label?Array.from({length:Math.ceil(sheets.length/24)},(_,i)=>`<div class="label-sheet">${sheets.slice(i*24,i*24+24).join('')}</div>`).join(''):registerHTML(r,packing);
  const labelCSS=label?`@page{size:A4 portrait;margin:8.5mm 0}.label-sheet{display:grid;grid-template-columns:repeat(3,70mm);grid-template-rows:repeat(8,35mm);gap:0;width:210mm;height:280mm;box-sizing:border-box;break-after:page;page-break-after:always}.label-sheet:last-child{break-after:auto;page-break-after:auto}.label{box-sizing:border-box;position:relative;overflow:hidden;width:70mm;height:35mm;padding:0;font-size:7.5pt;line-height:1.1;overflow-wrap:anywhere;break-inside:avoid;outline:1px dashed #bbb;outline-offset:-1px}.label-content{position:absolute;left:18mm;top:12mm;width:49mm;transform-origin:top left}.label h2{font-size:9pt;line-height:1.1;margin:0 0 1mm}.label p{margin:0 0 .4mm}@media screen{.label-sheet{margin:0 auto 20px;box-shadow:0 0 4px #aaa}}@media print{.label{outline:none}}`:'@page{size:A4 portrait;margin:12mm}body{font-size:11px}h1{font-size:18px}h2{font-size:17px}h3{font-size:12px;margin:16px 0 7px;break-after:avoid}th,td{padding:7px;overflow-wrap:anywhere}td p{margin:7px 0;min-height:14px}tr{break-inside:avoid}table{table-layout:fixed}header p{font-size:10px}';
  // Fit long text inside its adhesive while keeping the requested text origin fixed.
  const labelFit=label?'<script>function fitLabels(){document.querySelectorAll(".label-content").forEach(function(content){content.style.transform="none";var label=content.parentElement,available=label.clientHeight-parseFloat(getComputedStyle(content).top)-2*96/25.4;var scale=Math.min(1,available/content.scrollHeight);content.style.transform="scale("+scale+")";});}fitLabels();document.fonts.ready.then(fitLabels);window.addEventListener("beforeprint",fitLabels);</script>':'';
  return `<!doctype html><html lang="ca"><head><meta charset="utf-8"><title>${title} · ${esc(r.item)}</title><style>body{font:14px Arial,sans-serif;margin:24px;color:#111;background:#fff}table{border-collapse:collapse;width:100%}th,td{border:1px solid #aaa;padding:8px;text-align:left}h2{margin-top:0}.multiline{white-space:pre-wrap}.toolbar{margin-bottom:20px}button{padding:12px 24px;font-size:16px}@media print{.toolbar{display:none}body{margin:0}thead{display:table-header-group}}${labelCSS}</style></head><body><div class="toolbar"><button onclick="window.print()">Imprimir</button><p>${label?packing.length+' etiquetes · '+Math.ceil(packing.length/24)+' fulls A4 · 24 per full (3 × 8) · 70 × 35 mm · Etibox 119750. Imprimeix a mida real (100%), sense capçaleres ni peus. Text ajustat 15 mm a la dreta i 10 mm avall. Graella de 24 etiquetes conservada.'+(limit?' Data límit calculada amb la vida útil del lot ('+esc(r.life)+') i la data '+esc(productionDate.split('-').reverse().join('/'))+'.':' Data límit pendent: cal una data de producció vàlida i una vida útil com ara «3 mesos» o «7 dies» a la fitxa de la producció.'):'Comprova la fitxa abans d’imprimir.'}</p></div><main class="${label?'labels':''}">${content}</main>${labelFit}</body></html>`;
 }
 function batchDocumentHTML(records){
  if(!Array.isArray(records)||!records.length)throw new Error('Selecciona almenys una fitxa.');
  const content=records.map(r=>'<section class="production-record">'+registerHTML(r,plannedPacks(r))+'</section>').join('');
  return documentHTML(records[0]).replace(/<title>[\s\S]*?<\/title>/,'<title>Fitxes de producció · '+records.length+'</title>').replace('</style>','.production-record+.production-record{break-before:page;page-break-before:always}</style>').replace(/<main class="">[\s\S]*?<\/main>/,()=>'<main>'+content+'</main>').replace('Comprova la fitxa abans d’imprimir.',records.length+' fitxes seleccionades. Cada fitxa comença en una pàgina nova.');
 }
 return {unit,convert,parsePack,reference,packs,labelPacks,labelRecord,expiryDate,documentHTML,batchDocumentHTML};
});
