import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { ThemeStyleSwitcher } from './ThemeStyleSwitcher';
import {
  GraduationCap,
  ShieldCheck,
  Mic,
  BarChart3,
  Radar,
  LogIn,
  Users,
  Sun,
  Moon,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  UserCheck,
  BookOpen,
  Lock,
  ShieldAlert,
  X,
} from 'lucide-react';

type SandboxTabId = 'bluff' | 'scorecard' | 'radar';
type BluffTestChoice = 'vague' | 'authentic';

export const LandingView: React.FC = () => {
  const {
    profile,
    toggleTheme,
    signInWithGoogle,
    isAuthLoading,
    enterStudentDemo,
    enterTeacherDemo,
    authUser,
    isFacultyVerified,
    isStudentVerified,
    facultyLockoutUntil,
    studentLockoutUntil,
    verifyFacultyAccess,
    verifyStudentAccess,
    simulateUnauthorizedFacultyAccess,
    simulateUnauthorizedStudentAccess,
  } = useApp();

  const [sandboxTab, setSandboxTab] = useState<SandboxTabId>('bluff');
  const [showFacultyGate, setShowFacultyGate] = useState(false);
  const [facultyPinInput, setFacultyPinInput] = useState('');
  const [facultyEmailInput, setFacultyEmailInput] = useState('');
  const [facultyGateError, setFacultyGateError] = useState<string | null>(null);

  const [showStudentGate, setShowStudentGate] = useState(false);
  const [studentIdInput, setStudentIdInput] = useState('');
  const [studentPinInput, setStudentPinInput] = useState('');
  const [studentGateError, setStudentGateError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const hasLock =
      (facultyLockoutUntil && facultyLockoutUntil > Date.now()) ||
      (studentLockoutUntil && studentLockoutUntil > Date.now());
    if (!hasLock) return;
    const t = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [facultyLockoutUntil, studentLockoutUntil]);

  const facultyLockSec =
    facultyLockoutUntil && facultyLockoutUntil > nowMs
      ? Math.ceil((facultyLockoutUntil - nowMs) / 1000)
      : 0;
  const studentLockSec =
    studentLockoutUntil && studentLockoutUntil > nowMs
      ? Math.ceil((studentLockoutUntil - nowMs) / 1000)
      : 0;

  const handleOpenStudentPortal = () => {
    if (isStudentVerified) {
      enterStudentDemo();
      return;
    }
    setStudentGateError(null);
    setShowStudentGate(true);
  };

  const handleVerifyStudentGate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = verifyStudentAccess({
      rollOrEmail: studentIdInput,
      pin: studentPinInput,
    });
    if (!res.ok) {
      setStudentGateError(res.error || 'Zero-Trust Access Denied.');
      return;
    }
    setShowStudentGate(false);
    enterStudentDemo({ rollOrEmail: studentIdInput, pin: studentPinInput });
  };

  const handleOpenFacultyPortal = () => {
    const emailOk = Boolean(authUser?.email?.toLowerCase().endsWith('@ist.edu.pk'));
    if (isFacultyVerified || emailOk) {
      enterTeacherDemo();
      return;
    }
    setFacultyGateError(null);
    setShowFacultyGate(true);
  };

  const handleVerifyFacultyGate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = verifyFacultyAccess({
      pin: facultyPinInput,
      email: facultyEmailInput || authUser?.email || undefined,
    });
    if (!res.ok) {
      setFacultyGateError(res.error || 'Zero-Trust Security Violation: Access Denied.');
      return;
    }
    setShowFacultyGate(false);
    enterTeacherDemo(facultyPinInput || '2026');
  };
  const [bluffChoice, setBluffChoice] = useState<BluffTestChoice>('vague');
  const [expandedTurn, setExpandedTurn] = useState<number | null>(1);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--sq-canvas)] text-[var(--sq-text)] transition-colors duration-200">
      {/* Crisp UMS Cover Header */}
      <header className="sticky top-0 z-30 bg-[var(--sq-surface)]/92 backdrop-blur-md border-b border-[var(--sq-border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--sq-accent)] text-white flex items-center justify-center shadow-xs shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-lg font-bold tracking-tight font-display text-[var(--sq-text)] whitespace-nowrap">
                StudyQuest
              </span>
              <span className="hidden sm:inline text-xs font-medium text-[var(--sq-text-muted)] whitespace-nowrap">
                · AI Oral Defense &amp; Academic Integrity
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="hidden sm:block">
              <ThemeStyleSwitcher compact />
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark or light mode"
              title={`Switch to ${profile.theme === 'light' ? 'Dark' : 'Light'} Mode`}
              className="p-2 min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[var(--sq-text-secondary)] hover:text-[var(--sq-text)] hover:bg-[var(--sq-subtle)] border border-transparent hover:border-[var(--sq-border)] transition-colors cursor-pointer"
            >
              {profile.theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {authUser ? (
              <button
                type="button"
                onClick={handleOpenStudentPortal}
                className="flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] text-xs font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Open Portal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={isAuthLoading}
                className="flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] text-xs font-semibold text-[var(--sq-text)] bg-[var(--sq-subtle)] hover:bg-[var(--sq-elevated)] border border-[var(--sq-border-strong)] rounded-lg transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {isAuthLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--sq-accent-fg)]" />
                ) : (
                  <LogIn className="w-3.5 h-3.5 text-[var(--sq-accent-fg)]" />
                )}
                <span>Sign in with Google</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Spacious Hero + Interactive Live Sandbox */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-14">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Column: Crisp Value Prop, Google Sign-In & Two Clear Portal Entry Cards */}
          <div className="lg:col-span-6 space-y-8">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--sq-accent-soft)] border border-[var(--sq-accent-border)] text-xs font-semibold text-[var(--sq-accent-fg)]">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>AI Oral Defense &amp; Academic Integrity Platform</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight font-display leading-[1.12] text-[var(--sq-text)]">
                Verify real understanding across every{' '}
                <span className="text-[var(--sq-accent-fg)]">course &amp; viva</span>.
              </h1>

              <p className="text-sm sm:text-base text-[var(--sq-text-secondary)] max-w-xl leading-relaxed">
                Faculty publish lecture slides and Class Viva codes; students defend code or notes
                in live Oral Vivas with bluff detection and earn verified competency scorecards.
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  disabled={isAuthLoading}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isAuthLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <LogIn className="w-4 h-4" />
                  )}
                  <span>Sign in with Google</span>
                </button>
                <span className="text-xs text-[var(--sq-text-muted)]">
                  Or preview either university portal directly below:
                </span>
              </div>
            </div>

            {/* Two Clean Portal Entry Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={handleOpenStudentPortal}
                className="group text-left p-5 rounded-2xl bg-[var(--sq-surface)] border border-[var(--sq-border)] hover:border-[var(--sq-accent)] shadow-xs transition-all cursor-pointer space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-[var(--sq-accent-soft)] text-[var(--sq-accent-fg)] flex items-center justify-center">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <ArrowRight className="w-4 h-4 text-[var(--sq-text-muted)] group-hover:text-[var(--sq-accent-fg)] group-hover:translate-x-0.5 transition-all" />
                </div>
                <div>
                  <div className="text-base font-bold font-display text-[var(--sq-text)]">
                    Student Portal
                  </div>
                  <p className="text-xs text-[var(--sq-text-secondary)] mt-1 leading-relaxed">
                    Course load, lecture slide decks, focus timer, and live Oral Viva defense.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={handleOpenFacultyPortal}
                className="group text-left p-5 rounded-2xl bg-[var(--sq-surface)] border border-[var(--sq-border)] hover:border-[var(--sq-accent)] shadow-xs transition-all cursor-pointer space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-[var(--sq-subtle)] text-[var(--sq-accent-fg)] flex items-center justify-center border border-[var(--sq-border)]">
                    <Users className="w-5 h-5" />
                  </div>
                  <ArrowRight className="w-4 h-4 text-[var(--sq-text-muted)] group-hover:text-[var(--sq-accent-fg)] group-hover:translate-x-0.5 transition-all" />
                </div>
                <div>
                  <div className="text-base font-bold font-display text-[var(--sq-text)]">
                    Faculty / TA Portal
                  </div>
                  <p className="text-xs text-[var(--sq-text-secondary)] mt-1 leading-relaxed">
                    Publish lecture slides, issue Class Viva codes, and track section blindspots.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Right Column: Interactive Live Sandbox Widget */}
          <div className="lg:col-span-6 bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl shadow-sm overflow-hidden">
            {/* Sandbox Header + 3 Interactive Tabs */}
            <div className="p-4 sm:p-5 bg-[var(--sq-subtle)]/70 border-b border-[var(--sq-border)] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--sq-accent-fg)]">
                  Interactive Live Sandbox
                </span>
                <span className="text-[11px] font-mono text-[var(--sq-text-muted)]">
                  CS-301 · Click tabs to test
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)]">
                {[
                  { id: 'bluff' as SandboxTabId, label: 'Bluff Detector', icon: Mic },
                  { id: 'scorecard' as SandboxTabId, label: 'Scorecard Audit', icon: BarChart3 },
                  { id: 'radar' as SandboxTabId, label: 'Class Radar', icon: Radar },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const isActive = sandboxTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSandboxTab(tab.id)}
                      aria-pressed={isActive}
                      className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-[var(--sq-accent)] text-white shadow-2xs'
                          : 'text-[var(--sq-text-secondary)] hover:text-[var(--sq-text)] hover:bg-[var(--sq-subtle)]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sandbox Body */}
            <div className="p-5 sm:p-6">
              {sandboxTab === 'bluff' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-[var(--sq-subtle)] border border-[var(--sq-border)] space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-[var(--sq-accent-fg)]">
                        Examiner Prompt · Graph Shortest Paths
                      </span>
                      <span className="font-mono text-[var(--sq-text-muted)]">
                        CS301_Slides.pdf:p12
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-[var(--sq-text)] leading-relaxed">
                      Why does Dijkstra&apos;s greedy settled-set invariant break if even a single
                      negative-weight edge exists downstream?
                    </p>
                  </div>

                  {/* Interactive Demo Answer Buttons */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sq-text-muted)]">
                      Simulate Student Response:
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setBluffChoice('vague')}
                        aria-pressed={bluffChoice === 'vague'}
                        className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer text-left flex items-center gap-2 ${
                          bluffChoice === 'vague'
                            ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-400 text-amber-900 dark:text-amber-200'
                            : 'bg-[var(--sq-canvas)] border-[var(--sq-border)] text-[var(--sq-text-secondary)] hover:border-[var(--sq-border-strong)]'
                        }`}
                      >
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>Test Vague Student Answer</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setBluffChoice('authentic')}
                        aria-pressed={bluffChoice === 'authentic'}
                        className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer text-left flex items-center gap-2 ${
                          bluffChoice === 'authentic'
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-900 dark:text-emerald-200'
                            : 'bg-[var(--sq-canvas)] border-[var(--sq-border)] text-[var(--sq-text-secondary)] hover:border-[var(--sq-border-strong)]'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Test Authentic Code Trace</span>
                      </button>
                    </div>
                  </div>

                  {/* Live Examiner Evaluation Output */}
                  {bluffChoice === 'vague' ? (
                    <div className="space-y-2.5">
                      <div className="p-3 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-xs text-[var(--sq-text-secondary)] italic">
                        &ldquo;Because Dijkstra is a greedy algorithm and negative numbers mess up the
                        minimum distance calculation.&rdquo;
                      </div>
                      <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold text-red-700 dark:text-red-300">
                          <span className="flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                            <span>Bluff Alert Triggered</span>
                          </span>
                          <span className="font-mono tabular-nums">Depth: 32%</span>
                        </div>
                        <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                          Surface phrasing detected: answer states &ldquo;messes up&rdquo; without
                          proving why a settled vertex <code className="font-mono">u</code> can
                          later receive a shorter path via an unsettled vertex{' '}
                          <code className="font-mono">y</code> with <code className="font-mono">w &lt; 0</code>.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="p-3 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-xs text-[var(--sq-text-secondary)]">
                        &ldquo;When <code className="font-mono">u</code> is popped from the min-heap,
                        Dijkstra locks <code className="font-mono">dist[u]</code> assuming any unseen
                        path leaves S via <code className="font-mono">y</code> where{' '}
                        <code className="font-mono">dist[y] &gt;= dist[u]</code>. A negative edge{' '}
                        <code className="font-mono">y→u</code> lets{' '}
                        <code className="font-mono">dist[y] + w &lt; dist[u]</code> after{' '}
                        <code className="font-mono">u</code> was settled.&rdquo;
                      </div>
                      <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800/60 space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold text-emerald-800 dark:text-emerald-300">
                          <span className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Verified Mastery</span>
                          </span>
                          <span className="font-mono tabular-nums">Depth: 94%</span>
                        </div>
                        <p className="text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed">
                          Authentic causal proof confirmed: student grounded the settled-set
                          invariant and showed the exact inequality violation when{' '}
                          <code className="font-mono">w &lt; 0</code>.
                        </p>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleOpenStudentPortal}
                    className="w-full py-2.5 text-xs font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <span>Try Full Oral Viva in Student Portal</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {sandboxTab === 'scorecard' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-[var(--sq-subtle)] border border-[var(--sq-border)] space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-[11px] font-mono text-[var(--sq-text-muted)]">
                          Certificate ID · SQ-VIVA-H42M19
                        </div>
                        <div className="text-sm font-bold text-[var(--sq-text)] font-display">
                          Competent Mastery · CS 301
                        </div>
                      </div>
                      <div className="text-2xl font-extrabold font-display text-[var(--sq-accent-fg)] tabular-nums">
                        78%
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] font-semibold mb-1">
                        <span className="text-emerald-700 dark:text-emerald-300">
                          Deep Understanding: 78%
                        </span>
                        <span className="text-amber-700 dark:text-amber-300">
                          Surface Recall: 22%
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-amber-100 dark:bg-amber-950 overflow-hidden flex">
                        <div className="bg-emerald-600 h-full" style={{ width: '78%' }} />
                        <div className="bg-amber-500 h-full" style={{ width: '22%' }} />
                      </div>
                    </div>
                  </div>

                  {/* Clickable Expandable Turn Accordions Preview */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sq-text-muted)]">
                      Turn-by-Turn Forensic Audit (Click to expand):
                    </div>
                    {[
                      {
                        num: 1,
                        title: 'Q1 · Priority Queue Stale Entries',
                        score: 92,
                        bluff: false,
                        question:
                          'Why check `if (d > dist[u]) continue;` after popping from std::priority_queue?',
                        critique:
                          'Verified: traced duplicate heap entries arising from lazy deletion without decrease-key.',
                      },
                      {
                        num: 2,
                        title: 'Q2 · Negative Weight Counterexample',
                        score: 58,
                        bluff: true,
                        question:
                          'Construct a 3-node graph showing how a single negative edge breaks settled distance dist[C].',
                        critique:
                          'Bluff Flag: omitted concrete vertex weights demonstrating premature settling of vertex C.',
                      },
                    ].map((row) => {
                      const isOpen = expandedTurn === row.num;
                      return (
                        <div
                          key={row.num}
                          className="rounded-xl border border-[var(--sq-border)] bg-[var(--sq-canvas)] overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => setExpandedTurn(isOpen ? null : row.num)}
                            className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left text-xs font-semibold hover:bg-[var(--sq-subtle)] transition-colors cursor-pointer"
                          >
                            <span className="truncate text-[var(--sq-text)]">{row.title}</span>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`font-mono font-bold tabular-nums ${
                                  row.bluff
                                    ? 'text-amber-700 dark:text-amber-300'
                                    : 'text-emerald-700 dark:text-emerald-300'
                                }`}
                              >
                                {row.score}%
                              </span>
                              {isOpen ? (
                                <ChevronUp className="w-3.5 h-3.5 text-[var(--sq-text-muted)]" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 text-[var(--sq-text-muted)]" />
                              )}
                            </div>
                          </button>
                          {isOpen && (
                            <div className="px-3.5 pb-3 pt-1 border-t border-[var(--sq-border)] text-[11px] space-y-1 text-[var(--sq-text-secondary)]">
                              <div>
                                <strong className="text-[var(--sq-text)]">Prompt:</strong>{' '}
                                {row.question}
                              </div>
                              <div>
                                <strong className="text-[var(--sq-text)]">Audit:</strong>{' '}
                                {row.critique}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {sandboxTab === 'radar' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-[var(--sq-subtle)] border border-[var(--sq-border)] space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-bold text-[var(--sq-text)]">
                          Class Integrity Radar · <span className="font-mono text-[var(--sq-accent-fg)]">SQ-8492</span>
                        </div>
                        <div className="text-[11px] text-[var(--sq-text-muted)]">
                          CS-301 · Binary Search Tree Pointer Lab
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-[11px] font-bold text-red-700 dark:text-red-300">
                        <UserCheck className="w-3 h-3" />
                        <span>3 Escalated</span>
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-xs space-y-1">
                      <div className="font-bold text-red-800 dark:text-red-300">
                        Section-Wide Blindspot Alert (75% struggled)
                      </div>
                      <p className="text-[11px] text-red-900/90 dark:text-red-200/90 leading-relaxed">
                        Top Concept Gap: <span className="font-semibold">isValidBST Ancestor Bound Propagation</span> — flagged for next lecture review.
                      </p>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      {[
                        { name: 'Ayesha Siddiqui', roll: '2023-CS-041', score: '88% · Verified', ok: true },
                        { name: 'Hamza Raza', roll: '2023-CS-089', score: '54% · Escalated', ok: false },
                        { name: 'Bilal Tariq', roll: '2023-CS-114', score: '91% · Verified', ok: true },
                      ].map((row) => (
                        <div
                          key={row.roll}
                          className="flex items-center justify-between px-3 py-2 rounded-lg bg-[var(--sq-canvas)] border border-[var(--sq-border)]"
                        >
                          <span className="font-medium text-[var(--sq-text)]">
                            {row.name}{' '}
                            <span className="font-mono text-[11px] text-[var(--sq-text-muted)]">
                              ({row.roll})
                            </span>
                          </span>
                          <span
                            className={`font-bold tabular-nums ${
                              row.ok
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-red-700 dark:text-red-300'
                            }`}
                          >
                            {row.score}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleOpenFacultyPortal}
                    className="w-full py-2.5 text-xs font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <span>Open Faculty / TA Radar</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Quiet 3-Pillar Feature Strip */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2 border-t border-[var(--sq-border)]">
          {[
            {
              icon: BookOpen,
              title: 'Course Lecture Vault',
              body: 'Faculty publish lecture slides & lab PDFs per course; students defend them directly in Oral Viva.',
            },
            {
              icon: Mic,
              title: 'Adversarial Oral Examiner',
              body: 'Grounded strictly in the active file with live bluff alerts, voice input, and Roman Urdu clarifiers.',
            },
            {
              icon: BarChart3,
              title: 'Verified Integrity Analytics',
              body: 'Expandable turn audits, instructor escalations, and real-time section blindspot detection.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="p-5 rounded-2xl bg-[var(--sq-surface)] border border-[var(--sq-border)] space-y-2"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[var(--sq-accent-soft)] text-[var(--sq-accent-fg)] flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h2 className="text-sm font-bold font-display text-[var(--sq-text)]">
                    {item.title}
                  </h2>
                </div>
                <p className="text-xs text-[var(--sq-text-secondary)] leading-relaxed">
                  {item.body}
                </p>
              </div>
            );
          })}
        </section>
      </main>

      {/* Zero-Trust Faculty Verification Gate Modal */}
      {showFacultyGate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Zero-Trust Faculty Verification Gate"
        >
          <div className="w-full max-w-md rounded-2xl bg-[var(--sq-surface)] border border-[var(--sq-border)] shadow-2xl overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-slate-900/[0.04] via-[var(--sq-subtle)] to-indigo-500/[0.06] border-b border-[var(--sq-border)] flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[var(--sq-text)] font-display">
                    Faculty / TA Zero-Trust Gate
                  </h2>
                  <p className="text-xs text-[var(--sq-text-muted)] mt-0.5">
                    Institutional verification required to prevent unauthorized role spoofing.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowFacultyGate(false)}
                aria-label="Close verification gate"
                className="p-1.5 rounded-lg text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] hover:bg-[var(--sq-elevated)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleVerifyFacultyGate} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1">
                  Institutional Email (optional if using PIN)
                </label>
                <input
                  type="email"
                  value={facultyEmailInput}
                  onChange={(e) => {
                    setFacultyEmailInput(e.target.value);
                    setFacultyGateError(null);
                  }}
                  placeholder="lecturer@ist.edu.pk"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/40"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-[var(--sq-text-secondary)]">
                    Faculty Security PIN
                  </label>
                  <span className="text-[11px] font-mono text-[var(--sq-text-muted)]">
                    Judge Sandbox PIN: 2026
                  </span>
                </div>
                <input
                  type="password"
                  value={facultyPinInput}
                  onChange={(e) => {
                    setFacultyPinInput(e.target.value);
                    setFacultyGateError(null);
                  }}
                  placeholder="Enter PIN (e.g. 2026)"
                  className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/40"
                />
              </div>

              {facultyLockSec > 0 && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-900/70 text-xs font-semibold text-amber-800 dark:text-amber-200">
                  <Lock className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Brute-Force Lockout Active: Gate locked for {facultyLockSec}s after 3 failed PIN attempts.
                  </span>
                </div>
              )}

              {facultyGateError && facultyLockSec === 0 && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-900/70 text-xs font-medium text-red-800 dark:text-red-200">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{facultyGateError}</span>
                </div>
              )}

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="submit"
                  disabled={facultyLockSec > 0}
                  className="w-full min-h-[42px] flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Verify &amp; Enter Faculty / TA Portal</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    simulateUnauthorizedFacultyAccess('3rd-Party Spoof Test (Landing Gate)');
                    setFacultyGateError(
                      'Zero-Trust Security Violation: Unauthorized 3rd-party access blocked & logged (UNAUTHORIZED_FACULTY_ACCESS_ATTEMPT).'
                    );
                  }}
                  className="w-full min-h-[38px] flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-semibold rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/60 transition-colors cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Simulate Unauthorized 3rd-Party Access</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student Identity Verification Gate Modal */}
      {showStudentGate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Student Identity Verification Gate"
        >
          <div className="w-full max-w-md rounded-2xl bg-[var(--sq-surface)] border border-[var(--sq-border)] shadow-2xl overflow-hidden">
            <div className="p-5 bg-[var(--sq-subtle)] border-b border-[var(--sq-border)] flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[var(--sq-accent)] text-white flex items-center justify-center shrink-0">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[var(--sq-text)] font-display">
                    Student Identity Verification Gate
                  </h2>
                  <p className="text-xs text-[var(--sq-text-muted)] mt-0.5">
                    Enter your Student Roll ID / Email and PIN to access the Student Portal.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowStudentGate(false)}
                aria-label="Close student verification gate"
                className="p-1.5 rounded-lg text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] hover:bg-[var(--sq-elevated)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleVerifyStudentGate} className="p-5 space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-[var(--sq-text-secondary)]">
                    Student Roll ID / Email
                  </label>
                  <span className="text-[11px] font-mono text-[var(--sq-text-muted)]">
                    Judge Sandbox: ID STU-2026 | PIN 1234
                  </span>
                </div>
                <input
                  type="text"
                  required
                  value={studentIdInput}
                  onChange={(e) => {
                    setStudentIdInput(e.target.value);
                    setStudentGateError(null);
                  }}
                  placeholder="250101@ist.edu.pk or STU-2026"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/40"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1">
                  Student PIN
                </label>
                <input
                  type="password"
                  required
                  value={studentPinInput}
                  onChange={(e) => {
                    setStudentPinInput(e.target.value);
                    setStudentGateError(null);
                  }}
                  placeholder="Enter Student PIN (1234)"
                  className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/40"
                />
              </div>

              {studentLockSec > 0 && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-900/70 text-xs font-semibold text-amber-800 dark:text-amber-200">
                  <Lock className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Brute-Force Lockout Active: Gate locked for {studentLockSec}s after 3 failed PIN attempts.
                  </span>
                </div>
              )}

              {studentGateError && studentLockSec === 0 && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-900/70 text-xs font-medium text-red-800 dark:text-red-200">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{studentGateError}</span>
                </div>
              )}

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="submit"
                  disabled={studentLockSec > 0}
                  className="w-full min-h-[42px] flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Verify &amp; Enter Student Portal</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    simulateUnauthorizedStudentAccess('Unregistered Student Spoof (Landing Gate)');
                    setStudentGateError(
                      'Zero-Trust Access Denied: Unregistered student access blocked & logged (UNAUTHORIZED_STUDENT_ACCESS_ATTEMPT).'
                    );
                  }}
                  className="w-full min-h-[38px] flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-semibold rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/60 transition-colors cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Simulate Unregistered Student Access</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
