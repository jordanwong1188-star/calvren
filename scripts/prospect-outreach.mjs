// Run locally on a trusted machine. No credentials or prospect records belong in GitHub.
import {mkdir,readFile,writeFile,open,unlink,rename,appendFile} from "node:fs/promises";
import {homedir} from "node:os";
import {join,resolve} from "node:path";
import {prepare,select,payload,keyFor,norm,domain,day} from "./prospect-outreach-core.mjs";
const dir=resolve(process.env.CALVREN_OUTREACH_DIR||join(homedir(),".calvren-outreach"));
const queuePath=join(dir,"queue.json"), journalPath=join(dir,"attempts.ndjson"),lockPath=join(dir,"run.lock");
const args=process.argv.slice(2), mode=args[0]||"preview";
const fresh=()=>({suppressionCheckedAt:"",suppressedEmails:[],suppressedDomains:[],leads:[]});
async function readQueue(){
  try{const q=JSON.parse(await readFile(queuePath,"utf8"));if(!Array.isArray(q.leads)||!Array.isArray(q.suppressedEmails)||!Array.isArray(q.suppressedDomains))throw Error("Invalid queue");return q;}
  catch(e){if(e.code==="ENOENT")return fresh();throw e;}
}
async function saveQueue(q){const tmp=queuePath+".tmp";await writeFile(tmp,JSON.stringify(q,null,2)+"\n",{mode:0o600});await rename(tmp,queuePath);}
async function readJournal(){try{return (await readFile(journalPath,"utf8")).split("\n").filter(Boolean).map(l=>JSON.parse(l));}catch(e){if(e.code==="ENOENT")return [];throw e;}}
async function main(){
  await mkdir(dir,{recursive:true,mode:0o700});
  const lock=await open(lockPath,"wx",0o600).catch(()=>{throw Error("Another run is active or a previous run stopped unexpectedly; review the ledger before clearing the lock.");});
  try{
    const q=await readQueue(),j=await readJournal(),now=new Date();
    if(mode==="prepare"){
      if(!args[1])throw Error("Usage: prepare /path/to/candidates.json");
      const before=q.leads.length;prepare(JSON.parse(await readFile(args[1],"utf8")),q,now);await saveQueue(q);
      console.log("Added "+(q.leads.length-before)+" unapproved prospects. Private queue: "+queuePath);return;
    }
    if(mode==="suppress"){
      const value=norm(args[1]);if(!value||/\s/.test(value))throw Error("Provide a recipient email or website domain.");
      const list=value.includes("@")?q.suppressedEmails:q.suppressedDomains;
      if(!list.includes(value))list.push(value);await saveQueue(q);console.log("Suppression recorded.");return;
    }
    if(mode==="suppression-reviewed"){
      q.suppressionCheckedAt=now.toISOString();await saveQueue(q);console.log("Opt-out review recorded for the next 24 hours.");return;
    }
    if(!["preview","send"].includes(mode))throw Error("Unknown command.");
    const batch=select(q,j,now);
    if(mode==="preview"){console.log("Eligible to send: "+batch.length+" (daily maximum 3). No mail sent.");for(const r of batch)console.log(r.company+" | "+r.score+"/100");return;}
    if(process.env.CALVREN_OUTREACH_ENABLED!=="true")throw Error("Sending disabled. Set CALVREN_OUTREACH_ENABLED=true only after testing.");
    const config={from:process.env.CALVREN_OUTREACH_FROM,replyTo:process.env.CALVREN_OUTREACH_REPLY_TO,mailingAddress:process.env.CALVREN_OUTREACH_MAILING_ADDRESS};
    const apiKey=process.env.RESEND_API_KEY;if(!apiKey)throw Error("RESEND_API_KEY missing.");
    // Prevalidate the whole batch before any side effect.
    for(const r of batch)payload(r,config);
    let accepted=0;
    for(const r of batch){
      const k=keyFor(r),entry={day:day(now),at:new Date().toISOString(),email:norm(r.recipient),domain:domain(r.website),key:k};
      // Persist the claim before contacting the provider. Never automatically retry ambiguous outcomes.
      const f=await open(journalPath,"a",0o600);try{await f.writeFile(JSON.stringify(entry)+"\n");await f.sync();}finally{await f.close();}
      let status="uncertain",providerId=null;
      try{
        const res=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json","Idempotency-Key":k},body:JSON.stringify(payload(r,config)),signal:AbortSignal.timeout(15000),redirect:"error"});
        if(res.ok){status="accepted";accepted++;try{providerId=(await res.json()).id||null;}catch{}}
        else status="rejected-http-"+res.status;
      }catch{}
      await appendFile(join(dir,"results.ndjson"),JSON.stringify({key:k,status,providerId,at:new Date().toISOString()})+"\n",{mode:0o600});
      if(status!=="accepted"){console.error("Sending stopped after a provider failure or uncertain outcome; inspect private results and Resend before any manual retry.");break;}
      await new Promise(r=>setTimeout(r,1000));
    }
    console.log("Provider accepted "+accepted+" email(s). Acceptance is not delivery confirmation.");
  }finally{await lock.close();await unlink(lockPath);}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
