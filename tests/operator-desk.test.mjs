import test from "node:test";import assert from "node:assert/strict";
import {buildDirectory,nextStep,draftFromOnboarding} from "../public/operator-desk.mjs";
const record={auth_user_id:"customer-a",status:"submitted",billing_state:"eligible",linked_client_id:null,form:{business_name:"Same name",industry:"Cleaning",services:"Window cleaning; gutter cleaning",business_hours:"Monday to Friday 8am–4pm",timezone:"America/Vancouver",qualifying_questions:"Which service? Which area?",description:"Exterior cleaning"}};
test("never merge by name; use exact membership ID only",()=>{
 const client={id:"a",business_name:"Same name",mode:"live",active:true};
 assert.equal(buildDirectory([record],[client]).length,2);
 const linked=buildDirectory([{...record,linked_client_id:"a"}],[client]);
 assert.equal(linked.length,1);assert.equal(linked[0].client.id,"a");
 assert.equal(nextStep(linked[0])[0],"onboarding");
});
test("inactive live and demo draft never enable customer actions or infer real hours",()=>{
 const live=draftFromOnboarding(record,{id:"draft-a",mode:"live",template:{}});
 assert.equal(live.active,false);assert.equal(live.booking_enabled,false);assert.equal(live.follow_up_enabled,false);assert.equal(live.phone_number,"");assert.equal(live.notification_email,"");assert.ok(Object.values(live.business_hours).every(x=>x===null));assert.deepEqual(live.services,["Window cleaning","gutter cleaning"]);
 const demo=draftFromOnboarding(record,{id:"draft-b",mode:"demo",template:{}});
 assert.equal(demo.mode,"demo");assert.equal(demo.active,false);assert.equal(demo.business_hours["1"].open,"09:00");assert.equal(demo.qualifying_questions.length,2);
 assert.throws(()=>draftFromOnboarding({...record,status:"draft"},{id:"draft",mode:"demo",template:{}}));
 assert.throws(()=>draftFromOnboarding({...record,billing_state:"unknown"},{id:"draft",mode:"live",template:{}}));
});
