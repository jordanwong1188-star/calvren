// A local guide to existing plan descriptions, not an eligibility or availability check.
const guide=document.getElementById('plan-guide');
if(guide){
 const choices={starter:['Start with first enquiries','Approved replies, qualification and booking routing. Your team keeps the decisions and exceptions.'],growth:['Add consistent follow-through','Build on Starter with approved follow-ups, review requests and an activity summary.'],pro:['Discuss a more connected workflow','Explore agreed integrations and multi-step workflows. Supported tools and availability need confirmation.']};
 const controls=guide.querySelector('fieldset');
 const title=guide.querySelector('[data-plan-title]'),description=guide.querySelector('[data-plan-description]');
 const costs=guide.querySelector('[data-plan-costs]'),link=guide.querySelector('[data-plan-link]');
 const currency=value=>new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD',maximumFractionDigits:0}).format(value);
 function select(value){
  document.querySelectorAll('[data-guide-selected]').forEach(card=>card.removeAttribute('data-guide-selected'));
  if(value==='receptionist'){
   title.textContent='AI receptionist · separate service';
   description.textContent='For incoming calls, routine questions and appointment requests. Monthly pricing, setup and included call usage are agreed in your custom quote.';
   costs.hidden=true;link.textContent='Discuss my receptionist setup ↗';link.href='/contact.html?workflow=ai-receptionist#project-form';return;
  }
  const card=document.getElementById('plan-'+value),copy=choices[value];
  if(!card||!copy)return;
  // Read the displayed source prices so the guide cannot carry an independently stale price.
  const amount=Number(card.querySelector('.calvren-tier-amount').firstChild.textContent.replace(/[^\d.]/g,''));
  const setup=Number(card.querySelector('.calvren-tier-amount + p strong').textContent.replace(/[^\d.]/g,''));
  title.textContent=copy[0];description.textContent=copy[1];
  costs.hidden=!(Number.isFinite(amount)&&amount>0&&Number.isFinite(setup)&&setup>=0);
  if(!costs.hidden){
   guide.querySelector('[data-plan-first]').textContent=currency(amount+setup);
   guide.querySelector('[data-plan-breakdown]').textContent=currency(amount)+' first month + '+currency(setup)+' setup';
   guide.querySelector('[data-plan-renewal]').textContent=currency(amount)+' / month';
  }
  card.dataset.guideSelected='true';
  link.textContent='Review '+value[0].toUpperCase()+value.slice(1)+' details ↓';link.href='#plan-'+value;
 }
 controls.hidden=false;
 controls.addEventListener('change',event=>{if(event.target.matches('input[name="plan-goal"]'))select(event.target.value);});
 select(controls.querySelector('input:checked').value);
}
