(() => {
 'use strict';
 const A=window.ArcadiERP, $=id=>document.getElementById(id), e=A.esc;
 const isProposal=r=>Boolean(r&&(r.source==='PREVISIO_PRODUCTES'||String(r.code||'').startsWith('GS-COMP-PROP-')||r.reviewHistory?.length));
 const originalOpen=A.openRecordForm.bind(A), originalRemove=A.removeRecord.bind(A);
 A.openRecordForm=function(def,id=''){
  const record=this.collection(def.collection).find(x=>x.id===id);
  if(def.key==='purchases'&&isProposal(record))return open(id);
  return originalOpen(def,id);
 };
 A.removeRecord=function(def,id){
  if(def.key==='purchases'&&isProposal(this.collection(def.collection).find(x=>x.id===id)))return open(id);
  return originalRemove(def,id);
 };
 async function open(id){
  try{
   const context=JSON.stringify(A.context), result=await A.api('/api/purchase-review?id='+encodeURIComponent(id));
   if(context!==JSON.stringify(A.context))throw Error('El centre ha canviat. Torna a obrir la proposta.');
   const r=result.order, editable=['Pendent autorització Direcció','Preparada'].includes(r.status), valid=Array.isArray(r.lines)&&r.lines.length;
   const suppliers=A.scopedCollection?A.scopedCollection('suppliers'):A.collection('suppliers');
   const rows=valid?r.lines.map((x,i)=>`<tr><td>${e(x.productName)}</td><td><input aria-label="Quantitat ${e(x.productName)}" data-qty="${i}" type="number" step="any" min="0.000001" required value="${e(x.qty)}" ${editable?'':'disabled'} style="width:110px"></td><td>${e(x.unit)}</td></tr>`).join(''):'';
   A.modal('Revisar proposta de compra',`<form id="purchaseReviewForm"><div class="notice"><b>${e(r.code)}</b> · ${e(r.date)}<br>Estat: <b id="purchaseReviewStatus">${e(r.status)}</b><br>Autoritzar registra la decisió de Direcció. No envia la comanda al proveïdor ni modifica l’estoc.</div><p id="purchaseReviewError" class="errBox" role="alert" hidden></p>${valid?`<div class="tableWrap"><table><thead><tr><th>Producte</th><th>Quantitat a comprar</th><th>Unitat</th></tr></thead><tbody>${rows}</tbody></table></div>`:'<div class="errBox">Les línies originals no estan disponibles. Cal recuperar-les abans d’autoritzar aquesta proposta.</div><label>Recuperar línies des d’una còpia JSON<input id="purchaseRecoveryFile" type="file" accept=".json,application/json"></label><p>Només es recuperen els productes i quantitats d’aquesta proposta. Revisa’ls abans d’autoritzar la compra.</p><div id="purchaseRecoveryPreview"></div>'}<div class="grid"><div><label>Proveïdor</label><input id="purchaseSupplier" list="purchaseSupplierList" value="${e(r.supplier||'')}" ${editable?'':'disabled'}><datalist id="purchaseSupplierList">${suppliers.map(s=>`<option value="${e(s.name||s.tradeName||'')}">`).join('')}</datalist></div><div><label>Responsable</label><input id="purchaseResponsible" value="${e(r.responsible||'')}" ${editable?'':'disabled'}></div></div><label>Observacions</label><textarea id="purchaseNotes" ${editable?'':'disabled'}>${e(r.notes||'')}</textarea>${editable&&valid?'<div class="actions"><button class="btn" type="submit">Guardar revisió</button></div><div id="purchaseDirection"></div><label>Motiu del rebuig (només si es rebutja)</label><input id="purchaseRejectReason"><div class="actions"><button class="btn" id="purchaseAuthorize" type="button">Autoritzar compra</button><button class="btn bad" id="purchaseReject" type="button">Rebutjar proposta</button></div>':''}${r.recoveryHistory?.length?'<p class="okBox">Línies recuperades de la còpia. Revisa les quantitats i unitats abans d’autoritzar.</p>':''}${r.reviewHistory?.length?'<h3>Historial de revisió</h3><ul>'+r.reviewHistory.map(h=>'<li>'+e(new Date(h.at).toLocaleString('ca-ES'))+' · '+e(h.actor)+' · '+e(h.status)+(h.reason?' · '+e(h.reason):'')+'</li>').join('')+'</ul>':''}</form>`);
   let revision=result.revision, unlocked=result.unlocked, busy=false;
   if(!valid&&editable){
    const fileInput=$('purchaseRecoveryFile');
    fileInput.onchange=async()=>{
      const preview=$('purchaseRecoveryPreview');preview.textContent='';
      try{
        const file=fileInput.files[0];if(!file)return;if(file.size>20*1024*1024)throw Error('La còpia supera 20 MB.');
        const raw=JSON.parse(await file.text());
        const candidates=Array.isArray(raw.purchaseOrders)?raw.purchaseOrders:raw.purchaseOrder?[raw.purchaseOrder]:[raw];
        const matches=candidates.filter(x=>x.id===r.id&&x.code===r.code&&(x.companyId||'company_casa_mestres')===(r.companyId||'company_casa_mestres')&&(x.centreId||'restaurant_casa_mestres')===(r.centreId||'restaurant_casa_mestres'));
        if(matches.length!==1||!Array.isArray(matches[0].lines)||!matches[0].lines.length)throw Error('La còpia no conté les línies recuperables d’aquesta proposta.');
        const candidate=matches[0];
        preview.innerHTML='<p><b>'+candidate.lines.length+' línies recuperables · '+e(r.code)+'</b></p><div class="tableWrap" style="max-height:300px;overflow:auto"><table><thead><tr><th>Producte</th><th>Quantitat</th><th>Unitat</th></tr></thead><tbody>'+candidate.lines.map(x=>'<tr><td>'+e(x.productName)+'</td><td>'+e(x.qty)+'</td><td>'+e(x.unit)+'</td></tr>').join('')+'</tbody></table></div><button class="btn" type="button" id="purchaseRecover">Recuperar '+candidate.lines.length+' línies</button>';
        $('purchaseRecover').onclick=async()=>{
          if(busy)return;busy=true;const button=$('purchaseRecover');button.disabled=true;
          try{
            if(context!==JSON.stringify(A.context))throw Error('El centre ha canviat. Torna a obrir la proposta.');
            await A.api('/api/purchase-review',{method:'POST',body:JSON.stringify({id,revision,action:'recover',candidate,source:file.name})});
            A.closeModal();await window.ArcadiModules.open('purchases');await open(id);
          }catch(err){error(err.message);button.disabled=false}finally{busy=false}
        };
      }catch(err){error(err.message)}
    };
   }
   const error=message=>{ $('purchaseReviewError').textContent=message; $('purchaseReviewError').hidden=false; };
   function direction(){
    $('purchaseAuthorize').disabled=!unlocked; $('purchaseReject').disabled=!unlocked;
    $('purchaseDirection').innerHTML=unlocked?'<p class="okBox">Direcció desbloquejada. Pots autoritzar o rebutjar.</p>':result.configured?'<div class="notice"><label>Contrasenya de Direcció</label><input id="purchaseDirectionPassword" type="password" autocomplete="current-password"><button class="btn secondary" type="button" id="purchaseUnlock">Desbloquejar Direcció</button></div>':'<div class="notice">Primer cal configurar la contrasenya de Direcció a «Matriu de permisos».</div><button class="btn secondary" id="purchaseSetupDirection" type="button">Configurar accés de Direcció</button>';
    if($('purchaseUnlock'))$('purchaseUnlock').onclick=async()=>{
     const button=$('purchaseUnlock');button.disabled=true;
     try{await A.api('/api/direction/unlock',{method:'POST',body:JSON.stringify({password:$('purchaseDirectionPassword').value})});unlocked=true;direction();$('purchaseReviewError').hidden=true}catch(err){error(err.message);button.disabled=false}
    };
    if($('purchaseSetupDirection'))$('purchaseSetupDirection').onclick=()=>{A.closeModal();window.show('permissions')};
   }
   async function submit(action){
    if(busy)return;
    const form=$('purchaseReviewForm');if(!form.reportValidity())return;
    if(action==='reject'&&!$('purchaseRejectReason').value.trim())return error('Indica el motiu del rebuig.');
    if(action!=='save'&&!confirm(action==='authorize'?'Autoritzar aquesta proposta amb els productes i quantitats que es mostren? No s’enviarà al proveïdor.':'Rebutjar aquesta proposta?'))return;
    busy=true;form.querySelectorAll('button').forEach(b=>b.disabled=true);$('purchaseReviewError').hidden=true;
    try{
     if(context!==JSON.stringify(A.context))throw Error('El centre ha canviat. Tanca la proposta i torna-la a obrir.');
     await A.api('/api/purchase-review',{method:'POST',body:JSON.stringify({id,revision,action,reason:$('purchaseRejectReason').value.trim(),fields:{supplier:$('purchaseSupplier').value,responsible:$('purchaseResponsible').value,notes:$('purchaseNotes').value,quantities:[...form.querySelectorAll('[data-qty]')].map(x=>Number(x.value))}})});
     A.closeModal();await window.ArcadiModules.open('purchases');await open(id);
    }catch(err){error(err.message);form.querySelectorAll('button').forEach(b=>b.disabled=false);try{const access=await A.api('/api/direction/status');unlocked=access.unlocked;direction()}catch{} }
    finally{busy=false}
   }
   $('purchaseReviewForm').onsubmit=event=>{event.preventDefault();if(editable&&valid)submit('save')};
   if(editable&&valid){direction();$('purchaseAuthorize').onclick=()=>submit('authorize');$('purchaseReject').onclick=()=>submit('reject')}
  }catch(err){A.modal('Proposta de compra',`<div class="errBox">${e(err.message)}</div>`)}
 }
 window.PurchaseReview={open,isProposal};
})();
