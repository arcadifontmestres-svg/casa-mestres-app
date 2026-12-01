'use strict';
const crypto = require('crypto');
const fail = (message, statusCode = 409) => { throw Object.assign(new Error(message), { statusCode }); };
const isProposal = order => Boolean(order && (order.source === 'PREVISIO_PRODUCTES' || String(order.code || '').startsWith('GS-COMP-PROP-') || order.reviewHistory?.length));
const revision = order => crypto.createHash('sha256').update(JSON.stringify(order)).digest('hex');
const pending = order => ['Pendent autorització Direcció', 'Preparada'].includes(order.status);

const sameScope=(a,b)=>(a.companyId||'company_casa_mestres')===(b.companyId||'company_casa_mestres')&&(a.centreId||'restaurant_casa_mestres')===(b.centreId||'restaurant_casa_mestres');
function purchaseLines(order){
  if(Array.isArray(order.lines))return order.lines.map(x=>({productId:x.productId||'',productName:x.productName||x.product||'',requested:[x.qty,x.unit].filter(v=>v!==undefined&&v!=='').join(' ')})).filter(x=>x.productName);
  if(Array.isArray(order.lineItems))return order.lineItems.map(x=>({productId:x.productId||'',productName:x.product||x.productName||'',requested:String(x.requested??'')})).filter(x=>x.productName);
  return [];
}
function expectedText(order){
  const lines=purchaseLines(order);return lines.length?lines.map(x=>x.productName+' · '+x.requested).join('\n'):typeof order.lines==='string'&&!order.lines.includes('[object Object]')?order.lines.trim():'';
}
function prepareReception(data,order){
  // Preparation is not receipt, dispatch, stock entry, temperature measurement or acceptance.
  const text=expectedText(order);if(!text)return;
  const scope={companyId:order.companyId||'company_casa_mestres',centreId:order.centreId||'restaurant_casa_mestres',scope:'CENTRE'};
  const suffix=String(order.code).replace(/^GS-COMP-/,''),receiptCode='GS-REC-'+suffix,traceCode='GS-TRAC-'+suffix;
  const receipts=data.goodsReceipts??=[];
  let receipt=receipts.find(x=>sameScope(x,scope)&&(x.purchaseId===order.id||x.purchaseCode===order.code));
  if(!receipt){receipt={...scope,id:'receipt_'+crypto.randomUUID(),code:receiptCode,purchaseId:order.id,purchaseCode:order.code,traceabilityCode:traceCode,plannedDate:order.date,date:'',supplier:order.supplier||'',status:'Pendent de recepció',packaging:'Pendent',lines:'',expectedLines:text,lineItems:purchaseLines(order).map(x=>({...x,product:x.productName,received:'',lot:'',expiry:'',temperature:null})),createdAt:new Date().toISOString()};receipts.push(receipt);}
  const traces=data.traceabilityRecords??=[];
  for(const [index,line] of purchaseLines(order).entries())if(!traces.some(x=>sameScope(x,scope)&&x.purchaseCode===order.code&&(line.productId?x.productId===line.productId:x.product===line.productName))){traces.push({...scope,id:'trace_'+crypto.randomUUID(),code:traceCode+'-'+(index+1),purchaseCode:order.code,receiptCode:receipt.code,productId:line.productId,product:line.productName,supplier:order.supplier||'',receivedAt:'',lot:'',status:'Pendent de recepció',notes:'Quantitat prevista: '+line.requested});}
  data.controlNormatiu??={empresa:{},records:{}};data.controlNormatiu.records??={};const controls=data.controlNormatiu.records.recepcio??=[];
  if(!controls.some(x=>sameScope(x,scope)&&x.gs_comp===order.code))controls.push({...scope,id:'appcc_receipt_'+crypto.randomUUID(),purchaseId:order.id,codi_recepcio:receipt.code,gs_comp:order.code,gs_rec:receipt.code,gs_trac:traceCode,proveidor:order.supplier||'',productes:'PREVIST · pendent de comprovar a recepció\n'+text,data:'',hora:'',lot:'',caducitat:'',temperatura:'',estat_envas:'Pendent',conforme:'Pendent',estat:'Pendent de recepció',validacio:'Pendent',responsable:''});
}
function receptionView(data){
  const control=structuredClone(data.controlNormatiu||{empresa:{},records:{}});
  for(const row of control.records?.recepcio||[]){
    if(row.estat!=='Pendent de recepció'||String(row.productes||'').trim())continue;
    const orders=(data.purchaseOrders||[]).filter(o=>sameScope(o,row)&&((row.purchaseId&&o.id===row.purchaseId)||(row.gs_comp&&o.code===row.gs_comp)));
    if(orders.length!==1)continue;
    const text=expectedText(orders[0]);
    if(text)row.productes='PREVIST · pendent de comprovar a recepció\n'+text;
    if(!row.proveidor)row.proveidor=orders[0].supplier||'';
  }
  return control;
}

function findProposal(data, context, id) {
  if (!context.companyId || !context.centreId) fail('Selecciona l’empresa i el centre de treball de la proposta.', 400);
  const centre = (data.restaurants || []).find(x => x.id === context.centreId && x.organizationId === context.companyId);
  if (!centre) fail('Centre de treball no vàlid.', 404);
  const order = (data.purchaseOrders || []).find(x => x.id === id && isProposal(x)
    && (x.companyId || 'company_casa_mestres') === context.companyId
    && (x.centreId || 'restaurant_casa_mestres') === context.centreId);
  if (!order) fail('Proposta no trobada en aquest centre.', 404);
  return order;
}

function recover(data,context,input,access){
  const order=findProposal(data,context,input.id),candidate=input.candidate;
  if(input.revision!==revision(order))fail('La proposta ha canviat. Torna-la a obrir abans de recuperar.');
  if(!pending(order)||order.authorizedAt||order.reviewHistory?.length)fail('Només es pot recuperar una proposta pendent sense revisions.');
  if(typeof order.lines!=='string'||!/^\[object Object\](?:,\[object Object\])*$/.test(order.lines))fail('Aquesta proposta no té el format malmès que es pot recuperar.');
  if(!candidate||candidate.id!==order.id||candidate.code!==order.code||!sameScope(candidate,order))fail('La còpia no correspon a aquesta proposta i centre.',400);
  if(!Array.isArray(candidate.lines)||candidate.lines.length!==order.lines.split(',').length)fail('El nombre de línies de la còpia no coincideix amb la proposta.',400);
  if(candidate.recovery?.previousLines&&candidate.recovery.previousLines!==order.lines)fail('La còpia correspon a una altra versió de les línies.',409);
  const keys=new Set();
  const lines=candidate.lines.map(x=>{
    if(!x||typeof x.productId!=='string'||!x.productId||typeof x.productName!=='string'||!x.productName.trim()||typeof x.unit!=='string'||!x.unit.trim()||typeof x.qty!=='number'||!Number.isFinite(x.qty)||x.qty<=0)fail('La còpia conté una línia incompleta o una quantitat invàlida.',400);
    const key=x.productId+'|'+x.unit;if(keys.has(key))fail('Hi ha productes duplicats a la còpia.',400);keys.add(key);
    const line={productId:x.productId,productName:x.productName,qty:x.qty,unit:x.unit,resolution:'PENDENT_DIRECCIO'};
    for(const key of ['forecastQty','stockQty','alreadyOrderedQty'])if(x[key]!==undefined){if(typeof x[key]!=='number'||!Number.isFinite(x[key])||x[key]<0)fail('La còpia conté quantitats de previsió invàlides.',400);line[key]=x[key];}
    return line;
  });
  const previousLines=order.lines,previousStatus=order.status,now=new Date().toISOString();
  order.lines=lines;order.status='Pendent autorització Direcció';order.updatedAt=now;
  order.recoveryHistory=[...(order.recoveryHistory||[]),{at:now,actor:access.actor,source:String(input.source||'Còpia aportada').slice(0,250),sha256:crypto.createHash('sha256').update(JSON.stringify(candidate)).digest('hex'),previousLines,previousStatus,lineCount:lines.length,method:String(candidate.recovery?.method||'Línies de la còpia aportada').slice(0,2000)}];
  return order;
}

function review(data, context, input, access) {
  if(input.action==='recover')return recover(data,context,input,access);
  if (!['save', 'authorize', 'reject'].includes(input.action)) fail('Acció no vàlida.', 400);
  if (input.action !== 'save' && !access.unlocked) fail('Desbloqueja Direcció per autoritzar o rebutjar la proposta.', 403);
  const order = findProposal(data, context, input.id);
  if (input.revision !== revision(order)) fail('La proposta ha canviat. Tanca-la i torna-la a obrir abans de continuar.');
  if (!pending(order)) fail('Aquesta proposta ja té una decisió registrada i no es pot modificar.');
  if (!Array.isArray(order.lines) || !order.lines.length) fail('La proposta no conserva les línies originals. Cal recuperar-les abans d’autoritzar-la.');
  const fields = input.fields || {};
  if (!Array.isArray(fields.quantities) || fields.quantities.length !== order.lines.length) fail('Falten productes de la proposta.', 400);
  const quantities = fields.quantities.map(value => {
    const q = Number(value);
    if (!Number.isFinite(q) || q <= 0) fail('Totes les quantitats han de ser superiors a zero.', 400);
    return q;
  });
  const lines = order.lines.map((line, i) => {
    if (!line || typeof line !== 'object' || !line.productName || !line.unit) fail('Hi ha una línia incompleta a la proposta.', 400);
    return { ...line, qty: quantities[i] };
  });
  const now = new Date().toISOString(), previousStatus = order.status;
  const status = input.action === 'authorize' ? 'Autoritzada' : input.action === 'reject' ? 'Rebutjada' : 'Pendent autorització Direcció';
  const reason = String(input.reason || '').trim().slice(0, 2000);
  if (input.action === 'reject' && !reason) fail('Indica el motiu del rebuig.', 400);
  Object.assign(order, {
    lines, supplier: String(fields.supplier || '').trim().slice(0, 500),
    responsible: String(fields.responsible || '').trim().slice(0, 200),
    notes: String(fields.notes || '').trim().slice(0, 20000), status, updatedAt: now,
    reviewHistory: [...(order.reviewHistory || []), { at: now, actor: access.actor, action: input.action, previousStatus, status, reason }]
  });
  if (input.action === 'authorize') { order.authorizedAt = now; order.authorizedBy = access.actor; prepareReception(data,order); }
  if (input.action === 'reject') { order.rejectedAt = now; order.rejectedBy = access.actor; order.rejectionReason = reason; }
  return order;
}

// Whole-state saves (including an old browser tab) must not overwrite review decisions or turn arrays into text.
function protectState(current, incoming) {
  const before = current.purchaseOrders || [], after = incoming.purchaseOrders || [];
  for (const saved of before.filter(isProposal)) {
    const matches = after.filter(x => x.id === saved.id);
    if (matches.length !== 1 || revision(matches[0]) !== revision(saved)) fail('Les propostes de compra es revisen des de «Revisar / Autoritzar». Actualitza la pantalla per conservar els darrers canvis.');
  }
  for (const added of after.filter(x => isProposal(x) && !before.some(y => y.id === x.id))) {
    if (added.status !== 'Pendent autorització Direcció' || added.reviewHistory?.length || added.authorizedAt || added.authorizedBy || added.rejectedAt || added.rejectedBy) fail('Una proposta nova ha de quedar pendent de Direcció.', 403);
  }
}
module.exports = { isProposal, revision, findProposal, review, protectState, prepareReception, receptionView, expectedText };
