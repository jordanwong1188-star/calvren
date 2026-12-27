const root=document.documentElement;
const menuButton=document.querySelector(".menu-toggle");
const navigation=document.getElementById("site-navigation");
const mobile=matchMedia("(max-width:860px)");
let menuOpen=false;
if(menuButton&&navigation){
  root.classList.add("nav-enhanced");
  const setMenu=(open,returnFocus=false)=>{
    menuOpen=mobile.matches&&open;
    menuButton.setAttribute("aria-expanded",String(menuOpen));
    menuButton.querySelector(".menu-label").textContent=menuOpen?"Close":"Menu";
    navigation.hidden=mobile.matches&&!menuOpen;
    navigation.inert=mobile.matches&&!menuOpen;
    if(returnFocus)menuButton.focus();
  };
  setMenu(false);
  menuButton.addEventListener("click",()=>setMenu(!menuOpen));
  mobile.addEventListener("change",()=>setMenu(false));
  navigation.querySelectorAll("a").forEach(link=>link.addEventListener("click",()=>setMenu(false)));
  document.addEventListener("keydown",event=>{if(event.key==="Escape"&&menuOpen)setMenu(false,true);});
  document.addEventListener("click",event=>{if(menuOpen&&!event.target.closest(".header"))setMenu(false);});
}
document.querySelectorAll("#year").forEach(node=>node.textContent=String(new Date().getFullYear()));
const reducedMotion=matchMedia("(prefers-reduced-motion:reduce)");
if("IntersectionObserver" in window&&!reducedMotion.matches&&!document.body.classList.contains("motion-site")){
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){entry.target.classList.add("is-revealed");observer.unobserve(entry.target);}
  },{threshold:.04});
  document.querySelectorAll("[data-reveal]").forEach(node=>{
    node.classList.add("reveal-ready");
    observer.observe(node);
  });
  reducedMotion.addEventListener("change",event=>{if(event.matches){document.querySelectorAll(".reveal-ready").forEach(node=>node.classList.add("is-revealed"));observer.disconnect();}});
}
// Campaign attribution is explicit URL metadata only (no cookies or cross-site referrers).
// Discard unexpected values rather than recording arbitrary query strings.
const campaignParams=new URLSearchParams(location.search);
const campaignValue=key=>{
  const value=(campaignParams.get(key)||"").trim();
  return /^[a-zA-Z0-9 _.-]{1,80}$/.test(value)?value:"";
};
// Keep non-identifying campaign tags on internal marketing links so the
// audit enquiry still attributes the original campaign. Nothing is stored.
const campaignKeys=["utm_source","utm_medium","utm_campaign"];
const marketingPages=new Set(["/","/index.html","/contact","/contact.html",
  "/ai-receptionist","/ai-receptionist.html",
  "/try-demo","/try-demo.html"]);
document.querySelectorAll('a[href^="/"]').forEach(link=>{
  const destination=new URL(link.getAttribute("href"),location.origin);
  if(!marketingPages.has(destination.pathname))return;
  let changed=false;
  for(const key of campaignKeys){
    const value=campaignValue(key);
    if(value&&!destination.searchParams.has(key)){
      destination.searchParams.set(key,value);
      changed=true;
    }
  }
  if(changed)link.setAttribute("href",destination.pathname+destination.search+destination.hash);
});
document.querySelectorAll("[data-lead-form]").forEach(form=>{
  for(const key of ["utm_source","utm_medium","utm_campaign"]){
    const input=form.querySelector('[name="'+key+'"]');
    if(input)input.value=campaignValue(key);
  }
  const ctaSource=form.querySelector('[name="cta_source"]');
  if(ctaSource){
    const source=campaignValue("cta");
    ctaSource.value=["hero","header","demo","referral","pricing","solutions"].includes(source)?source:"";
  }
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    const button=form.querySelector('button[type="submit"]'),error=form.querySelector("[data-form-error]");
    if(button.disabled)return;
    const original=button.innerHTML;
    form.dataset.submissionKey ||= crypto.randomUUID();
    const body=new URLSearchParams();
    body.set("submission-key",form.dataset.submissionKey);
    for(const [key,value] of new FormData(form))body.append(key==="company_fax_ext"?"website":key,String(value));
    if(body.has("contact")){
      const contact=String(body.get("contact")||"").trim();
      const isEmail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
      const isPhone=/^[+\d\s().-]+$/.test(contact)&&contact.replace(/\D/g,"").length>=7;
      if(!isEmail&&!isPhone){error.textContent="Enter a valid phone number or email address.";error.hidden=false;return;}
      body.set("email",isEmail?contact:"");body.set("phone",isPhone?contact:"");
      body.set("message","Audit request: "+body.get("challenge"));body.delete("contact");
    }
    button.disabled=true;button.setAttribute("aria-busy","true");button.textContent="Sending…";
    error.hidden=true;
    try{
      // Save first to Calvren's protected inbox and request a single owner notification.
      // Fall back to Formspree only if the backend is unavailable, never to bypass
      // a client/input validation failure or a rate limit.
      let primary=null;
      try{
        primary=await fetch("/",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded","Accept":"application/json"},
          body,signal:AbortSignal.timeout(9000),redirect:"error"});
      }catch{
        // A lost response does not establish that the server failed to save.
        // Keep the same submission key on retry rather than notifying twice.
        throw Error("We couldn't confirm receipt. Please retry using this form, or contact us directly.");
      }
      if(primary?.ok){
        const saved=await primary.json();
        if(saved?.ok!==true)throw Error("We couldn't confirm your enquiry was saved. Please try again.");
      }else if(primary&&primary.status>=400&&primary.status<500){
        const problem=await primary.json().catch(()=>({}));
        throw Error(typeof problem.error==="string"?problem.error:"Please check your details and try again.");
      }else{
        // Formspree is the backup delivery route and retains the original submission.
        const backupBody=new FormData();
        for(const [key,value] of body)backupBody.append(key,value);
        backupBody.set("submission-key",form.dataset.submissionKey);
        backupBody.set("_gotcha",String(body.get("website")||""));
        backupBody.delete("company_fax_ext");
        const backup=await fetch(form.action,{method:"POST",body:backupBody,
          headers:{"Accept":"application/json"},signal:AbortSignal.timeout(12000)});
        if(!backup.ok)throw Error("Neither enquiry channel confirmed receipt.");
      }
      if(["project-enquiry","workflow-enquiry"].includes(form.getAttribute("name")||""))
        window.calvrenTrackEvent?.("audit_submitted");
      location.assign(form.dataset.successUrl||"/thanks.html");
    }catch(problem){
      error.textContent=problem?.message&&/^(Check |Please |Too many|We couldn|Neither |Use |Choose )/.test(problem.message)?
        problem.message:"We couldn't submit this right now. Please try again, or email calvrenautomation@gmail.com.";
      error.hidden=false;error.tabIndex=-1;error.focus();button.disabled=false;button.removeAttribute("aria-busy");button.innerHTML=original;
    }
  });
});
const workflow=new URLSearchParams(location.search).get("workflow");
const enquiry=document.getElementById("project-form");
const workflows={
  "real-estate":{industry:"Real estate",message:"I’d like help organising property enquiries and preparing replies for review."},
  "local-services":{industry:"Local services",message:"I’d like help organising quote requests and collecting the details needed before quoting."},
  professional:{industry:"Professional services",message:"I’d like help preparing client intake summaries and initial reply drafts."},
  "ai-receptionist":{industry:"",message:"I’m interested in a custom quote for Calvren’s phone receptionist. Please share the pricing and setup options for my business."}
};
if(enquiry&&Object.hasOwn(workflows,workflow)){
  enquiry.querySelector('[name="workflow"]').value=workflow;
  enquiry.querySelector('[name="industry"]').value=workflows[workflow].industry;
  enquiry.querySelector('[name="message"]').value=workflows[workflow].message;
  if(workflow==="ai-receptionist")enquiry.querySelector('[name="subject"]').value="phone receptionist custom quote request — Calvren";
}
