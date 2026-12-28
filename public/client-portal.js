import {authRequest} from "/auth-request.js";
import {requestJson} from "/request-json.js";
import {createClient} from "https://esm.sh/@supabase/supabase-js@2.57.0";

const supabaseUrl="https://xjfsukhfmkgvlfpgjevg.supabase.co";
const supabaseKey="sb_publishable_cCLJ_WnlgiBsHsU0BzWcvQ_ID03dhxw";
const supabase=createClient(supabaseUrl,supabaseKey,{
  auth:{flowType:"implicit",detectSessionInUrl:true,autoRefreshToken:true,persistSession:true}
});
const $=id=>document.getElementById(id);
// Must match an explicitly allowed Supabase Auth Redirect URL.
const clientRedirectUrl="https://calvren.ca/client";
const isBilling=!!$("billing-checkout");
const clientQuery=new URLSearchParams(location.search);
const clientHash=new URLSearchParams(location.hash.slice(1));
const authReturned=["access_token","error","error_description"].some(key=>clientHash.has(key)||clientQuery.has(key));
let googleCheckoutReturn=false;
if(!isBilling&&authReturned){
  try{
    googleCheckoutReturn=sessionStorage.getItem("calvren-google-checkout-return")==="yes";
    sessionStorage.removeItem("calvren-google-checkout-return");
  }catch{}
}
const checkoutReturn=!isBilling&&(clientQuery.get("checkout")==="success"||googleCheckoutReturn);
let checkoutVerificationPending=checkoutReturn,checkoutVerificationRunning=false;
const captchaSiteKey=document.querySelector('meta[name="calvren-turnstile-site-key"]')?.content?.trim()||"";
let captchaToken="",captchaWidget=null,recovery=false,passwordPanelOpen=false;
function selectAuthView(view){
  for(const [id,form] of [["signin","client-login"],["signup","client-signup"],["reset","client-reset"],["legacy","client-legacy"],["verify","client-verify"]]){
    if($(form))$(form).hidden=view!==id;
  }
  document.querySelectorAll(".auth-tab").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.authView===view)));
  notice("");
}
function captchaOptions(){if(!captchaSiteKey)return {};if(!captchaToken)throw Error("Complete the security check.");return {captchaToken};}
function resetCaptcha(){captchaToken="";if(captchaWidget!==null&&window.turnstile)window.turnstile.reset(captchaWidget);}
function showVerification(email){
  if($("verify-email"))$("verify-email").value=email;
  selectAuthView("verify");
  notice("If confirmation is required, check your inbox and spam folder. You can request another email below. If you already have an account, sign in or reset your password.");
}
function friendlyAuthError(error){
  const message=error?.message||"Please try again.";
  if(error?.status===429||/rate limit|only request this after|too many requests/i.test(message))
    return "Too many emails requested. Wait a minute before trying again.";
  if(error?.code==="over_email_send_rate_limit")return "Too many emails requested. Wait before trying again.";
  if(error?.code==="email_address_not_authorized"||/error sending.*email|smtp|email provider/i.test(message))return "The email service could not complete your request. Try again later or contact Calvren support.";
  if(/invalid login credentials/i.test(message))
    return "Email or password isn't correct. If you've already registered, try Forgot password instead of creating another account.";
  return message;
}
function setupCaptcha(){
  if(!captchaSiteKey||!$("client-captcha"))return;
  $("client-captcha").hidden=false;
  const script=document.createElement("script");
  script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";script.async=true;
  script.onload=()=>{if(window.turnstile)captchaWidget=window.turnstile.render("#client-captcha",{
    sitekey:captchaSiteKey,callback:token=>captchaToken=token,"expired-callback":()=>captchaToken="",
    "error-callback":()=>captchaToken=""
  });};
  script.onerror=()=>notice("Human verification could not load. Refresh the page.",true);
  document.head.append(script);
}
const notice=(message,error=false)=>{const node=$("client-notice");if(node){node.textContent=message;node.classList.toggle("form-error",error);}};
let ready=false;
let savedPlan=null;
try{savedPlan=sessionStorage.getItem("calvren-checkout-plan");}catch{}
const chosen=new URLSearchParams(location.search).get("plan")||savedPlan;
if(new URLSearchParams(location.search).get("plan")==="receptionist")location.replace("/contact.html?workflow=ai-receptionist#project-form");
let selectedPlan=["starter","growth","pro"].includes(chosen)?chosen:"starter";
let planAvailability={starter:false,growth:false,pro:false};
const planLabels={starter:"Starter",growth:"Growth",pro:"Pro"};
let planAmounts={starter:34900,growth:49900,pro:77500};
let planSetupAmounts={starter:15000,growth:20000,pro:30000};
function selectBillingPlan(plan){
  if(!Object.hasOwn(planLabels,plan))return;
  selectedPlan=plan;
  try{sessionStorage.setItem("calvren-checkout-plan",plan);}catch{}
  const accountLink=document.querySelector("#billing-account-link a");
  if(accountLink)accountLink.href="/client.html?next=checkout&plan="+encodeURIComponent(plan);
  for(const button of document.querySelectorAll("[data-select-plan]"))
    button.setAttribute("aria-pressed",String(button.dataset.selectPlan===plan));
  if($("billing-selected-tier"))$("billing-selected-tier").textContent=planLabels[plan]+" automation";
  if($("billing-price"))$("billing-price").textContent=money(planAmounts[plan],"cad")+" / month";
  if($("billing-setup-fee"))$("billing-setup-fee").textContent="One-time setup: "+money(planSetupAmounts[plan],"cad");
  if($("billing-first-payment"))$("billing-first-payment").textContent=money(planAmounts[plan]+planSetupAmounts[plan],"cad")+" due initially (first month + setup)";
  if($("billing-price-note"))$("billing-price-note").textContent=planAvailability[plan]?
    "First payment includes "+money(planSetupAmounts[plan],"cad")+" one-time setup. Renewals charge the monthly plan only, before applicable taxes. Setup and activation require your approved onboarding scope.":
    "Checkout cannot be confirmed right now. The prices above are unchanged. Please contact Calvren before making a payment.";
  if($("billing-checkout"))$("billing-checkout").textContent="Continue with "+planLabels[plan]+" on Stripe ↗";
}
document.querySelectorAll("[data-select-plan]").forEach(button=>
  button.addEventListener("click",()=>{selectBillingPlan(button.dataset.selectPlan);check().catch(()=>{});}));

let user=null;
let session=null;
function money(amount,currency){
  try{return new Intl.NumberFormat("en-CA",{style:"currency",currency:currency.toUpperCase()}).format(amount/100);}
  catch{return (amount/100).toFixed(2)+" "+currency.toUpperCase();}
}
async function api(path,options={}){
  const {data}=await authRequest(()=>supabase.auth.getSession());
  const access=data.session?.access_token;
  if(!access)throw Error("Sign in first.");
  return requestJson("/api/billing/"+path,{
    method:options.method||"GET",credentials:"omit",
    ...(options.body?{body:JSON.stringify(options.body)}:{}),
    headers:{"Authorization":"Bearer "+access,"Accept":"application/json",...(options.body?{"Content-Type":"application/json"}:{})},
  });
}
async function loadOnboardingProgress(info){
 const summary=$("client-setup-summary"),stage=$("client-setup-status"),steps=$("client-setup-steps");
 if(!summary||!stage||!steps)return false;
 summary.hidden=!info.paid;
 if(!info.paid){steps.replaceChildren();return false;}
 let record=null,available=false;
 try{
   const access=session?.access_token;
   if(!access)throw Error("Sign in required");
   const data=await requestJson("/api/onboarding",{method:"GET",credentials:"omit",cache:"no-store",
      headers:{Authorization:"Bearer "+access,Accept:"application/json"}});
   record=data.record||null;available=true;
 }catch{stage.textContent="We could not confirm your onboarding status. Please check your onboarding page or contact Calvren.";}
 const status=record?.status||"not_started";
 const live=available&&status==="live"&&info.activation==="connected";
 const labels={
   not_started:"Start your onboarding questionnaire",draft:"Finish your onboarding details",
   submitted:"Your questionnaire was received",reviewing:"Calvren is reviewing your setup",
   needs_details:"Calvren needs more information from you",building:"Your workflow is being configured",
   testing:"Testing and integration checks",awaiting_approval:"Your workflow is ready for your approval",
   approved:"Approval recorded; awaiting activation",live:"Your workflow is marked live"
 };
 if(available){
   stage.textContent=labels[status]||"Your setup is in progress";
   if(status==="live"&&!live)stage.textContent="Launch status needs verification. Contact Calvren if you expected your automation to be active.";
 }
 const tasks=[
   ["Subscription",true],
   ["Business questionnaire",["submitted","reviewing","building","testing","awaiting_approval","approved","live"].includes(status)],
   ["Build, test & approve",["approved","live"].includes(status)],
   ["Automation live",live]
 ];
 steps.replaceChildren(...tasks.map(([name,done])=>{
   const item=document.createElement("li");item.textContent=(done?"✓ ":"○ ")+name;return item;
 }));
 const pill=$("client-dashboard-status");
 if(pill){pill.dataset.status=live?"connected":"pending";pill.textContent=live?"Automation live":"Subscription active · Setup in progress";}
 const link=$("client-onboarding-link");
 if(link)link.textContent=status==="needs_details"?"Update requested details →":
     status==="awaiting_approval"?"Review and approve workflow →":
     live?"View onboarding record →":"Continue setup →";
 return live;
}
async function check(){
  const state=await authRequest(()=>supabase.auth.getSession());
  session=state.data.session||null;
  user=session?.user||null;
  const greetingName=$("client-dashboard-greeting-name");
  if(greetingName){
    const rawName=typeof user?.user_metadata?.full_name==="string"?user.user_metadata.full_name.trim():"";
    const firstName=rawName.split(/\s+/)[0]?.slice(0,50)||"";
    greetingName.textContent=firstName?", "+firstName:"";
  }
  if($("client-portal-heading"))$("client-portal-heading").hidden=checkoutReturn&&!!user;
  if($("auth-panel"))$("auth-panel").hidden=!!user;
  if($("signedin-account"))$("signedin-account").hidden=!user;
  if($("client-new-password"))$("client-new-password").hidden=!user||(!recovery&&!passwordPanelOpen);
  if($("password-form-title"))$("password-form-title").textContent=recovery?"Set your new password":"Set or change your password";
  if($("billing-account-link"))$("billing-account-link").hidden=!!user;
  if($("billing-signedin-panel"))$("billing-signedin-panel").hidden=!user;
  const identity=$("client-identity");
  if(identity){identity.hidden=!user;if(user)identity.textContent="Signed in as "+user.email;}
  if($("client-signout"))$("client-signout").hidden=!user;
  if(isBilling){
    if($("billing-stripe-link")){
      $("billing-checkout").hidden=true;
      if(user)notice("Signed in. Complete payment using the secure Stripe checkout button.");
      return;
    }
    const button=$("billing-checkout");
    button.hidden=!user;
    button.disabled=!user||!planAvailability[selectedPlan];
    if(user&&planAvailability[selectedPlan])notice("You're signed in. Continue to Stripe's secure checkout.");
    else if(user&&!planAvailability[selectedPlan])notice(
      "Secure checkout for this plan is temporarily unavailable. Please contact Calvren.");
  }else if(user){
    try{
      const info=await api("me");
      if(checkoutReturn){
        // The Stripe success URL is not proof of payment. These screens are
        // controlled exclusively by the authenticated billing endpoint.
        const confirmed=info.paid===true;
        if($("client-payment-success"))$("client-payment-success").hidden=!confirmed;
        if($("client-payment-pending"))$("client-payment-pending").hidden=confirmed;
        $("client-membership").hidden=true;
        if($("client-automation"))$("client-automation").hidden=true;
        if($("signedin-account"))$("signedin-account").hidden=true;
        if(confirmed){
          checkoutVerificationPending=false;
          if($("client-success-plan"))
            $("client-success-plan").textContent=planLabels[info.plan]||"Calvren";
          // Only play the thank-you sequence after the authenticated billing
          // endpoint verifies a paid subscription. A Stripe return URL alone
          // cannot trigger this experience or open onboarding.
          const thankFilm=$("client-thank-you-film");
          if(thankFilm&&!thankFilm.classList.contains("is-playing"))
            thankFilm.classList.add("is-playing");
          notice("");
        }
        return;
      }
      if($("client-payment-success"))$("client-payment-success").hidden=true;
      if($("client-payment-pending"))$("client-payment-pending").hidden=true;
      $("client-membership").hidden=false;
      $("client-membership-status").textContent=info.paid?
        (info.plan?planLabels[info.plan]+" · Active subscription":"Active subscription"):
        checkoutVerificationPending?"Confirming Stripe payment…":
        info.status==="none"?"No subscription yet":
         info.status==="past_due"?"Payment overdue":
         info.status==="canceled"?"Subscription canceled":
         info.status==="unpaid"?"Payment required":
         info.status==="incomplete"?"Payment pending":info.status;
      const dashboardStatus=$("client-dashboard-status");
      if(dashboardStatus){
        const connected=info.paid&&info.activation==="connected";
        dashboardStatus.dataset.status=info.paid?"pending":"inactive";
        dashboardStatus.textContent=info.paid?"Subscription active · Setup pending":"Subscription inactive";
      }
      renderModuleEntitlements(info);
      $("client-activation").textContent=info.paid?
        "Subscription confirmed. Live messaging and booking require your approved setup and launch."
        :checkoutVerificationPending?"Your payment confirmation is processing. Please do not submit another payment.":
          "Choose a subscription to activate a client workspace.";
      const startArea=$("client-start-area"),startButton=$("client-checkout"),startNote=$("client-checkout-note");
      if(startArea)startArea.hidden=!!info.paid||checkoutVerificationPending;
      if(startButton){startButton.disabled=!ready||checkoutVerificationPending;startButton.textContent="Continue with "+planLabels[selectedPlan]+" on Stripe ↗";}
      for(const link of document.querySelectorAll('a[href="/payment"],a[href="/payment.html"]'))link.href="/payment?plan="+encodeURIComponent(selectedPlan);
      if(info.paid&&checkoutVerificationPending){
        checkoutVerificationPending=false;
        notice("Payment confirmed. Your onboarding workspace is ready.");
      }
      if(startNote)startNote.textContent=ready?
        "Stripe will show the exact total before you confirm. Opening Checkout will not charge you.":"Secure checkout is temporarily unavailable. Please contact Calvren support.";
      $("client-manage").hidden=info.status==="none";
      $("client-automation").hidden=!info.paid;
      if($("client-onboarding-link"))$("client-onboarding-link").hidden=!info.paid;
      if($("client-monthly-report"))$("client-monthly-report").hidden=!(
        info.paid&&Array.isArray(info.included_features)&&info.included_features.includes("monthly_reports"));
      if(info.paid){
        const automationLive=await loadOnboardingProgress(info);
        // Explicit return-to-onboarding links still work for an authenticated
        // subscriber, but payment returns show a confirmation and a clear CTA.
        if(new URLSearchParams(location.search).get("next")==="onboarding"){
          location.assign("/onboarding.html");return;
        }
        if(automationLive)await loadAutomation();
        else if($("client-leads"))$("client-leads").textContent="Live automation activity will appear here after Calvren completes testing and activates your approved workflow.";
        if(automationLive&&info.included_features?.includes("monthly_reports"))await loadMonthlyReport();
        else if($("client-monthly-report-results"))$("client-monthly-report-results").textContent="Your report will appear after the service is live.";
        if(automationLive&&["growth","pro"].includes(info.plan)){
          try{const hub=await import("/automation-hub.js?v=hub-20261110");await hub.renderHub(info,api);}
          catch(error){console.warn("Calvren hub unavailable.");}
        }
      }
    }catch(error){notice(error.message,true);}
  }else if($("client-membership")){$("client-membership").hidden=true;}
}
function renderModuleEntitlements(info){
  const list=$("client-module-list");
  if(!list)return;
  list.replaceChildren();
  const featureLabels=[
    ["lead_response","Enquiry replies"],["booking","Appointment scheduling"],
    ["follow_ups","Lead follow-up sequences"],["review_requests","Review requests"],
    ["monthly_reports","Monthly performance reports"],["custom_integrations","Custom integrations"],
    ["advanced_workflows","Advanced workflows"],["unified_inbox","Unified inbox"],
    ["priority_support","Additional support"]
  ];
  for(const [key,label] of featureLabels){
    const li=document.createElement("li");
    const included=info.paid&&Array.isArray(info.included_features)&&info.included_features.includes(key);
    li.textContent=label+" — "+(included?"Included in plan; activation subject to onboarding":"Not included");
    list.append(li);
  }
}
async function loadMonthlyReport(){
  const target=$("client-monthly-report-results");
  if(!target)return;
  try{
    const data=await api("report");
    if(data.status!=="connected"){
      target.textContent=data.message||"Your report will be available after your business is connected.";
      return;
    }
    const label=new Date(data.month+"-01T12:00:00Z").toLocaleDateString("en-CA",{month:"long",year:"numeric",timeZone:"UTC"});
    target.textContent=label+": "+data.metrics.leads+" new leads · "+data.metrics.qualified+
      " qualified or booked leads · "+data.metrics.booked_appointments+" booked appointments"+
      (data.partial?" (partial data; ask Calvren for the full report)":"")+".";
  }catch(error){target.textContent="Your report is currently unavailable. Please contact Calvren.";}
}
async function loadAutomation(){
  try{
    const data=await api("automation");
    const target=$("client-leads");
    target.replaceChildren();
    if(data.status!=="connected"){
      target.textContent=data.message||"Onboarding is in progress. Your services will appear here after setup.";
      return;
    }
    if(!data.leads.length){target.textContent="No automation activity has been recorded for your business yet.";return;}
    for(const lead of data.leads){
      const row=document.createElement("li");
      row.textContent="Enquiry "+String(lead.id).slice(0,8)+" — "+String(lead.status).replaceAll("_"," ");
      target.append(row);
    }
  }catch(error){notice(error.message,true);}
}
// A single secure client-account entry point for billing, dashboard and onboarding.
document.querySelectorAll("[data-auth-view]").forEach(b=>b.addEventListener("click",()=>selectAuthView(b.dataset.authView)));
const googleButton=$("client-google");
if(googleButton){
  void requestJson(supabaseUrl+"/auth/v1/settings",{headers:{apikey:supabaseKey}})
    .then(settings=>{$("google-sign-in").hidden=settings.external?.google!==true;})
    .catch(()=>{ /* Email sign-in stays available if provider settings cannot load. */ });
  googleButton.addEventListener("click",async ()=>{
    if(googleButton.disabled)return;
    googleButton.disabled=true;
    notice("");
    try{
      if(checkoutReturn)sessionStorage.setItem("calvren-google-checkout-return","yes");
      if(chosen&&Object.hasOwn(planLabels,chosen))sessionStorage.setItem("calvren-checkout-plan",chosen);
      const {data,error}=await authRequest(()=>supabase.auth.signInWithOAuth({
        provider:"google",
        options:{redirectTo:clientRedirectUrl,skipBrowserRedirect:true}
      }));
      if(error||!data?.url)throw error||Error("Google sign-in did not return a redirect.");
      location.assign(data.url);
    }catch{
      try{sessionStorage.removeItem("calvren-google-checkout-return");}catch{}
      googleButton.disabled=false;
      notice("Google sign-in could not start. Try again or sign in with email.",true);
    }
  });
}
$("client-login")?.addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,button=form.querySelector('[type="submit"]');if(button.disabled)return;button.disabled=true;
  try{
    const {error}=await authRequest(()=>supabase.auth.signInWithPassword({
      email:$("client-email").value.trim().toLowerCase(),password:$("client-password").value,
      ...(captchaSiteKey?{options:captchaOptions()}:{})
    }));
    if(error)throw error;
    await check();
    if(!user)throw Error("Sign-in could not be confirmed. Refresh and try signing in again.");
    form.reset();
    if(checkoutVerificationPending)void confirmCheckout();
    else if(!checkoutReturn)notice("Signed in. Continue to your subscription below.");
  }catch(e){
    if(e?.code==="email_not_confirmed"||/email not confirmed/i.test(e?.message||"")){
      showVerification($("client-email").value.trim().toLowerCase());
      notice("Your email isn't confirmed yet. Use the link in your inbox or request another one below.");
    }else notice(friendlyAuthError(e),true);
  }
  finally{button.disabled=false;resetCaptcha();}
});
$("client-signup")?.addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,button=form.querySelector('[type="submit"]');if(button.disabled)return;button.disabled=true;
  try{
    const fullName=$("signup-name").value.trim().replace(/\s+/g," ");
    if(fullName.length<2||fullName.length>100)throw Error("Enter your full name (2–100 characters).");
    const email=$("signup-email").value.trim().toLowerCase();
    const password=$("signup-password").value;
    if(password.length<8)throw Error("Use at least 8 characters for your password.");
    if(password!==$("signup-password-confirm").value)throw Error("The passwords don't match.");
    const {data,error}=await authRequest(()=>supabase.auth.signUp({
      email,password,
      options:{emailRedirectTo:clientRedirectUrl,data:{full_name:fullName},...captchaOptions()}
    }),{email:true});
    if(error)throw error;
    if(!data||!Object.hasOwn(data,"session"))throw Error("Account creation could not be confirmed. Check your email or try signing in before registering again.");
    form.reset();
    if(data?.session){await check();notice("Your account is ready. Continue to your subscription.");}
    else showVerification(email);
  }catch(e){notice(friendlyAuthError(e),true);}
  finally{button.disabled=false;resetCaptcha();}
});
$("client-verify")?.addEventListener("submit",async event=>{
  event.preventDefault();const button=event.currentTarget.querySelector('[type="submit"]');if(button.disabled)return;button.disabled=true;
  try{
    const email=$("verify-email").value.trim().toLowerCase();
    const {error}=await authRequest(()=>supabase.auth.resend({
      type:"signup",email,options:{emailRedirectTo:clientRedirectUrl,...captchaOptions()}
    }),{email:true});
    if(error)throw error;
    notice("Verification email requested. Check your inbox and spam folder. If your account is already confirmed, sign in instead.");
  }catch(e){notice(friendlyAuthError(e),true);}
  finally{button.disabled=false;resetCaptcha();}
});
$("client-reset")?.addEventListener("submit",async event=>{
  event.preventDefault();const button=event.currentTarget.querySelector('[type="submit"]');if(button.disabled)return;button.disabled=true;
  try{
    const {error}=await authRequest(()=>supabase.auth.resetPasswordForEmail($("reset-email").value.trim().toLowerCase(),
      {redirectTo:clientRedirectUrl,...captchaOptions()}),{email:true});
    if(error)throw error;
    notice("Password reset requested. If an eligible account exists, check your inbox and spam folder. Delivery is not confirmed.");
  }catch(e){notice(friendlyAuthError(e),true);}
  finally{button.disabled=false;resetCaptcha();}
});
$("client-legacy")?.addEventListener("submit",async event=>{
  event.preventDefault();const button=event.currentTarget.querySelector('[type="submit"]');if(button.disabled)return;button.disabled=true;
  try{
    const {error}=await authRequest(()=>supabase.auth.signInWithOtp({
      email:$("legacy-email").value.trim().toLowerCase(),
      options:{emailRedirectTo:clientRedirectUrl,shouldCreateUser:false,...captchaOptions()}
    }),{email:true});
    if(error)throw error;
    notice("Sign-in link requested. If your existing account is eligible, check your inbox and spam folder. Set a password after signing in.");
  }catch(e){notice(friendlyAuthError(e),true);}
  finally{button.disabled=false;resetCaptcha();}
});
$("client-password-toggle")?.addEventListener("click",()=>{
  passwordPanelOpen=!passwordPanelOpen;
  if($("client-new-password"))$("client-new-password").hidden=!passwordPanelOpen&&!recovery;
});
$("client-new-password")?.addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,button=form.querySelector('[type="submit"]');if(button.disabled)return;button.disabled=true;
  try{
    const password=$("new-client-password").value;
    if(password.length<8)throw Error("Use at least 8 characters.");
    if(password!==$("new-client-password-confirm").value)throw Error("The passwords don't match.");
    const {error}=await authRequest(()=>supabase.auth.updateUser({password}));
    if(error)throw error;
    recovery=false;passwordPanelOpen=false;form.reset();form.hidden=true;
    notice("Password saved. Use it the next time you sign in.");
  }catch(e){notice(e.message||"Unable to update password.",true);}
  finally{button.disabled=false;}
});
$("client-signout")?.addEventListener("click",async event=>{
  const button=event.currentTarget;if(button.disabled)return;button.disabled=true;
  try{
    await authRequest(()=>supabase.auth.signOut());
    location.assign("/client.html");
  }catch(error){notice(friendlyAuthError(error),true);}
  finally{button.disabled=false;}
});
async function startCheckout(button){
  if(!button||!ready)return;
  button.disabled=true;
  notice("Opening Stripe checkout…");
  try{
    const result=await api("checkout",{method:"POST",body:{plan:selectedPlan}});
    const url=new URL(result.url);
    if(url.protocol!=="https:"||url.hostname!=="checkout.stripe.com")throw Error("Invalid checkout destination.");
    location.assign(url.href);
  }catch(error){notice(error.message,true);button.disabled=false;}
}
for(const id of ["billing-checkout","client-checkout"]){
  $(id)?.addEventListener("click",event=>startCheckout(event.currentTarget));
}
$("client-manage")?.addEventListener("click",async()=>{
  const button=$("client-manage");button.disabled=true;
  try{
    const result=await api("portal",{method:"POST"});
    const url=new URL(result.url);
    if(url.protocol!=="https:"||url.hostname!=="billing.stripe.com")throw Error("Invalid billing portal destination.");
    location.assign(url.href);
  }catch(error){notice(error.message,true);button.disabled=false;}
});
async function confirmCheckout(){
  if(!checkoutVerificationPending||checkoutVerificationRunning||!user)return;
  checkoutVerificationRunning=true;
  const until=Date.now()+30_000;
  try{
    while(checkoutVerificationPending&&Date.now()<until){
      try{
        const info=await api("me");
        if(info.paid){
          checkoutVerificationPending=false;
          await check();
          // check() now reveals the verified thank-you panel and onboarding button.
          return;
        }
      }catch{/* Stripe webhook and membership update may still be processing. */}
      await new Promise(resolve=>setTimeout(resolve,2500));
    }
    if(checkoutVerificationPending)
      notice("Stripe hasn't confirmed your payment yet. Please don't pay again. You can refresh this page in a moment or contact Calvren support if access doesn't appear.",true);
  }finally{checkoutVerificationRunning=false;}
}
async function init(){
  // Supabase may return auth errors in URL fragments or query parameters.
  const authQuery=new URLSearchParams(location.search);
  const authHash=new URLSearchParams(location.hash.replace(/^#/,""));
  const returnedError=authQuery.get("error_description")||authHash.get("error_description")||authQuery.get("error")||authHash.get("error");
  if(isBilling){
    try{
      const data=await requestJson("/api/billing/public",{headers:{"Accept":"application/json"}});
      for(const plan of Object.keys(planLabels)){
        const serverPlan=data.plans?.[plan];
        if(Number.isInteger(serverPlan?.amount)&&serverPlan.amount>0)planAmounts[plan]=serverPlan.amount;
        if(Number.isInteger(serverPlan?.setup_amount)&&serverPlan.setup_amount>=0)planSetupAmounts[plan]=serverPlan.setup_amount;
      }
      ready=!!data.ready;
      planAvailability={
        starter:ready&&!!data.plans?.starter?.ready,
        growth:ready&&!!data.plans?.growth?.ready,
        pro:ready&&!!data.plans?.pro?.ready
      };
      if($("billing-stripe-link"))planAvailability={starter:false,growth:false,pro:false};
      selectBillingPlan(selectedPlan);
    }catch{
      planAvailability={starter:false,growth:false,pro:false};
      selectBillingPlan(selectedPlan);
    }
  }
  if(!isBilling){
    try{
      const data=await requestJson("/api/billing/public",{headers:{"Accept":"application/json"}});
      ready=!!data.ready;
    }catch{ready=false;}
  }
  if(!isBilling){
    $("client-thank-you-replay")?.addEventListener("click",()=>{
      const film=$("client-thank-you-film");
      if(!film||$("client-payment-success")?.hidden)return;
      film.classList.remove("is-playing");
      // Restart the CSS timeline only in the verified success state.
      void film.offsetWidth;
      film.classList.add("is-playing");
    });
  }
  if((authHash.get("type")||authQuery.get("type"))==="recovery")recovery=true;
  if(!isBilling)setupCaptcha();
  if(checkoutReturn)
    notice("Welcome back. We’re confirming your payment before opening onboarding.");
  await check();
  if(checkoutVerificationPending){
    if(user)void confirmCheckout();
    else notice("Sign in with your Calvren account to confirm your payment and continue onboarding.");
  }
  if(returnedError&&(authHash.has("error")||authQuery.has("error"))&&!authHash.has("type")&&!authQuery.has("type"))
    notice("Sign-in could not be completed. Try again or use email sign-in.",true);
  else if(returnedError)notice("Your account link could not be used: "+returnedError.replaceAll("+"," ")+". Request a fresh link.",true);
  else if(recovery&&user)notice("Choose a new password below to finish resetting your account.");
}
document.addEventListener("visibilitychange",()=>{
  if(!document.hidden&&!isBilling&&user&&!checkoutReturn)void check().catch(()=>{});
});
supabase.auth.onAuthStateChange(event=>{
  if(event==="PASSWORD_RECOVERY"){recovery=true;passwordPanelOpen=true;}
  setTimeout(()=>check().catch(()=>{}),0);
});
init().catch(error=>notice(error.message||"Unable to initialize client access.",true));
