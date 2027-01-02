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
  let score = 0;
  function flag(points:number, finding:ThreatIndicator){
    score += points;
    const weighted = {...finding,points};
    indicators.push(weighted);
  }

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
    flag(15, { type: 'http_only', severity: 'medium', description: 'The supplied address starts with http:// instead of https://.' });
  }

  // ─── IP address in URL ────────────────────────────────────────────────────
  const ipPattern = /^(\d{1,3}\.){3}\d{1,3}$/;
  if (ipPattern.test(hostname)) {
    flag(30, { type: 'ip_in_url', severity: 'high', description: 'URL uses a raw IP address instead of a domain — common in phishing kits.' });
  }

  // ─── Data URI ─────────────────────────────────────────────────────────────
  if (rawUrl.toLowerCase().startsWith('data:')) {
    flag(40, { type: 'data_uri', severity: 'critical', description: 'Data URI can embed entire phishing pages invisible to URL filters.' });
  }

  // ─── URL shorteners ───────────────────────────────────────────────────────
  if (URL_SHORTENERS.some(s => hostname === s || hostname.endsWith('.' + s))) {
    flag(20, { type: 'url_shortener', severity: 'medium', description: 'The hostname matches a known link shortening service.' });
  }

  // ─── Suspicious TLD ───────────────────────────────────────────────────────
  const tld = '.' + hostname.split('.').pop();
  if (SUSPICIOUS_TLDS.includes(tld)) {
    flag(20, { type: 'suspicious_tld', severity: 'medium', description: `Top-level domain "${tld}" is a free or high-abuse TLD frequently used in phishing campaigns.` });
  }

  // ─── Excessive subdomains ─────────────────────────────────────────────────
  const subCount = hostname.split('.').length - 2;
  if (subCount >= 3) {
    flag(15, { type: 'excessive_subdomains', severity: 'medium', description: `${subCount} subdomain levels detected — attackers use deep subdomains to hide the true domain.` });
  }

  // ─── Brand impersonation in subdomain / path ──────────────────────────────
  const registrableDomain = hostname.split('.').slice(-2).join('.');
  const subdomainPart = hostname.replace(registrableDomain, '');
  for (const brand of BRAND_PATTERNS) {
    if (subdomainPart.includes(brand) || path.includes(brand)) {
      flag(35, { type: 'brand_impersonation', severity: 'high', description: `The text "${brand}" appears in the ${subdomainPart.includes(brand) ? "hostname prefix" : "path"}. Check who actually owns the address.` });
      break;
    }
  }

  // ─── Domain spoofing (brand in domain but with extra noise) ──────────────
  for (const brand of BRAND_PATTERNS) {
    if (registrableDomain.includes(brand) && !registrableDomain.startsWith(brand + '.') && registrableDomain !== brand + '.' + hostname.split('.').pop()) {
      flag(30, { type: 'domain_spoofing', severity: 'high', description: `Domain contains "${brand}" as a substring — possible typosquatting or domain spoofing.` });
      break;
    }
  }

  // ─── Homograph / lookalike attack ─────────────────────────────────────────
  for (const [fake, real] of Object.entries(HOMOGRAPH_MAP)) {
    if (hostname.includes(fake)) {
      flag(45, { type: 'homograph_attack', severity: 'critical', description: `Domain "${hostname}" is a visual lookalike for "${real}" — homograph phishing attack.` });
      break;
    }
  }

  // ─── Typosquatting (simple Levenshtein heuristic) ─────────────────────────
  for (const brand of ['google', 'paypal', 'amazon', 'microsoft', 'facebook', 'apple']) {
    if (hostname.includes(brand)) break; // exact match is fine
    const domBase = registrableDomain.split('.')[0];
    if (levenshtein(domBase, brand) === 1 && domBase.length > 4) {
      flag(35, { type: 'typosquatting', severity: 'high', description: `The label "${domBase}" differs from "${brand}" by one character.` });
      break;
    }
  }

  // ─── Suspicious keywords in URL ───────────────────────────────────────────
  const matchedKeywords = SUSPICIOUS_KEYWORDS.filter(k => fullUrl.includes(k));
  if (matchedKeywords.length > 0) {
    flag(Math.min(matchedKeywords.length * 10, 30), { type: 'suspicious_keywords', severity: 'medium', description: `Suspicious keywords detected: ${matchedKeywords.slice(0, 3).join(', ')}. These phrases are common in social-engineering lures.` });
  }

  // ─── Lookalike domain (unicode homoglyphs in label) ───────────────────────
  if (/xn--/.test(hostname)) {
    flag(30, { type: 'lookalike_domain', severity: 'high', description: 'Punycode (internationalized) domain detected — can be used to render Unicode lookalikes of trusted brands.' });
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
