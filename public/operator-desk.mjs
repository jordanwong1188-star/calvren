// Pure client directory and draft helpers; no network, storage or activation.
const stages=new Set(["submitted","reviewing","needs_details","building","testing"]);
export function buildDirectory(records,clients){
 const byId=new Map(clients.map(c=>[c.id,c]));const linked=new Set();
 const rows=records.map(record=>{
  const id=record.linked_client_id;
  const client=typeof id==="string"?byId.get(id)||null:null;
  if(client)linked.add(client.id);
  const status=record.status||"unknown";
  const category=status==="draft"?"draft":status==="live"?"live":["approved","awaiting_approval"].includes(status)?"approval":stages.has(status)?"setup":"setup";
  return {key:"onboarding:"+record.auth_user_id,record,client,name:record.form?.business_name||client?.business_name||"Unnamed business",status,category};
 });
 for(const client of clients)if(!linked.has(client.id))rows.push({key:"client:"+client.id,record:null,client,name:client.business_name,status:client.mode==="demo"?"demo":client.active?"configured":"inactive",category:client.mode==="demo"?"demo":client.active?"live":"setup"});
 const order={setup:0,approval:1,live:2,draft:3,demo:4};
 return rows.sort((a,b)=>order[a.category]-order[b.category]||String(a.name).localeCompare(String(b.name)));
}
export function nextStep(row){
 const s=row.status;
 if(s==="draft")return ["onboarding","Review draft","Waiting for customer submission"];
 if(s==="needs_details")return ["onboarding","Review missing details","Customer needs to provide information"];
 if(s==="submitted"||s==="reviewing")return ["onboarding","Review onboarding","Confirm scope and paid membership"];
 if(s==="building"||s==="inactive")return ["config","Continue AI setup","Prepare and validate the configuration"];
 if(s==="testing")return ["config","Test configuration","Verify providers and synthetic scenarios"];
 if(s==="awaiting_approval")return ["onboarding","Review approval","Waiting for exact customer sign-off"];
 if(s==="approved")return ["onboarding","Review launch","Verify link and tested scope"];
 if(s==="live"||s==="configured")return [row.client?"leads":"onboarding","Open workspace",row.client?"Review conversations and integrations":"Linked configuration not available"];
 if(s==="demo")return ["config","Open demo","Synthetic configuration"];
 return ["onboarding","Review onboarding","Verify the current status"];
}
const lines=s=>String(s||"").split(/[\n;,]+/).map(x=>x.trim()).filter(Boolean);
export function draftFromOnboarding(record,{id,mode,template}){
 if(!record||record.status==="draft")throw Error("Wait for the client to submit onboarding.");
 if(mode!=="demo"&&mode!=="live")throw Error("Choose a valid draft mode.");
 if(mode==="live"&&record.billing_state!=="eligible")throw Error("Verify an eligible subscription before preparing a live draft.");
 const f=record.form||{},services=[...new Set(lines(f.services))],areas=[...new Set(lines(f.service_areas))];
 const questions=String(f.qualifying_questions||"").split(/\n+|(?<=\?)\s+/).map(x=>x.trim()).filter(Boolean);
 const hours=Object.fromEntries(Array.from({length:7},(_,day)=>[String(day),mode==="demo"&&day>=1&&day<=5?{open:"09:00",close:"17:00"}:null]));
 const prompt=["Use only reviewed, business-approved information. Ask one question at a time. Never invent pricing, hours, availability or a confirmed booking. Escalate requests for a person and emergencies. Do not collect unnecessary sensitive data.",f.ai_boundaries&&"Client-provided boundaries (review): "+f.ai_boundaries,f.customer_faqs&&"Client-provided FAQs (review): "+f.customer_faqs,f.handoff_instructions&&"Client-provided handoff (review): "+f.handoff_instructions].filter(Boolean).join("\n\n").slice(0,5000);
 const duration=Number(f.booking_duration),buffer=Number(f.booking_buffer);
 return {...template,id,mode,active:false,business_name:String(f.business_name||"New business").slice(0,mode==="demo"?153:160)+(mode==="demo"?" (demo)":""),industry:f.industry||"Local services",description:f.description||"",services,service_areas:areas,timezone:f.timezone||"",ai_tone:f.ai_tone||"Friendly, professional, concise",system_prompt:prompt,qualifying_questions:questions.map((prompt,i)=>({id:"question_"+(i+1),prompt,required:true})),business_hours:hours,phone_number:"",email:"",notification_email:"",booking_enabled:false,follow_up_enabled:false,max_follow_up_attempts:0,calendar:{provider:mode==="demo"?"demo":"google",calendar_id:mode==="demo"?"demo-"+id:"",duration_minutes:Number.isInteger(duration)&&duration>=15&&duration<=240?duration:60,buffer_minutes:Number.isInteger(buffer)&&buffer>=0&&buffer<=120?buffer:15,horizon_days:14},booking_rules:f.booking_rules||""};
}
