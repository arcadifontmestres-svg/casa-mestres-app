(function(){
 'use strict';
 const origin='https://grup-trafec-tpv-h9mr.onrender.com',casaOrigin='https://casa-mestres-restaurant-app.onrender.com';
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function render(){
  document.getElementById('view').innerHTML=`<div class="panel"><h3>TPV Grup Tràfec · Sarriera</h3><p>Accés al TPV del restaurant i a la seva biblioteca de menús. S’obren en una altra pestanya amb el teu usuari del TPV.</p><div class="actions"><a class="btn" target="_blank" rel="noopener" href="${origin}/">Obrir Sala / TPV Tràfec</a><a class="btn gold" target="_blank" rel="noopener" href="${origin}/daily-menu.html">Menús diaris</a><a class="btn secondary" target="_blank" rel="noopener" href="${origin}/back.html#botons">Productes i botons del TPV</a></div></div><div class="panel"><h3>Plats i productes des de Casa Mestres</h3><p>Continua creant les fitxes, bases i escandalls a Cuina i Magatzem. A la llista, marca els articles i prem «Publicar seleccionats al TPV». Revisa els canvis al TPV abans de confirmar-los.</p><p>Els menús diaris utilitzen la biblioteca i els codis del TPV Tràfec. Les cartes i documents comercials continuen disponibles a Casa Mestres.</p><div class="actions"><button class="btn secondary" onclick="show('products')">Productes / Magatzem</button><button class="btn secondary" onclick="show('kitchen')">Plats i escandalls</button><button class="btn secondary" onclick="show('saleItems')">Begudes / articles de venda</button></div></div>`;
 }
 function build(data,context,records){
  const kinds={products:'product',dishes:'dish',saleItems:'sale'};
  if(records.some(r=>!kinds[r.type]))throw Error('Selecciona productes, plats o articles de venda. Les bases continuen a les fitxes de cuina i els menús diaris es preparen a la biblioteca del TPV.');
  const items=records.map(record=>{
   const row=(data[record.type]||[]).find(x=>x.id===record.id&&window.PublishedCatalog.inContext(x,context));
   if(!row||row.active===false)throw Error('Un article seleccionat ha canviat o ja no està disponible. Recarrega la llista.');
   const price=window.PublishedCatalog.priceOf(row,record.type);
   if(price==null)throw Error('Indica el preu de venda a la fitxa de '+row.name+'. El preu de compra no és el PVP.');
   return {id:row.id,type:kinds[record.type],name:row.name,code:String(row.code||''),family:String(row.family||row.cat||row.category||'Sense família'),price};
  });
  return {kind:'arcadi-publication',version:1,source:{companyId:context.companyId,centreId:context.centreId||'',name:(data.organizations||[]).find(c=>c.id===context.companyId)?.name||context.companyId},items};
 }
 async function publish(){
  const selection=window.ArcadiTableSelection?.snapshot();
  if(!selection?.selected){alert('Marca amb les caselles els articles que vols publicar al TPV.');return;}
  if(location.origin!==casaOrigin){alert('Per publicar directament, obre Casa Mestres a '+casaOrigin+'. Pots continuar utilitzant la còpia JSON des d’aquesta instal·lació.');return;}
  const context=window.ArcadiCore.contextValues(),records=selection.records;
  // Open from the user gesture. The content is sent only to the exact TPV window/origin.
  const nonce=crypto.randomUUID(),popup=window.open(origin+'/arcadi.html#'+nonce,'_blank');
  if(!popup){alert('Permet obrir la pestanya del TPV per revisar els articles.');return;}
  let payload,timer;
  const cleanup=()=>{window.removeEventListener('message',receive);clearTimeout(timer);};
  function receive(event){
   if(event.origin!==origin||event.source!==popup||event.data?.nonce!==nonce)return;
   if(event.data.kind==='arcadi-received'){cleanup();return;}
   if(event.data.kind==='arcadi-ready'&&payload)popup.postMessage({kind:'arcadi-packet',nonce,packet:payload},origin);
  }
  window.addEventListener('message',receive);timer=setTimeout(cleanup,10*60*1000);
  try{
   const data=await window.ArcadiCore.refresh();
   if(JSON.stringify(context)!==JSON.stringify(window.ArcadiCore.contextValues()))throw Error('Ha canviat l’empresa o centre. Torna a seleccionar els articles.');
   payload=build(data,context,records);
  }catch(error){cleanup();popup.close();alert(error.message);}
 }
 window.TrafecLink={render,publish,build,origin};
})();
