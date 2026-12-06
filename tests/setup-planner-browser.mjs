import assert from "node:assert/strict";
import {chromium} from "playwright";
import {makePlan,makeDemoDraft,catalogue,assess} from "../server/setup-planner.mts";
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:390,height:844}});
const errors=[];page.on("pageerror",error=>errors.push(error.message));
const ready={database:true,stripe:true,openai:true,twilio:true,google:true,email:true,retell:false};
let saved=null;
const respond=(route,data,status=200)=>route.fulfill({status,contentType:"application/json",body:JSON.stringify(data)});
await page.route("**/api/**",async route=>{
 const req=route.request(),path=new URL(req.url()).pathname;
 if(path==="/api/conversion/status")return respond(route,{ok:true,readiness:{database:false,production:false,mode:"demo",providers:{},issues:[]}});
 if(path.endsWith("/setup-plans/catalogue"))return respond(route,{ok:true,...catalogue(),readiness:ready});
 if(path.endsWith("/setup-plans/demo-draft"))return respond(route,{ok:true,config:makeDemoDraft(makePlan(req.postDataJSON()),"setup-demo-browser")});
 if(path.endsWith("/setup-plans/preview")){const plan=makePlan(req.postDataJSON());return respond(route,{ok:true,plan,assessment:assess(plan,[],ready)});}
 if(path.endsWith("/setup-plans")&&req.method()==="POST"){const input=req.postDataJSON(),plan=makePlan(input.scope);saved={id:input.id,revision:1,archived:false,plan,assessment:assess(plan,[],ready)};return respond(route,{ok:true,record:saved},201);}
 if(path.endsWith("/setup-plans")&&req.method()==="GET")return respond(route,{ok:true,records:saved?[saved]:[]});
 if(saved&&path.endsWith(saved.id)&&req.method()==="PATCH"){const payload=req.postDataJSON();saved={...saved,revision:saved.revision+1,assessment:assess(saved.plan,payload.completed,ready)};return respond(route,{ok:true,record:saved});}
 return respond(route,{error:"Unexpected synthetic route"},404);
});
try{
 await page.goto((process.env.CALVREN_TEST_SITE||"http://127.0.0.1:8080")+"/operator.html");
 assert.equal(await page.locator("#operator-os").isVisible(),false);
 await page.locator("#operator-token").fill("synthetic-owner-token-at-least-32-chars");
 await page.locator("#operator-auth button[type=submit]").click();
 await page.locator("#os-load").click();
 await page.getByText("Planning workspace loaded.",{exact:false}).waitFor();
 await page.locator("#os-name").fill("Synthetic home services");
 await page.locator("#os-industry").selectOption("home_services");
 await page.locator("#os-services").fill("Routine repairs");await page.locator("#os-hours").fill("9–5");
 await page.locator("#os-channels").fill("Website");await page.locator("#os-handoff").fill("Urgent to owner");
 await page.locator("#os-timezone").fill("America/Vancouver");
 await page.locator("#os-form button[type=submit]").click();
 await page.getByText("Draft generated.",{exact:false}).waitFor();
 await page.getByRole("button",{name:"Save setup draft",exact:true}).click();
 await page.getByText("Saved. No customer automation has changed.",{exact:true}).waitFor();
 await page.locator("#os-plan .os-task input").first().check();
 await page.getByRole("button",{name:"Save checklist progress",exact:true}).click();
 await page.getByText("Progress saved. Activation remains separate.").waitFor();
 assert.equal(saved.assessment.progress.done,1);
 page.once("dialog",dialog=>dialog.accept());
 await page.getByRole("button",{name:"Stage inactive demo config",exact:true}).click();
 await page.getByText("Inactive rehearsal configuration staged in the existing client editor.",{exact:true}).waitFor();
 const config=JSON.parse(await page.locator("#operator-client-config").inputValue());
 assert.equal(config.mode,"demo");assert.equal(config.active,false);assert.equal(config.booking_enabled,false);assert.equal(config.phone_number,"");
 await page.locator("#operator-disconnect").click();
 assert.equal(await page.locator("#operator-os").isVisible(),false);
 assert.equal(await page.locator("#os-name").inputValue(),"");
 assert.equal(await page.locator("#os-plan").textContent(),"");
 assert.deepEqual(errors,[]);
 console.log("CALVREN_OS_BROWSER_PASSED");
}finally{await browser.close();}
