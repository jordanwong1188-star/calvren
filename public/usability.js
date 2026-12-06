// Calvren progressive usability enhancements. No dependencies or private search index.
const root = document.documentElement;
const marketing = document.body.classList.contains("marketing") || /^(?:\/privacy|\/thanks)(?:\.html)?\/?$/.test(location.pathname);
const prefs = { theme: "calvren-theme", metrics: "calvren-metrics-preference" };
const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch {} };
const make = (tag, cls, text) => { const node=document.createElement(tag); if(cls)node.className=cls; if(text)node.textContent=text; return node; };
const button = (text, cls="cv-control") => { const node=make("button",cls,text); node.type="button"; return node; };
const main = document.getElementById("main");
if(main && !document.querySelector('a.skip[href="#main"]')){
  const skip=make("a","skip cv-skip","Skip to content");skip.href="#main";document.body.prepend(skip);
}
if(main && !main.hasAttribute("tabindex"))main.tabIndex=-1;

// Passwords and access tokens are never read, copied or stored by this module.
for(const input of document.querySelectorAll('input[type="password"]')){
  if(!input.id)continue;
  const toggle=button("Show","cv-password-toggle cv-control");
  const name=document.querySelector('label[for="'+CSS.escape(input.id)+'"]')?.textContent.trim()||"password";
  toggle.setAttribute("aria-controls",input.id);
  const setVisible=visible=>{
    input.type=visible?"text":"password";
    toggle.textContent=visible?"Hide":"Show";
    toggle.setAttribute("aria-label",(visible?"Hide ":"Show ")+name);
    toggle.setAttribute("aria-pressed",String(visible));
  };
  setVisible(false);
  input.after(toggle);
  toggle.addEventListener("click",()=>setVisible(input.type==="password"));
  input.form?.addEventListener("submit",()=>setVisible(false));
  input.form?.addEventListener("reset",()=>setVisible(false));
  window.addEventListener("pagehide",()=>setVisible(false));
}
if(marketing){
  const nav=document.getElementById("site-navigation");
  const header=document.querySelector(".header");
  const controls=make("div","cv-nav-tools");
  const theme=button("Dark mode");
  const applyTheme=dark=>{
    root.dataset.cvTheme=dark?"dark":"light";
    theme.textContent=dark?"Light mode":"Dark mode";
    theme.setAttribute("aria-pressed",String(dark));
  };
  applyTheme(read(prefs.theme)==="dark");
  theme.addEventListener("click",()=>{
    const dark=root.dataset.cvTheme!=="dark";applyTheme(dark);write(prefs.theme,dark?"dark":"light");
  });
  const search=button("Search");
  search.setAttribute("aria-haspopup","dialog");
  controls.append(search,theme);
  // Keep both tools visible at all viewport sizes, even while the mobile menu is closed.
  const menu=header?.querySelector(".menu-toggle");
  const mobileTools=make("div","cv-mobile-tools");
  if(menu)menu.before(mobileTools);
  const mobile=matchMedia("(max-width:860px)");
  const positionTools=()=>{if(mobile.matches&&menu)mobileTools.append(controls);else (nav||header)?.append(controls);};
  positionTools();mobile.addEventListener("change",positionTools);
  const dialog=make("dialog","cv-search-dialog");
  dialog.setAttribute("aria-labelledby","cv-search-title");
  const title=make("h2","", "Search Calvren");title.id="cv-search-title";
  const close=button("Close");const top=make("div","cv-dialog-top");top.append(title,close);
  const label=make("label","","Search services, pricing or FAQs");label.htmlFor="cv-search-input";
  const input=make("input","cv-search-input");input.type="search";input.id="cv-search-input";input.placeholder="Try “receptionist”";input.autocomplete="off";
  const status=make("p","cv-status");status.setAttribute("role","status");
  const list=make("ul","cv-results");
  const entries=[["Lead response & follow-ups","/#solutions","Enquiries, qualification, replies and bookings"],["Try a customer conversation","/#demo","Quick example, reply draft and workflow preview"],["Interactive lead demo","/lead-demo.html","Simulate a customer and booking workflow"],["Time savings calculator","/#savings-estimator","Estimate hours and compare monthly plans"],["Plans and pricing","/#pricing","Starter, Growth and Pro; CAD setup and monthly fees"],["AI receptionist","/ai-receptionist.html","Custom quote, call answering and human handoff"],["Customer ratings","/#reviews","Feedback from customers"],["Contact Calvren","/contact.html","Free lead audit, support, email and phone"],["Client login","/client.html","Sign in, account access and password reset"],["Privacy details","/privacy.html","Campaign attribution, data and website activity"],["Can I use my existing tools?","/#faq-1","We check your forms, calendar and other tools, then agree the connections your workflow needs before setup."],["When does a person take over?","/#faq-2","You set the rules. Requests for a person and situations outside your approved workflow are passed to your team."],["Can I try it first?","/#faq-3","Yes. The demo simulates a customer enquiry and booking without signup, real messages or real appointments."],["Can I keep my existing business phone number?","/ai-receptionist.html#receptionist-faq-1","Often, yes. Depending on your existing phone provider, calls can be forwarded to a compatible AI phone service. We confirm the available routing options and test them before activation."],["Will the receptionist automatically book appointments?","/ai-receptionist.html#receptionist-faq-2","It can gather appointment requests and guide callers through an agreed booking process. Direct calendar bookings depend on the tools you use and an approved, tested integration."],["What happens when someone needs a person?","/ai-receptionist.html#receptionist-faq-3","During setup we agree when callers should be transferred or offered a callback, and which team members should receive important enquiries."],["How is the price calculated?","/ai-receptionist.html#receptionist-faq-4","We consider expected call minutes, business hours, booking or CRM integrations and the support your team needs. We confirm the monthly price, setup costs and included usage in a written quote."],["Does requesting a quote activate the phone service?","/ai-receptionist.html#receptionist-faq-5","No. A quote request does not create a subscription or charge. Phone answering starts only after the agreed onboarding, phone-provider configuration and successful call testing."]];
  const render=()=>{
    const words=input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const results=entries.filter(entry=>words.every(word=>entry.join(" ").toLowerCase().includes(word)));
    list.replaceChildren();
    for(const [label,href,description] of results.slice(0,12)){
      const item=make("li");const link=make("a","",label);const url=new URL(href,location.origin);
      // Preserve only the same bounded campaign values used by shared.js.
      for(const key of ["utm_source","utm_medium","utm_campaign"]){
        const value=new URLSearchParams(location.search).get(key)||"";
        if(/^[a-zA-Z0-9 _.-]{1,80}$/.test(value))url.searchParams.set(key,value);
      }
      link.href=url.pathname+url.search+url.hash;
      link.append(make("small","",description));item.append(link);list.append(item);
      link.addEventListener("click",()=>dialog.close());
    }
    status.textContent=results.length?(words.length?results.length+" matching results":"Popular pages and questions"):"No results. Try a shorter search, or contact Calvren.";
  };
  dialog.append(top,label,input,status,list);document.body.append(dialog);
  const open=()=>{if(!dialog.open){render();dialog.showModal();input.focus();}};
  search.addEventListener("click",open);close.addEventListener("click",()=>dialog.close());
  dialog.addEventListener("close",()=>{if(search.getClientRects().length)search.focus();else header?.querySelector(".menu-toggle")?.focus();});
  input.addEventListener("input",render);
  document.addEventListener("keydown",event=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k"){event.preventDefault();open();}});
  const revealHash=()=>{const id=location.hash.slice(1);if(!/^(?:faq|receptionist-faq)-\d+$/.test(id))return;const detail=document.getElementById(id);if(detail instanceof HTMLDetailsElement)detail.open=true;};
  revealHash();window.addEventListener("hashchange",revealHash);

  // No advertising cookies: preferences are local and optional aggregate metrics can be disabled.
  const banner=make("aside","cv-privacy-banner");
  banner.setAttribute("aria-label","Website privacy preferences");
  const copy=make("div");copy.append(make("strong","","Your privacy, in plain language."),make("p","","We do not use advertising or analytics cookies. Optional anonymous website activity counts help us improve the site. Your preference stays in this browser."));
  const privacy=make("a","cv-privacy-link","Privacy details");privacy.href="/privacy.html";copy.append(privacy);
  const actions=make("div","cv-privacy-actions");
  const decline=button("Turn off counts");const accept=button("Keep anonymous counts","cv-control cv-primary");
  const privacyStatus=make("p","cv-status");privacyStatus.setAttribute("role","status");
  const browserOptOut=navigator.globalPrivacyControl===true||navigator.doNotTrack==="1"||window.doNotTrack==="1";
  if(browserOptOut){accept.disabled=true;privacyStatus.textContent="Your browser privacy preference already disables counts.";}
  const choose=value=>{write(prefs.metrics,value);root.dataset.cvMetrics=value;banner.hidden=true;settings.focus();};
  decline.addEventListener("click",()=>choose("off"));accept.addEventListener("click",()=>choose("on"));
  actions.append(decline,accept);banner.append(copy,actions,privacyStatus);document.body.append(banner);
  const settings=button("Privacy choices","cv-control cv-privacy-settings");
  settings.addEventListener("click",()=>{banner.hidden=false;decline.focus();});
  const footer=document.querySelector("footer");footer?.append(settings);
  root.dataset.cvMetrics=read(prefs.metrics)||"";
  banner.hidden=Boolean(read(prefs.metrics))||browserOptOut;
  // Use existing email links and report clipboard success only after the browser confirms it.
  const email=footer?.querySelector('a[href^="mailto:"]');
  if(email){
    const copyEmail=button("Copy email");const feedback=make("span","cv-status");feedback.setAttribute("role","status");
    email.after(copyEmail,feedback);
    copyEmail.addEventListener("click",async()=>{
      try{await navigator.clipboard.writeText(email.getAttribute("href").slice(7).split("?")[0]);feedback.textContent="Email copied.";copyEmail.textContent="Copied";}
      catch{feedback.textContent="Copy unavailable. Select the email address to copy it.";}
    });
  }
  // The main marketing pages already have a progress ring and back-to-top button.
  if(!document.body.classList.contains("motion-site")){
    const top=button("Back to top","cv-control cv-back-top");top.hidden=true;document.body.append(top);
    const update=()=>{top.hidden=scrollY<380;};window.addEventListener("scroll",update,{passive:true});update();
    top.addEventListener("click",()=>{window.scrollTo({top:0,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});header?.querySelector(".brand")?.focus({preventScroll:true});});
  }
}
