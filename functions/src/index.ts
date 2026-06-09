// functions/src/index.ts
// Firebase Cloud Functions — Vertex AI Gemini integration for PhishGuard

import * as functions from 'firebase-functions';
import { VertexAI } from '@google-cloud/vertexai';

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'phishguard-40f8e';
const LOCATION    = 'us-central1';
const MODEL       = 'gemini-1.5-flash-001';

// Initialize Vertex AI
const vertexAI = new VertexAI({ project: PROJECT_ID, location: LOCATION });
const model    = vertexAI.getGenerativeModel({ model: MODEL });

// ─── Cloud Function: analyzeURLWithAI ─────────────────────────────────────────
export const analyzeURLWithAI = functions.https.onCall(async (data, context) => {
  // Auth check
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'Must be signed in');
  }

  const { url, indicators, confidenceScore } = data as {
    url: string;
    indicators: Array<{ type: string; severity: string; description: string }>;
    confidenceScore: number;
  };

  const indicatorText = indicators.length > 0
    ? indicators.map(i => `- [${i.severity.toUpperCase()}] ${i.type}: ${i.description}`).join('\n')
    : 'None detected by heuristic engine.';

  const prompt = `You are a cybersecurity expert specializing in phishing and URL threat analysis. 
Analyze the following URL and provide a clear, actionable threat assessment.

URL: ${url}
Risk Score: ${confidenceScore}/100
Heuristic Indicators Found:
${indicatorText}

Provide a structured analysis with:
1. Threat verdict (2-3 sentences — clear language, no jargon)
2. What this URL is likely trying to do (attack vector explanation)
3. Specific red flags you see in the URL structure
4. Clear recommendation for the user (safe to visit / avoid / report)

Keep the response under 250 words. Use plain language suitable for non-technical users.
Do NOT use markdown headers. Use **bold** for emphasis only.`;

  try {
    const request = {
      contents: [{ role: 'user' as const, parts: [{ text: prompt }] }]
    };
    const response = await model.generateContent(request);
    const text = response.response.candidates?.[0]?.content?.parts?.[0]?.text ?? 'Analysis unavailable.';
    return { analysis: text };
  } catch (err: any) {
    functions.logger.error('Vertex AI error:', err);
    throw new functions.https.HttpsError('internal', 'AI analysis failed: ' + err.message);
  }
});

// ─── Cloud Function: getBatchThreatSummary ────────────────────────────────────
export const getBatchThreatSummary = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'Must be signed in');
  }

  const { urlCount, threatCount, topThreats } = data as {
    urlCount: number;
    threatCount: number;
    topThreats: string[];
  };

  const threatRate = urlCount > 0 ? Math.round((threatCount / urlCount) * 100) : 0;

  const prompt = `You are a threat intelligence analyst. Generate a concise executive summary 
of the following URL scan statistics for a security team dashboard.

Statistics:
- Total URLs scanned: ${urlCount}
- Threats detected: ${threatCount} (${threatRate}% threat rate)
- Top threat types: ${topThreats.join(', ')}

Write a 3-4 paragraph intelligence summary covering:
1. Overall threat landscape assessment
2. Most prevalent attack techniques observed
3. Risk trend and what it means for users
4. Recommended defensive actions

Use professional security language. Keep it under 200 words. No markdown headers.`;

  try {
    const request = {
      contents: [{ role: 'user' as const, parts: [{ text: prompt }] }]
    };
    const response = await model.generateContent(request);
    const summary = response.response.candidates?.[0]?.content?.parts?.[0]?.text ?? 'Summary unavailable.';
    return { summary };
  } catch (err: any) {
    functions.logger.error('Vertex AI batch summary error:', err);
    throw new functions.https.HttpsError('internal', 'Summary generation failed');
  }
});
