import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
const origin=process.env.CALVREN_TEST_SITE||'http://127.0.0.1:8080';
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/',{waitUntil:'networkidle'});
 const guide=page.locator('#plan-guide');
 await guide.locator('input[value="starter"]').focus();
 assert.match(await guide.locator('[data-plan-first]').textContent(),/425/);
 await page.keyboard.press('ArrowDown');
 assert.equal(await guide.locator('input[value="growth"]').isChecked(),true);
 assert.match(await guide.locator('[data-plan-first]').textContent(),/699/);
 assert.match(await guide.locator('[data-plan-renewal]').textContent(),/499/);
 assert.equal(await guide.locator('[data-plan-link]').getAttribute('href'),'#plan-growth');
 await guide.locator('input[value="pro"]').check();
 assert.match(await guide.locator('[data-plan-first]').textContent(),/1,075/);
 assert.match(await guide.locator('[data-plan-breakdown]').textContent(),/775.*300/);
 await guide.locator('input[value="receptionist"]').check();
 assert.equal(await guide.locator('[data-plan-costs]').isVisible(),false);
 assert.equal(await guide.locator('[data-plan-link]').getAttribute('href'),'/contact.html?workflow=ai-receptionist#project-form');
 assert.equal(await page.locator('[data-guide-selected]').count(),0);
 await guide.locator('input[value="starter"]').check();
 assert.equal(await page.locator('#plan-starter').getAttribute('data-guide-selected'),'true');
 await guide.locator('[data-plan-link]').click();
 assert.equal(new URL(page.url()).hash,'#plan-starter');
 await mkdir('artifacts',{recursive:true});
 const violations=[];
 for(const path of ['/','/contact.html','/ai-receptionist.html']){
  for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:1000});
   await page.goto(origin+path,{waitUntil:'networkidle'});
   for(const theme of ['light','dark']){
    if(theme==='dark')await page.getByRole('button',{name:'Dark mode',exact:true}).click();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),path+' overflow '+width+' '+theme);
    const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
    for(const issue of result.violations)violations.push({path,width,theme,id:issue.id,nodes:issue.nodes.map(n=>({target:n.target,reason:n.failureSummary}))});
    if(path==='/'&&[390,1440].includes(width)){
     await page.locator('#plan-guide').scrollIntoViewIfNeeded();
     await page.screenshot({path:'artifacts/plan-guide-'+width+'-'+theme+'.png'});
    }
    if(theme==='dark')await page.getByRole('button',{name:'Light mode',exact:true}).click();
   }
  }
 }
 await writeFile('artifacts/marketing-accessibility.json',JSON.stringify(violations,null,2));
 assert.deepEqual(violations,[],'Marketing page accessibility must stay clear across supported widths and themes');
 const native=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:900}});
 const nativePage=await native.newPage();await nativePage.goto(origin+'/');
 assert.equal(await nativePage.locator('.plan-goals').isVisible(),false);
 for(const tier of ['starter','growth','pro'])assert.equal(await nativePage.locator('#plan-'+tier+' a[href="/payment.html?plan='+tier+'"]').isVisible(),true);
 assert.deepEqual(errors,[]);
 console.log('PLAN_GUIDE_BROWSER_PASSED: keyboard selection, exact current costs, separate receptionist quote, no-JS links and full-page axe at four widths in both themes. No provider requests submitted.');
}finally{await browser.close();}
