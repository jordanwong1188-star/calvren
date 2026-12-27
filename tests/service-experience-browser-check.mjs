import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
const origin=process.env.CALVREN_TEST_SITE||'http://127.0.0.1:8080';
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
const page=await context.newPage();
const errors=[];page.on('pageerror',error=>errors.push(error.message));
try{
  await mkdir('artifacts',{recursive:true});
  await page.goto(origin+'/ai-receptionist.html',{waitUntil:'networkidle'});
  await page.locator('[data-call-scenario="booking"]').click();
  assert.equal(await page.locator('[data-call-scenario="booking"]').getAttribute('aria-pressed'),'true');
  assert.match(await page.locator('[data-call-field="boundary"]').textContent(),/not a confirmed appointment/);
  await page.locator('[data-call-scenario="handoff"]').focus();
  await page.keyboard.press('Enter');
  assert.match(await page.locator('[data-call-field="next"]').textContent(),/route to a person/);
  await page.screenshot({path:'artifacts/receptionist-desktop.png'});
  await page.locator('.call-scenario-workspace a').click();
  await page.waitForURL(/workflow=ai-receptionist/);
  const form=page.locator('#project-form');
  assert.match(await page.locator('#enquiry-form-title').textContent(),/CUSTOM QUOTE/);
  assert.match(await form.locator('[type="submit"]').textContent(),/receptionist quote/);
  await form.locator('[name="message"]').fill('Our team needs help with appointment enquiries while on jobs.');
  await page.locator('[data-enquiry-mode="audit"]').click();
  assert.equal(await form.locator('[name="workflow"]').inputValue(),'');
  assert.match(await form.locator('[name="message"]').inputValue(),/Our team/);
  await page.locator('[data-enquiry-mode="ai-receptionist"]').click();
  assert.match(await form.locator('[name="message"]').inputValue(),/Our team/);
  await form.locator('[name="name"]').fill('Test Customer');
  await form.locator('[name="email"]').fill('test@example.com');
  await form.locator('[name="business"]').fill('Example Services');
  await form.locator('[name="challenge"]').selectOption({label:'Booking and scheduling appointments'});
  await form.locator('[name="consent"]').check();
  let submitted;
  await page.route(origin+'/',async route=>{
    if(route.request().method()!=='POST')return route.continue();
    submitted=new URLSearchParams(route.request().postData());
    await route.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'});
  });
  await form.locator('[type="submit"]').click();
  await page.waitForURL(/thanks/);
  assert.equal(submitted.get('workflow'),'ai-receptionist');
  assert.match(submitted.get('subject'),/phone receptionist custom quote/);
  assert.match(submitted.get('message'),/Our team/);
  for(const path of ['/contact.html','/ai-receptionist.html']){
    for(const width of [320,390,768,1440]){
      await page.setViewportSize({width,height:900});
      await page.goto(origin+path,{waitUntil:'networkidle'});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),path+' must not overflow at '+width);
      for(const theme of ['light','dark']){
        if(theme==='dark'){if(width<=860)await page.locator('.menu-toggle').click();await page.getByRole('button',{name:'Dark mode',exact:true}).click();if(width<=860)await page.locator('.menu-toggle').click();}
        const result=await new AxeBuilder({page}).include(path.includes('contact')?'.contact-section':'.call-scenarios').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
        assert.deepEqual(result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[],path+' new interaction accessibility at '+width+' '+theme);
        if(theme==='dark'){if(width<=860)await page.locator('.menu-toggle').click();await page.getByRole('button',{name:'Light mode',exact:true}).click();if(width<=860)await page.locator('.menu-toggle').click();}
      }
      if(width===390)await page.screenshot({path:'artifacts/'+(path.includes('contact')?'contact':'receptionist')+'-mobile.png'});
    }
  }
  const native=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:900}});
  const nativePage=await native.newPage();
  await nativePage.goto(origin+'/contact.html');
  assert.equal(await nativePage.locator('.enquiry-mode').isVisible(),false);
  assert.equal(await nativePage.locator('#project-form button[type="submit"]').isVisible(),true);
  await nativePage.goto(origin+'/ai-receptionist.html');
  assert.equal(await nativePage.locator('.call-scenario-controls').isVisible(),false);
  assert.equal(await nativePage.locator('.call-scenario-workspace a').isVisible(),true);
  await native.close();
  assert.deepEqual(errors,[]);
  console.log('CALVREN_SERVICE_EXPERIENCE_PASSED: keyboard scenarios, quote handoff, preserved customer text, mocked submission, four widths, light/dark accessibility. No live enquiries sent.');
}finally{await browser.close();}
