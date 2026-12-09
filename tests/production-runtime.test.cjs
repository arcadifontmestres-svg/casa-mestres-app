const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

// Load the actual core and module together: a disconnected ArcadiCore used to
// pass the older source-text checks while both kitchen cards failed at runtime.
const companyId='company_casa_mestres',centreId='centre_a';
let state={company:{},products:[{id:'p',companyId,scope:'COMPANY',name:'Peix',unit:'kg',stock:0.2}],dishes:[{id:'d',companyId,scope:'COMPANY',name:'Sopa',servings:4,ingredients:[{productId:'p',qty:500,unit:'g'}]}],productionRecords:[],productForecasts:[{id:'other',companyId:'other',centreId:'other',status:'PREVISIO',qty:99}],bases:[]};
const nodes=new Map(),node=id=>{
 if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',innerHTML:'',classList:{add(){},remove(){}},querySelector(){return {disabled:false}}});
 return nodes.get(id);
};
const sandbox={console,Date,Math,JSON,Number,String,Set,Map,Array,Object,localStorage:{getItem:()=>JSON.stringify({companyId,centreId})},location:{hash:''},document:{readyState:'loading',getElementById:node,querySelector:()=>null,addEventListener(){}},addEventListener(){},alert(){},confirm:()=>true,ArcadiERP:{state:null},fetch:async(path,options={})=>{
 if(options.method==='POST')state=JSON.parse(options.body);
 return {ok:true,text:async()=>JSON.stringify(options.method==='POST'?{state}:state)};
}};
sandbox.window=sandbox;vm.createContext(sandbox);
for(const file of ['public/js/production-format.js','public/js/production-needs-module.js','public/app.js'])vm.runInContext(fs.readFileSync(file,'utf8'),sandbox,{filename:file});
(async()=>{
 await sandbox.ArcadiCore.refresh();
 assert.equal(sandbox.ArcadiCore.getData().productForecasts.length,0);
 sandbox.ProductionNeeds.renderProductions();assert.match(node('view').innerHTML,/Programar producció/);
 sandbox.ProductionNeeds.openProduction('dish','d');
 node('prod_recipe').value='dish:d';node('prod_qty').value='8';node('prod_yield').value='4';node('prod_date').value='2026-11-30';
 await node('productionForm').onsubmit({preventDefault(){}});
 assert.equal(state.productionRecords.length,1);
 assert.equal(state.productionRecords[0].ingredients[0].qty,1);
 assert.equal(state.productForecasts.length,2);
 assert.equal(sandbox.ArcadiERP.state.productionRecords.length,1);
 // Manual/assisted purchase orders store lines as text, while production proposals use arrays.
 const legacy={id:'legacy',companyId,centreId,scope:'CENTRE',status:'Preparada',lines:'Peix: 2 kg'};
 state.purchaseOrders=[legacy];await sandbox.ArcadiCore.refresh();
 sandbox.ProductionNeeds.renderForecast();assert.match(node('view').innerHTML,/0\.800/);
 assert.match(node('view').innerHTML,/comandes en text/);
 await sandbox.ProductionNeeds.closeForecast();
 assert.equal(state.purchaseOrders[1].lines[0].qty,0.8);
 assert.equal(state.purchaseOrders[1].status,'Pendent autorització Direcció');
 assert.deepEqual(state.purchaseOrders[0],legacy);
 assert.match(state.purchaseOrders[1].notes,/comandes en text/);
 assert.equal(state.productForecasts.find(x=>x.id==='other').status,'PREVISIO');
 assert.equal(state.products[0].stock,0.2);
 state.bases.push({id:'b',companyId,scope:'COMPANY',name:'Brou urgent',packText:'Cubeta',ingredients:[],yield:null,yieldUnit:'L'});await sandbox.ArcadiCore.refresh();
 sandbox.ProductionNeeds.openProduction('base','b');
 node('prod_recipe').value='base:b';node('prod_qty').value='';node('prod_yield').value='';node('prod_pack').value='';node('prod_date').value='2026-12-09';
 await node('productionForm').onsubmit({preventDefault(){}});
 const urgent=state.productionRecords.find(x=>x.item==='Brou urgent');assert.ok(urgent);assert.equal(urgent.quantity,null);assert.equal(urgent.recipeYield,null);assert.equal(urgent.packText,'Cubeta');assert.ok(urgent.lot);assert.equal(urgent.ingredients.length,0);
 assert.equal(state.productForecasts.filter(x=>x.originId===urgent.id).length,0);
 console.log('Production runtime: normal and incomplete recipe OK');
})().catch(error=>{console.error(error);process.exitCode=1});
