const test = require('node:test');
const assert = require('node:assert/strict');
const { isNonPublicAddress, assertPublic, scanUrl, extractHiringLinks } = require('../src/services/urlScanner');

test('rejects private, loopback, link-local, and reserved IPv4 addresses', () => {
  for (const address of ['10.0.0.1', '127.0.0.1', '169.254.1.1', '172.20.1.2', '192.168.1.1', '198.18.0.1', '203.0.113.10', '224.0.0.1']) {
    assert.equal(isNonPublicAddress(address), true, address);
  }
});

test('rejects non-global IPv6 and IPv4-mapped private addresses', () => {
  for (const address of ['::1', 'fc00::1', 'fe80::1', '2001:db8::1', '::ffff:127.0.0.1']) {
    assert.equal(isNonPublicAddress(address), true, address);
  }
});

test('allows representative public IPv4 and global IPv6 addresses', () => {
  assert.equal(isNonPublicAddress('8.8.8.8'), false);
  assert.equal(isNonPublicAddress('2606:4700:4700::1111'), false);
});

test('blocks local destinations and unsupported or credential-bearing URLs', async () => {
  await assert.rejects(assertPublic('127.0.0.1'), /Blocked address/);
  await assert.rejects(scanUrl('file:///etc/passwd'), /Only http\/https/);
  await assert.rejects(scanUrl('https://user:pass@example.com'), /embedded credentials/);
});

test('extracts public job and careers links from fetched company pages', () => {
  const links = extractHiringLinks('<a href="/careers/engineer">Open roles</a><a href="https://jobs.example/jobs/2">Job 2</a><a href="javascript:alert(1)">Careers</a><a href="/about">About</a>', 'https://example.com');
  assert.deepEqual(links.map(link => link.url), ['https://example.com/careers/engineer', 'https://jobs.example/jobs/2']);
});