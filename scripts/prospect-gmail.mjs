import {readFile,writeFile,mkdir} from "node:fs/promises";
import {join} from "node:path";
import {createServer} from "node:http";
import {randomBytes,createHash} from "node:crypto";
export const CALVREN_GMAIL="calvrenautomation@gmail.com";
const TOKEN="https://oauth2.googleapis.com/token";
const scope="openid email https://www.googleapis.com/auth/gmail.send";
function credentials(){const client_id=process.env.GOOGLE_OUTREACH_CLIENT_ID,client_secret=process.env.GOOGLE_OUTREACH_CLIENT_SECRET;if(!client_id||!client_secret)throw Error("Configure desktop OAuth client ID and secret in your private env file.");return {client_id,client_secret};}
async function exchange(params){const res=await fetch(TOKEN,{method:"POST",body:new URLSearchParams({...credentials(),...params}),signal:AbortSignal.timeout(15000),redirect:"error"});if(!res.ok)throw Error("Google OAuth token request failed (HTTP "+res.status+"). Reauthorize if needed.");const t=await res.json();if(!t.access_token)throw Error("Google did not return an access token.");return t;}
async function verify(token){const r=await fetch("https://openidconnect.googleapis.com/v1/userinfo",{headers:{Authorization:"Bearer "+token},signal:AbortSignal.timeout(10000),redirect:"error"});if(!r.ok)throw Error("Unable to verify Gmail identity.");const j=await r.json();if(j.email!==CALVREN_GMAIL||j.email_verified!==true)throw Error("Wrong Google account. Sign in only as "+CALVREN_GMAIL+".");}
export async function authorize(dir){
  const {client_id}=credentials(),state=randomBytes(32).toString("base64url"),verifier=randomBytes(48).toString("base64url");
  const server=createServer();
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
  const redirect_uri="http://127.0.0.1:"+server.address().port+"/oauth";
  const url=new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search=new URLSearchParams({client_id,redirect_uri,response_type:"code",scope,access_type:"offline",prompt:"consent",login_hint:CALVREN_GMAIL,state,code_challenge:createHash("sha256").update(verifier).digest("base64url"),code_challenge_method:"S256"}).toString();
  try{
    const code=await new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(Error("Authorization timed out.")),300000);
      server.on("request",(req,res)=>{const u=new URL(req.url,redirect_uri);if(u.pathname!=="/oauth"||u.searchParams.get("state")!==state){res.writeHead(400);res.end("Invalid callback.");return;}clearTimeout(timeout);const code=u.searchParams.get("code");res.writeHead(code?200:400,{"Content-Type":"text/plain"});res.end(code?"Google authorization received. Return to your terminal.":"Authorization declined.");if(code)resolve(code);else reject(Error("Google authorization declined."));});
      console.log("Open this URL in your browser and authorize ONLY "+CALVREN_GMAIL+":\n"+url.href);
    });
    const t=await exchange({grant_type:"authorization_code",code,redirect_uri,code_verifier:verifier});await verify(t.access_token);
    if(!t.refresh_token)throw Error("No refresh token returned. Reauthorize with offline consent.");
    await mkdir(dir,{recursive:true,mode:0o700});await writeFile(join(dir,"gmail-token.json"),JSON.stringify({refresh_token:t.refresh_token})+"\n",{mode:0o600});
    console.log("Verified Calvren Gmail authorization saved privately. No email sent.");
  }finally{server.close();}
}
export async function gmailSession(dir){let stored;try{stored=JSON.parse(await readFile(join(dir,"gmail-token.json"),"utf8"));}catch{throw Error("Gmail not authorized. Run authorize-gmail first.");}const t=await exchange({grant_type:"refresh_token",refresh_token:stored.refresh_token});await verify(t.access_token);return t.access_token;}
const clean=s=>{if(typeof s!=="string"||/[\r\n]/.test(s))throw Error("Invalid email header.");return s;};
export function rawMessage(p){
  if(p.from!=="Jordan Wong | Calvren <"+CALVREN_GMAIL+">"||p.reply_to!==CALVREN_GMAIL||p.to.length!==1)throw Error("Only the Calvren Gmail sender is permitted.");
  const subject="=?UTF-8?B?"+Buffer.from(clean(p.subject)).toString("base64")+"?=";
  const body=Buffer.from(p.text,"utf8").toString("base64").match(/.{1,76}/g).join("\r\n");
  return Buffer.from(["From: "+clean(p.from),"To: "+clean(p.to[0]),"Reply-To: "+CALVREN_GMAIL,"Subject: "+subject,"MIME-Version: 1.0","Content-Type: text/plain; charset=UTF-8","Content-Transfer-Encoding: base64","List-Unsubscribe: <mailto:"+CALVREN_GMAIL+"?subject=unsubscribe>","",body].join("\r\n")).toString("base64url");
}
export function sendGmail(token,p){return fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({raw:rawMessage(p)}),signal:AbortSignal.timeout(15000),redirect:"error"});}
