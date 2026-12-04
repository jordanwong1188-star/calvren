import test from "node:test";
import assert from "node:assert/strict";
import {prepare,eligible,select,payload,keyFor,day} from "../scripts/prospect-outreach-core.mjs";
const now=new Date("2026-12-03T20:00:00Z");
const evidence=["sector","urgent","phone","contact"].map(id=>({id}));
const q=()=>({suppressionCheckedAt:now.toISOString(),suppressedEmails:[],suppressedDomains:[],leads:[]});
const report={generatedAt:now.toISOString(),ranked:[{name:"Example Plumbing",website:"https://example.org/",score:90,evidence},{name:"Low",website:"https://low.example.org/",score:40,evidence}]};
function approved(){const a=prepare(report,q(),now);Object.assign(a.leads[0],{recipient:"owner@example.org",role:"Owner",approved:true,reviewedAt:now.toISOString(),consentBasis:"express",consentEvidence:"Written permission recorded in owner files"});return a;}
test("scraper imports only high-scoring evidence-backed candidates as unapproved",()=>{const a=prepare(report,q(),now);assert.equal(a.leads.length,1);assert.equal(a.leads[0].approved,false);assert.deepEqual(select(a,[],now),[]);prepare(report,a,now);assert.equal(a.leads.length,1);});
test("consent, suppression and historical attempts block sending",()=>{const a=approved(),r=a.leads[0];assert.equal(select(a,[],now).length,1);a.suppressedEmails.push(r.recipient);assert.equal(select(a,[],now).length,0);a.suppressedEmails=[];assert.equal(select(a,[{domain:"example.org",email:"different@example.org",day:"old"}],now).length,0);r.consentEvidence="";assert.equal(eligible(r,a,[],now),false);});
test("conspicuous publication requires relevance and no restriction",()=>{const a=approved(),r=a.leads[0];r.consentBasis="conspicuous-publication";assert.equal(eligible(r,a,[],now),false);r.roleRelevant=true;r.noSolicitationRestrictionConfirmed=true;assert.equal(eligible(r,a,[],now),true);});
test("daily cap and stale opt-out review",()=>{const a=approved();assert.equal(select(a,[1,2,3,4,5].map(i=>({day:day(now),email:"x"+i+"@example.net",domain:"site"+i+".net"})),now).length,0);a.suppressionCheckedAt="2026-11-30";assert.equal(select(a,[],now).length,0);});
test("sender identification, opt-out, and stable idempotency",()=>{const r=approved().leads[0];assert.throws(()=>payload(r,{}));const p=payload(r,{from:"hello@calvren.ca",replyTo:"hello@calvren.ca",mailingAddress:"PO Box 123, Vancouver, BC"});assert.match(p.text,/unsubscribe/);assert.match(p.text,/PO Box 123/);assert.equal(keyFor(r),keyFor({...r,subject:"different"}));});

import {rawMessage,CALVREN_GMAIL} from "../scripts/prospect-gmail.mjs";
test("Gmail MIME uses only the Calvren sender",()=>{const r=approved().leads[0];const p=payload(r,{from:CALVREN_GMAIL,replyTo:CALVREN_GMAIL,mailingAddress:"PO Box 123, Vancouver, BC"});const mime=Buffer.from(rawMessage(p),"base64url").toString();assert.match(mime,/From: Jordan Wong/);assert.match(mime,/calvrenautomation@gmail\.com/);assert.throws(()=>rawMessage({...p,from:"other@example.org"}));});
