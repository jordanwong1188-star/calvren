import {validateClient} from "../src/conversion/validation.mjs";
import type {ClientConfig} from "../src/conversion/contracts.mjs";
// Calvren OS v1: review-only workflow planning. No delivery, credential writes, billing changes or activation.
const INDUSTRIES={
 home_services:{label:"Home services",questions:["Which service is needed?","What service area?","Is it urgent or routine?","What timing works?"]},
 automotive:{label:"Automotive",questions:["Which vehicle and service?","What symptoms or maintenance are relevant?","What appointment timing works?"]},
 real_estate:{label:"Real estate",questions:["Buying, selling or renting?","Which location and timeframe?","Would you like a human follow-up?"]},
 beauty:{label:"Beauty and wellness",questions:["Which service is requested?","What appointment timing works?","Any non-sensitive scheduling preferences?"]},
 professional:{label:"Professional services",questions:["What consultation is needed?","What outcome and timeframe?","Who should handle specialist questions?"]},
 general:{label:"Other service business",questions:["What service is requested?","What location or timing is relevant?","When should the team take over?"]}
} as const;
type Industry=keyof typeof INDUSTRIES;
type Provider="openai"|"twilio"|"google"|"email"|"retell"|"stripe"|"database";
type Tier="starter"|"growth"|"pro"|"custom";
type Module={id:string;label:string;stage:"foundation"|"provider_pending"|"planned";tiers:readonly Tier[];providers:readonly Provider[];depends:readonly string[];setup:string;test:string};
const MODULES:readonly Module[]=[
 {id:"lead",label:"Lead qualification",stage:"foundation",tiers:["starter","growth","pro","custom"],providers:["openai","database"],depends:[],setup:"Confirm intake channel, approved questions and human escalation.",test:"Routine enquiry, missing information, urgent request and human takeover."},
 {id:"voice",label:"AI receptionist",stage:"provider_pending",tiers:["custom"],providers:["retell","database"],depends:[],setup:"Verify separate quote, approved knowledge, dedicated agent, signed webhooks and fail-closed routing.",test:"Signed callback tool, rejected unsigned events, consent and escalation. No paid calls without approval."},
 {id:"booking",label:"Appointment management",stage:"foundation",tiers:["starter","growth","pro","custom"],providers:["google","database"],depends:["lead"],setup:"Verify actual calendar access, durations, timezone, buffers and cancellation rules.",test:"Availability, concurrent requests, conflict, cancellation and no false confirmation."},
 {id:"followups",label:"Lead follow-ups",stage:"foundation",tiers:["growth","pro"],providers:["twilio","database"],depends:["lead"],setup:"Confirm consent, opt-out, schedule, usage limits and eligible subscription.",test:"STOP, quiet hours, duplicate event and ambiguous delivery; never resend unknown results."},
 {id:"reviews",label:"Review invitations",stage:"foundation",tiers:["growth","pro"],providers:["email","database"],depends:["booking"],setup:"Confirm explicit separate review consent, neutral review link and completed-appointment rule.",test:"Completed versus cancelled service, opt-out, duplicate and missing consent."},
 {id:"reports",label:"Monthly reporting",stage:"foundation",tiers:["growth","pro"],providers:["email","database"],depends:["lead"],setup:"Confirm reporting period, authorized recipient and metric definitions.",test:"Reconcile counts, empty period, missing data and tenant isolation."},
 {id:"inbox",label:"Unified inbox and handoff",stage:"foundation",tiers:["pro"],providers:["email","database"],depends:["lead"],setup:"Confirm team access, handoff and channel permissions.",test:"Tenant isolation, human takeover, opt-out and authorized replies."},
 {id:"web_agent",label:"Website sales agent",stage:"planned",tiers:["custom"],providers:["openai","database"],depends:["lead"],setup:"Design approved knowledge and safe embedded intake; this product is not implemented.",test:"Build source-grounded answers, injection resistance, consent, accessibility and handoff tests."},
 {id:"quotes",label:"Quote assistant",stage:"planned",tiers:["custom"],providers:["openai","database"],depends:[],setup:"Build deterministic pricing rules, exclusions and human approval; this product is not implemented.",test:"Build arithmetic, missing scope, invalid inputs, price bounds and unapproved quote tests."}
];
const SPECIALISTS=[
 {id:"onboarding",label:"Onboarding specialist",method:"Rules-based",purpose:"Find missing client details and prepare scope."},
 {id:"architect",label:"Workflow architect",method:"Rules-based",purpose:"Resolve dependencies and identify eligible modules."},
 {id:"integration",label:"Integration specialist",method:"Rules-based",purpose:"Identify providers and required verification."},
 {id:"qa",label:"QA specialist",method:"Rules-based",purpose:"Create relevant test scenarios."},
 {id:"release",label:"Release coordinator",method:"Rules-based",purpose:"Keep testing, approval and activation separate."}
];
const PROVIDER_LABELS:Record<Provider,string>={openai:"OpenAI",twilio:"Twilio",google:"Google Calendar",email:"Resend",retell:"Retell AI",stripe:"Stripe",database:"Supabase"};
export type Readiness=Record<Provider,boolean>;
type Scope={business_name:string;industry:Industry;tier:Tier;modules:string[];services:string;hours:string;channels:string;handoff:string;timezone:string};
type Task={id:string;owner:string;title:string;detail:string};
export type Plan={scope:Scope;tasks:Task[];providers:Provider[];blocked:string[];questions:readonly string[];version:1};
export class PlannerError extends Error{}
const plain=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
function field(value:unknown,label:string,max:number,required=false){
 if(value===undefined&&!required)return "";
 if(typeof value!=="string")throw new PlannerError(label+" must be text.");
 const text=value.trim();
 if((required&&!text)||text.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text))throw new PlannerError(label+" is invalid.");
 if(/-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:sk-(?:proj-)?|sb_secret_|sk_live_|rk_live_|whsec_|Bearer\s+)[A-Za-z0-9_-]{12,}/i.test(text))throw new PlannerError("Do not put credentials in setup plans.");
 return text;
}
export function makePlan(value:unknown):Plan{
 if(!plain(value))throw new PlannerError("Provide a setup plan.");
 const industry=field(value.industry,"Industry",30,true),tier=field(value.tier,"Plan",20,true);
 if(!Object.hasOwn(INDUSTRIES,industry)||!["starter","growth","pro","custom"].includes(tier))throw new PlannerError("Choose a valid industry and plan.");
 if(!Array.isArray(value.modules)||!value.modules.length||value.modules.length>MODULES.length||value.modules.some(v=>typeof v!=="string"||!MODULES.some(m=>m.id===v)))throw new PlannerError("Choose at least one valid module.");
 const chosen=new Set(value.modules as string[]);
 for(let pass=0;pass<MODULES.length;pass++)for(const m of MODULES)if(chosen.has(m.id))for(const dep of m.depends)chosen.add(dep);
 const selected=MODULES.filter(m=>chosen.has(m.id));
 const scope:Scope={business_name:field(value.business_name,"Business name",160,true),industry:industry as Industry,tier:tier as Tier,modules:selected.map(m=>m.id),services:field(value.services,"Services",900),hours:field(value.hours,"Hours",600),channels:field(value.channels,"Lead channels",500),handoff:field(value.handoff,"Handoff rules",600),timezone:field(value.timezone,"Time zone",80)};
 if(scope.timezone){try{new Intl.DateTimeFormat("en",{timeZone:scope.timezone}).format();}catch{throw new PlannerError("Use a valid IANA time zone, such as America/Vancouver.");}}
 const blocked:string[]=[];
 for(const m of selected){
  if(!m.tiers.includes(scope.tier))blocked.push(m.label+": scope does not match the selected plan; verify written entitlement or revise.");
  if(m.stage==="planned")blocked.push(m.label+": implementation is not available yet.");
 }
 for(const [key,label] of [["services","Approved services"],["hours","Business hours"],["channels","Lead sources"],["handoff","Human handoff rules"],["timezone","Time zone"]] as const)if(!scope[key])blocked.push(label+" missing from setup scope.");
 const providers=[...new Set<Provider>(["database","stripe",...selected.flatMap(m=>m.providers)])];
 const tasks:Task[]=[
  {id:"scope",owner:"onboarding",title:"Confirm client scope",detail:"Confirm service limits, approved knowledge, intake, data handling and handoff. Do not collect passwords."},
  {id:"entitlement",owner:"release",title:"Verify signed scope and billing",detail:"Check actual Stripe entitlement and separate receptionist quote. Planner choices are not proof of payment."},
  ...providers.map(p=>({id:"provider-"+p,owner:"integration",title:"Verify "+PROVIDER_LABELS[p],detail:"Confirm server credential presence, client authorization, permissions and a controlled provider test. Presence is not proof of functionality."})),
  ...selected.map(m=>({id:"setup-"+m.id,owner:"architect",title:"Configure "+m.label,detail:m.setup})),
  ...selected.map(m=>({id:"test-"+m.id,owner:"qa",title:"Test "+m.label,detail:m.test})),
  {id:"isolation",owner:"qa",title:"Verify tenant isolation and failures",detail:"Confirm no cross-client access, reject invalid events and fail closed."},
  {id:"approval",owner:"release",title:"Prepare final client review",detail:"Present exact tested scope and expected costs. Use existing onboarding approval and activation separately."}
 ];
 return {scope,tasks,providers,blocked,questions:INDUSTRIES[scope.industry].questions,version:1};
}
export function catalogue(){return {industries:Object.entries(INDUSTRIES).map(([id,v])=>({id,label:v.label})),modules:MODULES.map(m=>({id:m.id,label:m.label,stage:m.stage,tiers:m.tiers,depends:m.depends})),specialists:SPECIALISTS,providers:PROVIDER_LABELS};}
export function assess(plan:Plan,checked:unknown,readiness:Readiness){
 if(!Array.isArray(checked)||checked.length>plan.tasks.length||checked.some(id=>typeof id!=="string"||!plan.tasks.some(t=>t.id===id)))throw new PlannerError("Invalid checklist item.");
 const completed=plan.tasks.filter(t=>checked.includes(t.id)).map(t=>t.id);
 const blockers=[...plan.blocked,...plan.providers.filter(p=>!readiness[p]).map(p=>PROVIDER_LABELS[p]+" credentials not detected.")];
 return {completed,blockers,review_ready:blockers.length===0&&completed.length===plan.tasks.length,progress:{done:completed.length,total:plan.tasks.length}};
}

// Stage a valid, inactive synthetic configuration. Never infer actual working hours,
// provider credentials, a live client ID or permission to send/receive real messages.
export function makeDemoDraft(plan:Plan,id:string):ClientConfig{
 if(!plan.scope.modules.includes("lead"))throw new PlannerError("Select lead qualification to prepare a synthetic client configuration.");
 if(!plan.scope.timezone)throw new PlannerError("Confirm the client's IANA time zone before preparing a rehearsal.");
 const services=[...new Set(plan.scope.services.split(/[\n;,]+/).map(s=>s.trim()).filter(Boolean))];
 if(!services.length||services.length>30||services.some(s=>s.length>160))throw new PlannerError("Enter 1–30 service names, one per line, each at most 160 characters.");
 const hours:ClientConfig["business_hours"]={};
 for(let day=0;day<7;day++)hours[String(day)]=day>=1&&day<=5?{open:"09:00",close:"17:00"}:null;
 return validateClient({
  id,business_name:plan.scope.business_name.slice(0,145)+" (demo)",
  industry:INDUSTRIES[plan.scope.industry].label,
  description:"Inactive synthetic rehearsal. The sample weekday 9–5 schedule and 60-minute duration are test fixtures, not confirmed customer availability. No real contact details are copied.",
  services,phone_number:"",email:"",timezone:plan.scope.timezone,business_hours:hours,
  ai_tone:"Warm, concise and professional; ask one question at a time",
  system_prompt:"Use approved service information only. Ask one question at a time. Do not invent prices, business hours or availability. Escalate urgent requests, unsafe situations and requests for a human. This is a synthetic rehearsal, never a live service.",
  qualifying_questions:plan.questions.map((prompt,i)=>({id:"question_"+(i+1),prompt,required:true})),
  booking_enabled:false,follow_up_enabled:false,follow_up_delay:[120],max_follow_up_attempts:0,
  notification_email:"",calendar:{provider:"demo",calendar_id:"demo-"+id,duration_minutes:60,horizon_days:14,buffer_minutes:15},
  booking_rules:"Synthetic test fixture only. Booking disabled until separately configured for a demo. Never reuse sample hours as real availability.",
  service_areas:[],active:false,mode:"demo"
 });
}
