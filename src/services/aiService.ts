// src/services/aiService.ts
// Calls a Firebase Cloud Function that proxies Vertex AI Gemini (or Claude)
// for deep URL threat analysis.

import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';
import { ThreatIndicator } from '../types';

interface AIAnalysisRequest {
  url: string;
  indicators: ThreatIndicator[];
  confidenceScore: number;
}

interface AIAnalysisResponse {
  analysis: string;
  error?: string;
}

// ─── Call Cloud Function for AI-powered analysis ──────────────────────────────
export async function getAIAnalysis(req: AIAnalysisRequest): Promise<string> {
  try {
    const analyzeURL = httpsCallable<AIAnalysisRequest, AIAnalysisResponse>(
      functions, 'analyzeURLWithAI'
    );
    const result = await analyzeURL(req);
    return result.data.analysis;
  } catch (err) {
    // Fallback: deterministic analysis when Cloud Function is unavailable
    return generateFallbackAnalysis(req);
  }
}

// ─── Fallback analysis (used when Cloud Function is not deployed) ─────────────
function generateFallbackAnalysis(req: AIAnalysisRequest): string {
  const { url, indicators, confidenceScore } = req;
  const criticalCount = indicators.filter(i => i.severity === 'critical').length;
  const highCount     = indicators.filter(i => i.severity === 'high').length;

  if (indicators.length === 0) {
    return `**URL Analysis: CLEAN**\n\nNo suspicious patterns were detected in the URL "${url}". ` +
      `The domain structure, TLD, protocol, and path all appear legitimate. ` +
      `No brand impersonation, homograph attacks, or known phishing patterns were found. ` +
      `This URL has a low risk score (${confidenceScore}/100). Always verify the context in which you received this link.`;
  }

  const severityLabel = criticalCount > 0 ? 'CRITICAL THREAT' : highCount > 0 ? 'HIGH RISK' : 'MODERATE RISK';
  const indicatorSummary = indicators
    .slice(0, 5)
    .map(i => `• **${i.type.replace(/_/g, ' ').toUpperCase()}** (${i.severity}): ${i.description}`)
    .join('\n');

  return `**URL Threat Assessment: ${severityLabel}**\n\n` +
    `Risk Score: **${confidenceScore}/100**\n\n` +
    `The URL "${url}" has been flagged with ${indicators.length} threat indicator(s):\n\n` +
    `${indicatorSummary}\n\n` +
    `**Recommendation:** ${confidenceScore >= 60
      ? 'Do NOT visit this URL. This appears to be a phishing or malicious link designed to steal credentials or install malware. Report it immediately.'
      : confidenceScore >= 30
      ? 'Exercise extreme caution. Multiple suspicious signals were detected. Verify the source independently before proceeding.'
      : 'Proceed with caution. Some low-risk indicators were detected. Confirm the URL source before clicking.'
    }\n\n` +
    `*This analysis was performed using heuristic pattern matching. For confirmed threats, report to your security team.*`;
}

// ─── Batch AI summary (analyst dashboard feature) ─────────────────────────────
export async function getBatchThreatSummary(urlCount: number, threatCount: number, topThreats: string[]): Promise<string> {
  try {
    const summarize = httpsCallable<{ urlCount: number; threatCount: number; topThreats: string[] }, { summary: string }>(
      functions, 'getBatchThreatSummary'
    );
    const result = await summarize({ urlCount, threatCount, topThreats });
    return result.data.summary;
  } catch {
    const rate = urlCount > 0 ? Math.round((threatCount / urlCount) * 100) : 0;
    return `**Threat Intelligence Summary**\n\n` +
      `Analyzed ${urlCount} URLs. Detected ${threatCount} threats (${rate}% threat rate).\n\n` +
      `Top threat categories: ${topThreats.join(', ')}.\n\n` +
      `${rate > 30 ? '⚠️ High threat rate detected — consider reviewing recent communications for phishing campaigns.' : 'Threat levels are within normal range.'}`;
  }
}
