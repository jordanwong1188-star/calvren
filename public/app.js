import { scenarios, previewEnquiry } from "./demo-engine.js?v=20261227-polish";
const $ = (id) => document.getElementById(id);
let selectedScenario = "local-services";
let lastResult = null;
function setStatus(message) { $("demo-announcement").textContent = message; }
function updateCount() { $("character-count").textContent = $("enquiry").value.length.toLocaleString() + " / 2,000"; }
function clearOutput() {
  lastResult = null; $("demo-results").hidden = true; $("demo-empty").hidden = false;
  $("demo-state").textContent = "WAITING FOR INPUT"; $("demo-error").hidden = true;
}
document.querySelectorAll("[data-scenario]").forEach((button) => {
  button.addEventListener("click", () => {
    selectedScenario = button.dataset.scenario;
    document.querySelectorAll("[data-scenario]").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
    $("enquiry").value = scenarios[selectedScenario]; updateCount(); clearOutput();
    setStatus("Example changed. Edit the message or run the workflow.");
  });
});
$("reset-example").addEventListener("click", () => { $("enquiry").value = scenarios[selectedScenario]; updateCount(); clearOutput(); setStatus("Example reset."); });
$("enquiry").addEventListener("input", () => { updateCount(); clearOutput(); });
$("demo-form").addEventListener("submit", (event) => {
  event.preventDefault();
  try {
    lastResult = previewEnquiry($("enquiry").value, selectedScenario);
    $("lead-intent").textContent = lastResult.intent; $("lead-summary").textContent = lastResult.summary;
    $("missing-details").textContent = lastResult.missing; $("reply-draft").textContent = lastResult.replyDraft;
    $("next-action").textContent = lastResult.nextAction;
    $("lead-tags").replaceChildren(...lastResult.tags.map((tag) => { const node = document.createElement("span"); node.className = "tag"; node.textContent = tag; return node; }));
    $("demo-empty").hidden = true; $("demo-results").hidden = false; $("demo-error").hidden = true;
    $("demo-state").textContent = "EXAMPLE PREPARED";
    setStatus("Example prepared. Lead type: " + lastResult.intent + ". A reply draft and proposed next action are ready for review.");
    window.calvrenTrackEvent?.("demo_started");
  } catch (error) { $("demo-error").textContent = error.message; $("demo-error").hidden = false; }
});
$("download-result").addEventListener("click", () => {
  if (!lastResult) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(lastResult, null, 2)], {type:"application/json"}));
  const link = document.createElement("a"); link.href = url; link.download = "calvren-example-record.json";
  document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  setStatus("Example record downloaded. This is a local preview, not an external CRM record.");
});
let estimatorTracked=false;
const cad=value=>new Intl.NumberFormat("en-CA",{style:"currency",currency:"CAD",currencyDisplay:"code",maximumFractionDigits:0}).format(value).replace(/CAD\s*/,"CA$");
function updateEstimate(interacted=false) {
  const missed=Number($("missed-enquiries").value);
  $("extra-jobs").max=String(missed);
  const jobs=Math.min(missed,Number($("extra-jobs").value));
  $("extra-jobs").value=String(jobs);
  const profit=Number($("job-profit").value),value=jobs*profit,difference=value-349;
  $("missed-value").value=String(missed);$("jobs-value").value=String(jobs);$("profit-value").value=cad(profit);
  $("monthly-value").textContent=cad(value);
  $("comparison-result").textContent=(difference<0?"−":"+")+cad(Math.abs(difference));
  $("admin-estimate").textContent="Potential evening admin saved: about "+(missed/3).toFixed(1)+" hours, assuming 20 minutes per missed enquiry.";
  if(interacted&&!estimatorTracked){estimatorTracked=true;window.calvrenTrackEvent?.("estimator_used");}
}
for(const id of ["missed-enquiries","extra-jobs","job-profit"])$(id).addEventListener("input",()=>updateEstimate(true));
updateCount(); updateEstimate();
const initialScenario=new URLSearchParams(location.search).get("scenario");
if(Object.hasOwn(scenarios,initialScenario))document.querySelector('[data-scenario="'+initialScenario+'"]')?.click();
$("demo-form").requestSubmit();
document.getElementById("approve-example")?.addEventListener("click",()=>{
  document.getElementById("approval-example-status").textContent="Example approved. Tomorrow at 1:30 PM — no real appointment was created.";
});
