// Rule-based heuristic scorer. Output is an estimate, not proof of fraud.
const RULES = [
  [/(registration|processing|security|training|refundable)\s+(fee|deposit|charge)|pay\s+(rs|inr|₹|\$)|send\s+money/i, 30, 'Asks for a fee/deposit'],
  [/guaranteed\s+(job|placement|selection|offer)|100%\s+(job|placement)/i, 20, 'Guaranteed job claim'],
  [/(aadhaar|aadhar|pan\s*card|passport|bank\s+account|otp|cvv|password|ssn)/i, 22, 'Requests sensitive personal data'],
  [/(urgent|immediately|limited\s+(seats|slots)|apply\s+today|last\s+chance|hurry)/i, 10, 'Fake urgency'],
  [/(whatsapp|telegram)\b/i, 14, 'Recruitment via WhatsApp/Telegram'],
  [/no\s+(interview|experience|skills?)\s+(needed|required)|work\s+from\s+home.*(earn|income)/i, 12, 'Too-easy requirements'],
  [/(gmail|yahoo|outlook|hotmail)\.com/i, 10, 'Free email domain used for recruiter'],
  [/(earn|income).{0,20}(per\s+(day|week)|daily)|lakhs?\s+per\s+month/i, 12, 'Unrealistic earning promise'],
];
const GOOD = [[/https:\/\//i, 'Uses HTTPS link'], [/(interview|technical round|hr round)/i, 'Mentions an interview process'],
  [/(responsibilit|qualification|skills)/i, 'Has structured role requirements']];
const level = s => s <= 30 ? 'Low Risk' : s <= 60 ? 'Moderate Risk' : s <= 80 ? 'High Risk' : 'Critical Risk';

function identifyJobSource(input) {
  if (!input) return { status: 'not_provided', source: 'No posting link provided' };
  try {
    const url = new URL(String(input));
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Unsupported URL');
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    const source = host === 'linkedin.com' || host.endsWith('.linkedin.com') || host === 'lnkd.in'
      ? 'LinkedIn'
      : host === 'naukri.com' || host.endsWith('.naukri.com')
        ? 'Naukri'
        : 'Other website';
    return { status: 'identified', source, host, note: 'This identifies the link host only; it does not verify the employer or job post.' };
  } catch {
    return { status: 'invalid', source: 'Unrecognized link', note: 'Enter a complete http or https URL to inspect its posting source.' };
  }
}

function analyzeText(text, extra = {}) {
  const t = String(text || '').slice(0, 20000); let score = 0; const bad = [], good = [];
  for (const [re, w, label] of RULES) if (re.test(t)) { score += w; bad.push(label); }
  for (const [re, label] of GOOD) if (re.test(t)) good.push(label);
  const sal = Number(String(extra.salary || '').replace(/[₹,$\s]/g, ''));
  if (sal && sal > 300000 && Number(extra.experience || 0) < 1) { score += 15; bad.push('Very high salary for a fresher'); }
  if (extra.email && /(gmail|yahoo|outlook|hotmail)\.com$/i.test(extra.email)) { score += 8; bad.push('Contact email is a free provider'); }
  score = Math.max(0, Math.min(100, score - Math.min(good.length * 3, 9)));
  const recs = score > 30 ? ['Never pay any fee to get a job.', 'Verify the company on its official website and LinkedIn.', 'Do not share ID/bank details before a verified offer.'] : ['Still verify the recruiter before sharing documents.'];
  return { score, level: level(score), suspicious: bad, positive: good, recommendations: recs,
    source: identifyJobSource(extra.url),
    companyCheck: { name: String(extra.company || '').trim() || null, status: 'not_independently_verified', note: 'The company name is user-provided. Independent verification requires a trusted company registry or search provider.' },
    disclaimer: 'Rule-based estimate from the supplied text and available link checks; not definitive proof of fraud or company verification.' };
}
module.exports = { analyzeText, identifyJobSource, level };
