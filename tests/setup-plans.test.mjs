import test from "node:test";
import assert from "node:assert/strict";
import {makePlan,makeDemoDraft,assess} from "../server/setup-planner.mts";
import {handleSetupPlans} from "../server/setup-plans.mts";
const scope={business_name:"Example services",industry:"home_services",tier:"growth",modules:["reviews"],services:"Routine repairs",hours:"9–5",channels:"Website",handoff:"Escalate urgent requests",timezone:"America/Vancouver"};
const ready={database:true,stripe:true,openai:true,twilio:true,google:true,email:true,retell:true};
const id="3d0be3a9-7897-4df7-9ef8-bce6ff45f957";
const env=k=>({SUPABASE_URL:"https://fixture.supabase.co",SUPABASE_SECRET_KEY:"sb_secret_fixture"})[k];
const request=(path="",method="GET",body)=>new Request("https://calvren.ca/api/conversion/setup-plans"+path,{method,...(body?{headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{})});
test("resolves dependencies, QA and human gates",()=>{
 const p=makePlan(scope);assert.deepEqual(p.scope.modules,["lead","booking","reviews"]);assert.ok(p.tasks.some(t=>t.id==="approval"));assert.ok(p.tasks.some(t=>t.id==="test-reviews"));
 assert.equal(assess(p,p.tasks.map(t=>t.id),ready).review_ready,true);assert.equal(assess(p,p.tasks.map(t=>t.id),{...ready,google:false}).review_ready,false);
});
test("unavailable products and wrong tier block review",()=>{
 const p=makePlan({...scope,tier:"starter",modules:["voice","quotes","reviews"]});
 assert.ok(p.blocked.some(x=>x.includes("not available")));assert.ok(p.blocked.some(x=>x.includes("does not match")));assert.equal(assess(p,p.tasks.map(t=>t.id),ready).review_ready,false);
});
test("reject invalid industry, module, time zone, credential and checklist input",()=>{
 for(const changes of [{industry:"constructor"},{modules:["unknown"]},{timezone:"not/timezone"},{services:"sk-proj-abcdefghijklmnop12345"}])assert.throws(()=>makePlan({...scope,...changes}));
 assert.throws(()=>assess(makePlan(scope),["fake-task"],ready));
});
test("unsigned owner requests never touch storage",async()=>{
 let called=false;const result=await handleSetupPlans(request(),{env,authorized:false,fetcher:async()=>{called=true;throw Error();}});assert.equal(result.status,401);assert.equal(called,false);
});
test("preview is pure, no storage or external AI calls",async()=>{
 const result=await handleSetupPlans(request("/preview","POST",scope),{env,authorized:true,fetcher:async()=>{throw Error("Unexpected network");}});assert.equal(result.status,200);assert.ok((await result.json()).plan.tasks.length>5);
});
test("idempotent save, optimistic revision, no activation route",async()=>{
 let row=null;
 const fetcher=async(url,init)=>{
  const u=new URL(url);assert.equal(u.pathname,"/rest/v1/calvren_setup_plans");
  if(init.method==="POST"){if(row)return Response.json([]);row={...JSON.parse(init.body),revision:1,completed:[],archived:false,created_at:"2026-12-06T00:00:00Z",updated_at:"2026-12-06T00:00:00Z"};return Response.json([row]);}
  if(init.method==="PATCH"){if(u.searchParams.get("revision")!=="eq."+row.revision)return Response.json([]);row={...row,...JSON.parse(init.body)};return Response.json([row]);}
  return Response.json(row?[row]:[]);
 };
 const deps={env,authorized:true,fetcher};
 assert.equal((await handleSetupPlans(request("","POST",{id,scope}),deps)).status,201);
 assert.equal((await handleSetupPlans(request("","POST",{id,scope}),deps)).status,200);
 assert.equal((await handleSetupPlans(request("","POST",{id,scope:{...scope,business_name:"Different"}}),deps)).status,409);
 assert.equal((await handleSetupPlans(request("/"+id,"PATCH",{revision:1,active:true}),deps)).status,400);
 const updated=await handleSetupPlans(request("/"+id,"PATCH",{revision:1,completed:["scope"]}),deps);
 assert.equal(updated.status,200);assert.equal((await updated.json()).record.revision,2);
 assert.equal((await handleSetupPlans(request("/"+id,"PATCH",{revision:1,completed:[]}),deps)).status,409);
 assert.equal((await handleSetupPlans(request("/"+id+"/activate","POST",{}),deps)).status,404);
});

test("generates valid inactive demo with no real contact fields or enabled delivery",()=>{
 const p=makePlan({...scope,services:"Drain cleaning\nLeak repair"});
 const d=makeDemoDraft(p,"setup-demo-synthetic");
 assert.deepEqual(d.services,["Drain cleaning","Leak repair"]);
 assert.equal(d.active,false);assert.equal(d.mode,"demo");assert.equal(d.booking_enabled,false);assert.equal(d.follow_up_enabled,false);
 assert.equal(d.phone_number,"");assert.equal(d.email,"");assert.equal(d.notification_email,"");
 assert.equal(d.calendar.provider,"demo");assert.match(d.description,/synthetic rehearsal/i);
 assert.throws(()=>makeDemoDraft(makePlan({...scope,timezone:""}),"setup-demo-synthetic"));
 assert.throws(()=>makeDemoDraft(makePlan({...scope,services:""}),"setup-demo-synthetic"));
});
test("demo generation does not use database or call a provider",async()=>{
 const result=await handleSetupPlans(request("/demo-draft","POST",scope),{env,authorized:true,fetcher:async()=>{throw Error("Unexpected network");}});
 assert.equal(result.status,200);const {config}=await result.json();assert.equal(config.active,false);assert.equal(config.mode,"demo");
});
