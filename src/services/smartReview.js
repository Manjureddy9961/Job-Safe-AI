const SKILLS = [
  'JavaScript', 'TypeScript', 'Python', 'Java', 'C++', 'C#', 'Go', 'Rust', 'SQL', 'NoSQL',
  'React', 'Angular', 'Vue', 'Node.js', 'Express', 'Django', 'Flask', 'Spring Boot', 'AWS', 'Azure',
  'Google Cloud', 'Docker', 'Kubernetes', 'Git', 'Linux', 'HTML', 'CSS', 'Machine Learning',
  'Data Analysis', 'Excel', 'Power BI', 'Salesforce', 'Communication', 'Project Management',
];
const CHECKS = [
  ['Role title', (text, input) => Boolean(String(input.role || '').trim()) || /\b(role|position|job title|hiring for|looking for)\b/i.test(text)],
  ['Company name', (_text, input) => Boolean(input.company)],
  ['Location or work mode', text => /\b(remote|hybrid|on[ -]?site|location|based in|work from home)\b/i.test(text)],
  ['Responsibilities', text => /\b(responsibilit(?:y|ies)|what you(?:'ll| will) do|duties)\b/i.test(text)],
  ['Qualifications', text => /\b(requirements?|qualifications?|must have|skills? required)\b/i.test(text)],
  ['Experience', (text, input) => Boolean(String(input.experience || '').trim()) || /\b\d+\s*\+?\s*(?:years?|yrs?)\b|\b(fresher|entry.level|no experience)\b/i.test(text)],
  ['Compensation', (text, input) => Boolean(String(input.salary || '').trim()) || /\b(salary|compensation|pay range|\d[\d,]*\s*(?:lpa|lakhs?|per year|annually))\b/i.test(text)],
  ['Hiring steps', text => /\b(interview|assessment|technical round|recruitment process)\b/i.test(text)],
];

function findMatches(text, regex) {
  const matches = [];
  for (const match of text.matchAll(regex)) matches.push(match);
  return matches;
}

function cleanEvidence(text, match, radius = 90) {
  return text.slice(Math.max(0, match.index - radius), Math.min(text.length, match.index + match[0].length + radius))
    .replace(/\s+/g, ' ').trim().slice(0, 240);
}

function normalizeSalary(value) {
  const amount = Number(String(value || '').replace(/[^\d.]/g, ''));
  return Number.isFinite(amount) ? amount : null;
}

function reviewJobPostLocally(input = {}) {
  const description = String(input.description || '').slice(0, 15000);
  const text = `${String(input.role || '')}\n${String(input.company || '')}\n${description}`.slice(0, 16000);
  const lower = text.toLowerCase();
  const skills = SKILLS.filter(skill => new RegExp(`(^|[^a-z0-9+#])${skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9+#]|$)`, 'i').test(text));
  const responsibilities = description.split(/\r?\n/).map(line => line.trim()).filter(line => /^(?:[-*•]|\d+[.)])\s+/.test(line)).map(line => line.replace(/^(?:[-*•]|\d+[.)])\s+/, '').slice(0, 240)).slice(0, 8);
  const years = findMatches(text, /\b\d{1,2}\s*\+?\s*(?:years?|yrs?)\b/gi).map(match => match[0]);
  if (input.experience) years.unshift(`${String(input.experience).trim()} years (entered)`);
  const salaryMatches = findMatches(text, /(?:₹|\bINR\b|\bRs\.?\s*)\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:LPA|lakhs?(?:\s+per\s+(?:month|year|annum))?|per\s+(?:month|year|annum)))?/gi).map(match => match[0]).slice(0, 5);
  if (input.salary) salaryMatches.unshift(`${String(input.salary).trim()} (entered)`);
  const checks = CHECKS.map(([label, check]) => ({ label, present: Boolean(check(text, input)) }));
  const presentChecks = checks.filter(check => check.present).length;
  const missingDetails = checks.filter(check => !check.present).map(check => check.label);
  const findings = [];
  const addFinding = (regex, severity, title, explanation) => {
    const match = findMatches(text, regex)[0];
    if (match) findings.push({ severity, title, evidence: cleanEvidence(text, match), explanation });
  };
  addFinding(/(?:registration|processing|security|training|refundable)\s+(?:fee|deposit|charge)|pay\s+(?:rs\.?|inr|₹|\$)|send\s+money/ig, 'high', 'Payment requested', 'Legitimate employers generally do not charge applicants to apply or receive an offer. Verify independently before paying anything.');
  addFinding(/\b(?:aadhaar|aadhar|pan\s*card|passport|bank\s+account|otp|cvv|password|ssn)\b/ig, 'high', 'Sensitive information mentioned', 'Do not share authentication secrets or sensitive identity and banking details during early recruitment.');
  addFinding(/\b(?:guaranteed\s+(?:job|placement|selection|offer)|100%\s+(?:job|placement))\b/ig, 'medium', 'Guaranteed outcome claim', 'Treat guaranteed hiring or placement claims cautiously and confirm the process through independently located company channels.');
  addFinding(/\b(?:whatsapp|telegram)\b/ig, 'medium', 'Messaging-app recruitment', 'A messaging app alone does not prove a scam; independently confirm the recruiter and role using the company’s known website.');
  const noExperience = /\b(?:no experience|without experience|experience not required)\b/i.exec(text);
  const requiredExperience = /\b(?:minimum|required|at least)\s+\d+\s*\+?\s*(?:years?|yrs?)\b|\b\d+\s*\+?\s*(?:years?|yrs?)(?:\s+of)?\s+experience\s+(?:required|needed)\b/i.exec(text);
  if (noExperience && requiredExperience) findings.push({ severity: 'medium', title: 'Experience requirements may conflict', evidence: `${cleanEvidence(text, noExperience).slice(0, 105)} … ${cleanEvidence(text, requiredExperience).slice(0, 105)}`.slice(0, 240), explanation: 'The post appears to say both that experience is unnecessary and that a minimum is required. Ask the recruiter to clarify.' });

  const questionsToAsk = [];
  if (!checks.find(check => check.label === 'Location or work mode').present) questionsToAsk.push('What is the work location, and is the role remote, hybrid, or on-site?');
  if (!checks.find(check => check.label === 'Compensation').present && !input.salary) questionsToAsk.push('What is the approved salary range and pay schedule?');
  if (!checks.find(check => check.label === 'Hiring steps').present) questionsToAsk.push('What are the interview stages, and who will contact me from the company?');
  if (!checks.find(check => check.label === 'Qualifications').present) questionsToAsk.push('What are the required qualifications and how will they be assessed?');
  if (!input.url) questionsToAsk.push('Can you share this opening from the company’s official careers page?');
  if (!input.email) questionsToAsk.push('Can you contact me from an email address on the company’s official domain?');
  if (!questionsToAsk.length) questionsToAsk.push('Can you confirm the position and recruiter through the company’s independently located careers page?');

  const role = String(input.role || '').trim() || (description.split(/\r?\n/).map(line => line.trim()).find(line => line.length > 3 && line.length < 100) || 'Not stated');
  const company = String(input.company || '').trim() || 'Not stated';
  return {
    mode: 'local_rules',
    title: role,
    company,
    extracted: { skills: skills.slice(0, 15), experienceMentions: years.slice(0, 5), salaryMentions: salaryMatches, bulletResponsibilities: responsibilities },
    completeness: { score: Math.round(presentChecks / checks.length * 100), present: checks.filter(check => check.present).map(check => check.label), missing: missingDetails },
    findings,
    questionsToAsk: questionsToAsk.slice(0, 6),
    notes: ['This is local rule-based text analysis, not a generative AI model.', 'Salary mentions are extracted only; no external market benchmark is used.', 'A complete-looking post does not establish that the job or company is authentic.'],
  };
}

module.exports = { reviewJobPostLocally, normalizeSalary };
