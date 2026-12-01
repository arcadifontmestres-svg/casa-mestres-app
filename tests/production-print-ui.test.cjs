const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = path.resolve(__dirname, '..');
const companyId = 'company_casa_mestres';
const record = (id,name,extra={}) => ({ id,name,companyId,scope:'COMPANY',active:true,...extra });
let state = {
  company:{ name:'Empresa de prova',gps:{} }, organizations:[{id:companyId,name:'Casa de prova'}], restaurants:[],
  config:{families:[{name:'Begudes'},{name:'Peixos'}],units:['unitat','kg']},
  products:[record('p1','Aigua',{code:'B001',family:'Begudes',price:0.4,sale:2,onMenu:true,stock:2}),record('p2','Lluç',{code:'P001',family:'Peixos',price:10,stock:5}),record('p3','Tònica',{code:'B002',family:'Begudes',price:1,sale:3,onMenu:true})],
  dishes:[record('d1','Sopa de peix',{code:'PL001',cat:'Entrants',sale:12,onMenu:false,servings:4,ingredients:[],baseUses:[],zones:['sala']})],
  bases:[],saleItems:[record('s1','Cafè',{family:'Cafès',price:1.8,onMenu:true,zones:['sala']})],
  suppliers:[],documents:[],employees:[],schedules:[],punches:[],reservations:[],permissions:[],tpvConfig:{zones:[],orders:[]}
};
state.restaurants=[{id:'centre_a',name:'Centre A',organizationId:companyId},{id:'centre_b',name:'Centre B',organizationId:companyId}];
state.products=[record('fish','Peix',{unit:'kg',stock:0.25,price:10}),record('onion','Ceba',{unit:'kg',stock:0.1,price:2})];
state.bases=[record('broth','Brou',{yield:2,yieldUnit:'L',ingredients:[{productId:'onion',qty:400,unit:'g'}]})];
state.dishes=[record('soup','Sopa',{servings:4,ingredients:[{productId:'fish',qty:500,unit:'g'}],baseUses:[{baseId:'broth',qty:1000,unit:'ml'}]})];
const outside={id:'foreign',companyId:'other_company',centreId:'elsewhere',scope:'CENTRE',status:'PREVISIO',productId:'fish',productName:'No visible',qty:100,unit:'kg'};
const otherCentre={...outside,id:'other_centre',companyId,centreId:'centre_b',productName:'Altre centre'};
state.productForecasts=[outside,otherCentre];state.productionRecords=[];
state.purchaseOrders=[{id:'existing',companyId,centreId:'centre_a',scope:'CENTRE',status:'Enviada',lines:[{productId:'fish',qty:100,unit:'g'}]}];
let saves = 0, failNext=false, persistThenFail=false;
const server=http.createServer(async(req,res)=>{
 if(req.url.startsWith('/api/control-state')){
  assert.equal(req.headers['x-arcadi-company-id'],companyId);assert.equal(req.headers['x-arcadi-centre-id'],'centre_a');
  res.setHeader('Content-Type','application/json');res.end(JSON.stringify({empresa:{nom:'Centre A'},records:{recepcio:[{id:'receipt_test',companyId,centreId:'centre_a',gs_comp:'PROVA',productes:'PREVIST · Peix 20 kg',estat:'Pendent de recepció'}]}}));return;
 }
 if(req.url.startsWith('/api/state')){
  if(req.method==='POST'){let body='';for await(const chunk of req)body+=chunk;if(failNext){failNext=false;res.writeHead(500);res.end(JSON.stringify({error:'Prova de fallada'}));return;}state=JSON.parse(body);saves++;if(persistThenFail){persistThenFail=false;res.writeHead(500);res.end(JSON.stringify({error:'Resposta perduda després de guardar'}));return;}res.setHeader('Content-Type','application/json');res.end(JSON.stringify({state}));return;}
  res.setHeader('Content-Type','application/json');res.end(JSON.stringify(state));return;
 }
 if(req.url.startsWith('/api/')){res.setHeader('Content-Type','application/json');res.end('{}');return;}
 const pathname=new URL(req.url,'http://localhost').pathname;
 const file=path.join(root,'public',pathname==='/'?'index.html':pathname);
 if(!file.startsWith(path.join(root,'public'))||!fs.existsSync(file)){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(file));
});

state.bases[0]={...state.bases[0],name:'Fons de rostit',yield:1,yieldMin:20,yieldMax:25,yieldUnit:'L',packText:'0.5',conservation:'Congelat',life:'3 mesos',process:'Coure i colar.',ingredients:[{productId:'fish',qty:20,unit:'kg'}]};
state.productionRecords=[{id:'legacy',companyId,centreId:'centre_a',scope:'CENTRE',status:'Programada',item:'Fons de rostit',itemId:'broth',recipeType:'base',quantity:20,unit:'unitat',date:'2026-11-30',lot:'LOT-CONSERVAT',ingredients:[]}];
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.addInitScript(({companyId})=>localStorage.setItem('arcadi_work_context_v1',JSON.stringify({companyId,centreId:'centre_a'})),{companyId});
  await page.goto('http://127.0.0.1:'+server.address().port+'/#kitchen');
  await page.getByRole('button',{name:/^1 Produccions/}).click();
  await page.getByRole('button',{name:'Fitxa',exact:true}).click();
  await page.getByText('Fitxa incompleta',{exact:true}).waitFor();
  assert.equal(page.context().pages().length,1);
  await page.locator('#modalBody').getByRole('button',{name:'Revisar producció',exact:true}).click();
  await page.locator('#prod_pack').waitFor({state:'attached'});
  assert.equal(await page.locator('#prod_qty').inputValue(),'20');
  assert.equal(await page.locator('#prod_yield').inputValue(),'');
  assert.match(await page.locator('#prod_info').innerText(),/no concorda/);
  assert.equal(await page.locator('#prod_pack').inputValue(),'0.5');
  assert.match(await page.locator('#prod_pack_info').innerText(),/40 etiquetes/);
  state.bases[0].yield=20;await page.evaluate(()=>ProductionNeeds.reviewProduction('legacy'));
  await page.getByRole('button',{name:'Guardar i recalcular',exact:true}).click();
  await page.locator('#modalBg.open').waitFor({state:'hidden'});
  assert.equal(state.productionRecords.length,1);
  let r=state.productionRecords[0];assert.equal(r.lot,'LOT-CONSERVAT');assert.equal(r.unit,'L');
  assert.equal(r.ingredients[0].qty,20);assert.equal(r.revisions.length,1);
  assert.equal(state.productForecasts.filter(x=>x.originId==='legacy').length,1);
  await page.locator('tbody tr').filter({hasText:'Fons de rostit'}).waitFor();
  const popup=page.waitForEvent('popup');await page.getByRole('button',{name:'Fitxa',exact:true}).click();
  const sheet=await popup;await sheet.waitForLoadState();
  assert.match(await sheet.locator('main').innerText(),/20 kg/);
  assert.match(await sheet.locator('main').innerText(),/Quantitat a produir: 20 L/);
  assert.match(await sheet.locator('main').innerText(),/Coure i colar/);
  const printCalls=await sheet.evaluate(()=>{let calls=0;window.print=()=>calls++;document.querySelector('button').click();return calls});assert.equal(printCalls,1);
  const labelPopup=page.waitForEvent('popup');await page.getByRole('button',{name:'Etiquetes',exact:true}).click();
  const labels=await labelPopup;await labels.waitForLoadState();
  assert.equal(await labels.locator('.label').count(),40);
  assert.match(await labels.locator('.label').last().innerText(),/Data límit: 28\/02\/2027/);
  assert.doesNotMatch(await labels.locator('.label').last().innerText(),/Envàs|Producció:/);
  assert.match(await labels.locator('.label').first().innerText(),/Contingut: 0,5 L/);
  assert.match(await labels.locator('.label').first().innerText(),/LOT-CONSERVAT/);
  assert.match(await labels.locator('.label').first().innerText(),/Congelat/);
  await labels.emulateMedia({media:'print'});assert.equal(await labels.locator('.toolbar').isVisible(),false);
  assert.equal(await labels.locator('.label-sheet').count(),2);
  const geometry=await labels.locator('.label').first().evaluate(el=>{const r=el.getBoundingClientRect();return {width:r.width,height:r.height,overflow:el.scrollHeight>el.clientHeight}});
  assert.ok(Math.abs(geometry.width-70*96/25.4)<0.1);
  assert.ok(Math.abs(geometry.height-35*96/25.4)<0.1);
  assert.equal(geometry.overflow,false);
  async function checkTextPositions(){
   const positions=await labels.locator('.label').evaluateAll(elements=>elements.map(el=>{
    const box=el.getBoundingClientRect(),text=el.querySelector('.label-content').getBoundingClientRect();
    return {x:text.left-box.left,y:text.top-box.top,right:box.right-text.right,bottom:box.bottom-text.bottom};
   }));
   for(const p of positions){
    assert.ok(Math.abs(p.x-18*96/25.4)<0.2,'All texts move 15 mm right from the previous 3 mm inset');
    assert.ok(Math.abs(p.y-12*96/25.4)<0.2,'All texts move 10 mm down from the previous 2 mm inset');
    assert.ok(p.right>=0&&p.bottom>=0,'Text stays inside every label, including the last row/column');
   }
  }
  await checkTextPositions();
  const pdf=await labels.pdf({preferCSSPageSize:true});assert.ok(pdf.length>1000);
  assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,2,'40 labels occupy exactly two A4 pages');
  // A partial sheet keeps its physical grid and must not create a trailing blank page.
  const F=require('../public/js/production-format.js');
  for(const count of [1,24,25,48,80]){
   await labels.setContent(F.documentHTML({...r,quantity:count*0.5},true));
   const print=await labels.pdf({preferCSSPageSize:true});
   assert.equal((print.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,Math.ceil(count/24));
  }
  await labels.setContent(F.documentHTML(r,true));
  await labels.setContent(F.documentHTML({...r,item:'Llom de bacallà amb mongetes del ganxet i salsa verda',lot:'PROD-20261201-TEST',life:'3 mesos',conservation:'Congelat a -18 °C'},true));
  assert.equal(await labels.locator('.label').first().evaluate(el=>el.scrollHeight>el.clientHeight),false,'Long dish name fits the 70 × 35 mm label');
  await checkTextPositions();
  if(process.env.PRODUCTION_SCREENSHOT)await labels.screenshot({path:process.env.PRODUCTION_SCREENSHOT});
  // Changing the master recipe does not rewrite a saved production on reprint.
  state.bases[0].ingredients[0].qty=99;await page.reload();
  await page.getByRole('button',{name:/^1 Produccions/}).click();
  assert.equal(state.productionRecords[0].ingredients[0].qty,20);
  state.productForecasts.find(x=>x.originId==='legacy').status='CONSOLIDADA';
  await page.getByRole('button',{name:'Revisar producció',exact:true}).click();
  await page.locator('#prod_recipe').waitFor();
  await page.getByRole('button',{name:'Guardar i recalcular',exact:true}).click();
  await page.locator('#prod_error:not([hidden])').waitFor();
  assert.match(await page.locator('#prod_error').innerText(),/consolidades/);
  assert.equal(state.productionRecords[0].ingredients[0].qty,20);
  await page.getByRole('button',{name:'Tancar',exact:true}).click();
  await page.getByRole('button',{name:'Registre',exact:true}).click();
  await page.locator('#productionRegisterForm').waitFor();
  await page.getByLabel('Quantitat real Peix',{exact:true}).fill('19');
  await page.getByLabel('Lot Peix',{exact:true}).fill('MP-PROVA-001');
  await page.getByLabel('Rendiment real (L)',{exact:true}).fill('18');
  await page.getByLabel('Hora inici',{exact:true}).fill('09:00');
  await page.getByRole('button',{name:'Guardar registre',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#actual_start')?.value==='09:00'&&document.querySelector('#productionRegisterForm button[type=submit]')?.disabled===false);
  assert.equal(state.productionRecords[0].execution.actualYield,'18');
  assert.equal(state.productionRecords[0].ingredients[0].qty,20);
  const registerPopup=page.waitForEvent('popup');await page.getByRole('button',{name:'Imprimir fitxa',exact:true}).click();
  const register=await registerPopup;await register.waitForLoadState();
  assert.match(await register.locator('main').innerText(),/MP-PROVA-001/);
  assert.match(await register.locator('main').innerText(),/REGISTRE DE PRODUCCIÓ/);
  const registerPdf=await register.pdf({preferCSSPageSize:true});
  assert.equal((registerPdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1,'small production register fits one A4');
  if(process.env.REGISTER_SCREENSHOT)await register.screenshot({path:process.env.REGISTER_SCREENSHOT,fullPage:true});
  await page.evaluate(()=>window.closeModal());
  await page.goto('http://127.0.0.1:'+server.address().port+'/#arcadi-traceability');
  await page.getByRole('button',{name:'Registre de producció / Imprimir',exact:true}).click();
  await page.locator('#productionRegisterForm').waitFor();
  assert.equal(await page.getByLabel('Lot Peix',{exact:true}).inputValue(),'MP-PROVA-001');
  await page.evaluate(()=>window.closeModal());
  await page.goto('http://127.0.0.1:'+server.address().port+'/#arcadi-productionRecords');
  await page.getByRole('button',{name:'Registre',exact:true}).waitFor();
  await page.goto('http://127.0.0.1:'+server.address().port+'/control_normatiu.html');
  await page.locator('[data-sec="recepcio"]').click();
  await page.getByText('PREVIST · Peix 20 kg',{exact:true}).waitFor();
  await page.getByRole('link',{name:'Registres de producció / Etiquetes',exact:true}).click();
  await page.getByRole('button',{name:'Registre',exact:true}).waitFor();
  const source=structuredClone(state.productionRecords[0]);
  state.productionRecords=[source,{...source,id:'second',item:'Segona fitxa',lot:'LOT-DOS'},{...source,id:'third',item:'Tercera fitxa',lot:'LOT-TRES'}];
  await page.evaluate(async()=>{await ArcadiCore.refresh();ProductionNeeds.renderProductions();});
  await page.locator('[data-record-select]').first().waitFor();
  const printSelected=page.getByRole('button',{name:'Imprimir fitxes seleccionades',exact:true});
  assert.equal(await printSelected.isDisabled(),true);
  async function checkBatch(expected){
    const opened=page.waitForEvent('popup');await printSelected.click();const preview=await opened;await preview.waitForLoadState();
    assert.deepEqual(await preview.locator('.production-record header + table tr:first-child td:last-child p').allTextContents(),expected);
    const pdf=await preview.pdf({preferCSSPageSize:true});assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,expected.length);
    await preview.close();
  }
  await page.locator('[data-record-select]').nth(0).check();await checkBatch(['LOT-CONSERVAT']);
  await page.locator('[data-record-select]').nth(1).check();await checkBatch(['LOT-CONSERVAT','LOT-DOS']);
  await page.locator('[data-select-visible]').check();await checkBatch(['LOT-CONSERVAT','LOT-DOS','LOT-TRES']);
  await page.getByRole('button',{name:'Desmarcar tots',exact:true}).click();assert.equal(await printSelected.isDisabled(),true);
  await page.locator('[data-query]').fill('Segona fitxa');await page.locator('[data-select-visible]').check();await checkBatch(['LOT-DOS']);
  await page.locator('[data-query]').fill('Tercera fitxa');await page.locator('[data-select-visible]').check();await checkBatch(['LOT-DOS','LOT-TRES']);
  await page.getByRole('button',{name:'Desmarcar tots',exact:true}).click();assert.equal(await printSelected.isDisabled(),true);
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('Browser: repair empty production, preserve lot, units, reference yield, ingredient sheet, 40 labels, print/PDF and consolidated-needs protection OK');
 }finally{await browser.close();server.close()}
})().catch(error=>{console.error(error);server.close();process.exitCode=1});
