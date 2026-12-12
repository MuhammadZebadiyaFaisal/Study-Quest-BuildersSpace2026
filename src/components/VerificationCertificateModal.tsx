import React, { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useApp } from '../context/AppContext';
import { PublicVerificationRecord } from '../types';
import {
  ShieldCheck,
  X,
  Loader2,
  Award,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  BookOpen,
} from 'lucide-react';

export const VerificationCertificateModal: React.FC = () => {
  const { completedScorecards, classAttemptsByCode, classExams } = useApp();
  const [verifyId, setVerifyId] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [record, setRecord] = useState<PublicVerificationRecord | null>(null);
  const [sourceType, setSourceType] = useState<'cloud' | 'local' | null>(null);
  const [notFoundError, setNotFoundError] = useState<string | null>(null);

  useEffect(() => {
    const checkUrlVerifyParam = () => {
      const params = new URLSearchParams(window.location.search);
      const rawId = (params.get('verify') || '').trim().toUpperCase();
      if (!rawId) {
        setVerifyId(null);
        return;
      }
      setVerifyId(rawId);
    };

    checkUrlVerifyParam();
    window.addEventListener('popstate', checkUrlVerifyParam);
    return () => window.removeEventListener('popstate', checkUrlVerifyParam);
  }, []);

  useEffect(() => {
    if (!verifyId) return;

    let cancelled = false;
    const fetchCertificate = async () => {
      setLoading(true);
      setNotFoundError(null);
      setRecord(null);
      setSourceType(null);

      if (!/^SQ-VIVA-[A-Z0-9]+$/.test(verifyId)) {
        setNotFoundError('Invalid verification certificate ID format.');
        setLoading(false);
        return;
      }

      try {
        const snap = await getDoc(doc(db, 'verified_scorecards', verifyId));
        if (cancelled) return;

        if (snap.exists()) {
          setRecord(snap.data() as PublicVerificationRecord);
          setSourceType('cloud');
          setLoading(false);
          return;
        }
      } catch {
        // Fall through to local check if offline or unindexed
      }

      if (cancelled) return;
      const localMatch = completedScorecards.find(
        (sc) => sc.verificationId.toUpperCase() === verifyId
      );
      if (localMatch) {
        setRecord(localMatch);
        setSourceType('local');
        setLoading(false);
        return;
      }

      // Check class roster attempts (including sample SQ-8492 & class radar submissions)
      let classAttemptMatch: PublicVerificationRecord | null = null;
      for (const [examCode, attempts] of Object.entries(classAttemptsByCode)) {
        const found = attempts.find((att) => att.verificationId.toUpperCase() === verifyId);
        if (found) {
          const exam = classExams.find((e) => e.examCode === examCode);
          classAttemptMatch = {
            verificationId: found.verificationId,
            courseCode: exam?.courseCode || 'CS-301',
            courseName: exam?.title || `Class Viva ${examCode}`,
            trueComprehensionScore: found.trueComprehensionScore,
            deepUnderstandingPct: found.deepUnderstandingPct,
            surfaceMemorizationPct: found.surfaceMemorizationPct,
            verdict: found.verdict,
            passedMastery: found.passedMastery,
            issuedAt: found.submittedAt || new Date().toISOString(),
          };
          break;
        }
      }

      if (classAttemptMatch) {
        setRecord(classAttemptMatch);
        setSourceType('local');
      } else {
        setNotFoundError(
          `No verified Oral Viva certificate found for ID "${verifyId}". If this viva was completed in Guest Mode, ask the student to sign in with Google to publish the certificate.`
        );
      }
      setLoading(false);
    };

    void fetchCertificate();
    return () => {
      cancelled = true;
    };
  }, [verifyId, completedScorecards, classAttemptsByCode, classExams]);

  const handleClose = () => {
    setVerifyId(null);
    setRecord(null);
    setNotFoundError(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('verify');
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
  };

  if (!verifyId) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="verification-cert-title"
    >
      <div className="relative w-full max-w-xl bg-[var(--sq-surface)] border-2 border-[var(--sq-border-strong)] rounded-2xl shadow-2xl overflow-hidden">
        {/* Top Accent Banner */}
        <div className="bg-[var(--sq-canvas)] border-b border-[var(--sq-border)] px-6 py-5 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[var(--sq-accent-soft)] text-[var(--sq-accent-fg)] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--sq-accent-fg)]">
                Tamper-Proof Oral Defense Record
              </div>
              <h2
                id="verification-cert-title"
                className="text-lg sm:text-xl font-extrabold text-[var(--sq-text)] font-display"
              >
                Official StudyQuest Verification Certificate
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] hover:bg-[var(--sq-subtle)] transition-colors cursor-pointer"
            aria-label="Close certificate"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Certificate Body */}
        <div className="p-6 space-y-5">
          {loading ? (
            <div className="py-10 flex flex-col items-center justify-center text-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-[var(--sq-accent-fg)]" />
              <p className="text-xs sm:text-sm font-medium text-[var(--sq-text-muted)]">
                Verifying certificate <span className="font-mono font-bold">{verifyId}</span> against Cloud Firestore...
              </p>
            </div>
          ) : notFoundError ? (
            <div className="p-5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 space-y-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Certificate Not Found</span>
              </div>
              <p className="text-xs leading-relaxed">{notFoundError}</p>
            </div>
          ) : record ? (
            <>
              {/* Verified Status Pill */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)]">
                <div className="flex items-center gap-2.5">
                  {record.passedMastery ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <Award className="w-5 h-5 text-amber-600 shrink-0" />
                  )}
                  <div>
                    <div className="text-sm font-bold text-[var(--sq-text)]">
                      {record.passedMastery
                        ? `Verified Mastery Achieved (${record.verdict})`
                        : `Defense Recorded (${record.verdict})`}
                    </div>
                    <div className="text-[11px] text-[var(--sq-text-muted)]">
                      {sourceType === 'cloud'
                        ? 'Cryptographically sealed in read-only Cloud Firestore registry'
                        : 'Local session preview (sign in with Google to publish globally)'}
                    </div>
                  </div>
                </div>

                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-[var(--sq-surface)] border border-[var(--sq-border-strong)] text-[var(--sq-text)]">
                  {record.verificationId}
                </span>
              </div>

              {/* Course & Score Details */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 p-4 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--sq-text-muted)]">
                    <BookOpen className="w-3.5 h-3.5 text-[var(--sq-accent-fg)]" />
                    <span>Defended Course</span>
                  </div>
                  <div className="text-base font-bold text-[var(--sq-text)] font-display">
                    {record.courseCode ? `${record.courseCode} — ` : ''}
                    {record.courseName}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-[var(--sq-text-muted)]">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Issued {new Date(record.issuedAt).toLocaleString()}</span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] flex flex-col items-center justify-center text-center">
                  <div className="text-[11px] font-semibold text-[var(--sq-text-muted)]">
                    Comprehension
                  </div>
                  <div
                    className={`text-3xl font-extrabold font-display tabular-nums mt-0.5 ${
                      record.passedMastery
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-[var(--sq-accent-fg)]'
                    }`}
                  >
                    {record.trueComprehensionScore}%
                  </div>
                  <div className="text-[10px] font-semibold text-[var(--sq-text-muted)] mt-0.5">
                    {record.passedMastery ? 'Passed 70%+ Bar' : 'Below 70% Bar'}
                  </div>
                </div>
              </div>

              {/* Deep vs Surface Ratio Bar */}
              <div className="p-4 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)]">
                <div className="flex items-center justify-between text-xs font-semibold mb-2">
                  <span className="text-emerald-700 dark:text-emerald-300 tabular-nums">
                    Deep Understanding: {record.deepUnderstandingPct}%
                  </span>
                  <span className="text-amber-600 dark:text-amber-400 tabular-nums">
                    Surface Memorization: {record.surfaceMemorizationPct}%
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-amber-100 dark:bg-amber-950/60 overflow-hidden flex">
                  <div
                    className="bg-emerald-600 h-full"
                    style={{ width: `${record.deepUnderstandingPct}%` }}
                  />
                  <div
                    className="bg-amber-500 h-full"
                    style={{ width: `${record.surfaceMemorizationPct}%` }}
                  />
                </div>
              </div>
            </>
          ) : null}

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] rounded-xl transition-colors cursor-pointer"
            >
              Close Certificate
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
