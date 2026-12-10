import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const source=readFileSync(new URL("../public/client-portal.js",import.meta.url),"utf8");
const errorFunction=source.slice(source.indexOf("function friendlyAuthError("),source.indexOf("function setupCaptcha("));
const friendly=vm.runInNewContext(errorFunction+"\nfriendlyAuthError");
test("auth email provider failures and throttling are actionable",()=>{
  assert.match(friendly({code:"over_email_send_rate_limit"}),/Wait/);
  assert.match(friendly({status:429}),/Too many emails/);
  assert.match(friendly({code:"email_address_not_authorized"}),/email service could not complete/);
  assert.match(friendly({message:"Error sending confirmation email"}),/contact Calvren support/);
});
test("email requests never promise inbox delivery or create accounts through legacy login",()=>{
  assert.match(source,/Password reset requested\. If an eligible account exists/);
  assert.match(source,/Sign-in link requested\. If your existing account is eligible/);
  assert.match(source,/If confirmation is required, check your inbox and spam folder/);
  assert.match(source,/shouldCreateUser:false/);
  assert.match(source,/const clientRedirectUrl="https:\/\/calvren\.ca\/client"/);
  assert.doesNotMatch(source,/link will arrive/);
});
