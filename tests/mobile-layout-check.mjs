import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';
const origin=process.env.CALVREN_TEST_SITE||'http://127.0.0.1:8080';
await mkdir('artifacts',{recursive:true});
for(const [engine,type] of Object.entries({chromium,webkit})){
 const browser=await type.launch();
 try{
 for(const width of [320,375,390,430,768,1440]){
  const context=await browser.newContext({viewport:{width,height:844},hasTouch:width<768,reducedMotion:'reduce'});
  await context.route('https://esm.sh/**',r=>r.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:'export function createClient(){return {auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>({})}}}'}));
  await context.route('**/api/billing/**',r=>r.fulfill({contentType:'application/json',body:'{"ready":false,"paid":false}'}));
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const path of ['/','/contact.html','/ai-receptionist.html','/client.html','/payment.html']){
   await page.goto(origin+path,{waitUntil:'networkidle'});
   await page.evaluate(()=>document.fonts.ready);
   assert.ok(await page.evaluate(()=>document.fonts.check('500 16px Manrope')),path+' locally served font');
   if(path==='/'){
    assert.equal(await page.locator('#rating-evergreen').locator('..').count(),1);
    assert.equal(await page.locator('[aria-labelledby="rating-evergreen"] svg').count(),5);
    assert.match(await page.locator('h1').textContent(),/job\? We’ll handle the/);
    assert.equal(await page.locator('.brand-journey,.work-editorial').count(),0);
    assert.equal(await page.locator('#reviews').evaluate(el=>el.compareDocumentPosition(document.querySelector('#pricing')) & Node.DOCUMENT_POSITION_FOLLOWING),4);
    assert.equal(await page.locator('#contact-form [name="company_fax_ext"]').isVisible(),false);
    assert.equal(await page.locator('#site-navigation > a').allTextContents().then(x=>x.join('|')),'Demo|Pricing|Contact|Client login');

    for(const selector of ['.work-photo img']){
     await page.locator(selector).scrollIntoViewIfNeeded();
     await page.waitForFunction(sel=>{const img=document.querySelector(sel);return img.complete&&img.naturalWidth>0;},selector);
    }
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),engine+' '+path+' overflow '+width);
   assert.doesNotMatch(await page.locator('body').innerText(),/\bAI\b/,path+' customer copy');
   if(width<=430){
    const sizes=await page.locator('input:not([type=checkbox]):not([type=radio]):not([type=hidden]),textarea,select').evaluateAll(els=>els.filter(e=>e.getClientRects().length).map(e=>parseFloat(getComputedStyle(e).fontSize)));
    assert.ok(sizes.every(n=>n>=16),path+' readable fields');
   }
   if(path==='/client.html'){
    await page.locator('.auth-tab[data-auth-view="signup"]').click();
    assert.equal(await page.locator('#client-signup').isVisible(),true);
    assert.equal(await page.locator('#signup-password').getAttribute('autocomplete'),'new-password');
   }
   if(width===390 || (width===1440&&path==='/'))await page.screenshot({path:'artifacts/'+engine+'-'+width+'-'+(path==='/'?'home':path.slice(1,-5))+'.png',fullPage:true});
  }
  assert.deepEqual(errors,[],engine+' runtime errors '+width);
  await context.close();
 }
 console.log(engine+': five pages passed at 320, 375, 390, 430, 768 and 1440px; signup and readable fields checked.');
 }finally{await browser.close();}
}
