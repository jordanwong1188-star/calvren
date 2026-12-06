import { newDemoClient } from "/conversion/demo-config.mjs";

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
  resetOS();
  $("operator-disconnect").hidden = true;
  $("operator-readiness").replaceChildren();
  $("operator-leads").replaceChildren();
  $("operator-conversation").replaceChildren();
  $("operator-answers").replaceChildren();
  $("operator-appointments").replaceChildren();
  $("operator-notifications").replaceChildren();
  $("operator-slots").replaceChildren();
  $("operator-client-config").value = "";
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
async function request(path, {method = "GET", body} = {}) {
  if (!token) throw new Error("Connect with your operator token first.");
  const startEpoch = epoch;
  const controller = new AbortController();
  controllers.add(controller);
  try {
    const response = await fetch(endpoint + path, {
      method, signal:controller.signal, credentials:"omit", redirect:"error",
      headers:{Authorization:`Bearer ${token}`, Accept:"application/json", ...(body ? {"Content-Type":"application/json"} : {})},
      ...(body ? {body:JSON.stringify(body)} : {})
    });
    const data = await response.json().catch(() => ({error:"The server returned an unreadable response."}));
    if (startEpoch !== epoch) throw new Error("The workspace connection changed.");
    if (response.status === 401 || response.status === 403) {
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
  const config = client || newDemoClient({id:`client-${crypto.randomUUID().slice(0,8)}`, business_name:"New demo business"});
  $("operator-client-config").value = JSON.stringify(config, null, 2);
  $("operator-key-controls").hidden = !editorClientId;
  clearKey();
  status("operator-client-status", client ? `Editing ${client.business_name}. Existing leads keep their original demo/live mode.` :
    "Start from this illustrative demo configuration, replace the business details and save.");
  status("operator-key-status", "");
}
function renderLeads() {
  const clientFilter = $("operator-client-filter").value;
  const statusFilter = $("operator-status-filter").value;
  const shown = leads.filter(bundle => (!clientFilter || bundle.lead.client_id === clientFilter) &&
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
      const data = await request(`/leads/${encodeURIComponent(lead.id)}?client_id=${encodeURIComponent(lead.client_id)}`);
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
  if (!selected) return;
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
  selected = bundle;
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
}
async function refresh() {
  const [clientData, leadData] = await Promise.all([request("/clients"), request("/leads")]);
  clients = clientData.clients;
  leads = leadData.leads;
  renderClientSelectors();
  if (selected) selected = leads.find(item => item.lead.id === selected.lead.id && item.lead.client_id === selected.lead.client_id) || null;
  renderLeads();
  renderDetail();
  if (!editorClientId && !$("operator-client-config").value) setEditor();
  status("operator-leads-status", "Client and lead records refreshed.");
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
$("operator-new-client").addEventListener("click", () => setEditor());
$("operator-client-editor-select").addEventListener("change", () => {
  setEditor(clients.find(client => client.id === $("operator-client-editor-select").value) || null);
});
$("operator-client-form").addEventListener("submit", event => {
  event.preventDefault();
  action("operator-client-status", async () => {
    const config = JSON.parse($("operator-client-config").value);
    if (editorClientId && config.id !== editorClientId) throw new Error("A saved client ID cannot be changed. Create a new client instead.");
    const data = await request(editorClientId ? `/clients/${encodeURIComponent(editorClientId)}` : "/clients",
      {method:editorClientId ? "PUT" : "POST",body:config});
    await refresh();
    setEditor(data.client);
    status("operator-client-status", "Business configuration saved.");
  });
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
  if(!token)throw new Error("Connect using the operator token first.");
  const response=await fetch("/api/onboarding/admin"+path,{
    method:options.method||"GET",headers:{
      Authorization:"Bearer "+token,Accept:"application/json",
      ...(options.body?{"Content-Type":"application/json"}:{})
    },...(options.body?{body:JSON.stringify(options.body)}:{}),
    credentials:"omit",cache:"no-store"
  });
  const result=await response.json().catch(()=>({error:"Unable to read server response."}));
  if(!response.ok)throw new Error(result.error||"Unable to load onboarding requests.");
  return result;
}
async function loadOnboardingQueue(){
  const container=$("operator-onboarding-requests");
  if(!container||!token)return;
  status("operator-onboarding-status","Loading onboarding requests…");
  try{
    const {records}=await operatorOnboardingRequest("");
    container.replaceChildren();
    if(!records.length){
      container.append(element("p","No onboarding forms yet. A submitted client questionnaire will appear here."));
    }
    for(const record of records){
      const form=record.form||{};
      const details=element("details",undefined,"ob-operator-request");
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
      const clientLabel=element("label","Assign existing live business ID (optional)");
      const clientInput=element("input");clientInput.type="text";clientInput.maxLength=100;
      clientInput.placeholder="e.g. northshore-plumbing-live";
      const save=element("button","Save status","button");save.type="button";
      const response=element("p",undefined,"conversion-status");response.setAttribute("role","status");
      save.addEventListener("click",async()=>{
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
      const setupDraft=element("button","Prepare workflow plan","button button-outline");
      setupDraft.type="button";
      setupDraft.addEventListener("click",()=>openOS(form));
      controls.append(label,select,noteLabel,note,scopeLabel,scope,scopeHelp,approvalProof,clientLabel,clientInput,save,response,setupDraft);
      details.append(sheet,controls);
      container.append(details);
    }
    status("operator-onboarding-status",records.length+" onboarding request(s).");
  }catch(error){status("operator-onboarding-status",error.message,true)}
}
$("operator-onboarding-refresh")?.addEventListener("click",loadOnboardingQueue);


/** Private Retell receptionist management. This module stores no Retell provider keys,
 * does not buy numbers and cannot bypass paid onboarding or client approval. */
async function voiceRequest(path,options={}){
  if(!token)throw new Error("Connect with your private operator token first.");
  const response=await fetch("/api/receptionist"+path,{
    method:options.method||"GET",
    headers:{Authorization:"Bearer "+token,Accept:"application/json",
      ...(options.body?{"Content-Type":"application/json"}:{})},
    ...(options.body?{body:JSON.stringify(options.body)}:{}),
    credentials:"omit",cache:"no-store"
  });
  const result=await response.json().catch(()=>({error:"Unable to read receptionist response."}));
  if(!response.ok)throw new Error(result.error||"Receptionist request failed.");
  return result;
}
function renderVoiceClients(){
  const select=$("operator-voice-client");if(!select)return;
  const previous=select.value;
  select.replaceChildren(option("","Select an active live client"));
  for(const client of clients)if(client.mode==="live"&&client.active)
    select.append(option(client.id,client.business_name+" ("+client.id+")"));
  if(clients.some(c=>c.id===previous&&c.active&&c.mode==="live"))select.value=previous;
}
async function loadVoiceConfigs(){
  if(!token||!$("operator-voice-list"))return;
  renderVoiceClients();
  try{
    const response=await voiceRequest("/configs");
    const list=$("operator-voice-list");list.replaceChildren();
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
    status("operator-voice-status",response.retell_webhook_key_configured?
      "Retell signing key detected (not validated). Configurations remain inactive until approved.":"Retell webhook signing key is not configured. Do not enable live calls.",!response.retell_webhook_key_configured);
  }catch(error){
    status("operator-voice-status",error?.message||"Voice setup is unavailable.",true);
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

// Calvren OS: existing operator token/request lifecycle; no local or session storage.
let osCatalogue=null,osSelected=null,osDraft=null,osBusy=false;
function resetOS(){
 osCatalogue=null;osSelected=null;osDraft=null;osBusy=false;
 $("os-workspace").hidden=true;$("os-form").reset();$("operator-os").removeAttribute("aria-busy");
 for(const id of ["os-team","os-modules","os-industry","os-queue","os-plan"])$(id).replaceChildren();
 status("os-status","Connect to load the planning catalogue and saved drafts.");
}
function osValue(){
 return {business_name:$("os-name").value,industry:$("os-industry").value,tier:$("os-tier").value,services:$("os-services").value,hours:$("os-hours").value,channels:$("os-channels").value,handoff:$("os-handoff").value,timezone:$("os-timezone").value,
 modules:[...$("os-modules").querySelectorAll("input:checked")].map(n=>n.value)};
}
function osControls(){
 $("os-team").replaceChildren();
 for(const s of osCatalogue.specialists){
  const card=element("div",undefined,"os-specialist");card.append(element("strong",s.label),element("small",s.method),element("small",s.purpose));$("os-team").append(card);
 }
 $("os-industry").replaceChildren(...osCatalogue.industries.map(i=>option(i.id,i.label)));
 $("os-modules").replaceChildren();
 for(const m of osCatalogue.modules){
  const label=element("label",undefined,"os-module"),input=element("input");input.type="checkbox";input.value=m.id;input.checked=m.id==="lead";
  const text=element("span",m.label);text.append(element("small",m.stage.replaceAll("_"," ")+" · "+m.tiers.join(", ")+(m.depends.length?" · requires "+m.depends.join(", "):"")));
  label.append(input,text);$("os-modules").append(label);
 }
 $("os-workspace").hidden=false;
}
function osButton(label,handler,primary=false){
 const button=element("button",label,primary?"button":"button button-outline");button.type="button";button.addEventListener("click",handler);return button;
}
function osList(container,title,items){
 container.append(element("h4",title));const list=element("ul");for(const item of items)list.append(element("li",item));container.append(list);
}
function osRender(plan,assessment,saved=null){
 const target=$("os-plan");target.replaceChildren();const wrap=element("div",undefined,"os-plan-card");
 wrap.append(element("h3",plan.scope.business_name),element("p",saved?"Saved draft · revision "+saved.revision:"Unsaved preview · no services enabled","fine-print"));
 const summary=element("p",assessment.progress.done+" of "+assessment.progress.total+" owner checks recorded. "+(assessment.review_ready?"Ready for separate client review — NOT activated.":"Setup work remains."));
 const progress=element("progress");progress.max=assessment.progress.total;progress.value=assessment.progress.done;progress.setAttribute("aria-label","Owner checklist progress");wrap.append(summary,progress);
 if(assessment.blockers.length){const box=element("div",undefined,"os-warning");osList(box,"Blocking items",assessment.blockers);wrap.append(box);}
 osList(wrap,"Suggested qualification questions — confirm with client",plan.questions);
 const chosen=plan.scope.modules.map(id=>osCatalogue.modules.find(m=>m.id===id)?.label||id);
 osList(wrap,"Requested modules and dependencies",chosen);
 wrap.append(element("h4","Implementation and QA checklist"));
 const checks=element("div");for(const task of plan.tasks){
  const label=element("label",undefined,"os-task"),input=element("input");input.type="checkbox";input.value=task.id;input.checked=assessment.completed.includes(task.id);input.disabled=!saved||saved.archived;
  const span=element("span",task.title);span.append(element("small",task.owner+" · "+task.detail));label.append(input,span);checks.append(label);
 }
 wrap.append(checks);const actions=element("div",undefined,"admin-actions");
 if(!saved){
  actions.append(osButton("Save setup draft",()=>osRun(async()=>{
   if(!osDraft)return;
   const result=await request("/setup-plans",{method:"POST",body:{id:osDraft.id,scope:osDraft.scope}});
   osSelected=result.record;osDraft=null;osRender(osSelected.plan,osSelected.assessment,osSelected);await osQueue();status("os-status","Saved. No customer automation has changed.");
  }),true));
 }else if(!saved.archived){
  actions.append(osButton("Save checklist progress",()=>osRun(async()=>{
   const checked=[...checks.querySelectorAll("input:checked")].map(n=>n.value);
   const result=await request("/setup-plans/"+saved.id,{method:"PATCH",body:{revision:saved.revision,completed:checked}});
   osSelected=result.record;osRender(osSelected.plan,osSelected.assessment,osSelected);await osQueue();status("os-status","Progress saved. Activation remains separate.");
  }),true),osButton("Create revised draft",()=>{if(osBusy)return;osFill(saved.plan.scope);osDraft=null;status("os-status","Edit the scope, then generate a new version. The existing plan is unchanged.");$("os-name").focus();}),osButton("Archive",()=>{if(osBusy||!confirm("Archive this setup draft? No live client settings will change."))return;osRun(async()=>{await request("/setup-plans/"+saved.id,{method:"PATCH",body:{revision:saved.revision,archived:true}});osSelected=null;target.replaceChildren();await osQueue();status("os-status","Draft archived.");});}));
 }
 if(plan.scope.modules.includes("lead"))actions.append(osButton("Stage inactive demo config",()=>{
  if(osBusy||!confirm("Replace the current unsaved client editor content with an INACTIVE synthetic demo? Sample hours are Monday–Friday 9–5, not the client's actual hours. Nothing will be saved or activated."))return;
  osRun(async()=>{
   const result=await request("/setup-plans/demo-draft",{method:"POST",body:plan.scope});
   if(result.config?.mode!=="demo"||result.config.active!==false||result.config.booking_enabled!==false||result.config.follow_up_enabled!==false)throw Error("The draft was not safely inactive.");
   setEditor();
   $("operator-client-config").value=JSON.stringify(result.config,null,2);
   status("operator-client-status","Inactive synthetic demo staged. Sample hours and duration are test fixtures. Nothing has been saved; review before saving. Never use this as a live configuration.");
   $("operator-client-config").scrollIntoView({block:"center",behavior:"auto"});
   $("operator-client-config").focus();
   status("os-status","Inactive rehearsal configuration staged in the existing client editor.");
  });
 }));
 actions.append(osButton("Copy AI specialist brief",()=>osRun(async()=>{
  const start=epoch;
  // Export only generic module and industry requirements. Never export names or entered free text.
  const brief=["Act as a Calvren implementation reviewer. Produce a review-only setup and test plan. Do not assume payment, working credentials or client consent. Do not activate, send messages, create charges or request secrets.","Industry template: "+plan.scope.industry,"Proposed tier: "+plan.scope.tier,"Modules: "+chosen.join(", "),"Check requirements and identify missing evidence: "+plan.tasks.map(t=>t.title).join("; "),"Return prioritized questions, integration risks and synthetic QA cases. No client identity or contact data is included."].join("\n");
  if(!navigator.clipboard)throw Error("Clipboard unavailable. Use a secure browser.");
  await navigator.clipboard.writeText(brief);if(start===epoch)status("os-status","Generic review brief copied. No customer details or credentials included.");
 })));
 wrap.append(actions);target.append(wrap);
}
async function osQueue(){
 const data=await request("/setup-plans");
 const queue=$("os-queue");queue.replaceChildren();
 if(!data.records.length)queue.append(element("p","No active setup drafts.","fine-print"));
 for(const row of data.records){
  const button=element("button",undefined,"os-queue-row");button.type="button";
  button.setAttribute("aria-current",String(osSelected?.id===row.id));
  button.append(element("strong",row.plan.scope.business_name),element("small",row.assessment.progress.done+"/"+row.assessment.progress.total+" checks · "+(row.assessment.review_ready?"Ready for review":"In preparation")));
  button.addEventListener("click",()=>osRun(async()=>{const result=await request("/setup-plans/"+row.id);osSelected=result.record;osDraft=null;osRender(osSelected.plan,osSelected.assessment,osSelected);for(const item of queue.querySelectorAll("button"))item.setAttribute("aria-current",String(item===button));status("os-status","Saved setup draft loaded.");}));
  queue.append(button);
 }
}
function osFill(scope){
 for(const [id,key]of [["os-name","business_name"],["os-services","services"],["os-hours","hours"],["os-channels","channels"],["os-handoff","handoff"],["os-timezone","timezone"]])$(id).value=scope[key]||"";
 $("os-industry").value=scope.industry||"general";$("os-tier").value=scope.tier||"starter";
 for(const input of $("os-modules").querySelectorAll("input"))input.checked=(scope.modules||["lead"]).includes(input.value);
}
async function osRun(operation){
 if(osBusy||!token)return;
 osBusy=true;const start=epoch;$("operator-os").setAttribute("aria-busy","true");status("os-status","Working…");
 try{await operation();}catch(error){if(start===epoch)status("os-status",error?.message||"Setup plan operation unavailable.",true);}
 finally{if(start===epoch){osBusy=false;$("operator-os").removeAttribute("aria-busy");}}
}
function openOS(form=null){
 if(!token)return;
 osRun(async()=>{
  const start=epoch;
  if(!osCatalogue){osCatalogue=await request("/setup-plans/catalogue");osControls();}
  if(form){
   const industry=String(form.industry||"").toLowerCase();
   const choice=/plumb|hvac|electr|home|repair|landscap|clean/.test(industry)?"home_services":/automot|car |mechanic/.test(industry)?"automotive":/real estate|realtor/.test(industry)?"real_estate":/beauty|salon|wellness/.test(industry)?"beauty":/professional|account|consult|law/.test(industry)?"professional":"general";
   osFill({business_name:form.business_name,industry:choice,services:String(form.services||"").slice(0,900),hours:String(form.business_hours||"").slice(0,600),channels:String(form.lead_sources||"").slice(0,500),timezone:form.timezone,handoff:"",tier:"starter",modules:["lead"]});
   osDraft=null;osSelected=null;$("os-plan").replaceChildren();
   $("operator-os").scrollIntoView({block:"start",behavior:"auto"});$("os-name").focus();
  }
  try{await osQueue();if(start===epoch)status("os-status",form?"Onboarding details imported. Verify the proposed tier, missing handoff rules and requested modules.":"Planning workspace loaded. Credentials are presence checks only.");}
  catch(error){if(start===epoch)status("os-status","Planner available; saved queue unavailable. "+error.message,true);}
 });
}
$("os-load").addEventListener("click",()=>openOS());
$("os-refresh").addEventListener("click",()=>osRun(async()=>{await osQueue();status("os-status","Saved setup queue refreshed.");}));
$("os-clear").addEventListener("click",()=>{if(osBusy)return;$("os-form").reset();for(const input of $("os-modules").querySelectorAll("input"))input.checked=input.value==="lead";osDraft=null;osSelected=null;$("os-plan").replaceChildren();for(const row of $("os-queue").querySelectorAll("button"))row.setAttribute("aria-current","false");status("os-status","Form cleared. Saved drafts remain unchanged.");});
$("os-form").addEventListener("submit",event=>{event.preventDefault();osRun(async()=>{const scope=osValue(),result=await request("/setup-plans/preview",{method:"POST",body:scope});osDraft={id:crypto.randomUUID(),scope:result.plan.scope};osSelected=null;osRender(result.plan,result.assessment);status("os-status","Draft generated. Save it to track setup and QA progress.");});});
