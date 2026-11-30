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

state.bases[0].code='BA001';state.bases[0].packText='0.5';state.dishes[0].code='PL001';
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:1000}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.addInitScript(({companyId})=>localStorage.setItem('arcadi_work_context_v1',JSON.stringify({companyId,centreId:'centre_a'})),{companyId});
  await page.goto('http://127.0.0.1:'+server.address().port+'/#kitchen');
  await page.getByRole('button',{name:/^0 Llista de necessitats/}).click();
  await page.getByRole('button',{name:'＋ Crear necessitat des d’una recepta',exact:true}).click();
  await page.locator('#prod_search').fill('BA001');
  assert.equal(await page.locator('#prod_recipe option').count(),2);
  assert.match(await page.locator('#prod_recipe option').last().innerText(),/BA001 Brou/);
  await page.locator('#prod_recipe').selectOption('base:broth');
  assert.equal(await page.locator('#prod_qty').inputValue(),'2');
  assert.equal(await page.locator('#prod_scale').inputValue(),'1');
  assert.equal(await page.locator('#prod_yield').isVisible(),false);
  assert.equal(await page.locator('#prod_pack').isVisible(),false);
  assert.match(await page.locator('#prod_ingredients').innerText(),/Ceba · 0.4 kg/);
  assert.match(await page.locator('#prod_pack_info').innerText(),/4 etiquetes/);
  await page.locator('#prod_scale').selectOption('2');
  assert.equal(await page.locator('#prod_qty').inputValue(),'4');
  assert.match(await page.locator('#prod_pack_info').innerText(),/8 etiquetes/);
  await page.locator('#prod_scale').selectOption('3');
  assert.equal(await page.locator('#prod_qty').inputValue(),'6');
  assert.match(await page.locator('#prod_ingredients').innerText(),/Ceba · 1.2 kg/);
  await page.locator('#prod_qty').fill('5');
  assert.equal(await page.locator('#prod_scale').inputValue(),'custom');
  assert.match(await page.locator('#prod_ingredients').innerText(),/Ceba · 1 kg/);
  await page.locator('#prod_search').fill('PL001');
  assert.equal(await page.locator('#prod_recipe').inputValue(),'');
  assert.equal(await page.locator('#prod_qty').inputValue(),'');
  await page.locator('#prod_recipe').selectOption('dish:soup');
  assert.equal(await page.locator('#prod_qty').inputValue(),'4');
  assert.equal(await page.locator('#prod_scale').inputValue(),'1');
  await page.locator('#prod_search').fill('brou');
  await page.locator('#prod_recipe').selectOption('base:broth');
  await page.locator('#prod_scale').selectOption('2');
  if(process.env.PRODUCTION_SCREENSHOT)await page.screenshot({path:process.env.PRODUCTION_SCREENSHOT});
  await page.locator('#productionForm [type=submit]').click();
  await page.locator('#modalBg.open').waitFor({state:'hidden'});
  assert.equal(state.productionRecords.length,1);assert.equal(state.productionRecords[0].quantity,4);
  assert.equal(state.productionRecords[0].recipeYield,2);assert.equal(state.productionRecords[0].packQty,0.5);
  assert.equal(state.productionRecords[0].ingredients[0].qty,0.8);
  assert.equal(state.productForecasts.find(x=>x.originId===state.productionRecords[0].id).qty,0.8);
  assert.equal(state.bases[0].yield,2);assert.equal(state.bases[0].ingredients[0].qty,400);
  await page.getByRole('button',{name:'Programar producció',exact:true}).click();
  await page.locator('#prod_recipe').selectOption('base:broth');
  assert.equal(await page.locator('#prod_qty').inputValue(),'2');
  assert.equal(await page.locator('#prod_scale').inputValue(),'1');
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('Browser: recipe picker by code/name, needs entry, x1/x2/x3, custom amount, automatic ingredients/packaging and saved production OK');
 }finally{await browser.close();server.close()}
})().catch(error=>{console.error(error);server.close();process.exitCode=1});
