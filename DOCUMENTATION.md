# PhishGuard — Phishing & Bad URL Detection System
## Complete Project Documentation

---

## 1. Project Abstract

PhishGuard is a full-stack, AI-powered web application designed to detect phishing URLs, malicious links, and social-engineering lures in real time. Built with React 18, TypeScript, Firebase, and Vertex AI Gemini, the platform allows users to paste any URL and receive an instant threat assessment with a risk score (0–100), categorized threat indicators, and a plain-language AI-generated explanation of why the URL is dangerous. The system implements a multi-layer detection pipeline: a client-side heuristic engine flags structural anomalies (homograph attacks, typosquatting, suspicious TLDs, brand impersonation, IP-in-URL), while a Firebase Cloud Function queries Vertex AI Gemini for a deep contextual analysis. Three user roles—User, Analyst, and Admin—enforce RBAC-based access to features. Analysts review community-reported URLs and generate AI threat intelligence summaries; Admins manage users and view system-wide statistics. The application is deployed on Firebase Hosting with strict Firestore security rules and HTTP security headers.

---

## 2. Problem Statement

Phishing attacks are the leading cause of data breaches globally, responsible for over 36% of all breaches (Verizon DBIR 2023). Attackers craft URLs that visually resemble legitimate sites—using lookalike characters (paypa1.com), subdomain abuse (paypal.secure-login.tk), free TLDs (.xyz, .tk), and URL shorteners—to steal credentials, spread malware, and commit financial fraud.

**Key gaps in existing solutions:**
- Average users cannot visually distinguish phishing URLs from legitimate ones.
- Enterprise tools (Cisco Umbrella, Zscaler) are expensive and inaccessible to individuals or small organizations.
- Browser warnings only catch known-bad URLs from threat feed databases; zero-day phishing pages evade them for hours.
- There is no free, open platform where users can scan URLs, get explained results, and collectively build a threat database.

PhishGuard addresses these gaps by combining structural heuristics (instant, zero-latency, no external API) with AI-powered contextual analysis to explain threats in plain English, accessible to non-technical users.

---

## 3. Proposed Solution

PhishGuard provides a three-layer URL threat detection pipeline accessible via a modern web interface:

**Layer 1 — Client-Side Heuristic Engine (`urlAnalyzer.ts`)**
Runs entirely in the browser with zero latency. Checks 14 threat indicators: homograph/lookalike attacks, typosquatting (Levenshtein distance), brand impersonation in subdomain/path, suspicious TLDs, IP-in-URL, URL shorteners, excessive subdomain depth, Punycode encoding, HTTP-only protocol, suspicious keywords, malformed URL structure, domain spoofing, and data URI schemes. Produces a 0–100 risk score.

**Layer 2 — AI Contextual Analysis (Vertex AI Gemini via Cloud Functions)**
Sends the URL, risk score, and detected indicators to a Firebase Cloud Function that calls Vertex AI Gemini Flash. Gemini explains the attack vector in plain language, identifies the likely fraud technique, and gives a clear user recommendation. This layer adds explainability and handles novel/context-dependent threats.

**Layer 3 — Community Intelligence (Firestore + Analyst Review)**
Users can submit reports of phishing URLs they encounter. Analysts review and verify these reports; verified threats enrich the community database. Admins view system-wide threat trends and generate AI intelligence summaries.

---

## 4. System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENT (Browser)                         │
│  React 18 + TypeScript + Tailwind CSS + React Router            │
│                                                                 │
│  ┌──────────────┐  ┌───────────────┐  ┌──────────────────────┐ │
│  │  Login Page  │  │  Scan Page    │  │  Dashboard / History │ │
│  │  (Firebase   │  │  (Heuristic   │  │  (Recharts, Stats)   │ │
│  │   Auth)      │  │   Engine +    │  │                      │ │
│  └──────────────┘  │   AI Result)  │  └──────────────────────┘ │
│                    └───────────────┘                           │
└───────────────────────────┬─────────────────────────────────────┘
                            │ HTTPS / Firebase SDK
┌───────────────────────────▼─────────────────────────────────────┐
│                     FIREBASE PLATFORM                           │
│                                                                 │
│  ┌───────────────┐  ┌──────────────┐  ┌──────────────────────┐ │
│  │  Firebase     │  │  Firestore   │  │  Firebase Hosting    │ │
│  │  Auth         │  │  (NoSQL DB)  │  │  (Static React build)│ │
│  │  Google +     │  │  /users      │  │                      │ │
│  │  Email/Pass   │  │  /scans      │  │  Security headers    │ │
│  └───────────────┘  │  /reports    │  │  SPA rewrites        │ │
│                     └──────┬───────┘  └──────────────────────┘ │
│                            │                                   │
│  ┌─────────────────────────▼───────────────────────────────┐   │
│  │             Firebase Cloud Functions (Node 18)          │   │
│  │                                                         │   │
│  │   analyzeURLWithAI()       getBatchThreatSummary()      │   │
│  │   (callable HTTPS fn)      (callable HTTPS fn)          │   │
│  └────────────────────────────┬────────────────────────────┘   │
└───────────────────────────────┼─────────────────────────────────┘
                                │ Vertex AI SDK
┌───────────────────────────────▼─────────────────────────────────┐
│                    GOOGLE CLOUD (Vertex AI)                     │
│                                                                 │
│            Gemini 1.5 Flash — generative text model             │
│            Project: same GCP project as Firebase                │
└─────────────────────────────────────────────────────────────────┘
```

**Data Flow for a URL Scan:**
1. User pastes URL → `ScanPage.tsx`
2. `urlAnalyzer.ts` runs heuristics client-side → risk score + indicators
3. `saveScan()` writes result to Firestore `/scans`
4. `getAIAnalysis()` calls Cloud Function `analyzeURLWithAI`
5. Cloud Function calls Vertex AI Gemini with URL + indicators as prompt
6. Gemini returns plain-language analysis → stored in scan doc
7. UI renders threat badge, score ring, indicator cards, AI explanation
8. User stats updated via Firestore `increment()`

---

## 5. Tech Stack Used

| Technology | Purpose | Why Chosen |
|---|---|---|
| **React 18** | UI framework | Component model, hooks, ecosystem; concurrent rendering for smooth UI |
| **TypeScript** | Type safety | Catches bugs at compile time; self-documenting interfaces for scan data |
| **Tailwind CSS** | Styling | Utility-first = rapid development; no runtime overhead; purges unused CSS |
| **React Router v6** | Client routing | Declarative, nested routes; easy protected route wrapping |
| **Firebase Auth** | Authentication | Zero backend: Google OAuth + email/password in 10 lines; handles tokens, sessions, refresh |
| **Firestore** | Database | NoSQL document model fits URL scan records well; real-time capability; scales to millions of docs without ops overhead |
| **Firebase Functions** | Server logic | Only place to safely call Vertex AI (API key never exposed to browser); auto-scales, pay-per-call |
| **Firebase Hosting** | Deployment | CDN-backed, HTTPS by default, SPAs supported, integrates with CI/CD via `firebase deploy` |
| **Vertex AI Gemini Flash** | AI analysis | Google's production LLM; same GCP project = no extra auth; Flash model is fast (< 2s) and cost-efficient |
| **Recharts** | Charts | React-native charting library; simple API; responsive containers |
| **@google-cloud/vertexai** | Vertex SDK | Official Node.js SDK; handles auth via Application Default Credentials inside Cloud Functions |

---

## 6. Database Design

### Collection: `/users/{uid}`
| Field | Type | Description |
|---|---|---|
| `uid` | string | Firebase Auth UID (document ID) |
| `email` | string | User's email address |
| `displayName` | string | Full name |
| `photoURL` | string? | Google profile photo URL |
| `role` | 'user' \| 'analyst' \| 'admin' | RBAC role — only admins can change this |
| `createdAt` | Timestamp | Account creation time |
| `scansCount` | number | Denormalized counter (incremented on each scan) |
| `threatsFound` | number | Count of phishing/suspicious scans |

### Collection: `/scans/{scanId}`
| Field | Type | Description |
|---|---|---|
| `id` | string | Auto-generated document ID |
| `url` | string | The submitted URL (raw, as entered) |
| `userId` | string | UID of the submitting user |
| `userEmail` | string | Email (for analyst view without joining users) |
| `threatLevel` | 'safe' \| 'suspicious' \| 'phishing' | Overall verdict |
| `confidenceScore` | number | 0–100 risk score from heuristic engine |
| `indicators` | array | List of `{type, severity, description}` objects |
| `aiAnalysis` | string | Gemini-generated plain-language explanation |
| `heuristicFlags` | string[] | Short flag labels for quick display |
| `tlsValid` | boolean | Whether the URL uses HTTPS |
| `isBulk` | boolean | Whether scan was part of a bulk job |
| `timestamp` | Timestamp | Server-side write time |

### Collection: `/reports/{reportId}`
| Field | Type | Description |
|---|---|---|
| `url` | string | Reported URL |
| `reportedBy` | string | Reporter UID |
| `reporterEmail` | string | Reporter email |
| `category` | 'phishing' \| 'malware' \| 'scam' \| 'spam' \| 'other' | Threat category |
| `description` | string | Human description of the threat |
| `status` | 'pending' \| 'verified' \| 'dismissed' | Analyst review status |
| `verifiedBy` | string? | Analyst email who verified |
| `timestamp` | Timestamp | Submission time |

**Design decisions:**
- No joins in Firestore — denormalize `userEmail` in scans so analysts can see reporter without a second read.
- `scansCount`/`threatsFound` on user doc use `increment()` atomically — no race conditions.
- Scans are immutable by design (no `update` rule) — preserves audit trail.

---

## 7. Module Description

### 7.1 Authentication Module (`AuthContext.tsx`)
Wraps Firebase Auth in a React context. `onAuthStateChanged` listener creates/fetches the Firestore user document on first login, setting a default role of `'user'`. The `ProtectedRoute` component checks auth state + role hierarchy before rendering any protected page. Supports Google popup sign-in and email/password with `updateProfile` for display names.

### 7.2 URL Heuristic Engine (`urlAnalyzer.ts`)
Runs 100% client-side. Parses the URL with the browser's native `URL()` constructor. Checks 14 indicator types in sequence, accumulating a risk score. Key algorithms:
- **Brand impersonation**: checks if a known brand name (from a 30-entry list) appears in the subdomain or path but NOT in the registrable domain — the canonical sign of subdomain phishing.
- **Typosquatting**: computes Levenshtein edit distance between the domain base and top brand names; a distance of 1 with length > 4 is flagged.
- **Homograph detection**: pattern-matches known character-swap strings (e.g., `paypa1`, `g00gle`) against the hostname.
- **Score accumulation**: each indicator adds a severity-weighted score; the final capped score (0–100) maps to `safe` (<25), `suspicious` (25–54), `phishing` (≥55).

### 7.3 Scan Service (`scanService.ts`)
CRUD layer over Firestore. `saveScan()` calls the heuristic engine, writes to `/scans`, and atomically increments user counters. `getStats()` aggregates scan documents into dashboard metrics including a 7-day daily time series and top threat type ranking.

### 7.4 AI Service (`aiService.ts`)
Calls `analyzeURLWithAI` Cloud Function via Firebase SDK `httpsCallable`. Includes a deterministic fallback (`generateFallbackAnalysis`) that produces a useful analysis if the Cloud Function is unavailable (e.g., not yet deployed, quota exceeded). This ensures the app is fully functional without Cloud Functions deployed.

### 7.5 Scan Page (`ScanPage.tsx`)
Core user-facing feature. Supports single-URL and bulk-URL (up to 20 URLs) scanning modes. Renders a `ScoreRing` SVG component, `ThreatBadge`, `IndicatorCard` list, and AI analysis text. Example URLs let users test the system immediately. Bulk scan iterates URLs sequentially with live progressive results.

### 7.6 Analyst Dashboard (`AnalystPage.tsx`)
Role-gated (`analyst` or `admin`). Lists community reports with pending/verify/dismiss workflow. Shows all recent system scans in a data table. The "Generate AI Summary" button calls `getBatchThreatSummary()` Cloud Function with aggregate stats, returning an executive threat intelligence briefing.

### 7.7 Admin Panel (`AdminPage.tsx`)
Role-gated (`admin`). Reads the entire `users` collection. Provides a role selector per user (updates Firestore via `updateDoc`). Shows a Recharts Pie chart of threat distribution and role breakdown.

---

## 8. AI Feature Explanation

### Architecture
The AI feature uses **Vertex AI Gemini 1.5 Flash** via two Firebase Cloud Functions:

1. **`analyzeURLWithAI`** — triggered on each URL scan
2. **`getBatchThreatSummary`** — triggered by analyst to generate intelligence reports

### Why Cloud Functions (not direct browser calls)?
Vertex AI requires Google Cloud credentials. Exposing API keys in a browser bundle is a critical security vulnerability. Cloud Functions run in Google's managed infrastructure with **Application Default Credentials (ADC)** — the function automatically inherits the service account permissions of the Firebase project. No API key is needed in the code.

### Prompt Engineering
The URL analysis prompt is carefully structured to:
- Provide the raw URL, risk score, and heuristic indicator descriptions as context
- Request a specific output structure (verdict, attack vector, red flags, recommendation)
- Constrain length (< 250 words) and reading level (plain language, non-technical)
- Avoid markdown headers (plain text output renders better in the app)

Example prompt structure:
```
You are a cybersecurity expert...
URL: https://paypa1-secure.tk/verify
Risk Score: 85/100
Indicators:
- [CRITICAL] homograph_attack: Domain is a visual lookalike for "paypal"
- [HIGH] suspicious_tld: .tk is a high-abuse free TLD
...
Provide: verdict | attack vector | red flags | recommendation
```

### Gemini Flash vs Pro
Flash was chosen for:
- **Speed**: < 2 second latency vs ~10s for Pro
- **Cost**: ~10x cheaper at scale
- **Sufficiency**: URL threat analysis is a focused, bounded task — it doesn't require Pro's extended reasoning

### Fallback Strategy
If Vertex AI is unreachable (quota, cold start, function not deployed), `aiService.ts` generates a deterministic fallback analysis from the heuristic indicators. The app never shows an error where AI analysis should appear — graceful degradation.

---

## 9. Security Implementation

### Firestore Security Rules
Three-tier RBAC enforced at the database level — not just the frontend:

| Rule | Logic |
|---|---|
| Users read own doc | `request.auth.uid == userId` |
| Users cannot change own role | `diff().affectedKeys()` excludes 'role' |
| Scans immutable | `allow update: if false` |
| Scan creation | Must include own UID + URL size < 2048 bytes |
| Reports update | Only `status` and `verifiedBy` fields can change; only analysts/admins |
| Admin-only deletes | `hasRole('admin')` checks Firestore user doc directly |

**Why check role in Firestore rules and not just the UI?**
Frontend role checks can be bypassed by any user with DevTools or a modified API call. Firestore rules run server-side and cannot be circumvented. The `getUserData()` helper in rules does a server-side read of the user's role for every write operation.

### Authentication Security
- Firebase Auth handles token issuance, refresh, and revocation.
- JWT tokens expire in 1 hour and are automatically refreshed by the SDK.
- Google OAuth uses popup flow — no redirect token leakage.
- Passwords hashed by Firebase Auth (bcrypt) — never stored in Firestore.

### HTTP Security Headers (firebase.json)
```
X-Frame-Options: DENY               — prevents clickjacking
X-Content-Type-Options: nosniff     — prevents MIME-sniffing attacks
Referrer-Policy: strict-origin      — limits referrer leakage
Content-Security-Policy             — restricts script/connect sources
```

### Input Validation
- URL field has a 2048-byte length limit enforced in Firestore rules
- Report description requires > 10 characters (Firestore rule)
- Bulk scan capped at 20 URLs (client + could be enforced in Cloud Function)
- `URL()` constructor parsing catches malformed URLs before analysis

---

## 10. Deployment Architecture

```
Developer machine
    │
    ├── npm run build          → /build (optimized React bundle)
    ├── firebase deploy        → uploads to Firebase Hosting CDN
    │                            deploys Firestore rules + indexes
    │                            deploys Cloud Functions to us-central1
    │
Firebase Hosting (CDN)
    ├── Global edge network    → serves /build with gzip + cache headers
    ├── SPA rewrite rule       → all paths → /index.html (React Router)
    └── Custom domain support  → Firebase SSL cert auto-provisioned

Cloud Functions (us-central1)
    ├── analyzeURLWithAI       → callable HTTPS, Node 18, 256MB, 60s timeout
    ├── getBatchThreatSummary  → callable HTTPS, Node 18, 256MB, 60s timeout
    └── ADC credentials        → inherits Firebase project service account

Firestore
    ├── Multi-region           → nam5 (us-central) recommended
    ├── Rules deployed         → firestore.rules
    └── Indexes deployed       → firestore.indexes.json
```

**Deployment commands:**
```bash
# Install dependencies
npm install
cd functions && npm install && npm run build && cd ..

# Build React app
npm run build

# Deploy everything
firebase deploy

# Or step by step:
firebase deploy --only hosting
firebase deploy --only firestore:rules
firebase deploy --only functions
```

**Firebase Emulator for local development:**
```bash
firebase emulators:start
# Auth:      http://localhost:9099
# Firestore: http://localhost:8080
# Functions: http://localhost:5001
# Hosting:   http://localhost:5000
# Emulator UI: http://localhost:4000
```

---

## 11. Future Enhancements

1. **Live URL Fetching via Cloud Function**: Currently analysis is URL-string only. A headless browser (Puppeteer in Cloud Functions) could fetch the page, check TLS certificate details, detect redirects, scan page content for credential-harvesting forms, and capture screenshots for analyst review.

2. **VirusTotal / URLScan.io API Integration**: Cross-reference scanned URLs against VirusTotal's 70+ antivirus engines via their free API. Integrate as an additional signal layer for higher confidence verdicts, especially for newly registered domains.

3. **Browser Extension**: A Chrome/Firefox extension that intercepts every link click, calls the PhishGuard API in the background, and shows a non-intrusive badge (green/yellow/red) before the user lands on the page. This is the highest-impact distribution channel.

4. **Threat Feed Export**: Allow verified community reports to be exported as an open threat intelligence feed (STIX/TAXII format or simple JSON API). Other organizations could consume this feed to block URLs in their own security infrastructure.

5. **ML Model Training Pipeline**: Use the accumulated Firestore scan corpus (URL + heuristic features + analyst verification labels) to train a custom binary classification model (logistic regression or gradient boosting). Deploy via Vertex AI Model Registry for a learned model that improves over time as more data is collected — moving beyond hand-crafted heuristics.

---

## 12. Viva Q&A — 25 Common Evaluator Questions

---

**Q1. What is the core technical contribution of your project?**

PhishGuard's core contribution is a **two-layer threat detection pipeline**. Layer 1 is a client-side heuristic engine written in TypeScript that analyzes 14 structural URL indicators — homograph attacks, typosquatting, brand impersonation, suspicious TLDs, IP-in-URL, and more — without any external API call, giving instant zero-latency results. Layer 2 is an AI contextual analysis layer using Vertex AI Gemini, triggered via Firebase Cloud Functions, that explains the threat in plain language for non-technical users. Most existing URL checkers are black-box (VirusTotal returns a score but no explanation). PhishGuard adds **explainability** — users understand *why* a URL is dangerous, making it educational and actionable.

---

**Q2. Why did you choose Firebase over a traditional backend (Node.js + PostgreSQL)?**

Firebase was chosen for four reasons specific to this project's scale and timeline:

1. **No server management**: Firebase is serverless — no EC2 instance to provision, no NGINX to configure, no SSL cert to renew. This lets a student team focus on application logic.
2. **Built-in Auth**: Firebase Authentication supports Google OAuth and email/password with token management, refresh, and session handling — replacing weeks of custom auth development.
3. **Firestore real-time**: Firestore's `onSnapshot` can push live threat updates to analysts without polling.
4. **Integrated deployment**: Hosting + Functions + Firestore rules all deploy with one command (`firebase deploy`).

The trade-off is vendor lock-in and less control over the database. For a production enterprise system, a microservices architecture with PostgreSQL and Redis would be more appropriate. Firebase is ideal for MVPs and academic projects.

---

**Q3. Explain how your heuristic engine calculates the risk score.**

The engine (`urlAnalyzer.ts`) parses the URL using the browser's native `URL()` constructor. It then runs 14 checks sequentially, each adding a weighted amount to a cumulative score:

- `http_only` (no TLS): +15 points
- `ip_in_url` (raw IP address): +30 points
- `url_shortener` (bit.ly, tinyurl): +20 points
- `suspicious_tld` (.tk, .ml, .xyz): +20 points
- `excessive_subdomains` (3+ levels): +15 points
- `brand_impersonation` (brand in subdomain/path): +35 points
- `domain_spoofing` (brand as substring of domain): +30 points
- `homograph_attack` (character swaps like paypa1): +45 points
- `typosquatting` (Levenshtein distance = 1): +35 points
- `suspicious_keywords` (verify, account-locked, etc.): up to +30 points
- `lookalike_domain` (Punycode xn-- encoding): +30 points
- `data_uri` scheme: +40 points
- `malformed_url` (cannot be parsed): +95 points

The score is capped at 100. Thresholds: 0–24 = **safe**, 25–54 = **suspicious**, 55+ = **phishing**. The severity levels assigned to indicators (low/medium/high/critical) are displayed to users and feed into the Gemini prompt.

---

**Q4. What is a homograph attack and how do you detect it?**

A homograph attack (also called a lookalike attack) replaces letters in a legitimate domain with visually similar characters. For example, `paypa1.com` uses the digit `1` instead of `l`, or `rnicrosoft.com` uses `rn` (r + n) which looks like `m` at small font sizes.

Detection in PhishGuard uses a **predefined string pattern dictionary** (`HOMOGRAPH_MAP` in `urlAnalyzer.ts`). The hostname is matched against 10+ known character-swap patterns. For Unicode-level homoglyphs (e.g., Cyrillic `а` vs. Latin `a`), the engine checks for Punycode encoding (`xn--` prefix) in the hostname, which indicates internationalized domain names that may be visual lookalikes. This triggers the `lookalike_domain` indicator.

A future enhancement would use a Unicode normalization library to detect character-level homoglyphs across all scripts.

---

**Q5. What is typosquatting and how is it detected?**

Typosquatting registers domains that are one keystroke away from popular brands — `amazom.com`, `gogle.com`, `facebok.com`. Users make typos while typing and land on attacker-controlled pages.

Detection uses the **Levenshtein edit distance** algorithm (`levenshtein()` function in `urlAnalyzer.ts`). For each of the top 6 brands (Google, PayPal, Amazon, Microsoft, Facebook, Apple), the engine computes the edit distance between the submitted domain's base name and the brand name. If the distance is exactly 1 *and* the domain base is longer than 4 characters (to avoid false positives on short words), the `typosquatting` indicator is flagged.

The function is optimized to early-exit when `|len(a) - len(b)| > 2` since domains differing by 3+ characters can't have edit distance 1, saving computation.

---

**Q6. Why is the heuristic engine on the client side and not in a Cloud Function?**

**Speed**: Client-side execution is instantaneous — no network round-trip, no cold-start latency, no API quota. Users get a result the moment they click Scan.

**Privacy**: The URL is analyzed locally first before being sent anywhere. Some URLs may contain session tokens or sensitive parameters — running analysis locally avoids unnecessary exposure.

**Cost**: Cloud Function invocations cost money. Running heuristics client-side means the expensive Cloud Function call (Vertex AI) is only made once per scan, not for preprocessing.

**Offline functionality**: The heuristic analysis works without internet (except for Firestore writes and AI analysis).

The trade-off: client-side code is visible to attackers who could study the heuristic patterns to craft evasion. Server-side analysis is a harder target. For production, the heuristics should be replicated server-side as an additional validation layer.

---

**Q7. How does Firebase Auth work? Explain the token flow.**

1. User clicks "Sign in with Google" → `signInWithPopup(auth, googleProvider)` opens Google OAuth popup.
2. Google authenticates the user and returns an authorization code to Firebase Auth service.
3. Firebase Auth exchanges the code for an **ID token** (JWT) and a **refresh token**, stored in browser `localStorage`.
4. The Firebase SDK attaches the ID token as a Bearer header on every Firestore/Functions request automatically.
5. ID tokens expire in **1 hour**. The SDK automatically calls `TokenRefresh` using the refresh token without user interaction.
6. On logout (`signOut()`), tokens are revoked and cleared from storage.
7. `onAuthStateChanged` listener fires on every auth state change — the `AuthProvider` context uses this to update `currentUser` and fetch the Firestore user doc.

For Cloud Functions: `context.auth` in the function handler contains the verified UID and email extracted from the ID token. Firebase Functions SDK validates the token cryptographically — no manual JWT verification needed.

---

**Q8. Explain the Firestore security rules. Why not just handle authorization in the frontend?**

Frontend authorization (e.g., hiding an admin button) is **UI security, not real security**. Any user with browser DevTools can modify JavaScript, bypass React routing, and call Firestore directly via the Firebase SDK or REST API. Frontend checks are UX, not enforcement.

Firestore security rules run **server-side** in Google's infrastructure and cannot be bypassed. Key rules in PhishGuard:

- **Role check reads from Firestore**: `getUserData().role == 'admin'` performs a server-side document read to verify the caller's actual role in the database, not a value from the request.
- **Scans are immutable**: `allow update: if false` means no one can modify a scan record after creation — preserving the audit trail.
- **Role escalation prevention**: Users can update their own profile but not the `role` field — enforced by `diff().affectedKeys()` check.
- **Size limits**: URL submissions are capped at 2048 bytes in the rule to prevent abuse.

The rule design follows the principle of **least privilege** — each role has exactly the permissions it needs, no more.

---

**Q9. What are Firestore indexes and why did you create custom ones?**

Firestore requires a **composite index** for any query that filters on one field AND sorts by another. Without an index, Firestore throws an error.

PhishGuard creates two composite indexes:
1. `scans` — `userId ASC + timestamp DESC`: needed for `getUserScans()` which filters by user and orders by time.
2. `reports` — `status ASC + timestamp DESC`: needed for `getReports(statusFilter)` which filters pending/verified reports chronologically.

Single-field queries (e.g., just `orderBy('timestamp')`) use Firestore's automatic single-field indexes. Only multi-field queries need explicit composite indexes in `firestore.indexes.json`.

---

**Q10. How does Vertex AI Gemini work? What happens inside the Cloud Function?**

The Cloud Function `analyzeURLWithAI` uses the `@google-cloud/vertexai` Node.js SDK:

1. **Initialization**: `VertexAI({ project, location })` creates a client authenticated via **Application Default Credentials** — the function's service account identity, no API key needed.
2. **Model selection**: `gemini-1.5-flash-001` is loaded. Flash is chosen for low latency (~1–2s).
3. **Prompt construction**: The function assembles a structured prompt with the URL, risk score, and indicator descriptions. The prompt instructs the model to act as a cybersecurity expert and produce a specific output format.
4. **Generation**: `model.generateContent({ contents: [{ role: 'user', parts: [{ text: prompt }] }] })` sends the request to Vertex AI.
5. **Response extraction**: `response.candidates[0].content.parts[0].text` extracts the generated text.
6. **Return**: The text is returned to the client via Firebase Functions callable response.

The entire process takes 1–3 seconds. Errors are caught and re-thrown as `HttpsError` with appropriate codes (`unauthenticated`, `internal`).

---

**Q11. What is the role hierarchy in PhishGuard and how is it enforced?**

Three roles in ascending order: `user < analyst < admin`.

| Permission | User | Analyst | Admin |
|---|---|---|---|
| Scan URLs | ✅ | ✅ | ✅ |
| View own history | ✅ | ✅ | ✅ |
| Report URLs | ✅ | ✅ | ✅ |
| View all scans | ❌ | ✅ | ✅ |
| Review reports | ❌ | ✅ | ✅ |
| Generate AI summary | ❌ | ✅ | ✅ |
| Manage users / roles | ❌ | ❌ | ✅ |
| View all users | ❌ | ❌ | ✅ |

Enforcement happens at three levels:
1. **React Router**: `ProtectedRoute` with `requiredRole` prop redirects unauthorized users.
2. **UI**: Navigation links for analyst/admin pages only render for appropriate roles.
3. **Firestore rules**: Server-side role check on every read/write — the authoritative enforcement layer.

---

**Q12. How do you prevent a user from escalating their own role to admin?**

The Firestore security rule for the `users` collection has two `allow update` branches:

```
allow update: if isOwner(userId) 
              && !('role' in request.resource.data.diff(resource.data).affectedKeys())
           || hasRole('admin');
```

The first branch allows users to update their own document ONLY if the `role` field is NOT in the changed fields. `diff()` computes the delta between the incoming request and the current document; `affectedKeys()` returns the set of changed field names. If `role` appears in that set, the update is denied — even if the user is updating other fields in the same request.

The second branch allows admins to update any field including role.

---

**Q13. What happens if the Vertex AI Cloud Function fails?**

`aiService.ts` wraps the Cloud Function call in a `try/catch`. If it throws (function not deployed, quota exceeded, timeout, network error), the `generateFallbackAnalysis()` function runs instead. This deterministic fallback reads the heuristic indicators and constructs a structured text analysis using template logic:

- If no indicators: returns a "URL appears clean" message.
- If indicators present: builds a severity-labeled analysis listing each indicator's description and a recommendation based on the score threshold.

The UI always receives a non-empty AI analysis string. The user sees useful information even when the AI layer is unavailable. This is a **graceful degradation** pattern.

---

**Q14. Why use React Context for authentication instead of Redux?**

Redux is appropriate for complex, multi-entity global state with many components reading and writing different slices. Authentication state is simpler: one user object, a few auth functions, and a loading flag. React Context handles this cleanly without Redux's boilerplate (actions, reducers, selectors, middleware).

The `AuthContext` exposes:
- `currentUser` (Firebase User object)
- `appUser` (Firestore user doc with role)
- `loading` (prevents flash of wrong content during auth check)
- `signInWithGoogle`, `signInWithEmail`, `registerWithEmail`, `logout`

All components that need auth data call `useAuth()` — a custom hook that throws if used outside the provider, catching misuse at development time.

---

**Q15. How does the bulk scan feature work technically?**

The bulk scan UI accepts up to 20 URLs (one per line) in a textarea. On submit, the `handleBulkScan` function in `ScanPage.tsx`:

1. Splits the textarea by newline, trims whitespace, filters empty lines.
2. Validates count ≤ 20 (returns an error if exceeded).
3. Iterates URLs sequentially (not in parallel) using a `for...of` loop with `await`.
4. Calls `saveScan()` for each URL — which runs the heuristic engine and writes to Firestore.
5. After each scan, immediately updates React state (`setBulkResults([...results])`) — users see results streaming in progressively.
6. Sets `isBulk: true` on each scan doc for filtering in the history view.

Sequential rather than parallel processing was chosen to avoid Firestore write rate limits and to give a clear per-URL progress indication. A production system would use a Cloud Tasks queue for large batch jobs.

---

**Q16. How is sensitive data protected in this app?**

1. **Firebase config is not secret**: The Firebase config (`apiKey`, `projectId`, etc.) is safe to expose in client-side code — these identify the project but don't grant any permissions. Actual access control is enforced by Firestore security rules and Firebase Auth.
2. **Vertex AI credentials never reach the browser**: The Gemini API is called exclusively from Cloud Functions using ADC — no API key in the frontend bundle.
3. **Passwords are never stored by PhishGuard**: Firebase Auth handles password hashing. PhishGuard never sees or stores passwords.
4. **Firestore rules as the security boundary**: All read/write operations are validated server-side.
5. **HTTP Security Headers**: CSP, X-Frame-Options, nosniff headers prevent XSS, clickjacking, and MIME attacks.
6. **URL content not fetched**: PhishGuard analyzes URL strings only — it never fetches the actual page content client-side, avoiding exposure to any malicious scripts.

---

**Q17. What are the limitations of your heuristic detection approach?**

1. **Evasion**: Sophisticated attackers who study the open-source heuristics can craft URLs that evade them — a brand name misspelled in a way not in the dictionary, a legitimate-looking domain registered for phishing, etc.
2. **False positives**: Legitimate URL shorteners (bit.ly used for marketing) score medium risk. International domains (xn-- Punycode) used legitimately still trigger the lookalike indicator.
3. **No page content analysis**: A URL like `https://legitimate-looking-domain.com/login` passes all heuristics but could serve a cloned bank login page. Content-level analysis requires actually fetching the page.
4. **No domain age verification**: Newly registered domains are commonly used in phishing (registered, used for 24 hours, abandoned). Checking WHOIS/domain age requires an external API.
5. **No real-time threat feed**: The brand list and pattern dictionary are static. Attackers targeting new brands (e.g., a new cryptocurrency exchange) won't be detected.

These limitations motivate the AI layer (handles novel threats with semantic understanding) and the community reporting system (crowd-sources real-world threat intelligence).

---

**Q18. What is the difference between Firestore and a relational database? Why is Firestore suitable here?**

Firestore is a **NoSQL document database**: data is stored as JSON-like documents in collections. There are no joins, no fixed schema, and no foreign keys. Relationships are handled by denormalization (copying fields) or by reference (storing a doc ID and doing a second read).

A relational database (PostgreSQL, MySQL) stores data in tables with fixed columns, supports SQL joins, enforces schema via DDL, and uses ACID transactions natively.

**Why Firestore is suitable for PhishGuard:**
- **Document structure fits scan records**: each URL scan is a self-contained JSON document with nested indicator arrays — no relational decomposition needed.
- **No fixed schema**: indicator types can be added without database migrations.
- **Scales automatically**: Firestore handles millions of documents without index tuning, partitioning, or connection pooling.
- **Real-time subscriptions**: `onSnapshot` would allow live analyst dashboards without polling.
- **Firebase integration**: same project, same auth, same SDK — no separate database server.

**Where a relational DB would be better:**
- Complex reporting queries (GROUP BY, window functions, multi-table joins for monthly reports).
- Strong ACID guarantees for financial transactions.
- When a fixed, normalized schema is important for data integrity.

---

**Q19. Explain the Recharts library usage in the dashboard.**

Recharts is a React-native charting library built on D3 primitives but with a component API:

In `DashboardPage.tsx`:
```jsx
<ResponsiveContainer width="100%" height={200}>
  <BarChart data={stats.dailyScans} barGap={4}>
    <XAxis dataKey="date" ... />
    <YAxis ... />
    <Tooltip ... />
    <Bar dataKey="count" name="Total Scans" fill="#3b82f6" radius={[4,4,0,0]} />
    <Bar dataKey="threats" name="Threats Found" fill="#ef4444" radius={[4,4,0,0]} />
  </BarChart>
</ResponsiveContainer>
```

`ResponsiveContainer` handles dynamic width — the chart fills its parent container on any screen size. `BarChart` takes the `dailyScans` array (7 items, each with `date`, `count`, `threats`). Two `Bar` components render side-by-side bars per day — blue for total scans, red for threats.

In `AdminPage.tsx`, a `PieChart` with `innerRadius` creates a donut chart showing the distribution of safe/suspicious/phishing scans.

---

**Q20. How would you scale PhishGuard to handle 1 million URL scans per day?**

Current architecture limitations at scale:
1. Client-side heuristics + Firestore writes would hit Firestore's 1 write/second/document limit on the user stats doc (using `increment()` mitigates this but still has limits).
2. Cloud Functions cold starts could spike latency under sudden load.

Scaling approach:
1. **Firestore write batching**: Buffer scan writes in memory and batch-commit every 500ms instead of one write per scan.
2. **Cloud Tasks / Pub/Sub**: Move Vertex AI calls to an async queue — user gets heuristic result instantly, AI analysis arrives in 2–5 seconds via Firestore listener.
3. **Cloud Functions minimum instances**: Set `minInstances: 5` on the analyzeURLWithAI function to eliminate cold starts.
4. **CDN for static assets**: Firebase Hosting already CDN-backed — no change needed.
5. **Firestore sharding**: For the global scan counter, use distributed counter shards.
6. **Caching**: Cache Vertex AI responses for identical URLs with Redis (Cloud Memorystore). If the same phishing URL is submitted 10,000 times, call Gemini once.
7. **Rate limiting**: Enforce per-user scan limits via Cloud Function middleware (e.g., 100 scans/day for free tier) to prevent abuse.

---

**Q21. Why did you choose TypeScript over plain JavaScript?**

TypeScript adds static type checking to JavaScript. Key benefits for PhishGuard:

1. **Interface definitions**: `URLScan`, `ThreatIndicator`, `AppUser` interfaces in `types/index.ts` make the data shape explicit. Any component that uses a scan object gets autocomplete and compile-time errors if it accesses a non-existent field.
2. **Catch errors early**: Without TypeScript, calling `scan.threatLevl` instead of `scan.threatLevel` only fails at runtime. TypeScript flags it immediately in the editor.
3. **Refactoring safety**: When `ThreatLevel` type changes, TypeScript shows every affected file.
4. **Firebase SDK types**: The Firebase SDK ships with `.d.ts` type definitions — TypeScript uses these to ensure Firestore queries, Auth calls, and Cloud Function invocations have correct argument types.
5. **Team productivity**: In a team setting, types serve as documentation that's enforced by the compiler.

The cost is a build step (`tsc`) and learning curve, but for a production-grade system the benefits far outweigh the overhead.

---

**Q22. What is the community reporting feature and how does it work end-to-end?**

The community reporting system allows users to submit phishing URLs they encounter in the wild (emails, SMS, social media), creating a crowd-sourced threat intelligence database.

**User flow:**
1. User visits `/report`, enters the URL, selects a category (phishing/malware/scam/spam), writes a description.
2. `submitReport()` in `scanService.ts` calls `addDoc(collection(db, 'reports'), {...})` with status `'pending'`.
3. Firestore security rule validates: submitter UID matches auth UID, description > 10 chars.

**Analyst flow:**
1. Analyst visits `/analyst`, sees all pending reports.
2. Reviews the URL and description, clicks "Verify Threat" or "Dismiss".
3. `updateReportStatus()` calls `updateDoc` setting `status` to `'verified'` or `'dismissed'` and `verifiedBy` to the analyst's email.
4. Firestore rule only allows changing `status` and `verifiedBy` fields — all other fields are locked after creation.

**Value**: Verified reports form a human-curated threat intelligence dataset that could power a future threat feed or train an ML model.

---

**Q23. What testing strategy would you use for this project?**

**Unit tests** (Jest + React Testing Library):
- `urlAnalyzer.ts` is the most critical unit — test each indicator with known-bad and known-safe URLs.
- Test the score accumulation and threshold mapping (`safe`/`suspicious`/`phishing`).
- Test edge cases: malformed URLs, empty strings, data URIs.

**Integration tests**:
- Use the Firebase Emulator Suite to test Firestore reads/writes without hitting production.
- Test security rules with `@firebase/rules-unit-testing` package — simulate different user roles and verify rule enforcement.

**End-to-end tests** (Cypress or Playwright):
- Simulate a complete scan flow: login → paste URL → verify result displays.
- Test role-based access: log in as `user`, verify `/analyst` redirects to `/dashboard`.
- Test error states: offline behavior, invalid URL input.

**Cloud Function tests**:
- Mock the Vertex AI SDK with `jest.mock()` to test prompt construction and response parsing without calling the real API.

---

**Q24. How do you handle errors throughout the application?**

Error handling follows a layered approach:

**Network / Firebase errors**: All async operations are wrapped in `try/catch`. Error messages from Firebase (e.g., `auth/wrong-password`) are caught and displayed in the UI as human-readable messages in red banners. Raw Firebase error codes are never shown to users.

**URL parsing errors**: If the `URL()` constructor throws (malformed URL), the heuristic engine returns a `malformed_url` indicator with a critical severity and score of 95 — treating it as a threat rather than an uncaught exception.

**AI service errors**: The `getAIAnalysis()` function catches Cloud Function errors and falls back to deterministic analysis — the app never breaks because AI is unavailable.

**Empty states**: Every data-displaying component has an explicit empty state render (e.g., "No scan results found" with a search icon). This covers first-time users and filtered queries with no results.

**Loading states**: Every async operation shows a spinner or skeleton. `loading` state booleans are set before and cleared after every fetch to prevent partial renders.

**Form validation**: Required fields, minimum lengths, and URL format are validated before submission to avoid unnecessary Firestore writes.

---

**Q25. If an evaluator asks: "Can someone bypass your phishing detection?" — what do you say?**

Yes, a sophisticated attacker who studies PhishGuard's open-source heuristic engine can craft URLs to avoid every indicator:

- Use HTTPS (avoids `http_only`)
- Register a legitimate-looking new domain, not containing any brand name (avoids `brand_impersonation`, `domain_spoofing`, `typosquatting`)
- Use a reputable TLD like `.com` (avoids `suspicious_tld`)
- Use no URL shortener, no excessive subdomains, no keywords (avoids those checks)
- Result: a zero-score URL that PhishGuard marks as safe, while the actual page steals credentials.

This is the fundamental limitation of **heuristic-only, URL-string-level analysis**. It cannot detect:
- Newly created clean-looking domains used for one-time phishing
- Legitimate domains that have been compromised
- URLs without structural anomalies but with malicious page content

**Mitigations planned:**
1. **Vertex AI Gemini** adds semantic understanding — it can recognize social engineering patterns in URL structure that rule-based systems miss.
2. **Community reporting** — humans are the best detectors of novel phishing. Verified reports feed the database.
3. **Future**: page-content analysis via headless browser, WHOIS domain-age checking, and integration with VirusTotal's database of known-bad URLs.

No single URL detection system has 100% accuracy — even Google Safe Browsing misses zero-day phishing URLs for hours. Defense in depth (multiple detection layers + user education) is the correct approach.

---

*End of PhishGuard Project Documentation*
*Generated for Final Year CSE Project — B.Tech Computer Science and Engineering*
