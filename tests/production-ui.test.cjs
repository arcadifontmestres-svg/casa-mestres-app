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
const manualOrder={id:'manual',companyId,centreId:'centre_a',scope:'CENTRE',status:'Preparada',lines:'Peix: 2 kg\nCeba: 1 kg'};
state.purchaseOrders.push(manualOrder);
let saves = 0, failNext=false, persistThenFail=false;
const server=http.createServer(async(req,res)=>{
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
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[],dialogs=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',async d=>{dialogs.push(d.message());await d.accept()});
  await page.addInitScript(({companyId})=>localStorage.setItem('arcadi_work_context_v1',JSON.stringify({companyId,centreId:'centre_a'})),{companyId});
  await page.goto('http://127.0.0.1:'+server.address().port+'/#kitchen');
  await page.getByRole('button',{name:/^0 Produccions/}).click();
  await page.getByRole('button',{name:'Programar producció',exact:true}).click();
  assert.equal(await page.locator('#prod_recipe option').count(),3);
  await page.locator('#prod_recipe').selectOption('dish:soup');
  await page.locator('#prod_qty').fill('8');await page.locator('#prod_date').fill('2026-11-30');
  await page.locator('#prod_by').fill('Cuina de prova');
  failNext=true;
  await page.locator('#productionForm [type=submit]').click();
  await page.locator('#prod_error:not([hidden])').waitFor();
  assert.match(await page.locator('#prod_error').innerText(),/Prova de fallada/);
  assert.equal(state.productionRecords.length,0);
  assert.equal(await page.evaluate(()=>ArcadiCore.getData().productionRecords.length),0);
  // Simulate a response lost after persistence, then retry the same form.
  persistThenFail=true;
  await page.locator('#productionForm [type=submit]').click();
  await page.waitForFunction(()=>document.getElementById('prod_error').textContent.includes('Resposta perduda'));
  assert.equal(state.productionRecords.length,1);
  await page.evaluate(()=>{const f=document.getElementById('productionForm');f.dispatchEvent(new Event('submit',{cancelable:true}));f.dispatchEvent(new Event('submit',{cancelable:true}))});
  await page.locator('#modalBg.open').waitFor({state:'hidden'});
  assert.equal(state.productionRecords.length,1);
  const production=state.productionRecords[0];
  assert.equal(production.quantity,8);assert.equal(production.centreId,'centre_a');
  assert.equal(production.ingredients.find(x=>x.productId==='fish').qty,1);
  assert.equal(production.ingredients.find(x=>x.productId==='onion').qty,0.4);
  assert.equal(state.controlNormatiu.records.produccio.length,1);
  assert.equal(state.traceabilityRecords.length,1);
  await page.reload();
  await page.getByRole('button',{name:/^1 Produccions/}).waitFor();
  await page.getByRole('button',{name:/^2 Llista de necessitats/}).click();
  await page.locator('tbody tr').filter({hasText:'Peix'}).waitFor();
  assert.doesNotMatch(await page.locator('#view').innerText(),/No visible|Altre centre/);
  assert.match(await page.locator('#view').innerText(),/1 comandes en text pendents de revisar/);
  assert.match(await page.locator('tbody tr').filter({hasText:'Peix'}).innerText(),/0\.650/);
  assert.match(await page.locator('tbody tr').filter({hasText:'Ceba'}).innerText(),/0\.300/);
  failNext=true;await page.getByRole('button',{name:'Tancar previsió / Generar proposta de compra',exact:true}).click();
  await page.waitForFunction(()=>document.getElementById('saveStatus').textContent==='NO GUARDAT');
  assert.equal(state.purchaseOrders.length,2);
  await page.getByRole('button',{name:'Tancar previsió / Generar proposta de compra',exact:true}).click();
  await page.getByText('No hi ha necessitats pendents.',{exact:true}).waitFor();
  assert.equal(state.purchaseOrders.length,3);
  assert.equal(state.purchaseOrders[2].status,'Pendent autorització Direcció');
  assert.equal(state.purchaseOrders[2].lines.find(x=>x.productId==='fish').qty,0.65);
  assert.equal(state.products[0].stock,0.25);
  assert.deepEqual(state.purchaseOrders[1],manualOrder);
  assert.match(state.purchaseOrders[2].notes,/comandes en text/);
  assert.deepEqual(state.productForecasts.find(x=>x.id==='foreign'),outside);
  assert.deepEqual(state.productForecasts.find(x=>x.id==='other_centre'),otherCentre);
  // A covered requirement must not create an empty purchase proposal.
  state.productForecasts.push({id:'covered',companyId,centreId:'centre_a',scope:'CENTRE',status:'PREVISIO',productId:'fish',productName:'Peix',qty:0.01,unit:'kg'});
  await page.evaluate(()=>KitchenFinal.needs());
  await page.getByRole('button',{name:'Tancar previsió / Generar proposta de compra',exact:true}).click();
  await page.getByText('No hi ha necessitats pendents.',{exact:true}).waitFor();
  assert.equal(state.purchaseOrders.length,3);
  assert.equal(state.productForecasts.find(x=>x.id==='covered').status,'CONSOLIDADA');
  // Unexpected render failures must show a visible error instead of leaving the card unresponsive.
  await page.evaluate(async()=>{const original=ArcadiCore.getData;ArcadiCore.getData=()=>{throw new Error('Prova error de lectura')};try{await KitchenFinal.needs()}finally{ArcadiCore.getData=original}});
  await page.getByText('Prova error de lectura',{exact:true}).waitFor();
  await page.evaluate(()=>KitchenFinal.needs());
  await page.getByText('No hi ha necessitats pendents.',{exact:true}).waitFor();
  await page.evaluate(()=>ArcadiERP.setContext('company_casa_mestres',''));
  await page.evaluate(()=>KitchenFinal.productions());
  await page.getByRole('button',{name:'Programar producció',exact:true}).click();
  assert.match(dialogs.at(-1),/Selecciona un centre/);
  assert.equal(await page.locator('#modalBg.open').count(),0);
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('Browser: production, scaled ingredients and nested bases, persistence, retries, centre isolation, needs and pending purchase proposals OK');
 }finally{await browser.close();server.close()}
})().catch(error=>{console.error(error);server.close();process.exitCode=1});
