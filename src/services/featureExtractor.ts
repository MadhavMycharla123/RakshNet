// src/services/featureExtractor.ts
// Extracts 20+ lexical & heuristic features from a URL for ML input

import { URLFeatures } from '../types';

const BRAND_PATTERNS = [
  'paypal','apple','google','microsoft','amazon','netflix','facebook',
  'instagram','twitter','linkedin','bank','chase','wellsfargo','citibank',
  'hsbc','barclays','ebay','dropbox','outlook','office365','icloud',
  'steam','coinbase','binance','crypto','irs','gov','fedex','dhl','ups'
];

const SUSPICIOUS_TLDS = [
  '.tk','.ml','.ga','.cf','.gq','.pw','.top','.xyz','.work','.click',
  '.link','.online','.site','.website','.space','.fun','.rest','.uno'
];

const URL_SHORTENERS = [
  'bit.ly','tinyurl.com','goo.gl','t.co','ow.ly','buff.ly','rebrand.ly',
  'cutt.ly','tiny.cc','is.gd','v.gd','rb.gy','urlzs.com','clck.ru'
];

const SUSPICIOUS_KEYWORDS = [
  'verify','update-account','confirm','login-security','suspended',
  'unusual-activity','account-locked','prize','winner','urgent',
  'limited-time','act-now','click-here','free-iphone','congratulations',
  'invoice-','password-reset','signin','secure-login'
];

const HOMOGRAPH_MAP: Record<string,string> = {
  'rnicrosoft':'microsoft','g00gle':'google','g0ogle':'google',
  'paypa1':'paypal','paypai':'paypal','arnazon':'amazon',
  'netf1ix':'netflix','facebo0k':'facebook','lnstagram':'instagram',
};

function levenshtein(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 99;
  const dp: number[][] = Array.from({ length: a.length + 1 },
    (_, i) => Array.from({ length: b.length + 1 }, (_, j) => i === 0 ? j : j === 0 ? i : 0));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = a[i-1] === b[j-1] ? dp[i-1][j-1] : 1 + Math.min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1]);
  return dp[a.length][b.length];
}

export function extractFeatures(rawUrl: string): URLFeatures {
  let url = rawUrl.trim();
  if (!url.startsWith('http://') && !url.startsWith('https://')) url = 'https://' + url;

  let urlObj: URL | null = null;
  try { urlObj = new URL(url); } catch {}

  const hostname  = urlObj?.hostname.toLowerCase() ?? '';
  const path      = urlObj?.pathname.toLowerCase() ?? '';
  const fullUrl   = url.toLowerCase();
  const protocol  = urlObj?.protocol ?? '';

  const tld = '.' + hostname.split('.').pop();
  const registrableDomain = hostname.split('.').slice(-2).join('.');
  const subdomainPart = hostname.replace(registrableDomain, '');
  const domBase = registrableDomain.split('.')[0];

  // Typosquatting score
  let typosquattingScore = 0;
  for (const brand of ['google','paypal','amazon','microsoft','facebook','apple']) {
    if (!hostname.includes(brand) && levenshtein(domBase, brand) === 1 && domBase.length > 4) {
      typosquattingScore = 0.9;
      break;
    }
  }

  return {
    urlLength:              url.length,
    domainLength:           hostname.length,
    pathLength:             path.length,
    numDots:                (hostname.match(/\./g) || []).length,
    numHyphens:             (url.match(/-/g) || []).length,
    numUnderscores:         (url.match(/_/g) || []).length,
    numSlashes:             (path.match(/\//g) || []).length,
    numDigitsInDomain:      (hostname.match(/\d/g) || []).length,
    numSpecialChars:        (url.match(/[@!#$%^&*()+=[\]{}|\\<>?]/g) || []).length,
    hasAtSymbol:            url.includes('@'),
    hasDoubleSlash:         path.includes('//'),
    hasDash:                hostname.includes('-'),
    hasHttps:               protocol === 'https:',
    hasIPAddress:           /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname),

    subdirectoryLevel:      (path.match(/\//g) || []).length,
    subdomainLevel:         Math.max(hostname.split('.').length - 2, 0),
    domainAgeScore:         0,   // would be fetched from WHOIS API in production
    suspiciousTLD:          SUSPICIOUS_TLDS.includes(tld),
    isURLShortener:         URL_SHORTENERS.some(s => hostname.includes(s)),

    brandInSubdomain:       BRAND_PATTERNS.some(b => subdomainPart.includes(b)),
    brandInPath:            BRAND_PATTERNS.some(b => path.includes(b)),
    homographDetected:      Object.keys(HOMOGRAPH_MAP).some(k => hostname.includes(k)),
    suspiciousKeywordCount: SUSPICIOUS_KEYWORDS.filter(k => fullUrl.includes(k)).length,
    typosquattingScore,
    punycode:               /xn--/.test(hostname),
    dataURI:                rawUrl.toLowerCase().startsWith('data:'),
  };
}
