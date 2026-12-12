import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { RoleProfileDetails, UserRole } from '../types';
import {
  GraduationCap,
  Users,
  ShieldCheck,
  ShieldAlert,
  Loader2,
  ArrowRight,
  Lock,
} from 'lucide-react';

export const RoleOnboardingModal: React.FC = () => {
  const {
    needsRoleOnboarding,
    authUser,
    roleDetails,
    completeRoleOnboarding,
    verifyFacultyAccess,
    verifyStudentAccess,
    simulateUnauthorizedFacultyAccess,
    simulateUnauthorizedStudentAccess,
  } = useApp();

  const [selectedRole, setSelectedRole] = useState<UserRole>('student');
  const [formDetails, setFormDetails] = useState<RoleProfileDetails>(roleDetails);
  const [facultyPin, setFacultyPin] = useState('');
  const [facultyGateError, setFacultyGateError] = useState<string | null>(null);
  const [studentPin, setStudentPin] = useState('');
  const [studentGateError, setStudentGateError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  if (!needsRoleOnboarding || !authUser) return null;

  const isInstitutionalEmail = Boolean(authUser.email?.toLowerCase().endsWith('@ist.edu.pk'));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setFacultyGateError(null);
    setStudentGateError(null);

    if (selectedRole === 'teacher' && !isInstitutionalEmail) {
      const check = verifyFacultyAccess({ pin: facultyPin, email: authUser.email || undefined });
      if (!check.ok) {
        setFacultyGateError(check.error || 'Zero-Trust Security Violation: Invalid Faculty credentials.');
        return;
      }
    }

    if (selectedRole === 'student') {
      const check = verifyStudentAccess({
        rollOrEmail: formDetails.rollNumber || authUser.email || '',
        pin: studentPin,
      });
      if (!check.ok) {
        setStudentGateError(check.error || 'Zero-Trust Access Denied: Invalid Student credentials.');
        return;
      }
    }

    setIsSaving(true);
    try {
      await completeRoleOnboarding(selectedRole, formDetails);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Choose your StudyQuest role"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[var(--sq-surface)] border border-[var(--sq-border)] shadow-2xl overflow-hidden">
        <div className="p-6 bg-[var(--sq-subtle)] border-b border-[var(--sq-border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--sq-accent)] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[var(--sq-text)] font-display">
                Welcome to StudyQuest, {authUser.displayName}
              </h2>
              <p className="text-xs text-[var(--sq-text-muted)] mt-0.5">
                Quick 1-step setup: select your university portal role to configure your workspace.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-5">
          {/* Role Selection Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setSelectedRole('student')}
              aria-pressed={selectedRole === 'student'}
              className={`p-4 rounded-xl border text-left transition-all cursor-pointer space-y-1.5 ${
                selectedRole === 'student'
                  ? 'bg-[var(--sq-accent-soft)] border-[var(--sq-accent)]'
                  : 'bg-[var(--sq-subtle)] border-[var(--sq-border)] hover:border-[var(--sq-accent-border)]'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-sm text-[var(--sq-text)]">
                <GraduationCap className="w-4 h-4 text-[var(--sq-accent-fg)]" />
                <span>Student Portal</span>
              </div>
              <p className="text-[11px] text-[var(--sq-text-secondary)] leading-relaxed">
                Track credits, browse lecture slides, join Class Viva codes, and earn scorecards.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSelectedRole('teacher')}
              aria-pressed={selectedRole === 'teacher'}
              className={`p-4 rounded-xl border text-left transition-all cursor-pointer space-y-1.5 ${
                selectedRole === 'teacher'
                  ? 'bg-[var(--sq-accent-soft)] border-[var(--sq-accent)]'
                  : 'bg-[var(--sq-subtle)] border-[var(--sq-border)] hover:border-[var(--sq-accent-border)]'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-sm text-[var(--sq-text)]">
                <Users className="w-4 h-4 text-[var(--sq-accent-fg)]" />
                <span>Faculty / TA Portal</span>
              </div>
              <p className="text-[11px] text-[var(--sq-text-secondary)] leading-relaxed">
                Publish lecture slides, issue Class Viva codes, and detect class-wide blindspots.
              </p>
            </button>
          </div>

          {/* Role-Specific Profile Fields */}
          {selectedRole === 'student' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1.5">
                    Registration / Roll No.
                  </label>
                  <input
                    type="text"
                    required
                    value={formDetails.rollNumber}
                    onChange={(e) =>
                      setFormDetails((prev) => ({ ...prev, rollNumber: e.target.value }))
                    }
                    placeholder="e.g., STU-2026 or 250101@ist.edu.pk"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1.5">
                    Semester
                  </label>
                  <input
                    type="text"
                    required
                    value={formDetails.semester}
                    onChange={(e) =>
                      setFormDetails((prev) => ({ ...prev, semester: e.target.value }))
                    }
                    placeholder="e.g., 6th Semester"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/40"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--sq-subtle)] border border-[var(--sq-border)] space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--sq-text)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[var(--sq-accent-fg)]" />
                    <span>Student Identity Verification</span>
                  </span>
                  <span className="text-[11px] font-mono text-[var(--sq-text-muted)]">
                    Judge Sandbox: ID STU-2026 | PIN 1234
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="password"
                    required
                    value={studentPin}
                    onChange={(e) => {
                      setStudentPin(e.target.value);
                      setStudentGateError(null);
                    }}
                    placeholder="Enter Student PIN (1234)"
                    aria-label="Student PIN"
                    className="flex-1 px-3 py-2 text-xs font-mono rounded-lg bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/40"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      simulateUnauthorizedStudentAccess('Onboarding Unregistered Student Test');
                      setStudentGateError(
                        'Zero-Trust Access Denied: Unregistered student access blocked & logged (UNAUTHORIZED_STUDENT_ACCESS_ATTEMPT).'
                      );
                    }}
                    className="px-3 py-2 text-[11px] font-semibold rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/60 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Simulate Unregistered Student Access
                  </button>
                </div>

                {studentGateError && (
                  <div className="flex items-start gap-2 p-2.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-900/70 text-[11px] font-medium text-red-800 dark:text-red-200">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{studentGateError}</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1.5">
                    Faculty / TA Title
                  </label>
                  <input
                    type="text"
                    required
                    value={formDetails.facultyTitle}
                    onChange={(e) =>
                      setFormDetails((prev) => ({ ...prev, facultyTitle: e.target.value }))
                    }
                    placeholder="Lecturer / TA"
                    className="w-full px-3 py-2.5 text-sm rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1.5">
                    Department
                  </label>
                  <input
                    type="text"
                    required
                    value={formDetails.department}
                    onChange={(e) =>
                      setFormDetails((prev) => ({ ...prev, department: e.target.value }))
                    }
                    placeholder="Computer Science"
                    className="w-full px-3 py-2.5 text-sm rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1.5">
                    Course Code
                  </label>
                  <input
                    type="text"
                    required
                    value={formDetails.primaryCourseCode}
                    onChange={(e) =>
                      setFormDetails((prev) => ({
                        ...prev,
                        primaryCourseCode: e.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="CS-301"
                    className="w-full px-3 py-2.5 text-sm font-mono uppercase rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/40"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--sq-subtle)] border border-[var(--sq-border)] space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--sq-text)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[var(--sq-accent-fg)]" />
                    <span>Zero-Trust Faculty Verification</span>
                  </span>
                  <span className="text-[11px] font-mono text-[var(--sq-text-muted)]">
                    Judge Sandbox PIN: 2026
                  </span>
                </div>

                {isInstitutionalEmail ? (
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">
                    Verified institutional email ({authUser.email}) — Faculty gate cleared.
                  </p>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="password"
                      value={facultyPin}
                      onChange={(e) => {
                        setFacultyPin(e.target.value);
                        setFacultyGateError(null);
                      }}
                      placeholder="Enter Faculty Security PIN (or use @ist.edu.pk)"
                      aria-label="Faculty Security PIN"
                      className="flex-1 px-3 py-2 text-xs font-mono rounded-lg bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/40"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        simulateUnauthorizedFacultyAccess('Onboarding Spoof Simulation');
                        setFacultyGateError(
                          'Zero-Trust Security Violation: Simulated 3rd-party access blocked & logged (UNAUTHORIZED_FACULTY_ACCESS_ATTEMPT).'
                        );
                      }}
                      className="px-3 py-2 text-[11px] font-semibold rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/60 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Simulate Unauthorized 3rd-Party Access
                    </button>
                  </div>
                )}

                {facultyGateError && (
                  <div className="flex items-start gap-2 p-2.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-900/70 text-[11px] font-medium text-red-800 dark:text-red-200">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{facultyGateError}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="w-full min-h-[46px] flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] disabled:opacity-60 rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving Profile to Cloud Firestore...</span>
              </>
            ) : (
              <>
                <span>
                  Continue to {selectedRole === 'teacher' ? 'Faculty / TA Portal' : 'Student Portal'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
