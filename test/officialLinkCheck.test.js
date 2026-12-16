const test = require('node:test');
const assert = require('node:assert/strict');
const { checkOfficialLinkEvidence } = require('../src/services/officialLinkCheck');

const siteScan = {
  pageFetch: { status: 'fetched', httpStatus: 200 },
  companyEvidence: { status: 'name_found_on_page' },
  hiringLinks: [{ url: 'https://linkedin.com/jobs/view/role-7?ref=home', label: 'Open role' }],
};

test('matches a job posting explicitly linked from the supplied company website', () => {
  const result = checkOfficialLinkEvidence({
    officialWebsite: 'https://example.com',
    contactEmail: 'recruiter@example.com',
    jobUrl: 'https://linkedin.com/jobs/view/role-7?campaign=email',
    officialSiteScan: siteScan,
  });
  assert.equal(result.status, 'site_link_evidence_found');
  assert.equal(result.jobRelationship, 'linked_from_site');
  assert.equal(result.emailDomainMatch, true);
  assert.ok(result.evidence.some(item => /links to this job posting/.test(item)));
  assert.match(result.message, /do not independently establish/);
});

test('does not call an unrelated job board link official', () => {
  const result = checkOfficialLinkEvidence({
    officialWebsite: 'https://example.com',
    contactEmail: 'recruiter@gmail.com',
    jobUrl: 'https://linkedin.com/jobs/view/123',
    officialSiteScan: siteScan,
  });
  assert.equal(result.status, 'comparison_only');
  assert.equal(result.jobRelationship, 'third_party_not_found');
  assert.equal(result.emailDomainMatch, false);
});

test('reports missing and unreachable supplied company sites honestly', () => {
  assert.equal(checkOfficialLinkEvidence({}).status, 'not_provided');
  const result = checkOfficialLinkEvidence({ officialWebsite: 'https://example.com', officialSiteScan: { pageFetch: { status: 'unavailable' } } });
  assert.equal(result.status, 'site_unavailable');
});
