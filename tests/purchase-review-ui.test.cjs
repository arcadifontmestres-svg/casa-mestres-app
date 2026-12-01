const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const {start}=require('./purchase-review-fixture.cjs');
(async()=>{
 const f=await start();let browser;
 try{
  await f.request('/api/direction/setup',{method:'POST',body:JSON.stringify({password:'fixture-direction-password'})});
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
  const context=await browser.newContext({httpCredentials:{username:'review-test',password:'test-only-password'},viewport:{width:1280,height:1000}});
  await context.addInitScript(({companyId,centreId})=>localStorage.setItem('arcadi_work_context_v1',JSON.stringify({companyId,centreId})),{companyId:f.companyId,centreId:f.centreId});
  const page=await context.newPage(),errors=[];page.on('pageerror',err=>errors.push(err.message));page.on('dialog',d=>d.accept());
  await page.goto(f.base+'/');await page.waitForLoadState('networkidle');
  await page.locator('[data-arcadi-key="section-purchases"]').click();
  await page.locator('[data-open-module="purchases"]').click();
  await page.getByRole('button',{name:'Revisar / Autoritzar',exact:true}).first().click();
  await page.locator('#purchaseReviewForm').waitFor();
  assert.doesNotMatch(await page.locator('#modalBody').innerText(),/\[object Object\]/);
  assert.equal(await page.locator('#purchaseReviewStatus').innerText(),'Pendent autorització Direcció');
  assert.equal(await page.locator('#purchaseAuthorize').isDisabled(),true);
  await page.locator('[data-qty]').fill('5');await page.locator('#purchaseSupplier').fill('Proveïdor de prova');
  await page.getByRole('button',{name:'Guardar revisió',exact:true}).click();
  await page.getByRole('heading',{name:'Historial de revisió'}).waitFor();
  assert.equal(await page.locator('[data-qty]').inputValue(),'5');
  assert.equal(await page.locator('#purchaseReviewStatus').innerText(),'Pendent autorització Direcció');
  await page.locator('#purchaseDirectionPassword').fill('incorrecte');await page.locator('#purchaseUnlock').click();
  await page.getByText('Contrasenya incorrecta.',{exact:true}).waitFor();
  await page.locator('#purchaseDirectionPassword').fill('fixture-direction-password');await page.locator('#purchaseUnlock').click();
  await page.getByText('Direcció desbloquejada. Pots autoritzar o rebutjar.',{exact:true}).waitFor();
  await page.locator('#purchaseAuthorize').click();
  await page.waitForFunction(()=>document.getElementById('purchaseReviewStatus')?.textContent==='Autoritzada');
  assert.equal(await page.locator('[data-qty]').isDisabled(),true);
  assert.equal(await page.locator('#purchaseAuthorize').count(),0);
  const saved=(await f.request('/api/purchase-review?id=one')).data.order;
  assert.equal(saved.lines[0].qty,5);assert.equal(saved.lines[0].productId,'fish');assert.equal(saved.supplier,'Proveïdor de prova');
  if(process.env.PURCHASE_SCREENSHOT)await page.screenshot({path:process.env.PURCHASE_SCREENSHOT});
  assert.deepEqual(errors,[]);
  console.log('Browser purchase review: readable rows, pending status, save, unlock, approve and locked audit OK');
 }finally{await browser?.close();await f.stop()}
})().catch(err=>{console.error(err);process.exitCode=1});
