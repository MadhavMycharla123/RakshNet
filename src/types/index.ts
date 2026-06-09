// src/types/index.ts — RakshNet Upgraded Types

export type UserRole = 'user' | 'analyst' | 'admin';
export type ThreatLevel = 'safe' | 'suspicious' | 'phishing' | 'unknown';

export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  createdAt: Date;
  scansCount: number;
  threatsFound: number;
}

// ─── Feature Extraction (20+ features for ML) ───────────────────────────────
export interface URLFeatures {
  // Lexical features
  urlLength: number;
  domainLength: number;
  pathLength: number;
  numDots: number;
  numHyphens: number;
  numUnderscores: number;
  numSlashes: number;
  numDigitsInDomain: number;
  numSpecialChars: number;
  hasAtSymbol: boolean;
  hasDoubleSlash: boolean;
  hasDash: boolean;
  hasHttps: boolean;
  hasIPAddress: boolean;

  // Domain features
  subdirectoryLevel: number;
  subdomainLevel: number;
  domainAgeScore: number;       // 0 = unknown, 1 = old, -1 = new
  suspiciousTLD: boolean;
  isURLShortener: boolean;

  // Content / heuristic features
  brandInSubdomain: boolean;
  brandInPath: boolean;
  homographDetected: boolean;
  suspiciousKeywordCount: number;
  typosquattingScore: number;   // 0–1
  punycode: boolean;
  dataURI: boolean;
}

// ─── ML Algorithm Result ────────────────────────────────────────────────────
export type AlgorithmName =
  | 'Naive Bayes'
  | 'Decision Tree'
  | 'Random Forest'
  | 'Support Vector Machine'
  | 'XGBoost';

export interface AlgorithmResult {
  name: AlgorithmName;
  prediction: ThreatLevel;
  confidence: number;   // 0–100
  processingMs: number;
  accuracy: number;     // model accuracy on test set (static)
  precision: number;
  recall: number;
  f1Score: number;
}

// ─── Ensemble Result ─────────────────────────────────────────────────────────
export interface EnsembleResult {
  finalPrediction: ThreatLevel;
  ensembleConfidence: number;
  algorithmResults: AlgorithmResult[];
  votingBreakdown: { phishing: number; suspicious: number; safe: number; unknown: number };
  topFeatures: { feature: string; importance: number }[];
}

// ─── URL Scan (extended) ─────────────────────────────────────────────────────
export interface URLScan {
  id: string;
  url: string;
  userId: string;
  userEmail: string;
  threatLevel: ThreatLevel;
  confidenceScore: number;
  indicators: ThreatIndicator[];
  aiAnalysis: string;
  heuristicFlags: string[];
  features?: URLFeatures;
  ensembleResult?: EnsembleResult;
  domainAge?: string;
  ipAddress?: string;
  redirectChain?: string[];
  httpStatus?: number;
  tlsValid?: boolean;
  timestamp: Date;
  reportedBy?: string;
  isBulk: boolean;
}

export interface ThreatIndicator {
  type: 'domain_spoofing' | 'suspicious_tld' | 'ip_in_url' | 'excessive_subdomains'
      | 'url_shortener' | 'homograph_attack' | 'brand_impersonation' | 'malformed_url'
      | 'http_only' | 'recently_registered' | 'data_uri' | 'suspicious_keywords'
      | 'lookalike_domain' | 'typosquatting';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
}

export interface ReportedURL {
  id: string;
  url: string;
  reportedBy: string;
  reporterEmail: string;
  category: 'phishing' | 'malware' | 'scam' | 'spam' | 'other';
  description: string;
  status: 'pending' | 'verified' | 'dismissed';
  timestamp: Date;
  verifiedBy?: string;
}

export interface ScanStats {
  totalScans: number;
  phishingDetected: number;
  suspicious: number;
  safePassed: number;
  topThreats: { type: string; count: number }[];
  dailyScans: { date: string; count: number; threats: number }[];
}

export interface BulkScanJob {
  id: string;
  userId: string;
  urls: string[];
  status: 'queued' | 'processing' | 'completed' | 'failed';
  results: Partial<URLScan>[];
  createdAt: Date;
  completedAt?: Date;
}

// ─── Algorithm comparison (static model metrics) ─────────────────────────────
export interface ModelMetrics {
  name: AlgorithmName;
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  auc: number;
  trainTime: string;
  color: string;
}
