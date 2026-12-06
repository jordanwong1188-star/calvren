import { newDemoClient } from "/conversion/demo-config.mjs";
import { validateClient } from "/conversion/validation.mjs";
import { buildDirectory, nextStep, draftFromOnboarding } from "/operator-desk.mjs";

const $ = id => document.getElementById(id);
const titleCase = value => String(value || "").replaceAll("_", " ").replace(/^./, c => c.toUpperCase());
const endpoint = "/api/conversion";
let token = "";
let epoch = 0;
let clients = [];
let leads = [];
let selected = null;
let editorClientId = "";
let readiness = null;
let keyRotationPending = false;
const controllers = new Set();

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function status(id, message, error = false) {
  $(id).textContent = message;
  $(id).classList.toggle("error", error);
}
function clearKey() {
  $("operator-key-value").textContent = "";
  $("operator-key-box").hidden = true;
  $("operator-key-confirm").checked = false;
}
function disconnect(message = "Disconnected. Private data and the token were cleared from this page.") {
  epoch++;
  token = "";
  for (const controller of controllers) controller.abort();
  controllers.clear();
  clients = [];
  leads = [];
  selected = null;
  editorClientId = "";
  readiness = null;
  $("operator-token").value = "";
  $("operator-workspace").hidden = true;
  resetDesk();
  $("operator-disconnect").hidden = true;
  $("operator-readiness").replaceChildren();
  $("operator-leads").replaceChildren();
  $("operator-conversation").replaceChildren();
  $("operator-answers").replaceChildren();
  $("operator-appointments").replaceChildren();
  $("operator-notifications").replaceChildren();
  $("operator-slots").replaceChildren();
  $("operator-client-config").value = "";
  $("operator-key-controls").hidden=true;
  $("operator-client-editor-select").replaceChildren(element("option", "New business"));
  $("operator-client-filter").replaceChildren(element("option", "All businesses"));
  $("operator-intake-client").replaceChildren();
  $("operator-reply-message").value = "";
  $("operator-intake-name").value = "Alex Taylor";
  $("operator-intake-message").value = "Hi, my kitchen sink is leaking and I need someone to look at it.";
  for (const id of ["operator-detail-name","operator-detail-contact","operator-detail-business","operator-detail-mode",
    "operator-detail-status","operator-detail-qualified","operator-detail-automation","operator-detail-reason",
    "operator-followup","operator-key-status","operator-action-status","operator-client-status","operator-leads-status",
    "operator-intake-status","operator-lead-count","operator-setup"]) $(id).textContent = "";
  clearKey();
  $("operator-voice-list")?.replaceChildren();
  if ($("operator-voice-status")) status("operator-voice-status", "Disconnected.");
  renderDetail();
  status("operator-auth-status", message);
}
async function request(path, {method = "GET", body, base = endpoint, disconnectOn403 = true} = {}) {
  if (!token) throw new Error("Connect with your operator token first.");
  const startEpoch = epoch;
  const controller = new AbortController();
  controllers.add(controller);
  try {
    const response = await fetch(base + path, {
      method, signal:controller.signal, credentials:"omit", redirect:"error", cache:"no-store",
      headers:{Authorization:`Bearer ${token}`, Accept:"application/json", ...(body ? {"Content-Type":"application/json"} : {})},
      ...(body ? {body:JSON.stringify(body)} : {})
    });
    const data = await response.json().catch(() => ({error:"The server returned an unreadable response."}));
    if (startEpoch !== epoch) throw new Error("The workspace connection changed.");
    if (response.status === 401 || (response.status === 403 && disconnectOn403)) {
      disconnect("Access was refused. Check the server token and reconnect.");
      throw new Error(data.error || "Operator access was refused.");
    }
    if (!response.ok || data.ok === false) throw new Error(data.error || "The request could not be completed.");
    return data;
  } finally {
    controllers.delete(controller);
  }
}
async function action(id, operation) {
  const startEpoch = epoch;
  status(id, "Working…");
  try {
    await operation();
  } catch (error) {
    if (startEpoch === epoch) status(id, error?.message || "The action could not finish.", true);
  }
}
function renderReadiness() {
  const container = $("operator-readiness");
  container.replaceChildren();
  if (!readiness) return;
  const checks = [
    ["Mode", readiness.mode === "live" ? "Live · check client rules" : "Demo · mock delivery", true],
    ["Database", readiness.database ? "Configured" : "Setup required", readiness.database],
    ["OpenAI", readiness.providers?.openai ? "Configured" : "Not configured", readiness.providers?.openai],
    ["Twilio SMS", readiness.providers?.twilio ? "Configured" : "Not configured", readiness.providers?.twilio],
    ["Google Calendar", readiness.providers?.google ? "Configured" : "Not configured", readiness.providers?.google],
    ["Business email", readiness.providers?.notifications ? "Configured" : "Not configured", readiness.providers?.notifications],
    ["Deployment", readiness.production ? "Production" : "Preview / development", readiness.production],
    ["Browser demo", "Available without credentials", true]
  ];
  for (const [label, value, ready] of checks) {
    const card = element("div", undefined, "conversion-stat" + (ready ? "" : " attention"));
    card.append(element("small", label), element("strong", value));
    container.append(card);
  }
  const issues = Array.isArray(readiness.issues) ? readiness.issues.join(" ") : "";
  status("operator-setup", issues || (readiness.mode === "demo" ?
    "Demo clients use mock providers. Complete the database and provider setup before onboarding a live client." :
    "Configured credentials still need an end-to-end test on each client's number and calendar."));
}
function option(value, label) {
  const node = element("option", label);
  node.value = value;
  return node;
}
function renderClientSelectors() {
  const oldFilter = $("operator-client-filter").value;
  $("operator-client-filter").replaceChildren(option("", "All businesses"));
  $("operator-client-editor-select").replaceChildren(option("", "New business"));
  $("operator-intake-client").replaceChildren(option("", "Select a demo business"));
  for (const client of clients) {
    const label = `${client.business_name} · ${client.mode}${client.active ? "" : " · inactive"}`;
    $("operator-client-filter").append(option(client.id, label));
    $("operator-client-editor-select").append(option(client.id, label));
    if (client.mode === "demo" && client.active) $("operator-intake-client").append(option(client.id, label));
  }
  if (clients.some(client => client.id === oldFilter)) $("operator-client-filter").value = oldFilter;
  if (clients.some(client => client.id === editorClientId)) $("operator-client-editor-select").value = editorClientId;
}
function setEditor(client = null) {
  editorClientId = client?.id || "";
  $("operator-client-editor-select").value = editorClientId;
  const config = client || newDemoClient({id:`client-${crypto.randomUUID().slice(0,8)}`, business_name:"New demo business",active:false,booking_enabled:false,follow_up_enabled:false,max_follow_up_attempts:0});
  $("operator-client-config").value = JSON.stringify(config, null, 2);
  fillGuide(config);
  $("operator-key-controls").hidden = !editorClientId;
  clearKey();
  status("operator-client-status", client ? `Editing ${client.business_name}. Existing leads keep their original demo/live mode.` :
    "Start from this illustrative demo configuration, replace the business details and save.");
  status("operator-key-status", "");
}
function renderLeads() {
  const clientFilter = $("operator-client-filter").value;
  const statusFilter = $("operator-status-filter").value;
  const context=deskCurrent();
  const shown = leads.filter(bundle => (!context || !!context.client && bundle.lead.client_id === context.client.id) && (!clientFilter || bundle.lead.client_id === clientFilter) &&
    (!statusFilter || bundle.lead.status === statusFilter));
  $("operator-lead-count").textContent = `(${shown.length})`;
  $("operator-leads").replaceChildren();
  if (!shown.length) {
    $("operator-leads").append(element("p", "No leads match this view.", "empty-state"));
  }
  for (const bundle of shown) {
    const lead = bundle.lead;
    const client = clients.find(item => item.id === lead.client_id);
    const button = element("button", undefined, "operator-lead-button");
    button.type = "button";
    button.dataset.leadId = lead.id;
    button.setAttribute("aria-pressed", String(selected?.lead.id === lead.id));
    button.append(element("strong", lead.name || "Unnamed lead"),
      element("small", `${client?.business_name || lead.client_id} · ${titleCase(lead.status)} · ${lead.mode}`),
      element("p", lead.original_message.slice(0,180)));
    button.addEventListener("click", () => action("operator-leads-status", async () => {
      const selection=deskSelection;
      const data = await request(`/leads/${encodeURIComponent(lead.id)}?client_id=${encodeURIComponent(lead.client_id)}`);
      if(selection!==deskSelection)return;
      selected = data.bundle;
      $("operator-resume-confirm").checked = false;
      status("operator-action-status", "");
      renderLeads();
      renderDetail();
      status("operator-leads-status", "Conversation loaded.");
    }));
    $("operator-leads").append(button);
  }
}
function renderDetail() {
  $("operator-detail-empty").hidden = Boolean(selected);
  $("operator-detail-content").hidden = !selected;
  if (!selected) { for(const id of ["operator-detail-name","operator-detail-contact","operator-detail-business","operator-detail-mode","operator-detail-status","operator-detail-qualified","operator-detail-automation","operator-detail-reason","operator-followup"]) $(id).textContent="";for(const id of ["operator-conversation","operator-answers","operator-appointments","operator-notifications","operator-slots"])$(id).replaceChildren();return; }
  const {lead, messages, appointments, notifications} = selected;
  const client = clients.find(item => item.id === lead.client_id);
  $("operator-detail-business").textContent = client?.business_name || lead.client_id;
  $("operator-detail-name").textContent = lead.name || "Unnamed lead";
  $("operator-detail-mode").textContent = `${lead.mode} · ${lead.channel}`;
  $("operator-detail-contact").textContent = [lead.phone,lead.email].filter(Boolean).join(" · ") || "Website demo · no delivery contact";
  $("operator-detail-status").textContent = titleCase(lead.status);
  $("operator-detail-qualified").textContent = titleCase(lead.qualification_status);
  $("operator-detail-automation").textContent = lead.opted_out ? "Opted out" : lead.automation_active ? "Active" : "Paused";
  $("operator-detail-reason").textContent = lead.handoff_reason || "";
  $("operator-conversation").replaceChildren();
  for (const message of messages) {
    const item = element("li", undefined, `conversation-message ${message.sender}`);
    const meta = element("div", undefined, "message-meta");
    meta.append(element("span", `${titleCase(message.sender)} · ${message.ai ? "AI" : "human/system"} · ${message.channel}`),
      element("span", `${new Date(message.timestamp).toLocaleString()} · ${message.status}`));
    item.append(meta, element("p", message.message));
    $("operator-conversation").append(item);
  }
  $("operator-conversation").scrollTop = $("operator-conversation").scrollHeight;
  $("operator-answers").replaceChildren();
  for (const [id, value] of Object.entries(lead.answers)) {
    const question = client?.qualifying_questions.find(question => question.id === id);
    const item = element("li");
    item.append(element("strong", question?.prompt || id), element("span", value));
    $("operator-answers").append(item);
  }
  if (!Object.keys(lead.answers).length) $("operator-answers").append(element("li", "No qualifying answers yet."));
  $("operator-appointments").replaceChildren();
  for (const appointment of appointments) {
    $("operator-appointments").append(element("p", `${titleCase(appointment.status)} · ${appointment.slot.label}`, "appointment-note"));
  }
  if (!appointments.length) $("operator-appointments").append(element("p", "No appointment yet."));
  $("operator-notifications").replaceChildren();
  for (const notification of notifications) {
    $("operator-notifications").append(element("li", `${titleCase(notification.event)} · ${notification.status} · ${notification.message}`));
  }
  if (!notifications.length) $("operator-notifications").append(element("li", "No notifications yet."));
  $("operator-followup").textContent = `Follow-up attempts: ${lead.follow_up_attempts}. ${lead.next_follow_up_at ?
    "Next check: " + new Date(lead.next_follow_up_at).toLocaleString() : "No follow-up scheduled."}`;
  $("operator-handoff").hidden = !lead.automation_active;
  $("operator-resume-panel").hidden = lead.automation_active || lead.opted_out;
  $("operator-resume").disabled = !$("operator-resume-confirm").checked;
  $("operator-reply").hidden = lead.mode !== "demo";
  $("operator-slots").replaceChildren();
  if (lead.mode === "demo" && lead.automation_active && lead.appointment_status === "offered") {
    for (const [index, slot] of lead.offered_slots.entries()) {
      const button = element("button", slot.label);
      button.type = "button";
      button.addEventListener("click", () => reply(String(index + 1)));
      $("operator-slots").append(button);
    }
  }
}
function updateBundle(bundle) {
  const context=deskCurrent();selected = !context||context.client?.id===bundle.lead.client_id?bundle:null;
  const index = leads.findIndex(item => item.lead.id === bundle.lead.id && item.lead.client_id === bundle.lead.client_id);
  if (index < 0) leads.unshift(bundle);
  else leads[index] = bundle;
  renderLeads();
  renderDetail();
}
async function loadStatus() {
  const data = await request("/status");
  readiness = data.readiness;
  renderReadiness();
  renderDesk();
}
async function refresh() {
  const [clientData, leadData] = await Promise.all([request("/clients"), request("/leads")]);
  clients = clientData.clients;
  leads = leadData.leads;
  renderClientSelectors();
  if (selected) selected = leads.find(item => item.lead.id === selected.lead.id && item.lead.client_id === selected.lead.client_id) || null;
  const context=deskCurrent();if(context){$("operator-client-filter").value=context.client?.id||"";$("operator-client-filter").disabled=true;if(selected&&selected.lead.client_id!==context.client?.id)selected=null;}
  renderLeads();
  renderDetail();
  if (!editorClientId && !$("operator-client-config").value) setEditor();
  status("operator-leads-status", "Client and lead records refreshed.");
  renderDesk();
}
$("operator-auth").addEventListener("submit", async event => {
  event.preventDefault();
  const nextToken = $("operator-token").value.trim();
  if (nextToken.length < 32) {
    status("operator-auth-status", "Use the server's private token, at least 32 characters.", true);
    return;
  }
  disconnect("");
  token = nextToken;
  status("operator-auth-status", "Connecting…");
  const startEpoch = epoch;
  try {
    await loadStatus();
    if (startEpoch !== epoch) return;
    $("operator-workspace").hidden = false;
    $("operator-disconnect").hidden = false;
    document.querySelector(".operator-auth").dataset.connected="true";
    showDesk("directory");
    status("operator-auth-status", "Connected. Your token is held only in this page's memory.");
    setEditor();
    if (readiness.database) { await refresh(); await loadOnboardingQueue(); await loadVoiceConfigs(); }
    else status("operator-leads-status", "Set up the Calvren Supabase database to save clients and leads. The browser lead demo works now.");
  } catch (error) {
    if (startEpoch === epoch) {
      disconnect();
      status("operator-auth-status", error?.message || "Could not connect to the server.", true);
    }
  }
});
$("operator-disconnect").addEventListener("click", () => disconnect());
$("operator-check").addEventListener("click", () => action("operator-setup", loadStatus));
$("operator-refresh").addEventListener("click", () => action("operator-leads-status", refresh));
$("operator-client-filter").addEventListener("change", renderLeads);
$("operator-status-filter").addEventListener("change", renderLeads);
$("operator-new-client").addEventListener("click", () => { if(!allowDeskChange())return;clearDeskSelection();setEditor(); });
$("operator-client-editor-select").addEventListener("change", () => {
  const id=$("operator-client-editor-select").value;if(!allowDeskChange()){ $("operator-client-editor-select").value=editorClientId;return; }const row=deskRows().find(r=>r.client?.id===id);if(row){chooseDesk(row.key,"config",true);}else{clearDeskSelection();setEditor();}
});
$("operator-client-form").addEventListener("submit", event => {
  event.preventDefault();
  if(configSaving)return;configSaving=true;const saveEpoch=epoch;
  action("operator-client-status", async () => {
    if(guideDirty)throw Error("Apply or reload the guided fields before saving.");
    const config = validateClient(JSON.parse($("operator-client-config").value));
    const context=deskCurrent();if(context?.record?.linked_client_id&&context.record.linked_client_id!==config.id)throw Error("The selected account link does not match this configuration. Reopen the selected client.");
    if(config.mode==="live"&&config.active&&!confirm("Save an active LIVE configuration? Confirm the correct client, paid scope, tested integrations and approved launch."))return;
    if (editorClientId && config.id !== editorClientId) throw new Error("A saved client ID cannot be changed. Create a new client instead.");
    const data = await request(editorClientId ? `/clients/${encodeURIComponent(editorClientId)}` : "/clients",
      {method:editorClientId ? "PUT" : "POST",body:config});
    await refresh();
    const current=deskCurrent();if(!current?.record||current.client?.id===data.client.id){const row=deskRows().find(r=>r.client?.id===data.client.id);if(row)deskSelection=row.key;}
    setEditor(data.client);renderDesk();if(current?.record&&!current.client)$("desk-config-notice").textContent="Saved configuration "+data.client.id+" (not linked). Complete testing and approval before linking the live configuration.";
    status("operator-client-status", "Business configuration saved.");
  }).finally(()=>{if(saveEpoch===epoch)configSaving=false;});
});
$("operator-key-rotate").addEventListener("click", () => {
  if (keyRotationPending) return;
  if (!editorClientId || !$("operator-key-confirm").checked) {
    status("operator-key-status", "Select a saved client and acknowledge that its previous key will be replaced.", true);
    return;
  }
  keyRotationPending = true;
  $("operator-key-rotate").disabled = true;
  action("operator-key-status", async () => {
    const keyClientId = editorClientId;
    const data = await request(`/clients/${encodeURIComponent(keyClientId)}/key`, {method:"POST",body:{}});
    if (editorClientId !== keyClientId) return;
    $("operator-key-value").textContent = data.key;
    $("operator-key-box").hidden = false;
    $("operator-key-confirm").checked = false;
    status("operator-key-status", "New key generated. Copy it to the client's server, then clear it from this page.");
  }).finally(() => {
    keyRotationPending = false;
    $("operator-key-rotate").disabled = false;
  });
});
$("operator-key-hide").addEventListener("click", clearKey);
$("operator-intake").addEventListener("submit", event => {
  event.preventDefault();
  action("operator-intake-status", async () => {
    const clientId = $("operator-intake-client").value;
    const client = clients.find(item => item.id === clientId);
    if (!client || client.mode !== "demo") throw new Error("Select an active demo business.");
    const data = await request("/leads", {method:"POST",body:{client_id:clientId,name:$("operator-intake-name").value.trim(),
      message:$("operator-intake-message").value.trim(),source:"operator-demo",channel:"website",
      idempotency_key:crypto.randomUUID()}});
    updateBundle(data.bundle);
    status("operator-intake-status", "Fake lead saved. No real message was sent.");
  });
});
async function reply(message) {
  if (!selected || selected.lead.mode !== "demo" || !message.trim()) return;
  const lead = selected.lead;
  await action("operator-action-status", async () => {
    const data = await request(`/leads/${encodeURIComponent(lead.id)}/reply`, {method:"POST",body:{client_id:lead.client_id,
      message,event_key:crypto.randomUUID()}});
    updateBundle(data.bundle);
    $("operator-reply-message").value = "";
    status("operator-action-status", "Demo reply saved and processed.");
  });
}
$("operator-reply").addEventListener("submit", event => {event.preventDefault();reply($("operator-reply-message").value);});
$("operator-handoff").addEventListener("click", () => {
  if (!selected) return;
  const lead = selected.lead;
  action("operator-action-status", async () => {
    const data = await request(`/leads/${encodeURIComponent(lead.id)}/handoff`, {method:"POST",body:{client_id:lead.client_id,
      reason:"Calvren operator paused this lead for human review."}});
    updateBundle(data.bundle);
    status("operator-action-status", "Automation paused. The business has been notified or the notification failure logged.");
  });
});
$("operator-resume-confirm").addEventListener("change", renderDetail);
$("operator-resume").addEventListener("click", () => {
  if (!selected || selected.lead.opted_out || !$("operator-resume-confirm").checked) return;
  const lead = selected.lead;
  action("operator-action-status", async () => {
    const data = await request(`/leads/${encodeURIComponent(lead.id)}/resume`, {method:"POST",body:{client_id:lead.client_id}});
    updateBundle(data.bundle);
    $("operator-resume-confirm").checked = false;
    renderDetail();
    status("operator-action-status", "Automation re-enabled after operator review.");
  });
});
window.addEventListener("pagehide", () => disconnect());


/** Paid client onboarding requests. This module shares the in-memory owner token;
 * it never stores the token in the browser or exposes one client's data to another. */
function onboardingField(title, value){
  const line=element("div",undefined,"ob-operator-field");
  line.append(element("strong",title),element("span",String(value||"—")));
  return line;
}
async function operatorOnboardingRequest(path,options={}){
  return request(path,{...options,base:"/api/onboarding/admin",disconnectOn403:false});
}
async function loadOnboardingQueue(){
  const container=$("operator-onboarding-requests");
  if(!container||!token)return;
  const start=epoch;
  status("operator-onboarding-status","Loading onboarding requests…");
  try{
    const {records}=await operatorOnboardingRequest("");
    if(start!==epoch)return;
    onboardingRecords=Array.isArray(records)?records:[];onboardingLoaded=true;renderDesk();
    renderOnboardingCards();
    status("operator-onboarding-status",onboardingRecords.length+" onboarding request(s)."+(onboardingRecords.length===100?" Showing latest 100.":""));
  }catch(error){if(start===epoch){onboardingLoaded=false;renderDesk();status("operator-onboarding-status",error.message,true);}}
}
function renderOnboardingCards(){
    const container=$("operator-onboarding-requests");const context=deskCurrent();const records=context?onboardingRecords.filter(r=>r.auth_user_id===context.record?.auth_user_id):onboardingRecords;
    container.replaceChildren();
    if(!records.length){
      container.append(element("p","No onboarding forms yet. A submitted client questionnaire will appear here."));
    }
    for(const record of records){
      const form=record.form||{};
      const details=element("details",undefined,"ob-operator-request");details.open=!!context;
      const summary=element("summary");
      summary.append(element("strong",form.business_name||"New customer"),element("span",String(record.status).replaceAll("_"," ")));
      if(form.kickoff_requested)summary.append(element("span","· Kickoff requested"));
      details.append(summary);
      const sheet=element("div",undefined,"ob-operator-details");
      for(const [label,value] of [
        ["Contact",form.contact_name],["Email",form.contact_email],["Industry",form.industry],["Timezone",form.timezone],
        ["Website",form.website],["Services",form.services],["Business hours",form.business_hours],
        ["Lead sources",form.lead_sources],["Lead form",form.lead_form_url],
        ["Qualification",form.qualifying_questions],["Booking",form.booking_duration],
        ["Calendar owner",form.calendar_email],["Handoff email",form.handoff_email],
        ["Escalation rules",form.handoff_instructions],["Kickoff call",form.kickoff_requested?"Requested — "+(form.kickoff_availability||"Contact client for availability"):"Not requested"],["Notes",form.additional_notes],["Proposed launch scope",record.launch_scope],["Approved at",record.scope_approved_at]
      ])sheet.append(onboardingField(label,value));
      const controls=element("div",undefined,"ob-operator-controls");
      const label=element("label","Implementation stage");
      const select=element("select");select.setAttribute("aria-label","Implementation stage");
      for(const name of ["submitted","reviewing","needs_details","building","testing","awaiting_approval","approved","live"]){
        const option=element("option",name.replaceAll("_"," "));option.value=name;
        if(record.status===name)option.selected=true;
        select.append(option);
      }
      const noteLabel=element("label","Note visible to the customer");
      const note=element("textarea");note.rows=2;note.maxLength=1200;note.value=record.owner_note||"";
      const scopeLabel=element("label","Final workflow scope for client approval");
      const scope=element("textarea");scope.rows=6;scope.maxLength=2400;scope.value=record.launch_scope||"";
      scope.placeholder="Describe the exact lead sources, qualifying questions, responses, booking rules, SMS/consent process, escalation contacts, permitted integrations, exclusions and launch requirements.";
      const scopeHelp=element("p","After your tests pass, select Awaiting approval to email this summary to the customer. Launch requires their separate sign-off.","fine-print");
      const approvalProof=element("p",record.scope_approved_at?"Customer approved on "+new Date(record.scope_approved_at).toLocaleString():"Awaiting client approval before launch.","fine-print");
      const clientLabel=element("label","Link existing active live business (optional)");
      const clientInput=element("select");clientInput.setAttribute("aria-label","Link existing active live business");clientInput.append(option("",record.linked_client_id?"Keep current link ("+record.linked_client_id+")":"No link change"));
      for(const c of clients.filter(c=>c.mode==="live"&&c.active&&!onboardingRecords.some(r=>r.auth_user_id!==record.auth_user_id&&r.linked_client_id===c.id)))clientInput.append(option(c.id,c.business_name+" · "+c.id));
      const save=element("button","Save status","button");save.type="button";
      const response=element("p",undefined,"conversion-status");response.setAttribute("role","status");
      save.addEventListener("click",async()=>{
        if(record.status==="draft"){response.textContent="Wait for the customer to submit onboarding.";return;}
        if(clientInput.value&&!confirm("Link "+clientInput.options[clientInput.selectedIndex].textContent+" to "+(form.business_name||"this customer")+"? Verify ownership and paid scope."))return;
        if(select.value==="live"&&!confirm("Mark the exact customer-approved workflow live? Confirm all actual integration tests and the correct linked client."))return;
        save.disabled=true;response.textContent="Saving…";
        try{
          const payload={status:select.value,owner_note:note.value.trim(),launch_scope:scope.value.trim()};
          if(clientInput.value.trim())payload.client_id=clientInput.value.trim();
          await operatorOnboardingRequest("/"+encodeURIComponent(record.auth_user_id),{method:"PATCH",body:payload});
          response.textContent="Saved. The client can see the updated milestone and note.";
          await loadOnboardingQueue();
        }catch(error){response.textContent=error.message}
        finally{save.disabled=false}
      });
      controls.append(label,select,noteLabel,note,scopeLabel,scope,scopeHelp,approvalProof,clientLabel,clientInput,save,response);if(record.status==="draft")for(const node of controls.querySelectorAll("input,textarea,select,button"))node.disabled=true;
      details.append(sheet,controls);
      container.append(details);
    }
}
$("operator-onboarding-refresh")?.addEventListener("click",loadOnboardingQueue);


/** Private Retell receptionist management. This module stores no Retell provider keys,
 * does not buy numbers and cannot bypass paid onboarding or client approval. */
async function voiceRequest(path,options={}){
  return request(path,{...options,base:"/api/receptionist",disconnectOn403:false});
}
function renderVoiceClients(){
  const select=$("operator-voice-client");if(!select)return;
  const context=deskCurrent();const previous=context?.client?.id||select.value;
  select.replaceChildren(option("","Select an active live client"));
  for(const client of clients)if(client.mode==="live"&&client.active&&(!context||context.client?.id===client.id))
    select.append(option(client.id,client.business_name+" ("+client.id+")"));
  if([...select.options].some(o=>o.value===previous))select.value=previous;
}
async function loadVoiceConfigs(){
  if(!token||!$("operator-voice-list"))return;
  const start=epoch;renderVoiceClients();
  try{
    const response=await voiceRequest("/configs");if(start!==epoch)return;
    voiceConfigs=response.configs;voiceKnown=true;voiceSigning=!!response.retell_webhook_key_configured;renderDesk();renderVoiceCards();
    status("operator-voice-status",voiceSigning?"Retell signing key detected (not validated). Configurations remain inactive until approved.":"Retell webhook signing key is not configured. Do not enable live calls.",!voiceSigning);
  }catch(error){if(start===epoch){voiceKnown=false;voiceSigning=false;renderDesk();status("operator-voice-status",error?.message||"Voice setup is unavailable.",true);}}
}
function renderVoiceCards(){
    const list=$("operator-voice-list");list.replaceChildren();const context=deskCurrent();const configs=context?voiceConfigs.filter(c=>c.client_id===context.client?.id):voiceConfigs;
    const response={configs};
    if(!response.configs.length)list.append(element("p","No configured voice clients. This does not allocate a number."));
    for(const cfg of response.configs){
      const wrap=element("div",undefined,"ob-operator-request");
      const name=clients.find(c=>c.id===cfg.client_id)?.business_name||cfg.client_id;
      const heading=element("p");
      heading.append(element("strong",name+" · "+(cfg.enabled?"ACTIVE — calls may incur charges":"INACTIVE")));
      const meta=element("p","Agent: "+cfg.retell_agent_id+" · Number: "+cfg.retell_phone_number,"fine-print");
      const next=element("button",cfg.enabled?"Deactivate":"Activate after client approval","button button-outline");
      next.type="button";
      const confirm=element("label",undefined,"consent");
      const checkbox=element("input");checkbox.type="checkbox";
      const caption=element("span",cfg.enabled?"I understand this disables Calvren routing. Also disable routing inside Retell.":"I verified the client's consent, billing, launch approval, routing and usage costs.");
      confirm.append(checkbox,caption);
      next.disabled=true;
      checkbox.addEventListener("change",()=>{next.disabled=!checkbox.checked});
      next.addEventListener("click",()=>action("operator-voice-status",async()=>{
        next.disabled=true;
        const suffix=cfg.enabled?"deactivate":"activate";
        const result=await voiceRequest("/configs/"+encodeURIComponent(cfg.client_id)+"/"+suffix,{method:"POST"});
        status("operator-voice-status",result.config?.enabled?"Client is activated. Verify live call routing and usage limits.":"Client configuration is inactive.");
        await loadVoiceConfigs();
      }));
      const callbacks=element("button","View callback requests","plain-button");
      callbacks.type="button";
      const callbackList=element("div",undefined,"ob-operator-details");
      callbacks.addEventListener("click",()=>action("operator-voice-status",async()=>{
        const result=await voiceRequest("/configs/"+encodeURIComponent(cfg.client_id)+"/leads");
        callbackList.replaceChildren();
        for(const lead of result.leads){
          const p=element("p",undefined,"fine-print");
          p.append(element("strong",(lead.caller_name||"Caller")+" · "+(lead.callback_number||"No number")));
          p.append(element("span"," · "+(lead.enquiry||"")+" · "+(lead.preferred_time||"No preferred time")+" · "+lead.status));
          callbackList.append(p);
        }
        if(!result.leads.length)callbackList.append(element("p","No callback requests yet."));
        status("operator-voice-status",result.leads.length+" callback request(s) loaded.");
      }));
      wrap.append(heading,meta,confirm,next,callbacks,callbackList);
      list.append(wrap);
    }
}
$("operator-voice-refresh")?.addEventListener("click",loadVoiceConfigs);
$("operator-voice-form")?.addEventListener("submit",event=>{
  event.preventDefault();
  action("operator-voice-status",async()=>{
    const id=$("operator-voice-client").value;
    if(!id)throw new Error("Choose an active live client.");
    const data=await voiceRequest("/configs/"+encodeURIComponent(id),{method:"PUT",body:{
      retell_agent_id:$("operator-voice-agent").value.trim(),
      retell_phone_number:$("operator-voice-phone").value.trim()
    }});
    status("operator-voice-status","Saved for "+id+". Voice remains OFF until separately activated.");
    $("operator-voice-agent").value="";
    $("operator-voice-phone").value="";
    await loadVoiceConfigs();
  });
});

// Client desk — a shared, exact client selection across all operator views.
let deskSelection="",deskView="directory",onboardingRecords=[],onboardingLoaded=false,voiceConfigs=[],voiceKnown=false,voiceSigning=false,guideDirty=false,editorBaseline="",configSaving=false,refreshingDesk=false,configDraftNote="",guideSource="";
function deskRows(){return buildDirectory(onboardingRecords,clients);}
function deskCurrent(){return deskRows().find(r=>r.key===deskSelection)||null;}
function deskButton(label,fn,primary=false){const b=element("button",label,primary?"button":"button button-outline");b.type="button";b.addEventListener("click",fn);return b;}
function showDesk(view){
 deskView=view;
 for(const panel of document.querySelectorAll("[data-desk-pane]"))panel.hidden=panel.dataset.deskPane!==view;
 for(const button of document.querySelectorAll("[data-desk-view]"))button.setAttribute("aria-pressed",String(button.dataset.deskView===view));
 if(view==="onboarding")renderOnboardingCards();
 if(view==="voice"){renderVoiceClients();renderVoiceCards();}
 if(view==="leads")renderLeads();
}
function resetDesk(){
 deskSelection="";deskView="directory";onboardingRecords=[];onboardingLoaded=false;voiceConfigs=[];voiceKnown=false;voiceSigning=false;guideDirty=false;editorBaseline="";configSaving=false;refreshingDesk=false;configDraftNote="";guideSource="";
 document.querySelector(".operator-auth").dataset.connected="false";
 for(const id of ["desk-list","desk-stats","desk-checklist","desk-name","desk-meta","desk-status","operator-onboarding-requests","operator-onboarding-status","guide-status"])$(id).replaceChildren();
 $("desk-context").hidden=true;$("desk-search").value="";$("desk-filter").value="all";
 for(const n of $("desk-guide").querySelectorAll("input,textarea,select")){if(n.type==="checkbox")n.checked=false;else n.value="";}
 $("operator-voice-agent").value="";$("operator-voice-phone").value="";$("operator-voice-client").replaceChildren(option("","Select an active live client"));
 $("desk-config-notice").textContent="Select a client or create an inactive demo. Live activation is separate.";
 $("desk-json").open=false;showDesk("directory");
}
function allowDeskChange(){
 if(configSaving)return false;
 if(guideDirty||$("operator-client-config").value!==editorBaseline)return confirm("Discard unsaved AI configuration changes? Save or apply them first if needed.");
 return true;
}
function clearDeskSelection(){
 deskSelection="";selected=null;clearKey();$("operator-client-filter").value="";$("operator-client-filter").disabled=false;$("operator-voice-agent").value="";$("operator-voice-phone").value="";
 renderDetail();renderDesk();renderLeads();renderVoiceClients();
}
function chooseDesk(key,view,confirmed=false){
 const row=deskRows().find(r=>r.key===key);if(!row)return;
 if(deskSelection!==key){
  if(!confirmed&&!allowDeskChange())return;
  deskSelection=key;selected=null;clearKey();renderDetail();
  $("operator-voice-agent").value="";$("operator-voice-phone").value="";
  $("operator-client-filter").value=row.client?.id||"";$("operator-client-filter").disabled=true;
  $("operator-status-filter").value="";
  setEditor(row.client||null);
 }
 renderDesk();showDesk(view||nextStep(row)[0]);
}
function checklist(row){
 const target=$("desk-checklist");target.replaceChildren();
 if(!row){target.append(element("p","Select a business from Clients to view its setup steps."));return;}
 const record=row.record,client=row.client;
 const checks=[
  [record&&record.status!=="draft","Onboarding","Review submitted services, hours, intake and escalation rules."],
  [record?.billing_state==="eligible","Payment / scope","Verify the active subscription and agreed service scope."],
  [!!client,"AI configuration",client?"Linked server configuration found. Review AI rules, hours and switches.":"No linked configuration. Prepare an inactive draft below."],
  [!!record?.scope_approved_at,"Client approval","Customer must approve the exact tested launch scope."],
  [record?.status==="live"&&client?.active===true&&client.mode==="live","Launch status","Check the actual providers, consent, routing and usage limits separately."]
 ];
 for(const [done,label,detail]of checks){const line=element("div",undefined,"desk-check"),marker=element("span",done?"✓":"○","desk-check-marker"),copy=element("div");copy.append(element("strong",label),element("small",detail));line.append(marker,copy);target.append(line);}
 const actions=element("div",undefined,"admin-actions");
 if(record&&record.status!=="draft"&&!client){
  for(const mode of ["demo","live"]){
   if(mode==="live"&&record.billing_state!=="eligible")continue;
   const existing=clients.find(c=>c.id===record.draft_ids?.[mode]&&c.mode===mode);
   const otherLink=existing&&onboardingRecords.some(r=>r.auth_user_id!==record.auth_user_id&&r.linked_client_id===existing.id);
   if(otherLink)continue;
   const existingRow=existing&&deskRows().find(r=>r.client?.id===existing.id);
   actions.append(existingRow?deskButton("Continue prepared "+mode+" configuration",()=>chooseDesk(existingRow.key,"config"),mode==="live"):deskButton(mode==="demo"?"Prepare inactive demo":"Prepare inactive live draft",()=>stageFromRecord(record,mode),mode==="live"));
  }
 }else if(client)actions.append(deskButton("Open AI configuration",()=>showDesk("config"),true));
 if(client?.active&&client.mode==="live")actions.append(deskButton("Receptionist setup",()=>showDesk("voice")));
 if(client)actions.append(deskButton("View conversations",()=>showDesk("leads")));
 target.append(actions);
 if(record?.linked_client_id&&!client)target.append(element("p","A membership link exists, but the matching configuration was not returned. Verify the connection before creating another client.","fine-print"));
}
function renderDesk(){
 if(!token)return;
 const rows=deskRows(),row=deskCurrent(),stats=$("desk-stats");stats.replaceChildren();
 for(const [label,value]of [["Businesses",rows.length],["Needs setup",rows.filter(x=>x.category==="setup").length],["Approval / launch",rows.filter(x=>x.category==="approval").length],["Live / configured",rows.filter(x=>x.category==="live").length]]){
  const card=element("div",undefined,"desk-stat");card.append(element("strong",String(value)),element("small",label));stats.append(card);
 }
 const query=$("desk-search").value.trim().toLowerCase(),filter=$("desk-filter").value;
 const list=$("desk-list");list.replaceChildren();
 const shown=rows.filter(r=>(filter==="all"||r.category===filter)&&[r.name,r.client?.id,r.record?.linked_client_id,r.record?.form?.industry,r.client?.industry].filter(Boolean).join(" ").toLowerCase().includes(query));
 for(const r of shown){
  const line=element("article",undefined,"desk-client"),identity=element("div"),meta=element("div"),[view,label,detail]=nextStep(r);
  identity.append(element("strong",r.name),element("small",r.record?.form?.industry||r.client?.industry||"Business"),element("small",r.client?.id||r.record?.linked_client_id||"Not linked to a configuration"));
  meta.append(element("strong",titleCase(r.status)),element("small",detail),element("small",r.record?"Billing: "+(r.record.billing_state==="eligible"?"eligible":r.record.billing_state==="not_eligible"?"not eligible":"not verified"):"Configuration only — no matched onboarding"));
  line.append(identity,meta,deskButton(label,()=>chooseDesk(r.key,view),true));list.append(line);
 }
 if(!shown.length)list.append(element("p",rows.length?"No businesses match these filters.":"No clients returned. Refresh or check database configuration.","fine-print"));
 $("desk-context").hidden=!row;
 $("desk-name").textContent=row?.name||"";
 $("desk-meta").textContent=row?[titleCase(row.status),row.client?.id||"No linked configuration",row.record?.billing_state==="eligible"?"Billing eligible":null].filter(Boolean).join(" · "):"";
 checklist(row);
 status("desk-status",(onboardingLoaded?"Onboarding loaded.":"Onboarding unavailable or not loaded; account links may be incomplete.")+" "+(voiceKnown?"Retell configurations loaded.":"Retell status not verified.")+(onboardingRecords.length===100?" Latest 100 onboarding records shown.":""));
}
function stageFromRecord(record,mode){
 if(!allowDeskChange())return;
 if(record.linked_client_id){status("desk-status","This onboarding already has a linked configuration. Review it instead.",true);return;}
 try{
  const cfg=draftFromOnboarding(record,{mode,id:record.draft_ids?.[mode]||"client-"+crypto.randomUUID(),template:newDemoClient()});
  if(clients.some(c=>c.id===cfg.id)){const existing=deskRows().find(r=>r.client?.id===cfg.id);if(existing)chooseDesk(existing.key,"config",true);return;}
  setEditor();$("operator-client-config").value=JSON.stringify(cfg,null,2);fillGuide(cfg,false);
  configDraftNote=mode==="live"?"Inactive live draft. Enter verified dedicated SMS number, notification email and actual business hours. No provider or live switch has been enabled.":"Inactive demo draft. Weekday 9–5 hours and any default appointment duration are sample data only. Booking and follow-ups are off.";
  $("desk-config-notice").textContent=configDraftNote+(record.form?.business_hours?" Submitted hours: "+record.form.business_hours:"");
  $("guide-hours-note").textContent=mode==="live"?"All days are initially closed. Use the submitted hours to enter the actual schedule.":"Sample Monday–Friday 9–5 hours; not verified customer hours.";
  showDesk("config");$("guide-name").focus();
 }catch(error){status("desk-status",error.message,true);}
}
const guideMap={"guide-name":"business_name","guide-industry":"industry","guide-timezone":"timezone","guide-tone":"ai_tone","guide-description":"description","guide-prompt":"system_prompt","guide-phone":"phone_number","guide-email":"email","guide-notify":"notification_email","guide-book-rules":"booking_rules"};
function fillGuide(config,baseline=true){
 for(const [id,key]of Object.entries(guideMap))$(id).value=config[key]||"";
 $("guide-services").value=(config.services||[]).join("\n");$("guide-areas").value=(config.service_areas||[]).join("\n");$("guide-questions").value=(config.qualifying_questions||[]).map(q=>q.prompt).join("\n");
 $("guide-calendar").value=config.calendar?.calendar_id||"";$("guide-duration").value=config.calendar?.duration_minutes??60;$("guide-buffer").value=config.calendar?.buffer_minutes??15;
 const hours=$("guide-hours");hours.replaceChildren();
 for(const [day,label]of ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"].entries()){
  const row=element("div",undefined,"desk-hour"),name=element("label"),open=element("input"),start=element("input"),end=element("input"),value=config.business_hours?.[day];
  open.type="checkbox";open.checked=!!value;open.id="guide-day-"+day;name.append(open,element("span",label+" open"));
  for(const [node,kind]of [[start,"open"],[end,"close"]]){node.type="time";node.id="guide-"+kind+"-"+day;node.value=value?.[kind]||"";node.disabled=!open.checked;node.setAttribute("aria-label",label+" "+kind);}
  open.addEventListener("change",()=>{start.disabled=end.disabled=!open.checked;});row.append(name,start,end);hours.append(row);
 }
 guideDirty=false;guideSource=$("operator-client-config").value;if(baseline){editorBaseline=$("operator-client-config").value;configDraftNote="";$("guide-hours-note").textContent="Confirm the schedule before using real availability.";$("desk-config-notice").textContent=config.mode==="live"?"Existing or drafted live configuration. Saving active settings requires deliberate confirmation.":"Demo configuration. No real delivery providers are used.";}
 status("guide-status","Guided fields loaded from the current configuration.");
}
function applyGuide(){
 if($("operator-client-config").value!==guideSource)throw Error("Advanced JSON changed. Reload guided fields before applying.");
 const config=JSON.parse($("operator-client-config").value);
 for(const [id,key]of Object.entries(guideMap))config[key]=$(id).value.trim();
 const split=id=>$(id).value.split(/\n/).map(s=>s.trim()).filter(Boolean);
 config.services=split("guide-services");config.service_areas=split("guide-areas");
 const prompts=split("guide-questions"),old=config.qualifying_questions||[],used=new Set();
 config.qualifying_questions=prompts.map(prompt=>{const q=old.find(q=>q.prompt===prompt&&!used.has(q.id));const id=q?.id||"q_"+crypto.randomUUID().replaceAll("-","");used.add(id);return {id,prompt,required:q?.required??true};});
 config.business_hours={};
 for(let day=0;day<7;day++)config.business_hours[day]=$("guide-day-"+day).checked?{open:$("guide-open-"+day).value,close:$("guide-close-"+day).value}:null;
 config.calendar={...config.calendar,calendar_id:$("guide-calendar").value.trim(),duration_minutes:Number($("guide-duration").value),buffer_minutes:Number($("guide-buffer").value)};
 const checked=validateClient(config);$("operator-client-config").value=JSON.stringify(checked,null,2);guideDirty=false;guideSource=$("operator-client-config").value;status("guide-status","Draft validated and updated. Click Save configuration to store it.");
}
$("desk-guide").addEventListener("input",()=>{guideDirty=true;status("guide-status","Unsaved guided changes. Apply to draft before saving.");});
$("guide-apply").addEventListener("click",()=>{try{applyGuide();}catch(error){status("guide-status",error.message,true);}});
$("guide-reload").addEventListener("click",()=>{if(guideDirty&&!confirm("Discard unapplied guided changes?"))return;try{fillGuide(JSON.parse($("operator-client-config").value),false);}catch(error){status("guide-status",error.message,true);}});
$("operator-client-config").addEventListener("input",()=>{status("guide-status","Advanced JSON changed. Reload guided fields before editing them.");});
for(const button of document.querySelectorAll("[data-desk-view]"))button.addEventListener("click",()=>{const view=button.dataset.deskView;if(view==="directory"){if(!allowDeskChange())return;clearDeskSelection();setEditor();}showDesk(view);});
$("desk-back").addEventListener("click",()=>{if(!allowDeskChange())return;clearDeskSelection();setEditor();showDesk("directory");});
$("desk-search").addEventListener("input",renderDesk);$("desk-filter").addEventListener("change",renderDesk);
$("desk-refresh").addEventListener("click",async()=>{
 if(!token||refreshingDesk)return;refreshingDesk=true;const start=epoch;status("desk-status","Refreshing client directory…");
 try{await loadStatus();if(readiness?.database){await refresh();await loadOnboardingQueue();await loadVoiceConfigs();}renderDesk();}
 catch(error){if(start===epoch)status("desk-status",error.message,true);}
 finally{if(start===epoch)refreshingDesk=false;}
});
