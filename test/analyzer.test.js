const test = require('node:test');
const assert = require('node:assert/strict');
const { analyzeText, identifyJobSource } = require('../src/services/analyzer');

test('identifies LinkedIn and Naukri posting hosts without trusting lookalikes', () => {
  assert.equal(identifyJobSource('https://www.linkedin.com/jobs/view/123').source, 'LinkedIn');
  assert.equal(identifyJobSource('https://careers.naukri.com/job/123').source, 'Naukri');
  assert.equal(identifyJobSource('https://linkedin.com.attacker.example/jobs').source, 'Other website');
});

test('marks missing, malformed, and unsupported posting links', () => {
  assert.equal(identifyJobSource('').status, 'not_provided');
  assert.equal(identifyJobSource('javascript:alert(1)').status, 'invalid');
  assert.equal(identifyJobSource('https://user:pass@example.com/job').status, 'invalid');
});

test('analysis is deterministic and discloses non-verified company status', () => {
  const input = { company: 'Example Corp', url: 'https://www.linkedin.com/jobs/view/123' };
  const first = analyzeText('Pay a registration fee to get a guaranteed job.', input);
  const second = analyzeText('Pay a registration fee to get a guaranteed job.', input);
  assert.deepEqual(first, second);
  assert.equal(first.source.source, 'LinkedIn');
  assert.equal(first.companyCheck.name, 'Example Corp');
  assert.equal(first.companyCheck.status, 'not_independently_verified');
  assert.ok(first.score > 0);
});

test('normalizes comma-formatted salary before applying the heuristic', () => {
  const result = analyzeText('Python Developer responsibilities include testing and design.', { salary: '800,000', experience: '0' });
  assert.ok(result.suspicious.includes('Very high salary for a fresher'));
});