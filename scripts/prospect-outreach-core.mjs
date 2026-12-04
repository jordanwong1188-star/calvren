import {createHash} from "node:crypto";
export const emailOk = x => typeof x==="string" && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(x) && x.length<=254;
export const norm = x => String(x||"").trim().toLowerCase();
export function domain(website){
  try{const u=new URL(website);return u.protocol==="https:"&&!u.username&&!u.password?u.hostname.toLowerCase().replace(/^www\./,""):"";}catch{return "";}
}
export const day = d => new Intl.DateTimeFormat("en-CA",{timeZone:"America/Vancouver",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
const recent=(v,now,maxDays)=>{const n=Date.parse(v);return Number.isFinite(n)&&n<=now.getTime()&&now.getTime()-n<=maxDays*86400000;};
const nonblank=(v,min=1)=>typeof v==="string"&&v.trim().length>=min;
export function makeDraft(r){
  const ids=new Set(r.evidence.map(e=>e.id));
  const observation=ids.has("urgent")?"your website mentions urgent or extended-hours service":ids.has("appointment")?"your website describes bookings or service enquiries":ids.has("phone")?"your website invites customers to call":"your website describes local service work";
  const name=String(r.name||"your team").replace(/[\r\n]/g," ").slice(0,90);
  return {subject:"Quick question for "+name,body:"Hi "+name+" team,\n\nI came across your business and noticed "+observation+". I run Calvren, a Vancouver business building AI receptionists that can answer calls, capture service details and route urgent requests when your team is busy.\n\nWould you be open to a quick 10-minute call or meeting to see if it could be useful?"};
}
export function prepare(report,queue,now=new Date()){
  if(!recent(report.generatedAt,now,30)||!Array.isArray(report.ranked))throw Error("A current scraper report (within 30 days) is required.");
  const seen=new Set(queue.leads.map(x=>domain(x.website)));
  for(const r of report.ranked){
    const host=domain(r.website), evidence=Array.isArray(r.evidence)?[...new Set(r.evidence.map(e=>e.id).filter(x=>typeof x==="string"))]:[];
    if(!host||seen.has(host)||!Number.isFinite(r.score)||r.score<70||r.score>100||evidence.length<4)continue;
    seen.add(host);
    queue.leads.push({company:r.name,website:r.website,score:r.score,evidenceCount:evidence.length,researchedAt:report.generatedAt,
      recipient:"",role:"",approved:false,reviewedAt:"",consentBasis:"",consentEvidence:"",consentExpiresAt:"",roleRelevant:false,noSolicitationRestrictionConfirmed:false,...makeDraft(r)});
  }
  return queue;
}
export function eligible(r,queue,journal,now=new Date()){
  if(!domain(r.website)||!Number.isFinite(r.score)||r.score<70||r.score>100||!Number.isInteger(r.evidenceCount)||r.evidenceCount<4||!recent(r.researchedAt,now,30))return false;
  if(r.approved!==true||!recent(r.reviewedAt,now,7)||!emailOk(r.recipient)||!nonblank(r.role)||!nonblank(r.consentEvidence,12))return false;
  if(!["express","existing-business-relationship","conspicuous-publication"].includes(r.consentBasis))return false;
  if(r.consentBasis==="existing-business-relationship"&&!(Date.parse(r.consentExpiresAt)>now.getTime()))return false;
  if(r.consentBasis==="conspicuous-publication"&&(r.roleRelevant!==true||r.noSolicitationRestrictionConfirmed!==true))return false;
  if(!nonblank(r.subject)||r.subject.length>120||/[\r\n]/.test(r.subject)||!nonblank(r.body,30)||r.body.length>1500)return false;
  const e=norm(r.recipient),h=domain(r.website);
  if(queue.suppressedEmails.some(x=>norm(x)===e)||queue.suppressedDomains.some(x=>norm(x)===h))return false;
  if(journal.some(x=>x.email===e||x.domain===h))return false;
  return true;
}
export function select(queue,journal,now=new Date()){
  if(!recent(queue.suppressionCheckedAt,now,1))return [];
  const remaining=Math.max(0,5-journal.filter(x=>x.day===day(now)).length);
  const seen=new Set(),hosts=new Set();
  return queue.leads.filter(r=>eligible(r,queue,journal,now)).sort((a,b)=>b.score-a.score).filter(r=>{
    const e=norm(r.recipient),h=domain(r.website);if(seen.has(e)||hosts.has(h))return false;seen.add(e);hosts.add(h);return true;
  }).slice(0,remaining);
}
export function payload(r,config){
  if(!emailOk(config.replyTo)||!emailOk(config.from)||!nonblank(config.mailingAddress,10)||/placeholder|your address|example\.com/i.test(config.mailingAddress))throw Error("Verified sender, monitored reply address and valid mailing address are required.");
  return {from:"Jordan Wong | Calvren <"+config.from+">",to:[norm(r.recipient)],reply_to:config.replyTo,subject:r.subject,
    text:r.body.trim()+"\n\nBest,\nJordan Wong\nFounder | Calvren\nhttps://calvren.ca\n"+config.mailingAddress.trim()+"\n\nIf you prefer not to receive further emails from Calvren, simply reply unsubscribe.",
    headers:{"List-Unsubscribe":"<mailto:"+config.replyTo+"?subject=unsubscribe>"}};
}
export const keyFor=r=>"calvren-intro-"+createHash("sha256").update(norm(r.recipient)+"|"+domain(r.website)).digest("hex");
