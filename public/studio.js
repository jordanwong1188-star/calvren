// The content works without libraries. Production builds serve pinned, local GSAP and Lenis assets.
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const desktop=matchMedia("(min-width:861px) and (hover:hover) and (pointer:fine)");
const installed=document.querySelector('meta[name="calvren-motion-vendor"]');
function loadScript(src){return new Promise((resolve,reject)=>{const script=document.createElement("script");script.src=src;script.async=true;script.onload=resolve;script.onerror=reject;document.head.append(script);});}
if(installed){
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
