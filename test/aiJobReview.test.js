const test = require('node:test');
const assert = require('node:assert/strict');
const { parseReview, reviewJobPost } = require('../src/services/aiJobReview');

const description = 'The role requires Python and SQL. Pay a refundable registration fee before the interview.';

test('reports AI review as unavailable when no key is configured', async () => {
  const result = await reviewJobPost({ description }, { apiKey: '' });
  assert.equal(result.status, 'unavailable');
  assert.match(result.message, /rule-based check only/);
});

test('returns a structured AI review and filters evidence not copied from the post', () => {
  const result = parseReview(JSON.stringify({
    summary: 'A Python role requesting a registration fee.',
    keyRequirements: ['Python', 'SQL'],
    findings: [
      { severity: 'high', evidence: 'Pay a refundable registration fee', explanation: 'A job-related payment request needs careful verification.' },
      { severity: 'high', evidence: 'Send your bank password', explanation: 'This is not in the supplied text.' },
    ],
    questionsToAsk: ['Can the role be confirmed on the company careers site?'],
    missingDetails: ['Reporting manager'],
  }), description);
  assert.equal(result.findings.length, 1);
  assert.equal(result.findings[0].evidence, 'Pay a refundable registration fee');
  assert.deepEqual(result.keyRequirements, ['Python', 'SQL']);
  assert.match(result.note, /does not verify the employer/);
});

test('uses the provider only on the server and handles provider failures explicitly', async () => {
  let request;
  const response = await reviewJobPost({ role: 'Developer', company: 'Example', description }, {
    apiKey: 'server-secret',
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, json: async () => ({ content: [{ type: 'text', text: JSON.stringify({ summary: 'Developer role.', keyRequirements: [], findings: [], questionsToAsk: [], missingDetails: [] }) }] }) };
    },
  });
  assert.equal(response.status, 'ready');
  assert.equal(request.options.headers['x-api-key'], 'server-secret');
  assert.match(JSON.parse(request.options.body).messages[0].content, /Developer/);

  const failure = await reviewJobPost({ description }, {
    apiKey: 'server-secret', fetchImpl: async () => ({ ok: false }),
  });
  assert.equal(failure.status, 'error');
  assert.match(failure.message, /rule-based check is still available/);
});