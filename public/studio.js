// The content works without libraries. Production builds serve pinned, local GSAP and Lenis assets.
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const desktop=matchMedia("(min-width:861px) and (hover:hover) and (pointer:fine)");
const panel=document.getElementById("studio-example");
const controls=[...document.querySelectorAll("[data-studio-example]")];
const examples={
  "quote": {
    "channel": "North Vancouver",
    "customer": "Maya wants to replace a 12-year-old gas water heater. She can send photos of the tank and venting.",
    "reply": "Call Maya at 604-555-0142 between noon and 1 p.m. to arrange an estimate.",
    "outcome": "Quote requested",
    "detail": "You decide whether a site visit is needed before giving a price."
  },
  "call": {
    "channel": "Burnaby",
    "customer": "Alex reports a furnace that stopped heating overnight. The thermostat is on, but the vents are blowing cold air.",
    "reply": "Call Alex at 604-555-0163 as soon as your on-call technician is available.",
    "outcome": "Priority callback requested",
    "detail": "The customer is waiting for your team to confirm availability."
  },
  "booking": {
    "channel": "Coquitlam",
    "customer": "Sam needs to move Tuesday’s drain inspection. Thursday afternoon works, and the tenant can provide access.",
    "reply": "Call Sam at 604-555-0187 after 3 p.m. once you’ve checked the schedule.",
    "outcome": "Reschedule requested",
    "detail": "The original appointment stays in place until your team confirms the change."
  }
};
let activeAnimation=null,gsapApi=null;
function stopAnimation(){activeAnimation?.kill?.();activeAnimation?.cancel?.();activeAnimation=null;if(panel){panel.style.removeProperty("opacity");panel.style.removeProperty("transform");}}
function choose(key){
 if(!panel||!Object.hasOwn(examples,key))return;
 controls.forEach(node=>node.setAttribute("aria-pressed",String(node.dataset.studioExample===key)));
 stopAnimation();
 for(const node of panel.querySelectorAll("[data-studio-field]"))node.textContent=examples[key][node.dataset.studioField];
 if(reduced.matches)return;
 if(gsapApi)activeAnimation=gsapApi.fromTo(panel,{opacity:.7,y:8},{opacity:1,y:0,duration:.36,ease:"power2.out",clearProps:"opacity,transform"});
 else if(panel.animate)activeAnimation=panel.animate([{opacity:.7,transform:"translateY(8px)"},{opacity:1,transform:"none"}],{duration:300,easing:"cubic-bezier(.2,.7,.2,1)"});
}
controls.forEach(node=>node.addEventListener("click",()=>choose(node.dataset.studioExample)));
reduced.addEventListener("change",()=>{if(reduced.matches)stopAnimation();});
const installed=document.querySelector('meta[name="calvren-motion-vendor"]');
function loadScript(src){return new Promise((resolve,reject)=>{const script=document.createElement("script");script.src=src;script.async=true;script.onload=resolve;script.onerror=reject;document.head.append(script);});}
if(installed){
 if(panel)loadScript("/motion-vendor/gsap-3.13.0.min.js").then(()=>{gsapApi=window.gsap||null;}).catch(()=>{});
 // Desktop fine-pointer homepage only; mobile, reduced motion, forms and dialogs keep native scrolling.
 if(document.body.classList.contains("simple-home")){
  let lenis=null,loading=null;
  async function reconcileScroll(){
   if(reduced.matches||!desktop.matches){lenis?.destroy();lenis=null;return;}
   if(lenis)return;
   try{
    loading ||= loadScript("/motion-vendor/lenis-1.3.26.min.js");
    await loading;
    if(lenis||reduced.matches||!desktop.matches||!window.Lenis)return;
    lenis=new window.Lenis({autoRaf:true,smoothWheel:true,syncTouch:false,lerp:.13,anchors:true,allowNestedScroll:true,stopInertiaOnNavigate:true,prevent:node=>!!node.closest?.("dialog,form,video,.header nav,[data-lenis-prevent]")});
   }catch{ /* Native scrolling remains available. */ }
  }
  desktop.addEventListener("change",reconcileScroll);
  reduced.addEventListener("change",reconcileScroll);
  reconcileScroll();
  window.addEventListener("pagehide",()=>{lenis?.destroy();lenis=null;});
  window.addEventListener("pageshow",event=>{if(event.persisted)reconcileScroll();});
 }
}
