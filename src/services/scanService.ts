// src/services/scanService.ts
import {
  collection, addDoc, getDocs, getDoc, doc,
  query, where, orderBy, limit, serverTimestamp,
  increment, updateDoc, Timestamp
} from 'firebase/firestore';
import { db } from '../firebase';
import { URLScan, ReportedURL, ScanStats } from '../types';
import { analyzeURL } from './urlAnalyzer';

// ─── Helper: safely convert ANY timestamp value → JS Date ────────────────────
function toDate(value: any): Date {
  if (!value) return new Date();
  // Firestore Timestamp object
  if (typeof value?.toDate === 'function') return value.toDate();
  // Already a Date
  if (value instanceof Date) return value;
  // Firestore Timestamp-like plain object { seconds, nanoseconds }
  if (typeof value?.seconds === 'number') return new Date(value.seconds * 1000);
  // String or number fallback
  const d = new Date(value);
  return isNaN(d.getTime()) ? new Date() : d;
}

// ─── Helper: remove undefined values (Firestore rejects them) ────────────────
function stripUndefined(obj: Record<string, any>): Record<string, any> {
  return Object.fromEntries(
    Object.entries(obj)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [
        k,
        v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date)
          ? stripUndefined(v)
          : Array.isArray(v)
          ? v.map(item => (typeof item === 'object' && item !== null ? stripUndefined(item) : item))
          : v
      ])
  );
}

// ─── Save a scan to Firestore ─────────────────────────────────────────────────
export async function saveScan(
  userId: string,
  userEmail: string,
  url: string,
  aiAnalysis: string,
  isBulk = false
): Promise<URLScan> {
  const analyzed = analyzeURL(url);

  const raw = {
    ...analyzed,
    userId,
    userEmail,
    aiAnalysis: aiAnalysis ?? '',
    isBulk,
    timestamp: serverTimestamp(),
  };

  const scanData = stripUndefined(raw);
  const ref = await addDoc(collection(db, 'scans'), scanData);

  // Update user stats — silently ignore if user doc doesn't exist
  try {
    await updateDoc(doc(db, 'users', userId), {
      scansCount: increment(1),
      ...(analyzed.threatLevel === 'phishing' || analyzed.threatLevel === 'suspicious'
        ? { threatsFound: increment(1) } : {})
    });
  } catch { /* non-critical */ }

  return {
    ...analyzed,
    id: ref.id,
    userId,
    userEmail,
    aiAnalysis: aiAnalysis ?? '',
    isBulk,
    timestamp: new Date()
  };
}

// ─── Get scans for a user ─────────────────────────────────────────────────────
export async function getUserScans(userId: string): Promise<URLScan[]> {
  const q = query(
    collection(db, 'scans'),
    where('userId', '==', userId),
    orderBy('timestamp', 'desc'),
    limit(50)
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({
    ...d.data(),
    id: d.id,
    timestamp: toDate(d.data().timestamp)   // ← bulletproof conversion
  })) as URLScan[];
}

// ─── Get all scans (admin) ────────────────────────────────────────────────────
export async function getAllScans(limitN = 100): Promise<URLScan[]> {
  const q = query(
    collection(db, 'scans'),
    orderBy('timestamp', 'desc'),
    limit(limitN)
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({
    ...d.data(),
    id: d.id,
    timestamp: toDate(d.data().timestamp)   // ← bulletproof conversion
  })) as URLScan[];
}

// ─── Get single scan ──────────────────────────────────────────────────────────
export async function getScan(scanId: string): Promise<URLScan | null> {
  const snap = await getDoc(doc(db, 'scans', scanId));
  if (!snap.exists()) return null;
  return {
    ...snap.data(),
    id: snap.id,
    timestamp: toDate(snap.data().timestamp)  // ← bulletproof conversion
  } as URLScan;
}

// ─── Submit a community report ────────────────────────────────────────────────
export async function submitReport(
  url: string,
  userId: string,
  userEmail: string,
  category: ReportedURL['category'],
  description: string
): Promise<string> {
  const ref = await addDoc(collection(db, 'reports'), stripUndefined({
    url,
    reportedBy: userId,
    reporterEmail: userEmail,
    category,
    description,
    status: 'pending',
    timestamp: serverTimestamp()
  }));
  return ref.id;
}

// ─── Get all reports (analyst + admin) ───────────────────────────────────────
export async function getReports(statusFilter?: string): Promise<ReportedURL[]> {
  const q = statusFilter
    ? query(collection(db, 'reports'), where('status', '==', statusFilter), orderBy('timestamp', 'desc'))
    : query(collection(db, 'reports'), orderBy('timestamp', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({
    ...d.data(),
    id: d.id,
    timestamp: toDate(d.data().timestamp)   // ← bulletproof conversion
  })) as ReportedURL[];
}

// ─── Update report status (analyst) ──────────────────────────────────────────
export async function updateReportStatus(
  reportId: string,
  status: ReportedURL['status'],
  verifiedBy: string
): Promise<void> {
  await updateDoc(doc(db, 'reports', reportId), { status, verifiedBy });
}

// ─── Compute stats for dashboard ─────────────────────────────────────────────
export async function getStats(userId?: string): Promise<ScanStats> {
  const scans = userId ? await getUserScans(userId) : await getAllScans(500);

  const totalScans       = scans.length;
  const phishingDetected = scans.filter(s => s.threatLevel === 'phishing').length;
  const suspicious       = scans.filter(s => s.threatLevel === 'suspicious').length;
  const safePassed       = scans.filter(s => s.threatLevel === 'safe').length;

  // Top threat types
  const threatCounts: Record<string, number> = {};
  scans.forEach(s => s.indicators?.forEach(i => {
    threatCounts[i.type] = (threatCounts[i.type] || 0) + 1;
  }));
  const topThreats = Object.entries(threatCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([type, count]) => ({ type: type.replace(/_/g, ' '), count }));

  // Daily scans (last 7 days)
  const dayMap: Record<string, { count: number; threats: number }> = {};
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const key = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    dayMap[key] = { count: 0, threats: 0 };
  }
  scans.forEach(s => {
    // timestamp is now always a real Date thanks to toDate()
    const key = s.timestamp.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    if (dayMap[key]) {
      dayMap[key].count++;
      if (s.threatLevel !== 'safe') dayMap[key].threats++;
    }
  });
  const dailyScans = Object.entries(dayMap).map(([date, v]) => ({ date, ...v }));

  return { totalScans, phishingDetected, suspicious, safePassed, topThreats, dailyScans };
}
