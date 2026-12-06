import { createHash, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
import { handleConversion, adminAuthorized } from "../netlify/lib/conversion-api.mjs";
import { handleWorkflow } from "../netlify/lib/workflow-core.mjs";
import { createConversionDependencies } from "./conversion-runtime.mjs";
import { SupabasePrivateStorage } from "./private-storage.mjs";
import { handlePublicForm } from "./forms.mjs";
import { handleDemoSignup, handleDemoUnsubscribe } from "./demo-access.mjs";
import { handleBilling } from "./billing.mjs";
import { handleSiteMetrics } from "./site-metrics.mjs";
import { handleOperations } from "./operations.mjs";
import { runScheduled } from "./cron-heartbeat.mjs";
import { handleOnboarding } from "./onboarding.mjs";
import { handleReceptionist } from "./receptionist.mjs";
import { handleSetupPlans } from "./setup-plans.mjs";
import {processAutomationCron,unsubscribeReview,configureProIntegration,entitledGrowthClients,verifyNativeCron} from "./automation-hub.mjs";
export interface ServerOptions { env(name:string):string|undefined; ip?:string; }
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
async function cronAuthorized(request:Request,env:(name:string)=>string|undefined,route:"follow-ups"|"hub-scheduler"){
  const expected=env("CALVREN_CRON_TOKEN"),supplied=request.headers.get("authorization")?.replace(/^Bearer /,"")||"";
  const hash=(value:string)=>createHash("sha256").update(value).digest();
  if(expected&&expected.length>=32&&supplied&&timingSafeEqual(hash(expected),hash(supplied)))return true;
  return verifyNativeCron(request,env,route);
}
export async function handleServer(request: Request, options: ServerOptions): Promise<Response> {
  try {
    const original=new URL(request.url);
    const path=original.pathname.replace(/^(?:\/functions\/v1)?\/calvren(?=\/|$)/,"") || "/";
    const env=(name:string)=>name==="CALVREN_DATA_ENV"?"production":options.env(name);
    const url=env("SUPABASE_URL"), key=env("SUPABASE_SECRET_KEY")||env("SUPABASE_SERVICE_ROLE_KEY");
    const configuredOrigin=env("CALVREN_PUBLIC_URL");
    const origin=configuredOrigin?new URL(configuredOrigin).origin:original.origin;
    // Paths are fixed here; a visitor cannot supply an upstream destination.
    const routed=new Request(origin+path+original.search,request);
    const deps=createConversionDependencies({env,production:true,ip:options.ip});
    if((path==="/health"||path==="/api/health")&&request.method==="GET")return json({ok:true,service:"calvren",hosting:"supabase"});
    if(path==="/api/internal/follow-ups"){
      if(request.method!=="POST")return json({error:"Use POST."},405);
      if(!await cronAuthorized(request,env,"follow-ups"))return json({error:"Scheduler authentication required."},401);
      if(!deps.repository||!deps.readiness().admin)return json({error:"Operator setup is incomplete."},503);
      return runScheduled("follow-ups",env,async()=>{
        const eligibleClients=await entitledGrowthClients(env);
        return await deps.engine().followUps(1,eligibleClients);
      });
    }
    if(path==="/api/billing/hub/unsubscribe")return unsubscribeReview(routed,env);
    if(path==="/api/internal/hub/integration")return configureProIntegration(routed,env);
    if(path==="/api/internal/hub-scheduler"){
      if(request.method!=="POST")return json({error:"Use POST."},405);
      if(!await cronAuthorized(request,env,"hub-scheduler"))
        return json({error:"Scheduler authentication required."},401);
      return runScheduled("hub-scheduler",env,async()=>await processAutomationCron(env));
    }
    if(path==="/api/internal/ops-health"){
      if(!await cronAuthorized(request,env,"hub-scheduler"))
        return json({error:"Scheduler authentication required."},401);
      return handleOperations(routed,{env,authorized:true});
    }
    if(path==="/api/ops/summary")
      return handleOperations(routed,{env,authorized:adminAuthorized(routed,env("CALVREN_ADMIN_TOKEN"))});
    if(path==="/api/metrics/event"||path==="/api/metrics/summary")
      return handleSiteMetrics(routed,{env,authorized:path==="/api/metrics/summary"&&adminAuthorized(routed,env("CALVREN_ADMIN_TOKEN"))});
    if(path.startsWith("/api/receptionist/"))return handleReceptionist(routed,env);
    if(path.startsWith("/api/billing/"))return handleBilling(routed,{env,repository:deps.repository});
    if(path==="/api/onboarding"||path==="/api/onboarding/approve"||path.startsWith("/api/onboarding/admin"))return handleOnboarding(routed,env);
    if(path==="/api/demo-access"||path==="/api/demo-access/unsubscribe"){
      if(!url||!key||!deps.repository)return json({error:"Demo signup is temporarily unavailable."},503);
      const signupDeps={repository:deps.repository,storage:new SupabasePrivateStorage({url,key}),env,ip:options.ip};
      return path.endsWith("/unsubscribe")?handleDemoUnsubscribe(routed,signupDeps):handleDemoSignup(routed,signupDeps);
    }
    if(path==="/forms"&&request.method==="POST"){
      if(!url||!key||!deps.repository)return json({error:"Database setup is incomplete."},503);
      return handlePublicForm(routed,{repository:deps.repository,storage:new SupabasePrivateStorage({url,key}),env,ip:options.ip});
    }
    if(path==="/api/conversion/setup-plans"||path.startsWith("/api/conversion/setup-plans/"))return handleSetupPlans(routed,{env,authorized:adminAuthorized(routed,env("CALVREN_ADMIN_TOKEN"))});
    if(path.startsWith("/api/conversion/")||(path==="/api/leads"&&request.method==="POST"))return handleConversion(routed,deps);
    if(path==="/api/feedback"){
      if(!adminAuthorized(routed,env("CALVREN_ADMIN_TOKEN")))return json({error:"Operator authentication required."},401);
      if(!url||!key)return json({error:"Database setup is incomplete."},503);
      const storage=new SupabasePrivateStorage({url,key}), feedback=[];
      for await(const page of storage.list({prefix:"feedback/",paginate:true}))for(const item of page.blobs)feedback.push(await storage.get(item.key,{type:"json"}));
      return json({ok:true,feedback});
    }
    if(/^\/api\/(?:status|workflow|leads(?:\/|$))/.test(path)){
      if(!url||!key)return json({error:"Database setup is incomplete."},503);
      return handleWorkflow(routed,{env,environment:"production",fetch:globalThis.fetch,storage:()=>new SupabasePrivateStorage({url,key})});
    }
    return json({error:"Endpoint not found."},404);
  }catch{console.error(JSON.stringify({event:"calvren_request_failed",code:"SERVER_ERROR"}));return json({error:"The request could not complete. Please try again."},503);}
}
