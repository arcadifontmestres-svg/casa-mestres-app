const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const root=path.resolve(__dirname,'..');
exports.start=async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'casa-purchase-review-'));
 const companyId='company_casa_mestres',centreId='review_centre';
 const proposal=id=>({id,companyId,centreId,scope:'CENTRE',code:'GS-COMP-PROP-'+id,date:'2026-12-01',status:'Pendent autorització Direcció',source:'PREVISIO_PRODUCTES',lines:[{productId:'fish',productName:'Peix de prova',qty:2,unit:'kg',forecastQty:3,stockQty:1,alreadyOrderedQty:0,resolution:'PENDENT_DIRECCIO'}],notes:'Prova local',updatedAt:'2026-12-01T10:00:00Z'});
 const state=JSON.parse(fs.readFileSync(path.join(root,'data.json'),'utf8'));
 Object.assign(state,{organizations:[{id:companyId,name:'Empresa de prova'}],restaurants:[{id:centreId,organizationId:companyId,name:'Centre de prova'},{id:'other',organizationId:companyId,name:'Altre centre'}],purchaseOrders:[proposal('one'),proposal('two'),{...proposal('broken'),status:'Preparada',lines:'[object Object]',supplier:'Conservar proveïdor'}],productForecasts:[{id:'forecast',companyId,centreId,scope:'CENTRE',status:'CONSOLIDADA',productId:'fish',qty:3}],suppliers:[{id:'supplier',companyId,scope:'COMPANY',name:'Proveïdor de prova'}],systemSecurity:{}});
 fs.writeFileSync(path.join(dir,'data.json'),JSON.stringify(state));
 Object.assign(process.env,{DATA_DIR:dir,PORT:'0',HOST:'127.0.0.1',NO_OPEN:'1',ADMIN_USER:'review-test',ADMIN_PASSWORD:'test-only-password',ARCADI_DESKTOP:'0'});
 const mod=require('../server.js');if(!mod.server.listening)await new Promise(resolve=>mod.server.once('listening',resolve));
 const base='http://127.0.0.1:'+mod.server.address().port;
 const headers={Authorization:'Basic '+Buffer.from('review-test:test-only-password').toString('base64'),'Content-Type':'application/json','X-Arcadi-Company-Id':companyId,'X-Arcadi-Centre-Id':centreId};
 async function request(url,options={}){const res=await fetch(base+url,{...options,headers:{...headers,...options.headers}});return {status:res.status,data:await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0]}}
 return {base,headers,request,companyId,centreId,recoveryCandidate:proposal('broken'),async stop(){mod.server.closeAllConnections();await new Promise(resolve=>mod.server.close(resolve));if(!dir.startsWith(path.join(os.tmpdir(),'casa-purchase-review-')))throw Error('Unexpected temporary path');fs.rmSync(dir,{recursive:true,force:true})}};
};
