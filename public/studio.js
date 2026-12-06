/* An original, progressively enhanced product example. No external requests. */
const preview = document.querySelector('.workday-preview');
if (preview) {
  const examples = {
    trades: {
      title: 'While you’re out on a job',
      message: '“Hi! Do you clean gutters in Burnaby? We have a two-storey house. Could I get a quote?”',
      reply: '“Thanks for reaching out. What’s the property address, and when would you like the work done?”',
      outcome: 'The details you need. Ready for you.',
      next: 'Service, location and timing collected for your team to review.'
    },
    property: {
      title: 'While you’re showing a home',
      message: '“Hi, we’re interested in the two-bedroom listing. Is there a chance to view it this weekend?”',
      reply: '“Happy to help. Which listing caught your eye, and would Saturday or Sunday suit you better?”',
      outcome: 'A viewing request with a clear next step.',
      next: 'Listing and preferred day gathered. Your team confirms availability.'
    },
    professional: {
      title: 'While you’re with a client',
      message: '“I’ve started a small business and need help with bookkeeping. Are you taking new clients?”',
      reply: '“Thanks for getting in touch. What kind of business do you run, and what would you like help with first?”',
      outcome: 'A better introduction to your next client.',
      next: 'Business needs collected for your team to review before a consultation.'
    }
  };
  const controls = preview.querySelector('.workday-industries');
  const story = preview.querySelector('#workday-story');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let transition;
  controls.addEventListener('click', event => {
    const button = event.target.closest('button[data-workday]');
    const example = examples[button?.dataset.workday];
    if (!example || button.getAttribute('aria-pressed') === 'true') return;
    for (const item of controls.querySelectorAll('button')) {
      item.setAttribute('aria-pressed', String(item === button));
    }
    for (const [key, value] of Object.entries(example)) {
      preview.querySelector('#workday-' + key).textContent = value;
    }
    transition?.cancel();
    if (!reducedMotion.matches && typeof story.animate === 'function') {
      transition = story.animate([
        { opacity: .6, transform: 'translateY(7px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ], { duration: 250, easing: 'ease-out' });
    }
  });
  reducedMotion.addEventListener('change', () => transition?.cancel());
  controls.hidden = false;
}
