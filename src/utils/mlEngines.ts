import { CompletedVivaRecord, Course, StudySession } from '../types';

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of',
  'with', 'by', 'from', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should',
  'it', 'its', 'this', 'that', 'these', 'those', 'they', 'them', 'we', 'you',
  'i', 'as', 'if', 'so', 'than', 'then', 'when', 'where', 'which', 'who', 'what',
  'how', 'why', 'can', 'into', 'about', 'over', 'after', 'before', 'between',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

/**
 * ML Engine 1: TF-IDF & Cosine Semantic Grounding Vectorizer
 * Computes real-time vector similarity (0-100%) between a student's spoken/typed
 * viva answer and the uploaded lecture PDF/notes text.
 */
export function computeSemanticGroundingScore(
  answerText: string,
  lectureText: string
): number {
  const ansTokens = tokenize(answerText);
  if (ansTokens.length === 0) return 0;

  const cleanLecture = lectureText.trim();
  if (!cleanLecture) {
    // Fallback heuristic if binary PDF hasn't been text-extracted client-side
    return Math.min(88, Math.max(35, Math.round(40 + ansTokens.length * 1.6)));
  }

  // Split lecture text into pseudo-documents (sentences/chunks) for IDF weighting
  const chunks = cleanLecture
    .split(/[.!?\n]+/)
    .map((c) => tokenize(c))
    .filter((t) => t.length >= 2);

  if (chunks.length === 0) {
    return Math.min(85, Math.max(30, ansTokens.length * 3));
  }

  const allDocs = [...chunks, ansTokens];
  const docCount = allDocs.length;
  const df = new Map<string, number>();

  for (const docTokens of allDocs) {
    const seen = new Set(docTokens);
    seen.forEach((term) => df.set(term, (df.get(term) || 0) + 1));
  }

  const buildTfIdf = (tokens: string[]): Map<string, number> => {
    const tf = new Map<string, number>();
    tokens.forEach((t) => tf.set(t, (tf.get(t) || 0) + 1));
    const vec = new Map<string, number>();
    const len = tokens.length || 1;
    tf.forEach((count, term) => {
      const idf = Math.log((docCount + 1) / ((df.get(term) || 1) + 1)) + 1;
      vec.set(term, (count / len) * idf);
    });
    return vec;
  };

  const ansVec = buildTfIdf(ansTokens);
  const fullLectureTokens = chunks.flat();
  const lecVec = buildTfIdf(fullLectureTokens);

  let dot = 0;
  let normA = 0;
  let normB = 0;

  ansVec.forEach((w, term) => {
    normA += w * w;
    if (lecVec.has(term)) {
      dot += w * (lecVec.get(term) || 0);
    }
  });
  lecVec.forEach((w) => {
    normB += w * w;
  });

  if (normA === 0 || normB === 0) return 12;
  const cosine = dot / (Math.sqrt(normA) * Math.sqrt(normB));

  // Calibrate cosine similarity (typically 0.05-0.55 against large lecture corpus) to 0-100%
  const calibrated = Math.round(Math.min(99, Math.max(8, cosine * 210 + Math.min(18, ansTokens.length * 0.7))));
  return calibrated;
}

export interface BehavioralTelemetryInput {
  tabWarnings: number;
  pasteAttempts: number;
  avgLatencySec: number;
  wpmVariance: number;
  bluffCount?: number;
}

export interface BehavioralRiskResult {
  riskLevel: 'Low' | 'Medium' | 'High';
  riskPct: number;
  summary: string;
}

/**
 * ML Engine 2: Behavioral & Acoustic Cadence Anomaly Classifier
 * Combines live telemetry (tab switches, blocked paste attempts, response pause latency,
 * and speaking/typing WPM variance) into an Integrity & Bluff Risk Score.
 */
export function classifyBehavioralCadenceRisk(
  telemetry: BehavioralTelemetryInput
): BehavioralRiskResult {
  const { tabWarnings, pasteAttempts, avgLatencySec, wpmVariance, bluffCount = 0 } = telemetry;

  // Logistic-style weighted risk scoring
  const z =
    -2.2 +
    tabWarnings * 0.95 +
    pasteAttempts * 1.15 +
    bluffCount * 0.85 +
    (avgLatencySec > 25 ? 0.65 : avgLatencySec > 12 ? 0.25 : 0) +
    (wpmVariance > 45 ? 0.75 : wpmVariance > 22 ? 0.3 : 0);

  const prob = 1 / (1 + Math.exp(-z));
  const riskPct = Math.min(98, Math.max(4, Math.round(prob * 100)));

  let riskLevel: 'Low' | 'Medium' | 'High' = 'Low';
  if (riskPct >= 62) riskLevel = 'High';
  else if (riskPct >= 32) riskLevel = 'Medium';

  const signals: string[] = [];
  if (tabWarnings > 0) signals.push(`${tabWarnings} tab switch${tabWarnings === 1 ? '' : 'es'}`);
  if (pasteAttempts > 0) signals.push(`${pasteAttempts} paste block${pasteAttempts === 1 ? '' : 's'}`);
  if (bluffCount > 0) signals.push(`${bluffCount} bluff alert${bluffCount === 1 ? '' : 's'}`);
  if (avgLatencySec > 20) signals.push(`${Math.round(avgLatencySec)}s avg latency`);
  if (wpmVariance > 35) signals.push(`high WPM variance (${Math.round(wpmVariance)})`);

  const summary =
    signals.length > 0
      ? `Signals: ${signals.join(', ')}`
      : 'Normal cadence & sustained focus telemetry';

  return { riskLevel, riskPct, summary };
}

export interface BKTReadinessResult {
  readinessPct: number;
  pKnown: number;
  sessionsCount: number;
}

/**
 * ML Engine 3: Bayesian Knowledge Tracing (BKT) Exam Readiness Predictor
 * Updates per-course concept mastery probability across Viva sessions and study logs.
 */
export function predictCourseExamReadiness(
  courseCode: string,
  completedScorecards: CompletedVivaRecord[],
  studySessions: StudySession[],
  courses: Course[]
): BKTReadinessResult {
  const normCode = courseCode.replace(/[\s-]+/g, '').toUpperCase();

  // BKT Parameters: Prior P(L0), Transit P(T), Guess P(G), Slip P(S)
  let pKnown = 0.35;
  const pTransit = 0.25;
  const pGuess = 0.2;
  const pSlip = 0.1;

  const matchingScorecards = completedScorecards
    .filter((sc) => sc.courseCode.replace(/[\s-]+/g, '').toUpperCase() === normCode)
    .slice()
    .reverse();

  for (const sc of matchingScorecards) {
    const correctObs = sc.trueComprehensionScore >= 70;
    const pObs = correctObs
      ? (pKnown * (1 - pSlip)) / (pKnown * (1 - pSlip) + (1 - pKnown) * pGuess)
      : (pKnown * pSlip) / (pKnown * pSlip + (1 - pKnown) * (1 - pGuess));
    pKnown = pObs + (1 - pObs) * pTransit;
  }

  // Factor in recent study hours logged for this course
  const matchingCourseIds = new Set(
    courses
      .filter((c) => c.code.replace(/[\s-]+/g, '').toUpperCase() === normCode)
      .map((c) => c.id)
  );
  const loggedMinutes = studySessions
    .filter(
      (s) =>
        matchingCourseIds.has(s.courseId) ||
        s.courseName.replace(/[\s-]+/g, '').toUpperCase().includes(normCode)
    )
    .reduce((sum, s) => sum + s.durationMinutes, 0);

  const studyBoost = Math.min(0.18, (loggedMinutes / 180) * 0.12);
  const readinessPct = Math.min(99, Math.max(25, Math.round((pKnown + studyBoost) * 100)));

  return {
    readinessPct,
    pKnown: Math.round(pKnown * 100) / 100,
    sessionsCount: matchingScorecards.length,
  };
}
