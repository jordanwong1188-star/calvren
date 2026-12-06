/*
 * Calvren motion: the ten interactions from the owner's reference video.
 * One-shot reveals plus pointer, navigation and scroll feedback; no dependencies.
 * Content stays readable when JS is unavailable or motion is reduced.
 */
const body=document.body;
const reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)");
if(body.classList.contains("motion-site")){
  const root=document.documentElement;
  const header=document.querySelector(".header");
  const finePointer=matchMedia("(hover: hover) and (pointer: fine)");
  const dropdown=document.getElementById("solutions-dropdown");
  const toggle=document.querySelector(".solutions-toggle");
  const disclosure=toggle?.closest(".nav-disclosure");
  const setDropdown=(open,restoreFocus=false)=>{
    if(!toggle||!dropdown)return;
    toggle.setAttribute("aria-expanded",String(open));
    dropdown.hidden=!open;
    if(restoreFocus)toggle.focus();
  };
  toggle?.addEventListener("click",()=>setDropdown(toggle.getAttribute("aria-expanded")!=="true"));
  toggle?.addEventListener("keydown",event=>{
    if(event.key!=="ArrowDown")return;
    event.preventDefault();setDropdown(true);dropdown.querySelector("a")?.focus();
  });
  disclosure?.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&toggle.getAttribute("aria-expanded")==="true"){
      event.stopPropagation();event.preventDefault();setDropdown(false,true);
    }
  });
  document.addEventListener("click",event=>{
    if(!disclosure?.contains(event.target)||event.target.closest("a"))setDropdown(false);
  });
  disclosure?.addEventListener("focusout",event=>{
    if(!disclosure.contains(event.relatedTarget))setDropdown(false);
  });
  document.querySelector(".menu-toggle")?.addEventListener("click",()=>setDropdown(false));
  matchMedia("(max-width:860px)").addEventListener("change",()=>setDropdown(false));

  // Native scroll stays in charge: anchors, keyboard, history and touch all work.
  const topButton=document.createElement("button");
  topButton.type="button";
  topButton.className="calvren-back-top";
  topButton.setAttribute("aria-label","Back to top");
  topButton.textContent="Top";
  const topRing=document.createElementNS("http://www.w3.org/2000/svg","svg");
  topRing.setAttribute("viewBox","0 0 40 40");topRing.setAttribute("aria-hidden","true");
  for(const name of ["top-track","top-progress"]){
    const circle=document.createElementNS("http://www.w3.org/2000/svg","circle");
    for(const [key,value] of Object.entries({class:name,cx:"20",cy:"20",r:"17",pathLength:"100"}))circle.setAttribute(key,value);
    topRing.append(circle);
  }
  topButton.prepend(topRing);
  topButton.hidden=true;
  body.append(topButton);
  topButton.addEventListener("click",()=>{
    window.scrollTo({top:0,behavior:reducedMotion.matches?"instant":"smooth"});
    header?.querySelector(".brand")?.focus({preventScroll:true});
  });
  let scrollFrame=0;
  const updateScroll=()=>{
    scrollFrame=0;
    header?.classList.toggle("is-scrolled",window.scrollY>24);
    topButton.hidden=window.scrollY<380;
    const range=Math.max(1,root.scrollHeight-innerHeight);
    topButton.style.setProperty("--read-progress",String(Math.min(100,window.scrollY/range*100)));
  };
  const queueScroll=()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(updateScroll);};
  window.addEventListener("scroll",queueScroll,{passive:true});
  window.addEventListener("resize",queueScroll,{passive:true});
  updateScroll();

  // Spotlight and 3D tilt share one frame; the cursor never captures clicks.
  const cards=[...document.querySelectorAll(".solution-card,.calvren-tier,.receptionist-feature-grid article,.receptionist-price-card,.direct-contact-panel,.solutions-action")];
  cards.forEach(card=>card.classList.add("motion-spotlight"));
  const magnets=[...document.querySelectorAll("a.button-intent,a.button-lime")].filter(node=>!node.closest("form"));
  magnets.forEach(node=>node.classList.add("motion-magnet"));
  const cursor=document.createElement("div");
  cursor.className="calvren-cursor";cursor.setAttribute("aria-hidden","true");
  body.append(cursor);
  let pointerFrame=0;
  let pointer=null;
  const pointerEnabled=()=>finePointer.matches&&!reducedMotion.matches&&!body.classList.contains("studio-site");
  const resetPointer=()=>{
    pointer=null;cancelAnimationFrame(pointerFrame);pointerFrame=0;
    cursor.classList.remove("is-visible","is-interactive");
    for(const card of cards){
      card.classList.remove("is-tilting","is-spotlit");
      card.style.removeProperty("--tilt-x");card.style.removeProperty("--tilt-y");
    }
    for(const button of magnets){button.style.removeProperty("--magnet-x");button.style.removeProperty("--magnet-y");}
  };
  const updatePointer=()=>{
    pointerFrame=0;
    if(!pointer||!pointerEnabled())return;
    const {x,y,target}=pointer;
    const nativeTarget=target.closest("input,textarea,select,video,iframe");
    cursor.classList.toggle("is-visible",!nativeTarget);
    cursor.classList.toggle("is-interactive",!!target.closest("a,button,summary"));
    cursor.style.transform=`translate3d(${x}px,${y}px,0)`;
    for(const card of cards){
      const rect=card.getBoundingClientRect();
      const localX=x-rect.left,localY=y-rect.top;
      const inside=localX>=0&&localX<=rect.width&&localY>=0&&localY<=rect.height;
      const near=localX>-70&&localX<rect.width+70&&localY>-70&&localY<rect.height+70;
      card.classList.toggle("is-spotlit",near&&!nativeTarget);
      // A form or media control always keeps a stable hit target.
      card.classList.toggle("is-tilting",inside&&!nativeTarget&&!card.querySelector("form,video"));
      if(near){
        card.style.setProperty("--spot-x",localX+"px");card.style.setProperty("--spot-y",localY+"px");
        card.style.setProperty("--tilt-x",((.5-localY/rect.height)*9)+"deg");
        card.style.setProperty("--tilt-y",((localX/rect.width-.5)*11)+"deg");
      }
    }
    for(const button of magnets){
      // Offset the last translation so its attraction area stays fixed.
      const rect=button.getBoundingClientRect();
      const previousX=parseFloat(button.style.getPropertyValue("--magnet-x"))||0;
      const previousY=parseFloat(button.style.getPropertyValue("--magnet-y"))||0;
      const dx=x-(rect.left+rect.width/2-previousX),dy=y-(rect.top+rect.height/2-previousY);
      const nearby=Math.abs(dx)<rect.width/2+28&&Math.abs(dy)<rect.height/2+28&&!nativeTarget;
      button.style.setProperty("--magnet-x",(nearby?Math.max(-11,Math.min(11,dx*.16)):0)+"px");
      button.style.setProperty("--magnet-y",(nearby?Math.max(-9,Math.min(9,dy*.2)):0)+"px");
    }
  };
  document.addEventListener("pointermove",event=>{
    if(!pointerEnabled()||event.pointerType==="touch"){resetPointer();return;}
    pointer={x:event.clientX,y:event.clientY,target:event.target};
    if(!pointerFrame)pointerFrame=requestAnimationFrame(updatePointer);
  },{passive:true});
  document.documentElement.addEventListener("pointerleave",resetPointer);
  window.addEventListener("blur",resetPointer);
  window.addEventListener("scroll",resetPointer,{passive:true});
  document.addEventListener("keydown",resetPointer);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)resetPointer();});
  finePointer.addEventListener("change",resetPointer);
  reducedMotion.addEventListener("change",resetPointer);
}
if(body.classList.contains("motion-site")&&!reducedMotion.matches&&"IntersectionObserver" in window){
  const items=[];
  const seen=new WeakSet();
  const add=(node,kind,delay=0)=>{
    if(!(node instanceof Element)||seen.has(node))return;
    if(node.closest("form")||node.closest("details:not([open])"))return;
    seen.add(node);
    node.setAttribute("data-motion",kind);
    node.style.setProperty("--motion-delay",Math.min(270,Math.max(0,delay))+"ms");
    items.push(node);
  };
  const sections=document.querySelectorAll("main > section");
  for(const section of sections){
    const isHero=section.matches(".hero,.contact-hero,.receptionist-hero");
    const headings=section.querySelectorAll("h1,h2");
    // Main sections share an editorial rhythm: kicker, headline, supporting copy.
    const kicker=section.querySelector(".section-heading .eyebrow, .hero-copy .eyebrow, .receptionist-hero-copy .eyebrow, .eyebrow");
    add(kicker,"kicker",0);
    headings.forEach((heading,index)=>{
      if(heading.closest("details")||heading.closest("form"))return;
      add(heading,"headline",index?65:45);
    });
    const leads=section.querySelectorAll(
      ".hero-description,.hero-reassurance,.page-intro,"+
      ".solutions-intro,.section-heading>p,.section-heading>div:last-child>p:not(.eyebrow),"+
      ".receptionist-hero-copy>p:not(.eyebrow),.receptionist-next>div>p:not(.eyebrow)"
    );
    leads.forEach((node,i)=>add(node,"copy",100+i*60));
    const cards=section.querySelectorAll(
      ".solution-card,.calvren-tier,.receptionist-feature-grid article,"+
      ".faq-list details,.receptionist-faq details,.receptionist-teaser-price"
    );
    cards.forEach((node,i)=>add(node,"card",Math.min(i*105,260)));
    if(isHero){
      add(section.querySelector(".hero-film"),"media",120);
      add(section.querySelector(".receptionist-price-card"),"panel",140);
      add(section.querySelector(".direct-contact-panel"),"panel",140);
    }
  }
  // Chosen focal points add visual variety without animating forms or whole sections.
  const highlights=[
    [".receptionist-workday-note-inner","panel",70],
    [".solutions-action","panel",80],
    [".demo-section .preview-details","panel",70],
    [".receptionist-next .button","copy",180],
    [".receptionist-teaser-copy .button","copy",140]
  ];
  for(const [selector,kind,delay]of highlights)add(document.querySelector(selector),kind,delay);
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting)continue;
      entry.target.classList.add("is-inview");
      observer.unobserve(entry.target);
    }
  },{threshold:.07,rootMargin:"0px 0px -4% 0px"});
  for(const node of items)observer.observe(node);
  document.documentElement.classList.add("motion-enabled");
  // Keyboard navigation must never land on visually hidden content.
  document.addEventListener("focusin",event=>{
    const target=event.target;
    if(!(target instanceof Element))return;
    const animated=target.closest("[data-motion]");
    if(animated) animated.classList.add("is-inview");
  });
  const progress=document.createElement("div");
  progress.className="calvren-reading-progress";
  progress.setAttribute("aria-hidden","true");
  body.prepend(progress);
  let framePending=false;
  const updateProgress=()=>{
    framePending=false;
    const scrollable=Math.max(1,document.documentElement.scrollHeight-window.innerHeight);
    const fraction=Math.min(1,Math.max(0,window.scrollY/scrollable));
    progress.style.transform="scaleX("+fraction+")";
  };
  const schedule=()=>{
    if(framePending)return;
    framePending=true;
    window.requestAnimationFrame(updateProgress);
  };
  window.addEventListener("scroll",schedule,{passive:true});
  window.addEventListener("resize",schedule,{passive:true});
  updateProgress();
  reducedMotion.addEventListener("change",event=>{
    if(!event.matches)return;
    observer.disconnect();
    document.documentElement.classList.remove("motion-enabled");
    progress.remove();
    window.removeEventListener("scroll",schedule);
    window.removeEventListener("resize",schedule);
    for(const node of items)node.classList.add("is-inview");
  },{once:true});
}
