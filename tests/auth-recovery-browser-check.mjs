import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const origin=process.env.CALVREN_TEST_SITE||'http://127.0.0.1:8080';
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext();
 // Use the production helper with a shorter waiting budget for isolated fixtures.
 const helper=(await readFile('public/auth-request.js','utf8')).replace('timeoutMs = 20000','timeoutMs = 100');
 await context.route('**/auth-request.js',r=>r.fulfill({contentType:'text/javascript',body:helper}));
 await context.route('https://esm.sh/**',r=>r.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:`
 export function createClient(){
  const fixture=globalThis.fixture={mode:'success',calls:[],signedIn:false};
  const action=async(name)=>{fixture.calls.push(name);
   if(fixture.mode==='timeout')return new Promise(resolve=>fixture.complete=()=>resolve({error:null}));
   if(fixture.mode==='smtp')return {error:{message:'Error sending email'}};
   if(fixture.mode==='limit')return {error:{status:429}};
   if(fixture.mode==='invalid')return {};
   if(name==='signOut'&&fixture.mode==='failure')return {error:{message:'Sign out could not be completed'}};
   if(name==='signOut')fixture.signedIn=false;
   return {data:{session:null},error:null};
  };
  return {auth:{getSession:async()=>({data:{session:fixture.signedIn?{user:{email:'fixture@example.com'},access_token:'synthetic'}:null}}),onAuthStateChange:()=>({}),
  signUp:()=>action('signup'),resend:()=>action('resend'),resetPasswordForEmail:()=>action('reset'),signInWithOtp:()=>action('legacy'),signInWithPassword:()=>action('login'),updateUser:()=>action('password'),signOut:()=>action('signOut')}};
 }`}));
 await context.route('**/api/billing/**',r=>r.fulfill({contentType:'application/json',body:JSON.stringify({ready:false,paid:false,status:'none'})}));
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/client.html',{waitUntil:'networkidle'});
 await page.locator('[data-auth-view="reset"]').first().click();
 await page.locator('#reset-email').fill('fixture@example.com');
 const reset=page.locator('#client-reset button[type=submit]');
 await page.evaluate(()=>fixture.mode='timeout');await reset.click();
 await page.getByText(/connection timed out/).waitFor();
 assert.equal(await reset.isEnabled(),true);
 assert.equal(await page.locator('#reset-email').inputValue(),'fixture@example.com');
 await page.evaluate(()=>fixture.complete());
 assert.match(await page.locator('#client-notice').textContent(),/could not confirm/);
 assert.deepEqual(await page.evaluate(()=>fixture.calls),['reset']);
 for(const [mode,message] of [['smtp',/email service could not complete/],['limit',/Too many emails/],['invalid',/could not confirm/],['success',/Delivery is not confirmed/]]){
  await page.evaluate(value=>fixture.mode=value,mode);await reset.click();
  await page.waitForFunction(()=>!document.querySelector('#client-reset button[type=submit]').disabled);
  assert.match(await page.locator('#client-notice').textContent(),message);
 }
 await page.locator('[data-auth-view="signup"]').first().click();
 await page.locator('#signup-name').fill('Fixture Customer');await page.locator('#signup-email').fill('fixture@example.com');
 await page.locator('#signup-password').fill('Synthetic123');await page.locator('#signup-password-confirm').fill('Synthetic123');
 await page.evaluate(()=>fixture.mode='invalid');await page.locator('#client-signup button[type=submit]').click();
 await page.getByText(/could not confirm your email request/).waitFor();
 assert.equal(await page.locator('#signup-email').inputValue(),'fixture@example.com');
 assert.equal(await page.locator('#client-verify').isVisible(),false);
 await page.evaluate(()=>{fixture.signedIn=true;fixture.mode='failure';});
 // A login response reconciles the synthetic session without reaching a provider.
 await page.locator('[data-auth-view="signin"]').first().click();
 await page.locator('#client-email').fill('fixture@example.com');await page.locator('#client-password').fill('Synthetic123');
 await page.locator('#client-login button[type=submit]').click();
 await page.locator('#client-signout').waitFor({state:'visible'});
 const before=page.url();await page.locator('#client-signout').click();
 await page.getByText('Sign out could not be completed',{exact:true}).waitFor();
 assert.equal(page.url(),before);assert.equal(await page.locator('#client-signout').isEnabled(),true);
 await context.route('https://esm.sh/**',r=>r.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:'export function createClient(){return {auth:{getSession:()=>new Promise(()=>{})}}}'}));
 await page.goto(origin+'/onboarding.html',{waitUntil:'domcontentloaded'});
 await page.locator('#access-panel').waitFor({state:'visible'});
 assert.match(await page.locator('#access-message').textContent(),/connection timed out/);
 assert.equal(await page.locator('#onboarding-app').isVisible(),false);
 assert.deepEqual(errors,[]);
 console.log('AUTH_RECOVERY_BROWSER_PASSED: timeout recovery, retained input, no late success, SMTP/rate-limit/invalid responses, confirmed email request, failed sign-out retained, onboarding session timeout. SDK/API fully mocked; no emails sent.');
}finally{await browser.close();}
