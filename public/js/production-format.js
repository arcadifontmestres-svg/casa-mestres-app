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
 function documentHTML(r,label=false){
  const packing=r.packQty?packs(r.quantity,r.packQty):null;
  if(label&&!packing)throw new Error('Revisa la producció i indica la quantitat de cada envàs abans d’imprimir etiquetes.');
  const title=label?'Etiquetes de producció':'Fitxa de producció';
  const meta=`<b>Data de producció:</b> ${esc(r.date)} · <b>Lot:</b> ${esc(r.lot)} · <b>Responsable:</b> ${esc(r.responsible)}`;
  const text=label?packing.map((q,i)=>`<section class="label"><h2>${esc(r.item)}</h2><p><b>Lot:</b> ${esc(r.lot)}</p><p><b>Producció:</b> ${esc(r.date)}</p><p><b>Contingut:</b> ${fmt(q)} ${esc(r.unit)}</p><p><b>Conservació:</b> ${esc(r.conservation||'No informada')}</p>${r.life?`<p><b>Vida útil segons fitxa:</b> ${esc(r.life)}</p>`:''}<p>Envàs ${i+1} / ${packing.length}</p></section>`).join(''):
   `<h1>${title}</h1><h2>${esc(r.item)}</h2><p>${meta}</p><p><b>Quantitat a produir:</b> ${fmt(r.quantity)} ${esc(r.unit)} · <b>Rendiment de referència:</b> ${r.recipeYield?fmt(r.recipeYield):"—"} ${esc(r.unit)}</p><table><thead><tr><th>Ingredient</th><th>Quantitat</th></tr></thead><tbody>${(r.ingredients||[]).map(x=>`<tr><td>${esc(x.productName)}</td><td>${x.quantityPending?'Quantitat pendent a la recepta':x.asNeeded?'SCP / segons necessitat':fmt(x.qty)+' '+esc(x.unit)}</td></tr>`).join('')}</tbody></table><h3>Envasat</h3><p>${esc(r.packText||'No informat')}${packing?` · ${packing.length} envasos; contingut habitual ${fmt(r.packQty)} ${esc(r.unit)}`:''}</p><p><b>Conservació:</b> ${esc(r.conservation||'No informada')}</p>${r.life?`<p><b>Vida útil segons fitxa:</b> ${esc(r.life)}</p>`:''}<h3>Elaboració</h3><p class="multiline">${esc(r.process||'No informada')}</p><p class="multiline">${esc(r.notes)}</p>`;
  // Explicit sheets keep each adhesive at its physical size, including a partial last sheet.
  const sheets=label?text.match(/<section class="label">[\s\S]*?<\/section>/g):null;
  const content=label?Array.from({length:Math.ceil(sheets.length/10)},(_,i)=>`<div class="label-sheet">${sheets.slice(i*10,i*10+10).join('')}</div>`).join(''):text;
  const labelCSS=label?`@page{size:A4 portrait;margin:23.5mm 17mm}.label-sheet{display:grid;grid-template-columns:88mm 88mm;grid-template-rows:repeat(5,50mm);gap:0;width:176mm;height:250mm;box-sizing:border-box;break-after:page;page-break-after:always}.label-sheet:last-child{break-after:auto;page-break-after:auto}.label{box-sizing:border-box;width:88mm;height:50mm;padding:3mm 4mm;font-size:9pt;line-height:1.15;overflow-wrap:anywhere;break-inside:avoid;outline:1px dashed #bbb;outline-offset:-1px}.label h2{font-size:11pt;line-height:1.15;margin:0 0 1.5mm}.label p{margin:0 0 .7mm}@media screen{.label-sheet{margin:0 auto 20px;box-shadow:0 0 4px #aaa}}@media print{.label{outline:none}}`:'@page{margin:12mm}';
  return `<!doctype html><html lang="ca"><head><meta charset="utf-8"><title>${title} · ${esc(r.item)}</title><style>body{font:14px Arial,sans-serif;margin:24px;color:#111;background:#fff}table{border-collapse:collapse;width:100%}th,td{border:1px solid #aaa;padding:8px;text-align:left}h2{margin-top:0}.multiline{white-space:pre-wrap}.toolbar{margin-bottom:20px}button{padding:12px 24px;font-size:16px}@media print{.toolbar{display:none}body{margin:0}thead{display:table-header-group}}${labelCSS}</style></head><body><div class="toolbar"><button onclick="window.print()">Imprimir</button><p>${label?packing.length+' etiquetes · '+Math.ceil(packing.length/10)+' fulls A4 · 10 per full (2 × 5) · 88 × 50 mm. Imprimeix a mida real (100%), sense capçaleres ni peus. Graella centrada, sense separació entre etiquetes.':'Comprova la fitxa abans d’imprimir.'}</p></div><main class="${label?'labels':''}">${content}</main></body></html>`;
 }
 return {unit,convert,parsePack,reference,packs,documentHTML};
});
