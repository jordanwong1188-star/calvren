import test,{after} from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {mkdtemp,readFile,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import ts from "typescript";
const temp=await mkdtemp(join(tmpdir(),"calvren-billing-"));
after(()=>rm(temp,{recursive:true,force:true}));
const src=await readFile(new URL("../server/billing.mts",import.meta.url),"utf8");
const js=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText;
const mail=await readFile(new URL("../server/customer-email.mts",import.meta.url),"utf8");
const mailJs=ts.transpileModule(mail,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText;
const hubSource=await readFile(new URL("../server/automation-hub.mts",import.meta.url),"utf8");
const hubJs=ts.transpileModule(hubSource,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText;
await writeFile(join(temp,"automation-hub.mjs"),hubJs);
await writeFile(join(temp,"customer-email.mjs"),mailJs);
await writeFile(join(temp,"billing.mjs"),js);
const {handleBilling}=await import(pathToFileURL(join(temp,"billing.mjs")).href);
const userId="5aafe427-dffc-429c-8a9b-1347f6b2ee4e";
const secret="whsec_webhooktest1234",priceId="price_123abc",subId="sub_123abc",customerId="cus_123abc";
const env=name=>({
  STRIPE_SECRET_KEY:"sk_test_fixture1234",STRIPE_WEBHOOK_SECRET:secret,
  STRIPE_PRICE_ID:priceId,STRIPE_SETUP_PRICE_ID:"price_setup123",
  STRIPE_GROWTH_SETUP_PRICE_ID:"price_growthsetup123",STRIPE_PRO_SETUP_PRICE_ID:"price_prosetup123",
  SUPABASE_URL:"https://fixture.supabase.co",
  SUPABASE_SECRET_KEY:"sb_secret_example",CALVREN_PUBLIC_URL:"https://calvren.pages.dev"
}[name]);
function fixture({member=null,clientId=null,subscriptionPrice=priceId,subscriptionStatus="active",emptyItems=false}={}){
  const calls=[],saved=[];
  const fetch=async (url,init={})=>{
    calls.push({url,init});
    if(url.endsWith("/auth/v1/user"))return new Response(JSON.stringify({id:userId,email:"client@example.com",
      email_confirmed_at:"2026-10-13T00:00:00Z"}));
    if(url.includes("/rest/v1/calvren_billing_memberships")){
      if(init.method==="POST"){saved.push(JSON.parse(init.body));return Response.json([saved.at(-1)]);}
      return Response.json(member?[member]:[]);
    }
    if(url.includes("/rest/v1/calvren_leads"))return Response.json([
      {data:{id:"1",status:"qualified",created_at:"2026-10-13T00:00:00Z"}}]);
    if(url.endsWith("/v1/prices/price_setup123"))return Response.json({id:"price_setup123",active:true,unit_amount:15000,currency:"cad",recurring:null});
    if(url.endsWith("/v1/prices/price_growthsetup123"))return Response.json({id:"price_growthsetup123",active:true,unit_amount:20000,currency:"cad",recurring:null});
    if(url.endsWith("/v1/prices/price_prosetup123"))return Response.json({id:"price_prosetup123",active:true,unit_amount:30000,currency:"cad",recurring:null});
    if(url.endsWith("/v1/prices/price_1UdQNVQ9mewkKyl5QjHsrRmy"))return Response.json({id:"price_1UdQNVQ9mewkKyl5QjHsrRmy",active:true,unit_amount:15000,currency:"cad",recurring:null});
    if(url.endsWith("/v1/prices/price_1UdQNXQ9mewkKyl5kPyVsg0a"))return Response.json({id:"price_1UdQNXQ9mewkKyl5kPyVsg0a",active:true,unit_amount:20000,currency:"cad",recurring:null});
    if(url.endsWith("/v1/prices/price_1UdQNYQ9mewkKyl5nvhwA3D1"))return Response.json({id:"price_1UdQNYQ9mewkKyl5nvhwA3D1",active:true,unit_amount:30000,currency:"cad",recurring:null});
    if(url.endsWith("/v1/prices/"+priceId))return Response.json({id:priceId,active:true,unit_amount:27500,
      currency:"cad",recurring:{interval:"month",interval_count:1}});
    if(url.endsWith("/v1/prices/price_growth123"))return Response.json({id:"price_growth123",active:true,unit_amount:49900,
      currency:"cad",recurring:{interval:"month",interval_count:1}});
    if(url.endsWith("/v1/prices/price_pro123"))return Response.json({id:"price_pro123",active:true,unit_amount:77500,
      currency:"cad",recurring:{interval:"month",interval_count:1}});
    if(url.endsWith("/v1/prices/price_1UaAOfQ9mewkKyl5rXDk02Ff"))return Response.json({id:"price_1UaAOfQ9mewkKyl5rXDk02Ff",active:true,unit_amount:24900,
      currency:"cad",recurring:{interval:"month",interval_count:1}});
    if(url.endsWith("/v1/prices/price_1UaAOiQ9mewkKyl5NubJPt0S"))return Response.json({id:"price_1UaAOiQ9mewkKyl5NubJPt0S",active:true,unit_amount:49900,
      currency:"cad",recurring:{interval:"month",interval_count:1}});
    if(url.endsWith("/v1/prices/price_1UbeD4Q9mewkKyl5J9C8cuMe"))return Response.json({id:"price_1UbeD4Q9mewkKyl5J9C8cuMe",active:true,unit_amount:24900,currency:"cad",recurring:{interval:"month",interval_count:1}});
    if(url.endsWith("/v1/prices/price_1UdENaQ9mewkKyl5MBpGJDZS"))return Response.json({id:"price_1UdENaQ9mewkKyl5MBpGJDZS",active:true,unit_amount:27500,currency:"cad",recurring:{interval:"month",interval_count:1}});
    if(url.endsWith("/v1/prices/price_1UbeD6Q9mewkKyl5iEgpMMQm"))return Response.json({id:"price_1UbeD6Q9mewkKyl5iEgpMMQm",active:true,unit_amount:49900,currency:"cad",recurring:{interval:"month",interval_count:1}});
    if(url.endsWith("/v1/prices/price_1UbeD7Q9mewkKyl5szjSTpZ6"))return Response.json({id:"price_1UbeD7Q9mewkKyl5szjSTpZ6",active:true,unit_amount:77500,currency:"cad",recurring:{interval:"month",interval_count:1}});
    if(url.endsWith("/v1/subscriptions/"+subId))return Response.json({
      id:subId,customer:customerId,status:subscriptionStatus,metadata:{auth_user_id:userId},
      items:{data:emptyItems?[]:[{price:{id:subscriptionPrice},current_period_end:1890000000}]}
    });
    if(url.includes("/v1/promotion_codes?"))return Response.json({data:[{id:"promo_1UQX7IQ9mewkKyl5lR0GMbi4",active:true,code:"CALVREN15",promotion:{coupon:"tlQfQM4u"}}]});
    if(url.endsWith("/v1/checkout/sessions"))return Response.json({url:"https://checkout.stripe.com/c/pay/cs_test_fixture"});
    if(url.endsWith("/v1/billing_portal/sessions"))return Response.json({url:"https://billing.stripe.com/p/session/test_fixture"});
    return Response.json({error:"Unknown test request"}, {status:500});
  };
  const deps={env,fetch,repository:{async consumeRateLimit(){return true;}}};
  const req=(path,method="GET",authorized=false,extra={})=>new Request("https://calvren.pages.dev/api/billing/"+path,{
    method,headers:{...(authorized?{Authorization:"Bearer verified.fake.jwt"}:{}),...extra.headers},
    ...(extra.body?{body:extra.body}:{})
  });
  return {deps,req,calls,saved,clientId};
}
function signedPayload(payload){
  const raw=JSON.stringify(payload),timestamp=Math.floor(Date.now()/1000);
  const digest=createHmac("sha256",secret).update(timestamp+"."+raw).digest("hex");
  return {raw,header:"t="+timestamp+",v1="+digest};
}
test("billing public price only comes from configured Stripe price",async()=>{
  const f=fixture();
  const response=await handleBilling(f.req("public"),f.deps);
  assert.equal(response.status,200);
  const value=await response.json();
  assert.equal(value.ready,true);
  assert.equal(value.amount,27500);
  assert.equal(value.first_payment,42500);
  assert.equal(value.plans.starter.ready,true);
  assert.equal(value.plans.growth.ready,false);
  assert.equal(value.plans.pro.checkout,"subscription");
  assert.equal(value.plans.growth.amount,49900);
  assert.equal(value.plans.pro.amount,77500);
});
test("server billing accepts least-privilege restricted Stripe test keys",async()=>{
  const f=fixture();
  f.deps.env=name=>name==="STRIPE_SECRET_KEY"?"rk_test_syntheticfixture123":env(name);
  const response=await handleBilling(f.req("public"),f.deps);
  assert.equal(response.status,200);
  const body=await response.json();
  assert.equal(body.ready,true);
  assert.equal(body.test_mode,true);
  const call=f.calls.find(x=>x.url.endsWith("/v1/prices/"+priceId));
  assert.equal(call.init.headers.Authorization,"Bearer rk_test_syntheticfixture123");
});
test("restricted live key enforces Stripe webhook livemode",async()=>{
  const f=fixture();
  f.deps.env=name=>name==="STRIPE_SECRET_KEY"?"rk_live_syntheticfixture123":env(name);
  const event={id:"evt_fixture",livemode:false,type:"customer.subscription.updated",
    data:{object:{id:subId,metadata:{auth_user_id:userId}}}};
  const signed=signedPayload(event);
  const response=await handleBilling(f.req("webhook","POST",false,{
    headers:{"Stripe-Signature":signed.header},body:signed.raw
  }),f.deps);
  assert.equal(response.status,400);
  assert.equal(f.saved.length,0);
});
test("unauthenticated checkout, client data, portal cannot be accessed",async()=>{
  const f=fixture();
  for(const path of ["checkout","portal","me","automation"]){
    const r=await handleBilling(f.req(path,path==="checkout"||path==="portal"?"POST":"GET"),f.deps);
    assert.equal(r.status,401,path);
  }
  assert.equal(f.calls.length,0,"No Stripe or database requests before identity verification.");
});
test("session creation uses authenticated user id, fixed server price, and return URLs",async()=>{
  const f=fixture();
  const response=await handleBilling(f.req("checkout","POST",true),f.deps);
  assert.equal(response.status,200);
  const request=f.calls.find(x=>x.url.endsWith("/v1/checkout/sessions"));
  const body=new URLSearchParams(request.init.body);
  assert.equal(body.get("allow_promotion_codes"),"true","Stripe Checkout alone must display promo-code entry.");
  assert.equal(body.get("discounts[0][promotion_code]"),null,"No website-managed code should be applied.");
  assert.equal(body.get("client_reference_id"),userId);
  assert.equal(body.get("subscription_data[metadata][auth_user_id]"),userId);
  assert.equal(body.get("customer_email"),"client@example.com");
  assert.equal(body.get("line_items[0][price]"),priceId);
  assert.equal(body.get("line_items[1][price]"),"price_setup123");
  assert.equal(body.get("success_url"),"https://calvren.ca/client.html?checkout=success");
  assert.equal(body.get("success_url").includes("next=onboarding"),false,
    "Stripe returns customers to a verified thank-you screen, not an automatic redirect.");
  assert.equal(body.get("mode"),"subscription");
  assert.equal(body.get("line_items[1][quantity]"),"1");
  assert.equal(body.get("cancel_url"),"https://calvren.ca/payment?plan=starter&checkout=canceled");
});
test("signed checkout completion fetches current subscription before granting access",async()=>{
  const f=fixture();
  const event={id:"evt_123",livemode:false,type:"checkout.session.completed",
    data:{object:{mode:"subscription",payment_status:"paid",subscription:subId,client_reference_id:userId}}};
  const signed=signedPayload(event);
  let response=await handleBilling(f.req("webhook","POST",false,{
    headers:{"Stripe-Signature":signed.header},body:signed.raw}),f.deps);
  assert.equal(response.status,200);
  assert.equal(f.saved.length,1);
  assert.equal(f.saved[0].auth_user_id,userId);
  assert.equal(f.saved[0].stripe_subscription_id,subId);
  assert.equal(f.saved[0].subscription_status,"active");
  assert.equal(f.saved[0].client_id,undefined,"Webhook must never auto-assign a tenant.");
});
test("forged, stale and wrong-mode webhooks cannot grant access",async()=>{
  const f=fixture();
  const event={id:"evt_123",livemode:false,type:"customer.subscription.updated",
    data:{object:{id:subId,metadata:{auth_user_id:userId}}}};
  const signed=signedPayload(event);
  for(const signature of ["t=1234567890,v1="+signed.header.split("v1=")[1],"t="+Math.floor(Date.now()/1000)+",v1="+"0".repeat(64)]){
    const result=await handleBilling(f.req("webhook","POST",false,{headers:{"Stripe-Signature":signature},body:signed.raw}),f.deps);
    assert.equal(result.status,400);
  }
  assert.equal(f.saved.length,0);
});
test("client automation data is strictly scoped to server-linked paid tenant",async()=>{
  const base={stripe_customer_id:customerId,stripe_subscription_id:subId,stripe_price_id:priceId,
    subscription_status:"active",current_period_end:"2030-01-01T00:00:00Z"};
  const noTenant=fixture({member:{...base,client_id:null}});
  const response=await handleBilling(noTenant.req("automation","GET",true),noTenant.deps);
  assert.equal((await response.json()).status,"setup_pending");
  assert.equal(noTenant.calls.some(x=>x.url.includes("/calvren_leads")),false);
  const linked=fixture({member:{...base,client_id:"abc_plumbing"}});
  const answer=await handleBilling(linked.req("automation","GET",true),linked.deps);
  assert.equal(answer.status,200);
  assert.equal((await answer.json()).status,"connected");
  const db=linked.calls.find(x=>x.url.includes("/calvren_leads"));
  assert.ok(db.url.includes("client_id=eq.abc_plumbing"));
  assert.ok(!db.url.includes("client_id=eq.others"));
});
test("subscription without payment cannot read tenant activity",async()=>{
  const f=fixture({member:{subscription_status:"canceled",client_id:"abc_plumbing"}});
  const response=await handleBilling(f.req("automation","GET",true),f.deps);
  assert.equal(response.status,403);
  assert.equal(f.calls.some(x=>x.url.includes("/calvren_leads")),false);
});

test("promotion code is entered only in Stripe hosted Checkout, not on Calvren",async()=>{
  const f=fixture();
  const request=new Request("https://calvren.pages.dev/api/billing/checkout",{
    method:"POST",headers:{"Authorization":"Bearer verified.fake.jwt","Content-Type":"application/json"},
    body:JSON.stringify({discount_code:"made-up"})
  });
  const response=await handleBilling(request,f.deps);
  assert.equal(response.status,200,"Obsolete site promo field must not affect checkout.");
  assert.equal(f.calls.some(x=>x.url.includes("/v1/promotion_codes?")),false);
  const sent=f.calls.find(x=>x.url.endsWith("/v1/checkout/sessions"));
  const params=new URLSearchParams(sent.init.body);
  assert.equal(params.get("allow_promotion_codes"),"true");
  assert.equal(params.get("discounts[0][promotion_code]"),null);
  assert.equal(params.get("line_items[0][price]"),priceId);
  assert.equal(params.get("line_items[1][price]"),"price_setup123");
});
test("public pricing page has no discount solicitation",async()=>{
  const page=await readFile(new URL("../public/payment.html",import.meta.url),"utf8");
  const client=await readFile(new URL("../public/client-portal.js",import.meta.url),"utf8");
  assert.ok(!page.includes("discount-code"));
  assert.ok(!page.includes("Negotiated discount"));
  assert.ok(!client.includes("discount-code"));
});

test("welcome email integration never triggers before payment is verified",async()=>{
  const f=fixture();
  const response=await handleBilling(f.req("checkout","POST",true),f.deps);
  assert.equal(response.status,200);
  assert.equal(f.calls.some(c=>c.url.includes("api.resend.com")),false);
});

test("Growth is blocked until the verified recurring Stripe price is configured",async()=>{
  const f=fixture();
  const response=await handleBilling(f.req("checkout","POST",true,{
    body:JSON.stringify({plan:"growth"}),headers:{"Content-Type":"application/json"}
  }),f.deps);
  assert.equal(response.status,503);
  assert.equal(f.calls.some(c=>c.url.endsWith("/v1/checkout/sessions")),false);
});
test("unknown and forged tier selections cannot open checkout",async()=>{
  const f=fixture();
  for(const plan of ["enterprise",null,{"admin":true}]){
    const response=await handleBilling(f.req("checkout","POST",true,{
      body:JSON.stringify({plan}),headers:{"Content-Type":"application/json"}
    }),f.deps);
    assert.equal(response.status,400);
  }
  assert.equal(f.calls.some(c=>c.url.endsWith("/v1/checkout/sessions")),false);
});
test("unconfigured Pro is unavailable instead of charging the wrong tier",async()=>{
  const f=fixture();
  const response=await handleBilling(f.req("checkout","POST",true,{
    body:JSON.stringify({plan:"pro"}),headers:{"Content-Type":"application/json"}
  }),f.deps);
  assert.equal(response.status,503);
  assert.equal(f.calls.some(c=>c.url.endsWith("/v1/checkout/sessions")),false);
});
test("clients cannot override the Stripe price ID in the request body",async()=>{
  const f=fixture();
  const response=await handleBilling(f.req("checkout","POST",true,{
    body:JSON.stringify({plan:"starter",price_id:"price_attacker"}),headers:{"Content-Type":"application/json"}
  }),f.deps);
  assert.equal(response.status,200);
  const call=f.calls.find(c=>c.url.endsWith("/v1/checkout/sessions"));
  assert.equal(new URLSearchParams(call.init.body).get("line_items[0][price]"),priceId);
});
test("verified subscriber resolves Starter features without trusting client claims",async()=>{
  const f=fixture({member:{stripe_price_id:priceId,subscription_status:"active",current_period_end:"2030-01-01T00:00:00Z"}});
  const response=await handleBilling(f.req("me","GET",true),f.deps);
  assert.equal(response.status,200);
  const body=await response.json();
  assert.equal(body.plan,"starter");
  assert.deepEqual(body.included_features,["lead_response","booking"]);
});

test("monthly reporting is paywalled, plan-gated and scoped to the linked business",async()=>{
  const starter=fixture({member:{stripe_price_id:priceId,subscription_status:"active",
    current_period_end:"2030-01-01T00:00:00Z",client_id:"abc_plumbing"}});
  assert.equal((await handleBilling(starter.req("report?month=2026-10","GET",true),starter.deps)).status,403);
  const growth=fixture({member:{stripe_price_id:"price_growth123",subscription_status:"active",
    current_period_end:"2030-01-01T00:00:00Z",client_id:"abc_plumbing"}});
  growth.deps.env=name=>name==="STRIPE_GROWTH_PRICE_ID"?"price_growth123":env(name);
  const baseFetch=growth.deps.fetch;
  growth.deps.fetch=(url,init)=>{
    if(url.includes("/rest/v1/calvren_leads?"))return Response.json([
      {data:{created_at:"2026-10-02T12:00:00Z",status:"new"}},
      {data:{created_at:"2026-10-04T12:00:00Z",status:"qualified"}},
      {data:{created_at:"2026-09-18T12:00:00Z",status:"booked"}}
    ]);
    if(url.includes("/rest/v1/calvren_appointments?"))return Response.json([
      {starts_at:"2026-10-10T12:00:00Z",data:{status:"booked"}},
      {starts_at:"2026-11-10T12:00:00Z",data:{status:"booked"}}
    ]);
    return baseFetch(url,init);
  };
  const response=await handleBilling(growth.req("report?month=2026-10","GET",true),growth.deps);
  assert.equal(response.status,200);
  const report=await response.json();
  assert.equal(report.plan,"growth");
  assert.deepEqual(report.metrics,{leads:2,qualified:1,booked_appointments:1});
  assert.equal(report.partial,false);
  for(const call of growth.calls.filter(c=>c.url.includes("/rest/v1/calvren_")))
    assert.ok(call.url.includes("client_id=eq.abc_plumbing")||call.url.includes("billing_memberships"));
  assert.equal((await handleBilling(growth.req("report?month=bad","GET",true),growth.deps)).status,400);
});

test("configured Growth and Pro both create secure, correctly priced Stripe Checkout Sessions",async()=>{
  const f=fixture();
  f.deps.env=name=>({
    STRIPE_GROWTH_PRICE_ID:"price_growth123",STRIPE_PRO_PRICE_ID:"price_pro123",
      STRIPE_GROWTH_SETUP_PRICE_ID:"price_growthsetup123",STRIPE_PRO_SETUP_PRICE_ID:"price_prosetup123"
  }[name]||env(name));
  const pub=await (await handleBilling(f.req("public"),f.deps)).json();
  assert.equal(pub.plans.starter.ready,true);
  assert.equal(pub.plans.growth.ready,true);
  assert.equal(pub.plans.pro.ready,true);
  assert.equal(pub.plans.growth.amount,49900);
  assert.equal(pub.plans.growth.setup_amount,20000);
  assert.equal(pub.plans.growth.first_payment,69900);
  assert.equal(pub.plans.pro.amount,77500);
  assert.equal(pub.plans.pro.setup_amount,30000);
  assert.equal(pub.plans.pro.first_payment,107500);
  for(const [plan,expectedPrice,expectedSetup] of [["growth","price_growth123","price_growthsetup123"],["pro","price_pro123","price_prosetup123"]]){
    const response=await handleBilling(f.req("checkout","POST",true,{
      body:JSON.stringify({plan}),headers:{"Content-Type":"application/json"}
    }),f.deps);
    assert.equal(response.status,200,plan);
    const sent=f.calls.filter(call=>call.url.endsWith("/v1/checkout/sessions")).at(-1);
    const params=new URLSearchParams(sent.init.body);
    assert.equal(params.get("line_items[0][price]"),expectedPrice);
    assert.equal(params.get("line_items[1][price]"),expectedSetup);
    assert.equal(params.get("subscription_data[metadata][requested_plan]"),plan);
    assert.equal(params.get("cancel_url"),"https://calvren.ca/payment?plan="+plan+"&checkout=canceled");
  }
});
test("signed subscription webhooks recognize Growth and Pro from the actual Stripe price",async()=>{
  for(const [plan,matchedPrice] of [["growth","price_growth123"],["pro","price_pro123"]]){
    const f=fixture({subscriptionPrice:matchedPrice});
    f.deps.env=name=>({
      STRIPE_GROWTH_PRICE_ID:"price_growth123",STRIPE_PRO_PRICE_ID:"price_pro123",
      STRIPE_GROWTH_SETUP_PRICE_ID:"price_growthsetup123",STRIPE_PRO_SETUP_PRICE_ID:"price_prosetup123"
    }[name]||env(name));
    const event={id:"evt_"+plan,livemode:false,type:"checkout.session.completed",
      data:{object:{mode:"subscription",payment_status:"paid",subscription:subId,client_reference_id:userId}}};
    const signature=signedPayload(event);
    const response=await handleBilling(f.req("webhook","POST",false,{
      headers:{"Stripe-Signature":signature.header},body:signature.raw
    }),f.deps);
    assert.equal(response.status,200,plan);
    assert.equal(f.saved.length,1);
    assert.equal(f.saved[0].stripe_price_id,matchedPrice);
  }
});
test("live Stripe prices remain pinned to the three verified new recurring catalog items",async()=>{
  const f=fixture();
  f.deps.env=name=>({
    STRIPE_SECRET_KEY:"rk_live_syntheticfixture123",
    STRIPE_GROWTH_PRICE_ID:"price_old_growth",
    STRIPE_PRO_PRICE_ID:"price_old_pro"
  }[name]||env(name));
  const response=await handleBilling(f.req("public"),f.deps);
  const data=await response.json();
  assert.equal(data.ready,true);
  assert.equal(data.test_mode,false);
  assert.equal(data.plans.starter.amount,27500);
  assert.ok(f.calls.some(call=>call.url.endsWith("/v1/prices/price_1UdENaQ9mewkKyl5MBpGJDZS")));
  assert.equal(data.plans.growth.ready,true);
  assert.equal(data.plans.pro.ready,true);
  assert.ok(f.calls.some(call=>call.url.endsWith("/v1/prices/price_1UbeD6Q9mewkKyl5iEgpMMQm")));
  assert.ok(f.calls.some(call=>call.url.endsWith("/v1/prices/price_1UbeD7Q9mewkKyl5szjSTpZ6")));
  assert.ok(!f.calls.some(call=>call.url.endsWith("/v1/prices/price_old_growth")));
});

test("grandfathered live Starter/Growth/Pro subscribers retain plan access after repricing",async()=>{
  for(const [expectedPlan,oldPrice] of [
    ["starter","price_1UQWVeQ9mewkKyl5kv85ccXb"],
    ["starter","price_1UbeD4Q9mewkKyl5J9C8cuMe"],
    ["growth","price_1Ua3rFQ9mewkKyl5dIhzjarI"],
    ["pro","price_1Ua3rNQ9mewkKyl5TrGGeeQU"]
  ]){
    const f=fixture({member:{stripe_price_id:oldPrice,subscription_status:"active",
      current_period_end:"2030-01-01T00:00:00Z"}});
    f.deps.env=name=>name==="STRIPE_SECRET_KEY"?"rk_live_syntheticfixture123":env(name);
    const response=await handleBilling(f.req("me","GET",true),f.deps);
    assert.equal(response.status,200);
    const body=await response.json();
    assert.equal(body.plan,expectedPlan);
    assert.equal(body.paid,true);
    assert.ok(body.included_features.includes("lead_response"));
  }
});
test("re-priced live subscriptions assign the correct signed webhook entitlements",async()=>{
  for(const [expectedPlan,price] of [
    ["growth","price_1UbeD6Q9mewkKyl5iEgpMMQm"],
    ["pro","price_1UbeD7Q9mewkKyl5szjSTpZ6"]
  ]){
    const f=fixture({subscriptionPrice:price});
    f.deps.env=name=>name==="STRIPE_SECRET_KEY"?"rk_live_syntheticfixture123":env(name);
    const event={id:"evt_live_"+expectedPlan,livemode:true,type:"checkout.session.completed",
      data:{object:{mode:"subscription",payment_status:"paid",
        subscription:subId,client_reference_id:userId}}};
    const signed=signedPayload(event);
    const response=await handleBilling(f.req("webhook","POST",false,{
      headers:{"Stripe-Signature":signed.header},body:signed.raw
    }),f.deps);
    assert.equal(response.status,200);
    assert.equal(f.saved.length,1);
    assert.equal(f.saved[0].stripe_price_id,price);
  }
});

function receptionistFixture(){
  const f=fixture(),baseFetch=f.deps.fetch;
  f.deps.env=name=>({STRIPE_RECEPTIONIST_PRICE_ID:"price_receptionist425",STRIPE_RECEPTIONIST_SETUP_PRICE_ID:"price_receptionistsetup515"}[name]||env(name));
  f.deps.fetch=async(url,init={})=>{
    if(url.endsWith('/prices/price_receptionist425'))return Response.json({id:"price_receptionist425",active:true,currency:"cad",unit_amount:42500,recurring:{interval:"month",interval_count:1}});
    if(url.endsWith('/prices/price_receptionistsetup515'))return Response.json({id:"price_receptionistsetup515",active:true,currency:"cad",unit_amount:51500,recurring:null});
    return baseFetch(url,init);
  };
  return f;
}
test("receptionist checkout is quote-only and cannot create a Stripe session",async()=>{
  const f=receptionistFixture();
  for(const payload of [{plan:"receptionist"},{plan:"receptionist",accept_setup_terms:true}]){
    const response=await handleBilling(f.req("checkout","POST",true,{body:JSON.stringify(payload)}),f.deps);
    assert.equal(response.status,409);
    const result=await response.json();
    assert.equal(result.quote_url,"/contact.html?workflow=ai-receptionist#project-form");
    assert.match(result.error,/custom quote/i);
  }
  assert.ok(!f.calls.some(c=>c.url.endsWith("/checkout/sessions")),
    "Neither old account selections nor forged requests may open fixed receptionist checkout");
});
test("public billing offers quote URL without exposing receptionist prices",async()=>{
  const f=receptionistFixture();
  const response=await handleBilling(f.req("public"),f.deps);
  assert.equal(response.status,200);
  const body=await response.json();
  assert.equal(body.ready,true);
  assert.equal(body.plans.starter.ready,true);
  assert.equal(body.plans.receptionist.checkout,"quote");
  assert.equal(body.plans.receptionist.ready,false);
  assert.equal(body.plans.receptionist.quote_url,"/contact.html?workflow=ai-receptionist#project-form");
  for(const key of ["amount","setup_amount","first_payment"])
    assert.equal(Object.hasOwn(body.plans.receptionist,key),false);
  assert.ok(!f.calls.some(c=>c.url.endsWith("/prices/price_receptionist425")));
  assert.ok(!f.calls.some(c=>c.url.endsWith("/prices/price_receptionistsetup515")));
});
test("verified receptionist payment grants setup entitlement without claiming voice activation",async()=>{
  const f=fixture({member:{auth_user_id:userId,stripe_customer_id:customerId,stripe_subscription_id:subId,stripe_price_id:"price_1UcywrQ9mewkKyl5NAYObAFI",subscription_status:"active",current_period_end:"2030-01-01T00:00:00Z",client_id:"business_fixture",welcome_email_sent_at:"2026-11-17"}});
  f.deps.env=name=>name==="STRIPE_SECRET_KEY"?"sk_live_fixture123":env(name);
  const body=await (await handleBilling(f.req("me","GET",true),f.deps)).json();
  assert.equal(body.plan,"receptionist");assert.equal(body.paid,true);assert.equal(body.activation,"pending");
  assert.deepEqual(body.included_features,["ai_receptionist_setup"]);
  const automation=await (await handleBilling(f.req("automation","GET",true),f.deps)).json();
  assert.equal(automation.status,"setup_pending");
});
test("invoice payment failure resolves current subscription and does not trust a stale event status",async()=>{
  const f=fixture(),baseFetch=f.deps.fetch;
  f.deps.fetch=async(url,init)=>{
    if(url.endsWith('/invoices/in_fixture'))return Response.json({parent:{type:"subscription_details",subscription_details:{subscription:subId}}});
    if(url.endsWith('/subscriptions/'+subId))return Response.json({id:subId,customer:customerId,status:"past_due",metadata:{auth_user_id:userId},items:{data:[{price:{id:priceId}}]}});
    return baseFetch(url,init);
  };
  const signed=signedPayload({id:"evt_fixture",livemode:false,type:"invoice.payment_failed",data:{object:{id:"in_fixture",status:"paid"}}});
  const response=await handleBilling(f.req("webhook","POST",false,{headers:{"Stripe-Signature":signed.header},body:signed.raw}),f.deps);
  assert.equal(response.status,200);assert.equal(f.saved[0].subscription_status,"past_due");
});
test("risk webhook resolves invoice payments and records a review without changing subscriptions",async()=>{
  const f=fixture(),baseFetch=f.deps.fetch;
  f.deps.fetch=async(url,init)=>{
    if(url.includes('/invoice_payments?'))return Response.json({data:[{id:"inpay_fixture",invoice:"in_fixture"}],has_more:false});
    if(url.endsWith('/invoices/in_fixture'))return Response.json({parent:{type:"subscription_details",subscription_details:{subscription:subId}}});
    if(url.includes('stripe_subscription_id=eq.'))return Response.json([{auth_user_id:userId}]);
    return baseFetch(url,init);
  };
  const signed=signedPayload({id:"evt_riskfixture",livemode:false,type:"charge.refunded",data:{object:{id:"ch_fixture",payment_intent:"pi_fixture"}}});
  const response=await handleBilling(f.req("webhook","POST",false,{headers:{"Stripe-Signature":signed.header},body:signed.raw}),f.deps);
  assert.equal(response.status,200);assert.equal((await response.json()).review_required,true);
  assert.equal(f.saved.length,0,"Partial refunds must not automatically cancel a customer's plan");
});

test("terminal webhook revokes membership even if subscription items disappeared",async()=>{
 const f=fixture({subscriptionStatus:"canceled",emptyItems:true,member:{auth_user_id:userId,stripe_subscription_id:subId,stripe_price_id:priceId,subscription_status:"active",current_period_end:"2030-01-01T00:00:00Z"}});
 const event=signedPayload({id:"evt_terminal",livemode:false,type:"customer.subscription.deleted",data:{object:{id:subId,metadata:{auth_user_id:userId}}}});
 const result=await handleBilling(f.req("webhook","POST",false,{headers:{"Stripe-Signature":event.header},body:event.raw}),f.deps);
 assert.equal(result.status,200);assert.equal(f.saved[0].subscription_status,"canceled");assert.equal(f.saved[0].stripe_price_id,priceId);
});
test("delayed cancellation of replaced subscription cannot revoke replacement",async()=>{
 const f=fixture({subscriptionStatus:"canceled",member:{auth_user_id:userId,stripe_subscription_id:"sub_replacement",stripe_price_id:priceId,subscription_status:"active",current_period_end:"2030-01-01T00:00:00Z"}});
 const event=signedPayload({id:"evt_old",livemode:false,type:"customer.subscription.deleted",data:{object:{id:subId,metadata:{auth_user_id:userId}}}});
 const result=await handleBilling(f.req("webhook","POST",false,{headers:{"Stripe-Signature":event.header},body:event.raw}),f.deps);
 assert.equal(result.status,200);assert.equal(f.saved.length,0);
});

test("past due subscribers must recover billing instead of creating a duplicate subscription",async()=>{
 const f=fixture({member:{stripe_subscription_id:subId,stripe_customer_id:customerId,stripe_price_id:priceId,subscription_status:"past_due"}});
 const response=await handleBilling(f.req("checkout","POST",true),f.deps);
 assert.equal(response.status,409);assert.ok(!f.calls.some(x=>x.url.endsWith("/checkout/sessions")));
});
test("missing paid period never grants dashboard access",async()=>{
 const f=fixture({member:{stripe_price_id:priceId,subscription_status:"active",current_period_end:null}});
 const response=await handleBilling(f.req("me","GET",true),f.deps);assert.equal((await response.json()).paid,false);
});

/* Stateful, isolated fixture: no requests to real Stripe, Supabase or Resend. */
function welcomeLifecycle({mailFailures=0,confirmed=true,subscriptionStatus="active"}={}){
 const f=fixture({subscriptionStatus}),base=f.deps.fetch,mail=[],writes=[];
 let member=null;
 f.deps.env=name=>({RESEND_API_KEY:"re_synthetic_fixture",NOTIFICATION_FROM_EMAIL:"hello@example.com"}[name]||env(name));
 f.deps.fetch=async(url,init={})=>{
   const u=new URL(url),method=init.method||"GET";
   if(u.pathname==="/rest/v1/calvren_billing_memberships"){
     if(method==="POST"||method==="PATCH"){
       const data=JSON.parse(init.body);
       assert.equal(method==="PATCH"?u.searchParams.get("auth_user_id"):"eq."+data.auth_user_id,"eq."+userId);
       member={...member,...data};writes.push({method,data});
       return Response.json([member]);
     }
     return Response.json(member?[member]:[]);
   }
   if(u.pathname==="/auth/v1/admin/users/"+userId){
     return Response.json({id:userId,email:"client@example.com",email_confirmed_at:confirmed?"2026-10-13T00:00:00Z":null});
   }
   if(url==="https://api.resend.com/emails"){
     mail.push({headers:init.headers,body:JSON.parse(init.body)});
     assert.ok(member&&member.subscription_status==="active","Persist verified membership before sending");
     if(mail.length<=mailFailures)return Response.json({error:"fixture failure"},{status:503});
     return Response.json({id:"fixture_email"});
   }
   return base(url,init);
 };
 const webhook=async()=>{const e=signedPayload({id:"evt_welcome_fixture",livemode:false,type:"checkout.session.completed",data:{object:{mode:"subscription",payment_status:"paid",subscription:subId,client_reference_id:userId}}});return handleBilling(f.req("webhook","POST",false,{headers:{"Stripe-Signature":e.header},body:e.raw}),f.deps);};
 return {f,mail,writes,webhook};
}
test("verified payment automatically sends secure onboarding email once across duplicate webhooks and login",async()=>{
 const x=welcomeLifecycle();
 assert.equal((await x.webhook()).status,200);
 assert.equal(x.mail.length,1);
 assert.deepEqual(x.mail[0].body.to,["client@example.com"]);
 assert.match(x.mail[0].body.subject,/Welcome to Calvren/);
 assert.match(x.mail[0].body.html,/https:\/\/calvren\.pages\.dev\/onboarding\.html/);
 assert.equal(x.mail[0].headers["Idempotency-Key"],"calvren-welcome-"+userId);
 assert.ok(x.writes.some(w=>w.method==="PATCH"&&w.data.welcome_email_sent_at));
 assert.equal((await x.webhook()).status,200);
 assert.equal((await handleBilling(x.f.req("me","GET",true),x.f.deps)).status,200);
 assert.equal(x.mail.length,1);
});
test("failed welcome delivery remains retryable and is recorded only after provider success",async()=>{
 const x=welcomeLifecycle({mailFailures:1});
 assert.equal((await x.webhook()).status,200);
 assert.equal(x.mail.length,1);
 assert.equal(x.writes.some(w=>w.method==="PATCH"),false);
 assert.equal((await handleBilling(x.f.req("me","GET",true),x.f.deps)).status,200);
 assert.equal(x.mail.length,2);
 assert.equal(x.mail[0].headers["Idempotency-Key"],x.mail[1].headers["Idempotency-Key"]);
 assert.ok(x.writes.some(w=>w.method==="PATCH"&&w.data.welcome_email_sent_at));
 assert.equal((await handleBilling(x.f.req("me","GET",true),x.f.deps)).status,200);
 assert.equal(x.mail.length,2);
});
test("unverified email or unpaid subscription cannot send welcome mail from signed checkout",async()=>{
 for(const opts of [{confirmed:false},{subscriptionStatus:"past_due"}]){
   const x=welcomeLifecycle(opts);
   assert.equal((await x.webhook()).status,200);
   assert.equal(x.mail.length,0);
   assert.equal(x.writes.some(w=>w.method==="PATCH"),false);
 }
});
