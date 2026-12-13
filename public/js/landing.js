const features = {
  job: { number: '01 / 06', title: 'Make your next move a safer one.', description: 'Check the details that matter before you share personal information or commit to an offer.', label: 'Continue to Job Verification', href: '/login.html?mode=job' },
  company: { number: '02 / 06', title: 'Know who is behind the offer.', description: 'Review a company website and recruiter contact details for signals that deserve a closer look.', label: 'Continue to Company Verification', href: '/login.html?mode=company' },
  url: { number: '03 / 06', title: 'Look twice at every job link.', description: 'Scan an application URL for potential warning signs before you open it or submit your information.', label: 'Continue to URL Scanner', href: '/login.html?mode=url' },
  chat: { number: '04 / 06', title: 'Get guidance when something feels off.', description: 'Ask the AI safety assistant about suspicious requests, hiring steps, and safer ways to verify an offer.', label: 'Continue to AI Chatbot', href: '/login.html?mode=chat' },
  history: { number: '05 / 06', title: 'Keep your checks close at hand.', description: 'Sign in to revisit your recent analyses and keep track of the checks you have already made.', label: 'Continue to My History', href: '/login.html?mode=history' },
  resume: { number: '06 / 06', title: 'Put your resume in review.', description: 'Open the separate Resume Analyzer experience to review your resume and prepare for your next application.', label: 'Open Resume Analyzer', href: 'https://resume-analyzer-rxoa.vercel.app/' }
};

const cards = [...document.querySelectorAll('[data-tool]')];
const number = document.querySelector('#feature-number');
const title = document.querySelector('#feature-title');
const description = document.querySelector('#feature-description');
const link = document.querySelector('#feature-link');

function selectFeature(key) {
  const feature = features[key];
  if (!feature) return;
  cards.forEach(card => {
    const active = card.dataset.tool === key;
    card.classList.toggle('is-active', active);
    if (active) card.setAttribute('aria-current', 'true');
    else card.removeAttribute('aria-current');
  });
  number.textContent = feature.number;
  title.textContent = feature.title;
  description.textContent = feature.description;
  link.textContent = feature.label + ' →';
  link.href = feature.href;
  if (key === 'resume') {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  } else {
    link.removeAttribute('target');
    link.removeAttribute('rel');
  }
}

cards.forEach(card => card.addEventListener('focus', () => selectFeature(card.dataset.tool)));
document.querySelectorAll('.landing-nav [data-mode]').forEach(item => item.addEventListener('click', () => selectFeature(item.dataset.mode)));
