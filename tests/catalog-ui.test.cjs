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
let saves = 0;
const server=http.createServer(async(req,res)=>{
 if(req.url.startsWith('/api/state')){
  if(req.method==='POST'){let body='';for await(const chunk of req)body+=chunk;state=JSON.parse(body);saves++;res.setHeader('Content-Type','application/json');res.end(JSON.stringify({state}));return;}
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
  const page=await browser.newPage({viewport:{width:1280,height:900},acceptDownloads:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const dialogs=[];page.on('dialog',async d=>{dialogs.push(d.message());await d.accept()});
  await page.goto('http://127.0.0.1:'+server.address().port+'/#products');
  await page.locator('.tableTools').waitFor();
  await page.locator('[data-filter="2"]').selectOption('Begudes');
  assert.equal(await page.locator('tbody tr:visible').count(),2);
  await page.evaluate(()=>{window.print=()=>{};window.printList('products');});
  assert.match(await page.locator('#printArea').innerText(),/Aigua/);
  assert.match(await page.locator('#printArea').innerText(),/Tònica/);
  assert.doesNotMatch(await page.locator('#printArea').innerText(),/Lluç/);
  await page.locator('tbody tr').filter({hasText:'Aigua'}).locator('[data-record-select]').check();
  await page.evaluate(()=>window.printList('products'));
  assert.match(await page.locator('#printArea').innerText(),/Aigua/);
  assert.doesNotMatch(await page.locator('#printArea').innerText(),/Tònica|Lluç|Editar|Eliminar/);
  await page.locator('[data-filter="2"]').selectOption('Peixos');
  assert.match(await page.locator('[data-selection-count]').innerText(),/1 fora del filtre/);
  await page.locator('[data-select-visible]').check();
  assert.deepEqual(await page.evaluate(()=>ArcadiTableSelection.snapshot().records.map(x=>x.id)),['p1','p2']);
  await page.locator('[data-clear-selection]').click();
  await page.locator('[data-filter="2"]').selectOption('Begudes');
  await page.locator('[data-query]').fill('tonica');
  assert.equal(await page.locator('tbody tr:visible').count(),1);
  await page.locator('[data-query]').fill('');
  await page.locator('.tableTools summary').click();
  await page.locator('[data-column="5"]').uncheck();
  assert.equal(await page.locator('thead th').nth(5).isVisible(),false);
  await page.locator('[data-sort]').selectOption('1');
  await page.locator('[data-direction]').click();
  assert.match(await page.locator('tbody tr:visible').first().innerText(),/Tònica/);
  await page.reload();await page.locator('.tableTools').waitFor();
  assert.equal(await page.locator('[data-filter="2"]').inputValue(),'Begudes');
  assert.equal(await page.locator('thead th').nth(5).isVisible(),false);
  await page.locator('[data-reset]').click();
  await page.locator('tbody tr').filter({hasText:'Lluç'}).getByRole('button',{name:'Editar',exact:true}).click();
  await page.locator('#f_onmenu').selectOption('true');await page.locator('#f_sale').fill('19.50');
  await page.evaluate(()=>window.saveForm());
  assert.equal(state.products.find(x=>x.id==='p2').sale,19.5);
  assert.equal(state.products.find(x=>x.id==='p2').price,10);
  await page.evaluate(()=>window.show('kitchen'));await page.evaluate(()=>window.KitchenFinal.recipes());
  await page.locator('tbody tr').filter({hasText:'Sopa de peix'}).getByRole('button',{name:'Obrir',exact:true}).click();
  await page.locator('#kfcode').waitFor();
  assert.equal(await page.locator('#f_onmenu').isVisible(),true);
  assert.equal(await page.locator('#f_sale').isVisible(),true);
  assert.equal(await page.locator('#f_onmenu').count(),1);
  assert.equal(await page.locator('#f_sale').count(),1);
  await page.locator('#f_sale').fill('-1');const before=saves;
  await page.evaluate(()=>window.saveForm());assert.equal(saves,before);assert.equal(await page.locator('#modalBg').getAttribute('class'),'modalBg open');
  await page.locator('#f_sale').fill('14.5');await page.locator('#f_onmenu').selectOption('true');
  await Promise.all([page.waitForEvent('load'),page.evaluate(()=>window.saveForm())]);
  await page.getByRole('button',{name:/Receptari \/ Fitxes/}).waitFor();
  assert.equal(state.dishes[0].onMenu,true);assert.equal(state.dishes[0].sale,14.5);assert.deepEqual(state.dishes[0].zones,['sala']);
  await page.evaluate(()=>window.KitchenFinal.recipes());await page.locator('tbody tr').filter({hasText:'Sopa de peix'}).getByRole('button',{name:'Obrir',exact:true}).click();
  await page.locator('[data-kf-family]').waitFor({state:'attached'});
  await page.locator('[data-kfp="p"] summary').click();await page.locator('[data-kf-family]').selectOption('Peixos');
  assert.equal(await page.locator('[data-kfr="p"]:visible').count(),1);
  await page.evaluate(()=>window.closeModal());
  const downloadWait=page.waitForEvent('download');await page.getByRole('button',{name:'Exportar publicats al TPV'}).click();
  const download=await downloadWait;const payload=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  assert.equal(payload.dishes[0].sale,14.5);assert.equal(payload.products.length,3);assert.equal('stock' in payload.products[0],false);
  assert.equal(payload.saleItems[0].sale,1.8);
  await page.evaluate(()=>window.show('products'));await page.locator('.tableTools').waitFor();
  await page.locator('tbody tr').filter({hasText:'Aigua'}).getByRole('button',{name:'Editar',exact:true}).click();
  assert.equal(await page.locator('#modalBody').getAttribute('data-kfm'),null);
  await page.locator('#f_onmenu').selectOption('false');await page.evaluate(()=>window.saveForm());
  assert.equal(state.products[0].onMenu,false);assert.equal(state.dishes[0].onMenu,true);
  if(process.env.CATALOG_SCREENSHOT){
   await page.evaluate(()=>window.show('products'));await page.locator('.tableTools').waitFor();
   await page.screenshot({path:process.env.CATALOG_SCREENSHOT,fullPage:true});
  }
  assert.equal(errors.length,0,errors.join('\n'));
  assert.equal(dialogs.length,1);
  console.log('Browser: filters, sorting, columns, product/dish save, publication, validation, family picker and JSON download OK');
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1});
