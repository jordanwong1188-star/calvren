import {catalogue,makePlan,makeDemoDraft,assess,PlannerError,type Readiness,type Plan} from "./setup-planner.mjs";
type Env=(name:string)=>string|undefined;
type Deps={env:Env;authorized:boolean;fetcher?:typeof fetch};
type Saved={id:string;revision:number;scope:Plan["scope"];completed:string[];archived:boolean;created_at:string;updated_at:string};
const idPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
export function setupReadiness(env:Env):Readiness{
 const has=(...names:string[])=>names.every(n=>!!env(n)?.trim());
 return {database:has("SUPABASE_URL")&&(has("SUPABASE_SECRET_KEY")||has("SUPABASE_SERVICE_ROLE_KEY")),stripe:has("STRIPE_SECRET_KEY","STRIPE_WEBHOOK_SECRET"),openai:has("Secret API Key ChatGPT"),twilio:has("TWILIO_ACCOUNT_SID","TWILIO_AUTH_TOKEN","CALVREN_PUBLIC_URL"),google:has("GOOGLE_SERVICE_ACCOUNT_EMAIL","GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY"),email:has("RESEND_API_KEY","NOTIFICATION_FROM_EMAIL"),retell:has("RETELL_WEBHOOK_KEY")};
}
async function input(request:Request){
 const length=Number(request.headers.get("content-length")||0);
 if(length>16000)throw new PlannerError("Setup plan is too large.");
 const raw=await request.text();
 if(raw.length>16000)throw new PlannerError("Setup plan is too large.");
 try{const value:unknown=JSON.parse(raw);if(!record(value))throw Error();return value;}catch{throw new PlannerError("Send a valid JSON object.");}
}
function storage(env:Env,fetcher:typeof fetch){
 const url=env("SUPABASE_URL"),key=env("SUPABASE_SECRET_KEY")||env("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url)||!key)throw Error("Database setup required.");
 const headers:Record<string,string>={apikey:key,Accept:"application/json","Content-Type":"application/json"};
 if(!key.startsWith("sb_secret_"))headers.Authorization="Bearer "+key;
 return async(query:URLSearchParams,method="GET",body?:unknown,prefer?:string):Promise<Saved[]>=>{
  const response=await fetcher(url.replace(/\/$/,"")+"/rest/v1/calvren_setup_plans?"+query,{method,headers:{...headers,...(prefer?{Prefer:prefer}:{})},cache:"no-store",signal:AbortSignal.timeout(10000),...(body===undefined?{}:{body:JSON.stringify(body)})});
  if(!response.ok)throw Error("Setup plan storage unavailable.");
  const rows:unknown=await response.json();if(!Array.isArray(rows))throw Error("Invalid setup plan storage response.");
  return rows as Saved[];
 };
}
const columns="id,revision,scope,completed,archived,created_at,updated_at";
function expose(row:Saved,ready:Readiness){const plan=makePlan(row.scope);return {id:row.id,revision:row.revision,archived:row.archived,created_at:row.created_at,updated_at:row.updated_at,plan,assessment:assess(plan,row.completed,ready)};}
export async function handleSetupPlans(request:Request,deps:Deps):Promise<Response>{
 if(!deps.authorized)return json({error:"Operator authentication required."},401);
 const root="/api/conversion/setup-plans",path=new URL(request.url).pathname,ready=setupReadiness(deps.env),method=request.method;
 try{
  if(path===root+"/catalogue"&&method==="GET")return json({ok:true,...catalogue(),readiness:ready,note:"Credential presence only. No connectivity, payment or activation is implied."});
  if(path===root+"/preview"&&method==="POST"){const plan=makePlan(await input(request));return json({ok:true,plan,assessment:assess(plan,[],ready)});}
  if(path===root+"/demo-draft"&&method==="POST"){
   const plan=makePlan(await input(request));
   const config=makeDemoDraft(plan,"setup-demo-"+crypto.randomUUID());
   return json({ok:true,config,note:"Inactive synthetic demo configuration. Sample hours only; nothing is saved or activated."});
  }
  const match=path.startsWith(root+"/")?path.slice(root.length+1):"";
  if(path!==root&&!idPattern.test(match))return json({error:"Unknown setup plan endpoint."},404);
  if(!["GET","POST","PATCH"].includes(method)||method==="POST"&&path!==root||method==="PATCH"&&!match)return json({error:"Method not allowed."},405);
  const db=storage(deps.env,deps.fetcher??fetch);
  const get=async(id:string)=>(await db(new URLSearchParams({id:"eq."+id,select:columns,limit:"1"})))[0];
  if(method==="GET"){
   if(match){const row=await get(match);return row?json({ok:true,record:expose(row,ready)}):json({error:"Plan not found."},404);}
   const rows=await db(new URLSearchParams({select:columns,order:"updated_at.desc",limit:"100",archived:"eq.false"}));
   return json({ok:true,records:rows.map(row=>expose(row,ready)),limit:100});
  }
  const data=await input(request);
  if(method==="POST"){
   if(typeof data.id!=="string"||!idPattern.test(data.id))throw new PlannerError("Provide a valid draft ID.");
   const plan=makePlan(data.scope);
   const rows=await db(new URLSearchParams({select:columns,on_conflict:"id"}),"POST",{id:data.id,scope:plan.scope},"resolution=ignore-duplicates,return=representation");
   const row=rows[0]??await get(data.id);
   if(!row)return json({error:"Plan could not be saved."},503);
   if(JSON.stringify(makePlan(row.scope).scope)!==JSON.stringify(plan.scope))return json({error:"Draft ID already exists for a different scope."},409);
   return json({ok:true,record:expose(row,ready)},rows.length?201:200);
  }
  const previous=await get(match);
  if(!previous)return json({error:"Plan not found."},404);
  if(!Number.isSafeInteger(data.revision)||data.revision!==previous.revision)return json({error:"Plan changed in another session. Refresh before editing."},409);
  if(previous.archived)return json({error:"Archived plan is read-only."},409);
  if(data.archived!==undefined&&typeof data.archived!=="boolean")throw new PlannerError("Invalid archive flag.");
  if(Object.keys(data).some(k=>!["revision","completed","archived"].includes(k)))throw new PlannerError("Plan scope is immutable; create a revised draft. Activation is not available here.");
  const plan=makePlan(previous.scope),assessment=assess(plan,data.completed??previous.completed,ready);
  const rows=await db(new URLSearchParams({id:"eq."+match,revision:"eq."+previous.revision,archived:"eq.false",select:columns}),"PATCH",{completed:assessment.completed,archived:data.archived===true,revision:previous.revision+1,updated_at:new Date().toISOString()},"return=representation");
  if(!rows.length)return json({error:"Plan changed in another session. Refresh before editing."},409);
  return json({ok:true,record:expose(rows[0],ready)});
 }catch(error){if(error instanceof PlannerError)return json({error:error.message},400);return json({error:"Setup plan service unavailable. No customer automation was changed."},503);}
}
