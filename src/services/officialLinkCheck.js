function safeWebUrl(value) {
  try {
    const url = new URL(String(value || ''));
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    return url;
  } catch { return null; }
}

function sameHostOrSubdomain(candidate, base) {
  const candidateHost = candidate.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
  const baseHost = base.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
  return candidateHost === baseHost || candidateHost.endsWith(`.${baseHost}`);
}

function comparableLink(value) {
  const url = safeWebUrl(value);
  return url ? `${url.hostname.toLowerCase().replace(/^www\./, '')}${url.pathname.replace(/\/$/, '')}` : null;
}

function checkOfficialLinkEvidence({ officialWebsite, contactEmail, jobUrl, officialSiteScan, jobScan } = {}) {
  if (!String(officialWebsite || '').trim()) {
    return { status: 'not_provided', message: 'No company website was supplied; no official-site comparison was possible.', evidence: [] };
  }
  const official = safeWebUrl(officialWebsite);
  if (!official) return { status: 'invalid_official_site', message: 'The supplied company website is not a valid public http or https URL.', evidence: [] };
  if (!officialSiteScan || officialSiteScan.status === 'not_scanned' || officialSiteScan.pageFetch?.status !== 'fetched') {
    return { status: 'site_unavailable', message: 'Could not retrieve the supplied company website, so its public page could not be compared.', evidence: [] };
  }

  const evidence = [];
  if (officialSiteScan.companyEvidence?.status === 'name_found_on_page') evidence.push('Company name appears in the supplied website’s fetched page text.');
  else if (officialSiteScan.companyEvidence?.status === 'name_not_found_on_page') evidence.push('Company name was not found in the supplied website’s fetched page text.');

  let emailMatch = null;
  const emailDomain = String(contactEmail || '').trim().toLowerCase().split('@').pop();
  if (contactEmail && String(contactEmail).includes('@')) {
    emailMatch = emailDomain === official.hostname.toLowerCase().replace(/^www\./, '') || emailDomain.endsWith(`.${official.hostname.toLowerCase().replace(/^www\./, '')}`);
    evidence.push(emailMatch ? 'Recruiter email domain matches the supplied website host.' : 'Recruiter email domain differs from the supplied website host.');
  }

  let jobRelationship = 'not_provided';
  if (String(jobUrl || '').trim()) {
    const jobDestination = jobScan?.finalUrl || jobUrl;
    const job = safeWebUrl(jobDestination);
    if (job && sameHostOrSubdomain(job, official)) {
      jobRelationship = 'same_host';
      evidence.push('Job link resolves to the same host or a subdomain of the supplied company website.');
    } else {
      const listing = new Set((officialSiteScan.hiringLinks || []).map(link => comparableLink(typeof link === 'string' ? link : link?.url)).filter(Boolean));
      const candidateLinks = [jobUrl, jobScan?.finalUrl].map(comparableLink).filter(Boolean);
      if (candidateLinks.some(link => listing.has(link))) {
        jobRelationship = 'linked_from_site';
        evidence.push('The supplied company website links to this job posting.');
      } else {
        jobRelationship = 'third_party_not_found';
        evidence.push('The job link uses a different host and was not found among job/careers links on the supplied company page.');
      }
    }
  }

  return {
    status: jobRelationship === 'linked_from_site' || jobRelationship === 'same_host' ? 'site_link_evidence_found' : 'comparison_only',
    jobRelationship,
    emailDomainMatch: emailMatch,
    message: 'These checks compare pages and domains against the website you supplied. They do not independently establish that the website itself is official or verify the employer.',
    evidence,
  };
}

module.exports = { checkOfficialLinkEvidence, safeWebUrl, sameHostOrSubdomain };
