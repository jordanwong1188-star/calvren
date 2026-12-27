// Illustrative content only: these controls never make calls or submit requests.
const scenarios = {
  quote: {caller:'“Do you service my area, and could I get a quote?”',response:'Use your approved service information and ask for the location, job details and a way to reach the caller.',next:'Quote request ready for your team',boundary:'Your team confirms scope, availability and the final price.'},
  booking: {caller:'“Could I arrange an appointment for next Thursday?”',response:'Collect the requested service and preferred time, then follow your agreed booking or callback process.',next:'Appointment request captured',boundary:'Direct booking requires a supported, tested calendar integration. A request alone is not a confirmed appointment.'},
  handoff: {caller:'“I need to speak to someone about an urgent problem.”',response:'Follow your escalation rules and the approved transfer or callback route for your team.',next:'A clear route to a person',boundary:'Transfer availability depends on your phone setup and team availability. Emergency situations need an agreed exception process.'}
};
const callControls = [...document.querySelectorAll('[data-call-scenario]')];
if (callControls.length) {
  document.querySelector('.call-scenario-controls').hidden = false;
  callControls.forEach(button => button.addEventListener('click', () => {
    const choice = scenarios[button.dataset.callScenario];
    if (!choice) return;
    callControls.forEach(control => control.setAttribute('aria-pressed', String(control === button)));
    document.querySelectorAll('[data-call-field]').forEach(node => node.textContent = choice[node.dataset.callField]);
  }));
}
const form = document.getElementById('project-form');
const modes = [...document.querySelectorAll('[data-enquiry-mode]')];
if (form && modes.length) {
  const input = name => form.querySelector('[name="' + name + '"]');
  const quoteMessage = 'I’m interested in a custom quote for Calvren’s phone receptionist. Please share the pricing and setup options for my business.';
  function selectMode(mode, initial = false) {
    const quote = mode === 'ai-receptionist';
    modes.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.enquiryMode === mode)));
    // Preserve existing industry attribution on first load and never erase customer-written text.
    if (quote) input('workflow').value = 'ai-receptionist';
    else if (!initial) input('workflow').value = '';
    input('subject').value = quote ? 'phone receptionist custom quote request — Calvren' : 'New Calvren free lead audit request';
    document.getElementById('enquiry-form-title').textContent = quote ? 'PHONE RECEPTIONIST · CUSTOM QUOTE' : 'FREE 10-MINUTE LEAD RESPONSE AUDIT';
    document.getElementById('enquiry-form-intro').textContent = quote ? 'Tell us about your calls, business hours and booking tools. Requesting a quote is free.' : 'Tell us what you need help with. Phone and industry are optional.';
    input('message').placeholder = quote ? 'How do you handle calls today? What questions or booking requests should the receptionist help with?' : 'For example, our team is out on jobs and we struggle to respond to new enquiries quickly.';
    if (!quote && input('message').value === quoteMessage) input('message').value = '';
    form.querySelector('button[type="submit"]').textContent = quote ? 'Request my receptionist quote ↗' : 'Request my free 10-minute audit ↗';
  }
  document.querySelector('.enquiry-mode').hidden = false;
  selectMode(input('workflow').value === 'ai-receptionist' ? 'ai-receptionist' : 'audit', true);
  modes.forEach(button => button.addEventListener('click', () => selectMode(button.dataset.enquiryMode)));
}
