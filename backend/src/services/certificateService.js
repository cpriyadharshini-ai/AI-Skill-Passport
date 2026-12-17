// Certificate verification against OFFICIAL issuer pages only.
//
// What "officially_verified" means here: the URL is on a trusted issuer host, the official page loaded
// (HTTP 2xx), and the page text contains the holder's name (and the credential ID, if one was given).
// It does NOT mean the platform exposes a signed/API verification; it is a content check of a public page.
// A PDF/image upload on its own is NEVER treated as proof.
// Not tested against live provider sites (no network in the build environment) - see docs/AI_MODELS.md.
const { URL } = require('url');
const { assertPublicHost } = require('./urlSafety');
const { env } = require('../config/env');

const PROVIDERS = [
  { id: 'credly', name: 'Credly', hosts: ['credly.com', 'www.credly.com'], template: (id) => `https://www.credly.com/badges/${encodeURIComponent(id)}` },
  { id: 'coursera', name: 'Coursera', hosts: ['coursera.org', 'www.coursera.org'], template: (id) => `https://www.coursera.org/account/accomplishments/verify/${encodeURIComponent(id)}` },
  { id: 'udemy', name: 'Udemy', hosts: ['udemy.com', 'www.udemy.com'], template: (id) => `https://www.udemy.com/certificate/${encodeURIComponent(id)}/` },
  { id: 'accredible', name: 'Accredible (credential.net)', hosts: ['credential.net', 'www.credential.net'], template: (id) => `https://www.credential.net/${encodeURIComponent(id)}` },
  { id: 'hackerrank', name: 'HackerRank', hosts: ['hackerrank.com', 'www.hackerrank.com'], template: (id) => `https://www.hackerrank.com/certificates/${encodeURIComponent(id)}` },
  { id: 'freecodecamp', name: 'freeCodeCamp', hosts: ['freecodecamp.org', 'www.freecodecamp.org'], template: null },
  { id: 'google-cloud-skills-boost', name: 'Google Cloud Skills Boost', hosts: ['cloudskillsboost.google', 'www.cloudskillsboost.google'], template: null },
  { id: 'microsoft-learn', name: 'Microsoft Learn', hosts: ['learn.microsoft.com'], template: null },
];

function trustedHosts() {
  return new Set([...PROVIDERS.flatMap((p) => p.hosts), ...env.certExtraHosts]);
}

function providerForHost(host) {
  return PROVIDERS.find((p) => p.hosts.includes(host)) || null;
}

function buildVerificationUrl(providerId, credentialId) {
  const p = PROVIDERS.find((x) => x.id === providerId);
  if (!p || !p.template || !credentialId) return null;
  return p.template(credentialId);
}

function htmlToText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ').toLowerCase();
}

function nameMatches(pageText, holderName) {
  const tokens = (holderName || '').toLowerCase().split(/[^a-z\u00C0-\u024F]+/i).filter((t) => t.length >= 2);
  if (!tokens.length) return false;
  return tokens.every((t) => new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(pageText));
}

function parseTrustedUrl(raw, hosts) {
  let u;
  try { u = new URL(raw); } catch (e) { return { error: 'The verification link is not a valid URL.' }; }
  if (u.protocol !== 'https:') return { error: 'Only https:// verification links are accepted.' };
  if (u.username || u.password || (u.port && u.port !== '443')) return { error: 'Verification links with credentials or custom ports are not accepted.' };
  if (!hosts.has(u.hostname.toLowerCase())) return { unsupported: true, host: u.hostname.toLowerCase() };
  return { url: u };
}

/**
 * cert: { providerId, credentialId, verificationUrl, holderName, title }
 * returns { status, detail, checkedUrl, providerId }
 */
async function verifyCertificate(cert, { fetchImpl = fetch, lookup, hosts = trustedHosts(), timeoutMs = 10000 } = {}) {
  let rawUrl = (cert.verificationUrl || '').trim();
  if (!rawUrl && cert.providerId && cert.credentialId) rawUrl = buildVerificationUrl(cert.providerId, cert.credentialId) || '';
  if (!rawUrl) {
    return { status: 'self_declared', providerId: cert.providerId || 'other', checkedUrl: null,
      detail: 'No official verification link available. Add the issuer\'s verification URL (or a supported provider + credential ID) to check it. An uploaded certificate file alone is not proof.' };
  }

  let parsed = parseTrustedUrl(rawUrl, hosts);
  if (parsed.error) return { status: 'check_failed', providerId: cert.providerId || 'other', checkedUrl: rawUrl, detail: parsed.error };
  if (parsed.unsupported) {
    return { status: 'unsupported_provider', providerId: 'other', checkedUrl: rawUrl,
      detail: `${parsed.host} is not in the list of supported official verification sites, so the system makes no authenticity claim. Manual review needed.` };
  }

  let current = parsed.url;
  let res = null;
  try {
    for (let hop = 0; hop < 4; hop += 1) {
      await assertPublicHost(current.hostname, lookup);
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        res = await fetchImpl(current.toString(), { redirect: 'manual', signal: ctrl.signal, headers: { 'User-Agent': 'ai-skill-verification-system/1.0', Accept: 'text/html,application/xhtml+xml' } });
      } finally { clearTimeout(timer); }
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers && res.headers.get ? res.headers.get('location') : null;
        if (!loc) break;
        const next = parseTrustedUrl(new URL(loc, current).toString(), hosts);
        if (next.error || next.unsupported) {
          return { status: 'check_failed', providerId: cert.providerId || 'other', checkedUrl: current.toString(), detail: 'The official link redirected to a non-trusted site; not followed.' };
        }
        current = next.url;
        res = null;
        continue;
      }
      break;
    }
  } catch (e) {
    return { status: 'check_failed', providerId: cert.providerId || 'other', checkedUrl: current.toString(), detail: `Could not complete the check (${e.name === 'AbortError' ? 'timed out' : e.message}). Try again later.` };
  }
  const provider = providerForHost(current.hostname.toLowerCase());
  const providerId = provider ? provider.id : (cert.providerId || 'other');
  const base = { providerId, checkedUrl: current.toString() };
  if (!res) return { ...base, status: 'check_failed', detail: 'Too many redirects.' };
  if (res.status === 404 || res.status === 410) return { ...base, status: 'not_found', detail: 'The official site reports that this credential page does not exist (HTTP ' + res.status + ').' };
  if (!res.ok) return { ...base, status: 'check_failed', detail: `The official site returned HTTP ${res.status} (it may block automated checks). Result inconclusive.` };

  const pageText = htmlToText((await res.text()).slice(0, 1500000));
  const idGiven = Boolean((cert.credentialId || '').trim());
  const idOk = !idGiven || pageText.includes(cert.credentialId.trim().toLowerCase()) || current.toString().toLowerCase().includes(cert.credentialId.trim().toLowerCase());
  const nameOk = nameMatches(pageText, cert.holderName);
  if (nameOk && idOk) {
    return { ...base, status: 'officially_verified', detail: `Official ${provider ? provider.name : 'issuer'} page loaded and shows the holder name${idGiven ? ' and the credential ID' : ''}.` };
  }
  const missing = [!nameOk && (cert.holderName ? 'holder name' : 'holder name (not provided)'), !idOk && 'credential ID'].filter(Boolean).join(' and ');
  return { ...base, status: 'page_found_unconfirmed', detail: `The official page exists but the ${missing} could not be confirmed in its text (the page may load details with JavaScript). Not treated as verified.` };
}

module.exports = { verifyCertificate, buildVerificationUrl, PROVIDERS, trustedHosts, htmlToText, nameMatches, parseTrustedUrl };
