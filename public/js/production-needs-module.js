(()=>{
'use strict';
const C=()=>window.ArcadiCore,S=()=>C().getData(),e=v=>C().esc(v),n=v=>C().n(v),id=p=>C().uid(p),ctx=()=>C().contextValues(),day=()=>new Date().toISOString().slice(0,10);
const U={g:['m',.001],kg:['m',1],ml:['v',.001],L:['v',1],u:['u',1],unitat:['u',1]};
const cv=(q,a,b)=>U[a]&&U[b]&&U[a][0]===U[b][0]?n(q)*U[a][1]/U[b][1]:n(q);
const product=x=>(S().products||[]).find(p=>p.id===x),base=x=>(S().bases||[]).find(b=>b.id===x);
const money=x=>n(x).toFixed(2).replace('.',',')+' €';
function ingCost(x){const p=product(x.productId);return p?cv(x.qty,x.unit||p.unit,p.unit)*n(p.price):0}
function baseCost(b,seen=new Set()){if(!b||seen.has(b.id))return 0;const next=new Set(seen);next.add(b.id);return(b.ingredients||[]).reduce((s,x)=>s+ingCost(x),0)+(b.baseUses||[]).reduce((s,x)=>{const c=base(x.baseId),y=n(c?.yield);return c&&y?s+baseCost(c,next)*cv(x.qty,x.unit,c.yieldUnit)/y:s},0)}
function cost(r){return(r.ingredients||[]).reduce((s,x)=>s+ingCost(x),0)+(r.baseUses||[]).reduce((s,x)=>{const b=base(x.baseId),y=n(b?.yield);return b&&y?s+baseCost(b)*cv(x.qty,x.unit,b.yieldUnit)/y:s},0)}
const yieldOf=(r,t)=>t==='dish'?(n(r.servings)||1):(n(r.yield)||1),unitOf=(r,t)=>t==='dish'?'racions':window.ProductionFormat.unit(r.yieldUnit||'unitat');
function add(map,x,f,origin){if(x.asNeeded)return;const p=product(x.productId),u=p?.unit||x.unit||'unitat',k=(x.productId||x.name)+'|'+u;if(!map[k])map[k]={productId:x.productId||'',productName:p?.name||x.name||'Producte pendent',qty:0,unit:u,origins:[]};map[k].qty+=cv(n(x.qty)*f,x.unit||u,u);map[k].origins.push(origin)}
function expand(map,b,f,origin,seen=new Set()){if(!b||seen.has(b.id))return;const next=new Set(seen);next.add(b.id);(b.ingredients||[]).forEach(x=>add(map,x,f,origin));(b.baseUses||[]).forEach(x=>{const c=base(x.baseId),y=n(c?.yield);if(c&&y)expand(map,c,f*cv(x.qty,x.unit,c.yieldUnit)/y,origin+' · '+c.name,next)})}
function needs(r,t,q){const map={},f=n(q)/yieldOf(r,t);(r.ingredients||[]).forEach(x=>add(map,x,f,r.name));(r.baseUses||[]).forEach(x=>{const b=base(x.baseId),y=n(b?.yield);if(b&&y)expand(map,b,f*cv(x.qty,x.unit,b.yieldUnit)/y,r.name+' · '+b.name)});return Object.values(map).filter(x=>x.qty>0)}
function unquantified(r,seen=new Set()){
 if(seen.has(r.id))return [];const next=new Set(seen);next.add(r.id);
 const rows=(r.ingredients||[]).filter(x=>x.asNeeded||!(n(x.qty)>0)).map(x=>({productName:product(x.productId)?.name||x.name||'Ingredient pendent',qty:null,unit:x.unit||'',asNeeded:Boolean(x.asNeeded),quantityPending:!x.asNeeded}));
 for(const x of r.baseUses||[]){const b=base(x.baseId);if(b&&n(b.yield)>0&&n(x.qty)>0)rows.push(...unquantified(b,next));else rows.push({productName:'Base: '+(b?.name||x.name||'pendent'),quantityPending:true})}
 return rows;
}
function renderKitchen(){const s=S(),planned=(s.productionRecords||[]).filter(x=>x.status==='Programada').length,pending=(s.productForecasts||[]).filter(x=>x.status==='PREVISIO').length;document.getElementById('view').innerHTML=`<div class="panel"><div class="toolbar"><button class="btn" onclick="openForm('dishes')">Crear plat nou</button><button class="btn" onclick="openForm('bases')">Crear base nova</button><label>Consultar <select onchange="ProductionNeeds.openKitchenSection(this.value)"><option value="">Selecciona...</option><option value="dishes">Plats</option><option value="bases">Bases</option><option value="cost-dishes">Escandalls de plats</option><option value="cost-bases">Escandalls de bases</option><option value="cost-all">Tots els escandalls</option><option value="productions">Produccions i mise en place</option><option value="forecast">Previsió de productes</option></select></label></div></div><div class="notice"><b>Cuina:</b> receptes, elaboració, escandalls, produccions i previsió de productes en un únic circuit.</div><div class="cards"><div class="card" onclick="show('dishes')"><strong>${(s.dishes||[]).length}</strong><b>Plats</b><span>Crear, consultar, editar i valorar</span></div><div class="card" onclick="show('bases')"><strong>${(s.bases||[]).length}</strong><b>Bases de cuina</b><span>Recepta, procés i escandall</span></div><div class="card" onclick="ProductionNeeds.renderCostSheets()"><strong>${(s.dishes||[]).length+(s.bases||[]).length}</strong><b>Escandalls</b><span>Plats, bases o tots</span></div><div class="card" onclick="ProductionNeeds.renderProductions()"><strong>${planned}</strong><b>Produccions i mise en place</b><span>Programació i registres vinculats</span></div><div class="card" onclick="ProductionNeeds.renderForecast()"><strong>${pending}</strong><b>Previsió de productes</b><span>Necessitats acumulades abans de comprar</span></div></div>`}
function renderCostSheets(filter='all'){const a=[];if(filter!=='bases')(S().dishes||[]).forEach(r=>a.push(['dish',r,'Plat',yieldOf(r,'dish')+' racions']));if(filter!=='dishes')(S().bases||[]).forEach(r=>a.push(['base',r,'Base',(r.yield||'—')+' '+(r.yieldUnit||'')]));const rows=a.map(([t,r,k,y])=>`<tr><td><b>${e(r.name)}</b></td><td>${k}</td><td>${e(y)}</td><td>${money(cost(r))}</td><td>${money(cost(r)/yieldOf(r,t))}</td><td><button class="btn small secondary" onclick="openForm('${t==='dish'?'dishes':'bases'}','${e(r.id)}')">Editar</button> <button class="btn small gold" onclick="printSingle('${t==='dish'?'dishes':'bases'}','${e(r.id)}')">Fitxa</button> <button class="btn small" onclick="ProductionNeeds.openProduction('${t}','${e(r.id)}')">Programar</button></td></tr>`).join('');document.getElementById('view').innerHTML=`<div class="panel"><div class="toolbar"><button class="btn secondary" onclick="ProductionNeeds.renderKitchen()">← Cuina</button><label>Consultar <select onchange="ProductionNeeds.renderCostSheets(this.value)"><option value="all">Tots els escandalls</option><option value="dishes" ${filter==='dishes'?'selected':''}>Plats</option><option value="bases" ${filter==='bases'?'selected':''}>Bases</option></select></label></div></div><div class="panel"><div class="tableWrap"><table><thead><tr><th>Elaboració</th><th>Tipus</th><th>Rendiment</th><th>Cost recepta</th><th>Cost unitari</th><th></th></tr></thead><tbody>${rows||'<tr><td colspan="6">No hi ha receptes.</td></tr>'}</tbody></table></div></div>`}
function renderProductions(){const rows=(S().productionRecords||[]).slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).map(r=>`<tr><td>${e(r.date||'')}</td><td><b>${e(r.item||r.itemName||'')}</b></td><td>${e(r.quantity??'Pendent')} ${e(r.quantity==null?'':r.unit||'')}</td><td>${e(r.station||'')}</td><td><span class="badge ${r.status==='Finalitzada'?'ok':'warn'}">${e(r.status||'Programada')}</span></td><td>${e(r.lot||'—')}</td><td><button class="btn small" onclick="ProductionNeeds.openRegister('${e(r.id)}')">Registre</button> <button class="btn small secondary" onclick="ProductionNeeds.printProduction('${e(r.id)}')">Fitxa</button> <button class="btn small gold" onclick="ProductionNeeds.printLabel('${e(r.id)}')">Etiquetes</button> ${r.status==='Programada'?`<button class="btn small secondary" onclick="ProductionNeeds.reviewProduction('${e(r.id)}')">Revisar producció</button>`:''}</td></tr>`).join('');document.getElementById('view').innerHTML=`<div class="panel"><div class="toolbar"><button class="btn secondary" onclick="ProductionNeeds.renderKitchen()">← Cuina</button><button class="btn" onclick="ProductionNeeds.openProduction()">Programar producció</button><button class="btn secondary" onclick="ProductionNeeds.renderForecast()">Previsió de productes</button></div></div><div class="notice"><b>Una sola entrada:</b> genera fitxa escalada, previsió de productes, registre APPCC, lot, etiqueta i traçabilitat.</div><div class="panel"><div class="tableWrap"><table><thead><tr><th>Data</th><th>Producció</th><th>Quantitat</th><th>Partida</th><th>Estat</th><th>Lot</th><th></th></tr></thead><tbody>${rows||'<tr><td colspan="7">Encara no hi ha produccions programades.</td></tr>'}</tbody></table></div></div>`}
function openProduction(type='',rid='',productionId=''){
 if(!ctx().centreId)return alert('Selecciona un centre de treball al selector superior per programar una producció.');
 const s=S(),existing=(s.productionRecords||[]).find(x=>x.id===productionId);
 if(productionId&&(!existing||existing.status!=='Programada'))return alert('Només es poden recalcular produccions programades.');
 if(existing){type=existing.recipeType;rid=existing.itemId}
 const opts=[...(s.dishes||[]).filter(r=>r.active!==false).map(r=>['dish',r]),...(s.bases||[]).filter(r=>r.active!==false).map(r=>['base',r])].sort((a,b)=>String(a[1].code||a[1].name).localeCompare(String(b[1].code||b[1].name),'ca',{numeric:true})),selected=type&&rid?type+':'+rid:'';
 C().openModal(existing?'Revisar producció':'Programar producció',`<form id="productionForm"><p id="prod_error" class="errBox" role="alert" hidden></p>${existing?'<div class="notice">Es recalcularan els ingredients i les necessitats pendents amb la recepta actual. Es conserva el mateix lot. Les necessitats ja consolidades no es poden recalcular.</div>':''}<div class="grid"><div><label for="prod_search">Buscar recepta per codi o nom</label><input id="prod_search" type="search" placeholder="Ex.: BA001 o Fons de rostit" ${existing?'disabled':''}><label for="prod_recipe">Seleccionar plat o base del receptari</label><select id="prod_recipe" required ${existing?'disabled':''}><option value="">Selecciona...</option>${opts.map(([t,r])=>`<option value="${t}:${e(r.id)}" ${selected===t+':'+r.id?'selected':''}>${t==='dish'?'Plat':'Base'} · ${e(r.code||'')} ${e(r.name)}</option>`).join('')}</select></div><div><label for="prod_scale">Quantitat de recepta</label><select id="prod_scale"><option value="1">×1 · Recepta completa</option><option value="2">×2 · Doble</option><option value="3">×3 · Triple</option><option value="custom">Quantitat concreta</option></select><label id="prod_qty_label">Quantitat a produir</label><input id="prod_qty" type="number" min="0" step="any" value="${e(existing?.quantity??'')}"></div><div><label>Data</label><input id="prod_date" type="date" value="${e(existing?.date||day())}" required></div><div><label>Responsable</label><input id="prod_by" value="${e(existing?.responsible||'')}"></div><input id="prod_yield" type="hidden"><input id="prod_pack" type="hidden"></div><div id="prod_info" class="okBox">Selecciona una recepta del desplegable. Els ingredients i l’envasat es carreguen de la fitxa.</div><p id="prod_pack_info"></p><div id="prod_ingredients"></div><button id="prod_edit_recipe" class="btn secondary" type="button" hidden>Completar / editar la fitxa original</button><div><label>Servei, grup o motiu</label><textarea id="prod_notes">${e(existing?.notes||'')}</textarea></div><div class="actions"><button class="btn" type="submit">${existing?'Guardar i recalcular':'Programar i generar dependències'}</button><button class="btn secondary" type="button" onclick="closeModal()">Cancel·lar</button></div></form>`);
 const getRecipe=()=>{const [t,x]=document.getElementById('prod_recipe').value.split(':');return [t,(s[t==='dish'?'dishes':'bases']||[]).find(y=>y.id===x)]};
 const packingInfo=()=>{const [t,r]=getRecipe(),q=n(document.getElementById('prod_qty').value),p=n(document.getElementById('prod_pack').value),out=document.getElementById('prod_pack_info');out.textContent='';if(!r||!q||!p)return;try{const packs=window.ProductionFormat.packs(q,p);out.textContent=packs.length+' etiquetes · '+p+' '+unitOf(r,t)+' per envàs'+(packs.at(-1)!==p?' · últim envàs: '+packs.at(-1)+' '+unitOf(r,t):'')}catch(error){out.textContent=error.message}};
 const info=()=>{
  const[t,r]=getRecipe();if(!r){document.getElementById('prod_info').textContent='Selecciona una recepta del desplegable.';document.getElementById('prod_yield').value='';document.getElementById('prod_qty').value='';document.getElementById('prod_pack').value='';document.getElementById('prod_pack_info').textContent='';document.getElementById('prod_ingredients').innerHTML='';document.getElementById('prod_edit_recipe').hidden=true;return;}
  const u=unitOf(r,t),ref=window.ProductionFormat.reference(r,t);
  document.getElementById('prod_qty_label').textContent='Quantitat prevista (opcional · '+u+')';


  document.getElementById('prod_yield').value=ref??'';
  document.getElementById('prod_pack').value=window.ProductionFormat.parsePack(r.packText,u)??'';
  document.getElementById('prod_scale').value=existing?'custom':'1';document.getElementById('prod_qty').value=existing?.quantity??ref??'';document.getElementById('prod_edit_recipe').hidden=false;
  document.getElementById('prod_info').innerHTML=`Recepta: <b>${e(r.name)}</b> · Unitat: ${e(u)}<br>${ref?'Rendiment de la fitxa: '+e(ref)+' '+e(u):'Rendiment de referència pendent; pots programar igualment.'}${r.yieldMin||r.yieldMax?'<br>Rang de la fitxa: '+e(r.yieldMin||'—')+'–'+e(r.yieldMax||'—')+' '+e(u):''}<br>Envasat de la fitxa: ${e(r.packText||'No informat')}`;
  preview();
 };
 const preview=()=>{
  packingInfo();const[t,r]=getRecipe(),q=n(document.getElementById('prod_qty').value),ref=n(document.getElementById('prod_yield').value),out=document.getElementById('prod_ingredients');
  if(!r||!q||!ref){out.innerHTML='';return}
  const lines=needs({...r,[t==='dish'?'servings':'yield']:ref},t,q);
  out.innerHTML='<h3>Ingredients calculats de la recepta</h3>'+(lines.length?'<ul>'+lines.map(x=>'<li>'+e(x.productName)+' · '+e(Number(x.qty.toFixed(4)))+' '+e(x.unit)+'</li>').join('')+'</ul>':'<p>Ingredients o quantitats pendents. Pots continuar sense previsió calculada.</p>');
 };
 document.getElementById('prod_search').oninput=()=>{
  const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),query=normalize(document.getElementById('prod_search').value),select=document.getElementById('prod_recipe'),current=select.value;
  const matches=opts.filter(([t,r])=>normalize((r.code||'')+' '+r.name+' '+(t==='dish'?'plat':'base')).includes(query));
  select.innerHTML='<option value="">'+(matches.length?'Selecciona...':'Cap recepta coincideix')+'</option>'+matches.map(([t,r])=>'<option value="'+t+':'+e(r.id)+'">'+(t==='dish'?'Plat':'Base')+' · '+e(r.code||'')+' '+e(r.name)+'</option>').join('');
  if(matches.some(([t,r])=>t+':'+r.id===current))select.value=current;
  info();
 };
 document.getElementById('prod_recipe').onchange=info;
 document.getElementById('prod_scale').onchange=()=>{const scale=document.getElementById('prod_scale').value,ref=n(document.getElementById('prod_yield').value);if(scale!=='custom')document.getElementById('prod_qty').value=ref?Number((ref*Number(scale)).toFixed(6)):'';preview()};
 document.getElementById('prod_qty').oninput=()=>{document.getElementById('prod_scale').value='custom';preview()};
 document.getElementById('prod_edit_recipe').onclick=()=>{const[t,r]=getRecipe();if(r){C().closeModal();window.openForm(t==='dish'?'dishes':'bases',r.id)}};
 info();
 const form=document.getElementById('productionForm'),openedContext=JSON.stringify(ctx()),submissionId=productionId||id('production'),revisionId=id('revision');let submitting=false;
 form.onsubmit=async ev=>{
  ev.preventDefault();if(submitting)return;
  const error=document.getElementById('prod_error');error.hidden=true;
  const[t,r]=getRecipe();if(!r)return;
  submitting=true;const button=form.querySelector('[type="submit"]');button.disabled=true;
  try{
   if(openedContext!==JSON.stringify(ctx()))throw new Error('El centre ha canviat. Tanca el formulari i torna a programar la producció.');
   await createProduction(r,t,n(document.getElementById('prod_qty').value),document.getElementById('prod_date').value,document.getElementById('prod_by').value.trim(),document.getElementById('prod_notes').value.trim(),submissionId,{reference:n(document.getElementById('prod_yield').value),packQty:n(document.getElementById('prod_pack').value),edit:Boolean(existing),revisionId,unit:unitOf(r,t)});
   C().closeModal();window.ProductionNeeds.renderProductions();
  }catch(err){error.textContent='No s’ha pogut programar: '+err.message;error.hidden=false}
  finally{submitting=false;button.disabled=false}
 };
}
async function createProduction(r,t,q,date,who,notes,pid,options){
 if(!Number.isFinite(q)||q<0)throw new Error('La quantitat, si s’indica, no pot ser negativa.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new Error('Indica la data de producció.');
 if(options.packQty<0)throw new Error('Revisa la quantitat per envàs.');
 // L’envasat és orientatiu; no condiciona la creació del lot.
 return C().transaction(()=>{
  const s=S(),existing=(s.productionRecords||[]).find(x=>x.id===pid);
  if(existing&&(!options.edit||existing.revisionId===options.revisionId))return;
  if(options.edit&&(!existing||existing.status!=='Programada'))throw new Error('La producció ja no està programada.');
  if(options.edit&&(s.productForecasts||[]).some(x=>x.originId===pid&&x.status!=='PREVISIO'))throw new Error('Les necessitats d’aquesta producció ja estan consolidades. No es poden substituir.');
  r=(s[t==='dish'?'dishes':'bases']||[]).find(x=>x.id===r.id);
  if(!r)throw new Error('La recepta ja no està disponible en aquest centre.');
  if((window.ProductionFormat.reference(r,t)||0)!==options.reference)throw new Error('La fitxa ha canviat. Torna a obrir el formulari.');
  if((window.ProductionFormat.parsePack(r.packText,unitOf(r,t))||0)!==options.packQty)throw new Error('L’envasat de la fitxa ha canviat. Torna a seleccionar la recepta.');
  if(unitOf(r,t)!==options.unit)throw new Error('La unitat de la recepta ha canviat. Torna a obrir el formulari.');
  const source={...r,[t==='dish'?'servings':'yield']:options.reference};
  const lines=options.reference>0&&q>0?needs(source,t,q).map(x=>({...x,qty:Number(x.qty.toFixed(4))})):[];
  const c=ctx(),now=new Date().toISOString(),lot=existing?.lot||'PROD-'+date.replaceAll('-','')+'-'+pid.slice(-5).toUpperCase();
  const rec={id:pid,companyId:c.companyId,centreId:c.centreId,scope:'CENTRE',date,item:r.name,itemId:r.id,recipeType:t,quantity:q>0?q:null,unit:unitOf(r,t),recipeYield:options.reference||null,packQty:options.packQty||null,packText:r.packText||'',conservation:r.conservation||'',life:r.life||'',process:r.process||'',station:r.station||'',status:'Programada',responsible:who||'Cuina',notes,lot,labelStatus:'Pendent d’imprimir',ingredients:options.reference>0&&q>0?[...lines,...unquantified(r)]:[...(r.ingredients||[]).map(x=>({productName:product(x.productId)?.name||x.name||'Ingredient pendent',unit:x.unit||'',qty:null,quantityPending:!x.asNeeded,asNeeded:Boolean(x.asNeeded)})),...(r.baseUses||[]).map(x=>({productName:'Base: '+(base(x.baseId)?.name||x.name||'pendent'),quantityPending:true}))],createdAt:existing?.createdAt||now,updatedAt:now,revisionId:options.revisionId};
  if(existing?.execution)throw new Error('Ja hi ha dades reals registrades. Conserva aquest lot i programa una altra producció si cal.');
  rec.recipeCode=r.code||'';rec.companyName=(s.organizations||[]).find(x=>x.id===c.companyId)?.name||'';rec.centreName=(s.restaurants||[]).find(x=>x.id===c.centreId)?.name||'';
  if(existing){const previous=JSON.parse(JSON.stringify(existing));delete previous.revisions;rec.revisions=[...(existing.revisions||[]),{at:now,previous}];Object.assign(existing,rec)}else(s.productionRecords??=[]).push(rec);
  s.productForecasts=(s.productForecasts||[]).filter(x=>x.originId!==pid);
  lines.forEach(x=>s.productForecasts.push({id:id('forecast'),companyId:c.companyId,centreId:c.centreId,scope:'CENTRE',date,productId:x.productId,productName:x.productName,qty:x.qty,unit:x.unit,originType:'PRODUCCIO',originId:pid,origin:'Producció: '+r.name,status:'PREVISIO',createdAt:now}));
  s.controlNormatiu=s.controlNormatiu||{empresa:{},records:{}};s.controlNormatiu.records=s.controlNormatiu.records||{};
  const appcc=s.controlNormatiu.records.produccio??=[],oldControl=appcc.find(x=>x.productionId===pid);
  const control={id:oldControl?.id||id('appcc_prod'),companyId:c.companyId,centreId:c.centreId,data:date,produccio:r.name,quantitat:q>0?q+' '+unitOf(r,t):'Pendent',responsable:rec.responsible,lot,estat:'Programada',productionId:pid,observacions:notes,createdAt:oldControl?.createdAt||now};
  if(oldControl)Object.assign(oldControl,control);else appcc.push(control);
  const traces=s.traceabilityRecords??=[],oldTrace=traces.find(x=>x.productionId===pid);
  const trace={id:oldTrace?.id||id('trace'),companyId:c.companyId,centreId:c.centreId,scope:'CENTRE',code:'GS-TRAC-'+lot,product:r.name,lot,receivedAt:date,status:'Producció programada',usedIn:notes||'Pendent',productionId:pid,notes:'Generat automàticament des de producció.',createdAt:oldTrace?.createdAt||now};
  if(oldTrace)Object.assign(oldTrace,trace);else traces.push(trace);
 });
}

function groups(){const g={};(S().productForecasts||[]).filter(x=>x.status==='PREVISIO').forEach(x=>{const k=(x.productId||x.productName)+'|'+x.unit;if(!g[k])g[k]={...x,ids:[],qty:0,origins:[]};g[k].ids.push(x.id);g[k].qty+=n(x.qty);g[k].origins.push(x.origin||x.originType)});return Object.values(g)}
const openOrders=()=> (S().purchaseOrders||[]).filter(o=>o&&!['Cancel·lada','Rebutjada','Tancada'].includes(o.status));
function manualOrderNotice(){const count=openOrders().filter(o=>o.lines&&!Array.isArray(o.lines)&&String(o.lines).trim()).length;return count?`${count} comandes en text pendents de revisar. Les seves quantitats no es resten de «Ja demanat». Revisa-les a Compres abans d’autoritzar una nova compra.`:''}
function ordered(pid,u){return openOrders().reduce((sum,o)=>sum+(Array.isArray(o.lines)?o.lines:[]).filter(x=>x&&pid&&x.productId===pid).reduce((a,x)=>a+cv(x.qty,x.unit||u,u),0),0)}
function renderForecast(){const manualNotice=manualOrderNotice();const rows=groups().map(x=>{const p=product(x.productId),stock=cv(n(p?.stock),p?.unit||x.unit,x.unit),ord=ordered(x.productId,x.unit),net=Math.max(0,x.qty-stock-ord);return`<tr><td><b>${e(x.productName)}</b></td><td>${x.qty.toFixed(3)} ${e(x.unit)}</td><td>${stock.toFixed(3)}</td><td>${ord.toFixed(3)}</td><td><b>${net.toFixed(3)} ${e(x.unit)}</b></td><td>${e([...new Set(x.origins)].join(' · '))}</td></tr>`}).join('');document.getElementById('view').innerHTML=`<div class="panel"><div class="toolbar"><button class="btn secondary" onclick="ProductionNeeds.renderKitchen()">← Cuina</button><button class="btn secondary" onclick="ProductionNeeds.renderProductions()">Produccions</button><button class="btn" onclick="ProductionNeeds.openProduction()">＋ Crear necessitat des d’una recepta</button><button class="btn" onclick="ProductionNeeds.closeForecast()">Tancar previsió / Generar proposta de compra</button></div></div><div class="notice"><b>Previsió, no compra:</b> acumula necessitats i, en tancar-la, resta estoc i quantitats ja demanades. La proposta queda pendent de Direcció.</div>${manualNotice?'<div class="notice" role="status">'+e(manualNotice)+'</div>':''}<div class="panel"><div class="tableWrap"><table><thead><tr><th>Producte</th><th>Previst</th><th>Estoc</th><th>Ja demanat</th><th>Necessitat neta</th><th>Origen</th></tr></thead><tbody>${rows||'<tr><td colspan="6">No hi ha necessitats pendents.</td></tr>'}</tbody></table></div></div>`}
let consolidating=false;
async function closeForecast(){
 if(consolidating)return;
 if(!ctx().centreId)return alert('Selecciona un centre de treball al selector superior per consolidar les necessitats.');
 if(!groups().length)return alert('No hi ha cap previsió pendent.');
 if(!confirm('Consolidar la previsió i generar una proposta pendent de Direcció?'+(manualOrderNotice()?'\n\n'+manualOrderNotice():'')))return;
 consolidating=true;let code='',covered=false;
 try{
  await C().transaction(()=>{
   const gs=groups();if(!gs.length)throw new Error('Aquestes necessitats ja s’han consolidat. Actualitza la llista.');
   const s=S(),c=ctx(),now=new Date().toISOString(),lines=[];
   gs.forEach(x=>{const p=product(x.productId),st=cv(n(p?.stock),p?.unit||x.unit,x.unit),ord=ordered(x.productId,x.unit),net=Math.max(0,x.qty-st-ord);if(net>0)lines.push({productId:x.productId,productName:x.productName,qty:Number(net.toFixed(4)),unit:x.unit,forecastQty:Number(x.qty.toFixed(4)),stockQty:Number(st.toFixed(4)),alreadyOrderedQty:Number(ord.toFixed(4)),resolution:'PENDENT_DIRECCIO'})});
   covered=!lines.length;
   if(lines.length){
    code='GS-COMP-PROP-'+Date.now().toString(36).toUpperCase();
    (s.purchaseOrders??=[]).push({id:id('purchase'),companyId:c.companyId,centreId:c.centreId,scope:'CENTRE',code,date:day(),status:'Pendent autorització Direcció',source:'PREVISIO_PRODUCTES',lines,notes:'Direcció ha de decidir compra a proveïdor o traspàs entre centres.'+(manualOrderNotice()?' '+manualOrderNotice():''),createdAt:now,updatedAt:now});
   }
   const ids=new Set(gs.flatMap(x=>x.ids));
   (s.productForecasts||[]).forEach(x=>{if(ids.has(x.id)){x.status='CONSOLIDADA';if(code)x.purchaseCode=code;x.consolidatedAt=now}});
  });
  window.ProductionNeeds.renderForecast();
  alert(covered?'Necessitats cobertes amb l’estoc i les quantitats ja demanades. No s’ha creat cap proposta de compra.':'Proposta '+code+' creada. No s’ha confirmat cap compra ni modificat l’estoc.');
 }catch(error){alert('No s’ha pogut consolidar: '+error.message)}
 finally{consolidating=false}
}

async function printDoc(r,label=false){
 const w=window.open('','_blank');
 if(!w)return alert('El navegador ha bloquejat la vista prèvia. Permet les finestres emergents per a aquesta aplicació.');
 try{
  if(label){
   const context=JSON.stringify(ctx());
   await C().refresh();
   if(context!==JSON.stringify(ctx()))throw Error('El centre ha canviat. Torna a obrir les etiquetes.');
   const current=find(r.id);
   if(!current)throw Error('La producció ja no està disponible.');
   r=window.ProductionFormat.labelRecord(current,S());
   const actual=Boolean(r.execution?.date)||['Realitzada','Completada','Finalitzada'].includes(r.status);
   const date=r.execution?.date||(actual?null:r.date);
   if(date&&!window.ProductionFormat.expiryDate(date,r.life)){
    const value=window.prompt('Vida útil del lot '+(r.lot||'')+' (ex. 3 mesos o 90 dies). Deixa-ho buit si encara no està definida.',r.life||'');
    if(value===null){w.close();return;}
    if(value.trim()&&!window.ProductionFormat.expiryDate(date,value)){w.close();return alert('Vida útil no reconeguda. Escriu, per exemple, 3 mesos o 90 dies.');}
    r={...r,life:value.trim()};
   }
  }
  const html=window.ProductionFormat.documentHTML(r,label);
  w.document.open();w.document.write(html);w.document.close();
 }catch(error){w.close();alert(error.message)}
}
function printSelectedProductions(ids){
 try{
  const records=[...new Set(ids)].map(id=>find(id));
  if(!records.length||records.some(r=>!r))throw Error('La selecció ha canviat. Torna a seleccionar les produccions.');
  const html=window.ProductionFormat.batchDocumentHTML(records),w=window.open('','_blank');
  if(!w)throw Error('El navegador ha bloquejat la vista prèvia. Permet les finestres emergents per a aquesta aplicació.');
  w.document.open();w.document.write(html);w.document.close();
 }catch(error){alert(error.message)}
}
async function reviewProduction(pid){try{await C().refresh();openProduction('','',pid)}catch(error){alert(error.message)}}

async function openRegister(pid){
 try{
  await C().refresh();const r=find(pid);if(!r)throw Error('Producció no trobada en aquest centre.');
  const revision=JSON.stringify(r),context=JSON.stringify(ctx()),a=r.execution||{};
  const field=(key,label,type='text')=>`<div><label for="actual_${key}">${label}</label><input id="actual_${key}" type="${type}" ${type==='number'?'min="0" step="any"':''} value="${e(a[key]??'')}"></div>`;
  C().openModal('Registre de producció · '+r.item,`<p><b>${e(r.item)}</b> · ${e(r.lot)} · ${e(r.quantity)} ${e(r.unit)} previstos · ${e(r.status)}</p><p>Fitxa i etiquetes preparades en programar el lot. Completa aquí les dades reals; les quantitats previstes es conserven.</p><div class="actions"><button class="btn" id="registerPrint">Imprimir fitxa</button><button class="btn secondary" id="registerLabels">Etiquetes</button></div><form id="productionRegisterForm"><p id="registerError" class="errBox" hidden></p><div class="tableWrap"><table><thead><tr><th>Ingredient</th><th>Q. prevista</th><th>Q. real (mateixa unitat)</th><th>Lot MP / observacions</th></tr></thead><tbody>${(r.ingredients||[]).map((x,i)=>`<tr><td>${e(x.productName)}</td><td>${x.asNeeded?'SCP':x.quantityPending?'Pendent':e(x.qty)+' '+e(x.unit)}</td><td><input aria-label="Quantitat real ${e(x.productName)}" data-actual-qty="${i}" type="number" min="0" step="any" value="${e(a.ingredients?.[i]?.actualQty??'')}"></td><td><input aria-label="Lot ${e(x.productName)}" data-actual-lot="${i}" value="${e(a.ingredients?.[i]?.lot||'')}"></td></tr>`).join('')}</tbody></table></div><div class="grid">${field('date','Data real','date')}${field('start','Hora inici','time')}${field('end','Hora final','time')}${field('actualYield','Rendiment real ('+e(r.unit)+')','number')}${field('packCount','Envasos reals','number')}${field('waste','Merma real ('+e(r.unit)+')','number')}${field('incident','Incidència / causa')}${field('action','Acció aplicada')}${field('notes','Observacions')}${field('verifiedBy','Verificat per')}${field('verifiedDate','Data de verificació','date')}</div><p>Desa les dades abans d’imprimir. Guardar no dona la producció per acabada ni valida la recepció de mercaderies.</p><button class="btn" type="submit">Guardar registre</button></form>`);
  document.getElementById('registerPrint').onclick=()=>printDoc(r);document.getElementById('registerLabels').onclick=()=>printDoc(r,true);
  const form=document.getElementById('productionRegisterForm');let busy=false;
  form.onsubmit=async ev=>{
   ev.preventDefault();if(busy)return;busy=true;const button=form.querySelector('[type="submit"]');button.disabled=true;
   try{
    const execution={};for(const key of ['date','start','end','actualYield','packCount','waste','incident','action','notes','verifiedBy','verifiedDate'])execution[key]=document.getElementById('actual_'+key).value.trim();
    execution.ingredients=(r.ingredients||[]).map((x,i)=>({productId:x.productId||'',productName:x.productName,actualQty:form.querySelector('[data-actual-qty="'+i+'"]').value,lot:form.querySelector('[data-actual-lot="'+i+'"]').value.trim()}));
    await C().transaction(()=>{if(context!==JSON.stringify(ctx()))throw Error('El centre ha canviat. Torna a obrir el registre.');const current=find(pid);if(!current||JSON.stringify(current)!==revision)throw Error('El registre ha canviat. Tanca’l i torna’l a obrir.');current.executionHistory=[...(current.executionHistory||[]),{at:new Date().toISOString(),previous:current.execution||null}];current.execution=execution;current.updatedAt=new Date().toISOString();});
    await openRegister(pid);
   }catch(error){const box=document.getElementById('registerError');box.textContent=error.message;box.hidden=false;button.disabled=false}finally{busy=false}
  };
 }catch(error){alert(error.message)}
}

const find=x=>(S().productionRecords||[]).find(r=>r.id===x);
function openKitchenSection(value){
  if(value==='dishes'||value==='bases') return window.show(value);
  if(value==='cost-dishes') return renderCostSheets('dishes');
  if(value==='cost-bases') return renderCostSheets('bases');
  if(value==='cost-all') return renderCostSheets('all');
  if(value==='productions') return renderProductions();
  if(value==='forecast') return renderForecast();
}
window.ProductionNeeds={printSelectedProductions,openRegister,reviewProduction,openKitchenSection,renderKitchen,renderCostSheets,renderProductions,openProduction,renderForecast,closeForecast,printProduction:x=>{const r=find(x);if(r)printDoc(r)},printLabel:x=>{const r=find(x);if(r)printDoc(r,true)}};
})();

