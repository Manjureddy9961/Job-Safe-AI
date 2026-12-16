const test = require('node:test');
const assert = require('node:assert/strict');
const { reviewJobPostLocally, normalizeSalary } = require('../src/services/smartReview');

const sample = `Python Developer\nResponsibilities:\n- Build APIs with Python and SQL\nRequirements: 5 years experience required. No experience required.\nRemote role. Pay a refundable registration fee before interview.`;

test('extracts job information and produces a completeness checklist without provider keys', () => {
  const result = reviewJobPostLocally({ role: 'Python Developer', company: 'Example Ltd', description: sample });
  assert.equal(result.mode, 'local_rules');
  assert.ok(result.extracted.skills.includes('Python'));
  assert.ok(result.extracted.skills.includes('SQL'));
  assert.ok(result.extracted.experienceMentions.some(value => /5 years/i.test(value)));
  assert.ok(result.extracted.bulletResponsibilities.some(value => /Build APIs/.test(value)));
  assert.ok(result.completeness.score > 0 && result.completeness.score <= 100);
});

test('quotes local evidence, detects contradictions, and suggests recruiter questions', () => {
  const result = reviewJobPostLocally({ description: sample });
  assert.ok(result.findings.some(finding => finding.title === 'Payment requested'));
  assert.ok(result.findings.some(finding => finding.title === 'Experience requirements may conflict'));
  assert.ok(result.findings.every(finding => finding.evidence.length > 0));
  assert.ok(result.questionsToAsk.length > 0);
  assert.ok(result.notes.some(note => /not a generative AI model/.test(note)));
});

test('normalizes formatted salary values', () => {
  assert.equal(normalizeSalary('₹ 8,00,000'), 800000);
});

test('includes role, salary, and experience fields supplied separately from the description', () => {
  const result = reviewJobPostLocally({ role: 'Designer', salary: '800,000', experience: '2', description: 'Create user-friendly product experiences for our team.' });
  assert.ok(result.completeness.present.includes('Role title'));
  assert.ok(result.completeness.present.includes('Compensation'));
  assert.ok(result.completeness.present.includes('Experience'));
  assert.ok(result.extracted.salaryMentions.includes('800,000 (entered)'));
  assert.ok(result.extracted.experienceMentions.includes('2 years (entered)'));
});
