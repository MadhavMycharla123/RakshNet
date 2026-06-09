// src/services/urlAnalyzer.ts
import { ThreatIndicator, ThreatLevel, URLScan } from '../types';

// ─── Known brand impersonation patterns ───────────────────────────────────────
const BRAND_PATTERNS = [
  'paypal', 'apple', 'google', 'microsoft', 'amazon', 'netflix', 'facebook',
  'instagram', 'twitter', 'linkedin', 'bank', 'chase', 'wellsfargo', 'citibank',
  'hsbc', 'barclays', 'ebay', 'dropbox', 'outlook', 'office365', 'icloud',
  'steam', 'coinbase', 'binance', 'crypto', 'nft', 'irs', 'gov', 'fedex', 'dhl', 'ups'
];

const SUSPICIOUS_TLDS = [
  '.tk', '.ml', '.ga', '.cf', '.gq', '.pw', '.top', '.xyz', '.work', '.click',
  '.link', '.online', '.site', '.website', '.space', '.fun', '.rest', '.uno'
];

const URL_SHORTENERS = [
  'bit.ly', 'tinyurl.com', 'goo.gl', 't.co', 'ow.ly', 'buff.ly', 'rebrand.ly',
  'cutt.ly', 'tiny.cc', 'is.gd', 'v.gd', 'rb.gy', 'urlzs.com', 'clck.ru'
];

const SUSPICIOUS_KEYWORDS = [
  'verify', 'update-account', 'confirm', 'login-security', 'suspended',
  'unusual-activity', 'account-locked', 'prize', 'winner', 'urgent',
  'limited-time', 'act-now', 'click-here', 'free-iphone', 'congratulations',
  'invoice-', 'password-reset', 'signin', 'secure-login'
];

// ─── Homograph detection (basic Latin lookalikes) ────────────────────────────
const HOMOGRAPH_MAP: Record<string, string> = {
  'rnicrosoft': 'microsoft',
  'rnicrosof': 'microsoft',
  'g00gle': 'google',
  'g0ogle': 'google',
  'paypa1': 'paypal',
  'paypai': 'paypal',
  'arnazon': 'amazon',
  'netf1ix': 'netflix',
  'facebo0k': 'facebook',
  'lnstagram': 'instagram',
  'linkedln': 'linkedin'
};

export function analyzeURL(rawUrl: string): Omit<URLScan, 'id' | 'userId' | 'userEmail' | 'timestamp' | 'aiAnalysis' | 'isBulk'> {
  const indicators: ThreatIndicator[] = [];
  let score = 0; // accumulate risk score

  // ─── Normalize / parse URL ────────────────────────────────────────────────
  let urlObj: URL | null = null;
  let url = rawUrl.trim();
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = 'https://' + url;
  }
  try { urlObj = new URL(url); } catch { /* malformed */ }

  if (!urlObj) {
    indicators.push({ type: 'malformed_url', severity: 'critical', description: 'URL could not be parsed — likely malformed or obfuscated.' });
    return buildResult(rawUrl, indicators, 95);
  }

  const hostname = urlObj.hostname.toLowerCase();
  const fullUrl  = url.toLowerCase();
  const path     = urlObj.pathname.toLowerCase();
  const protocol = urlObj.protocol;

  // ─── HTTP (no TLS) ───────────────────────────────────────────────────────
  if (protocol === 'http:') {
    score += 15;
    indicators.push({ type: 'http_only', severity: 'medium', description: 'Site does not use HTTPS — credentials may be intercepted in transit.' });
  }

  // ─── IP address in URL ────────────────────────────────────────────────────
  const ipPattern = /^(\d{1,3}\.){3}\d{1,3}$/;
  if (ipPattern.test(hostname)) {
    score += 30;
    indicators.push({ type: 'ip_in_url', severity: 'high', description: 'URL uses a raw IP address instead of a domain — common in phishing kits.' });
  }

  // ─── Data URI ─────────────────────────────────────────────────────────────
  if (rawUrl.toLowerCase().startsWith('data:')) {
    score += 40;
    indicators.push({ type: 'data_uri', severity: 'critical', description: 'Data URI can embed entire phishing pages invisible to URL filters.' });
  }

  // ─── URL shorteners ───────────────────────────────────────────────────────
  if (URL_SHORTENERS.some(s => hostname.includes(s))) {
    score += 20;
    indicators.push({ type: 'url_shortener', severity: 'medium', description: 'URL shortener obscures the real destination — commonly abused in phishing.' });
  }

  // ─── Suspicious TLD ───────────────────────────────────────────────────────
  const tld = '.' + hostname.split('.').pop();
  if (SUSPICIOUS_TLDS.includes(tld)) {
    score += 20;
    indicators.push({ type: 'suspicious_tld', severity: 'medium', description: `Top-level domain "${tld}" is a free or high-abuse TLD frequently used in phishing campaigns.` });
  }

  // ─── Excessive subdomains ─────────────────────────────────────────────────
  const subCount = hostname.split('.').length - 2;
  if (subCount >= 3) {
    score += 15;
    indicators.push({ type: 'excessive_subdomains', severity: 'medium', description: `${subCount} subdomain levels detected — attackers use deep subdomains to hide the true domain.` });
  }

  // ─── Brand impersonation in subdomain / path ──────────────────────────────
  const registrableDomain = hostname.split('.').slice(-2).join('.');
  const subdomainPart = hostname.replace(registrableDomain, '');
  for (const brand of BRAND_PATTERNS) {
    if (subdomainPart.includes(brand) || path.includes(brand)) {
      score += 35;
      indicators.push({ type: 'brand_impersonation', severity: 'high', description: `Brand name "${brand}" appears in subdomain/path but not in the registrable domain — classic brand impersonation.` });
      break;
    }
  }

  // ─── Domain spoofing (brand in domain but with extra noise) ──────────────
  for (const brand of BRAND_PATTERNS) {
    if (registrableDomain.includes(brand) && !registrableDomain.startsWith(brand + '.') && registrableDomain !== brand + '.' + hostname.split('.').pop()) {
      score += 30;
      indicators.push({ type: 'domain_spoofing', severity: 'high', description: `Domain contains "${brand}" as a substring — possible typosquatting or domain spoofing.` });
      break;
    }
  }

  // ─── Homograph / lookalike attack ─────────────────────────────────────────
  for (const [fake, real] of Object.entries(HOMOGRAPH_MAP)) {
    if (hostname.includes(fake)) {
      score += 45;
      indicators.push({ type: 'homograph_attack', severity: 'critical', description: `Domain "${hostname}" is a visual lookalike for "${real}" — homograph phishing attack.` });
      break;
    }
  }

  // ─── Typosquatting (simple Levenshtein heuristic) ─────────────────────────
  for (const brand of ['google', 'paypal', 'amazon', 'microsoft', 'facebook', 'apple']) {
    if (hostname.includes(brand)) break; // exact match is fine
    const domBase = registrableDomain.split('.')[0];
    if (levenshtein(domBase, brand) === 1 && domBase.length > 4) {
      score += 35;
      indicators.push({ type: 'typosquatting', severity: 'high', description: `Domain "${domBase}" differs from known brand "${brand}" by a single character — likely typosquatting.` });
      break;
    }
  }

  // ─── Suspicious keywords in URL ───────────────────────────────────────────
  const matchedKeywords = SUSPICIOUS_KEYWORDS.filter(k => fullUrl.includes(k));
  if (matchedKeywords.length > 0) {
    score += Math.min(matchedKeywords.length * 10, 30);
    indicators.push({ type: 'suspicious_keywords', severity: 'medium', description: `Suspicious keywords detected: ${matchedKeywords.slice(0, 3).join(', ')}. These phrases are common in social-engineering lures.` });
  }

  // ─── Lookalike domain (unicode homoglyphs in label) ───────────────────────
  if (/xn--/.test(hostname)) {
    score += 30;
    indicators.push({ type: 'lookalike_domain', severity: 'high', description: 'Punycode (internationalized) domain detected — can be used to render Unicode lookalikes of trusted brands.' });
  }

  return buildResult(rawUrl, indicators, Math.min(score, 100));
}

function buildResult(url: string, indicators: ThreatIndicator[], score: number) {
  let threatLevel: ThreatLevel;
  if (score === 0) threatLevel = 'safe';
  else if (score < 25) threatLevel = 'safe';
  else if (score < 55) threatLevel = 'suspicious';
  else threatLevel = 'phishing';

  const heuristicFlags = indicators.map(i => i.description.split(' — ')[0]);

  return {
    url,
    threatLevel,
    confidenceScore: score,
    indicators,
    heuristicFlags,
    tlsValid: url.startsWith('https://'),
    reportedBy: undefined,
    redirectChain: []
  };
}

// Simple Levenshtein distance (max 2 edits for perf)
function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 2) return 99;
  const dp: number[][] = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => i === 0 ? j : j === 0 ? i : 0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}
