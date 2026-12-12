/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
import { DashboardView } from './components/DashboardView';
import { CoursesView } from './components/CoursesView';
import { StudyTimerView } from './components/StudyTimerView';
import { DailyLogView } from './components/DailyLogView';
import { RpgQuestsView } from './components/RpgQuestsView';
import { OralVivaView } from './components/OralVivaView';
import { CourseModal } from './components/CourseModal';
import { CalculatorModal } from './components/CalculatorModal';
import { ManualLogModal } from './components/ManualLogModal';
import { VerificationCertificateModal } from './components/VerificationCertificateModal';
import { LandingView } from './components/LandingView';
import { RoleOnboardingModal } from './components/RoleOnboardingModal';
import { TeacherPortalView } from './components/TeacherPortalView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GraduationCap, ArrowLeft, ShieldAlert, LogOut } from 'lucide-react';

const TAB_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  courses: 'Courses & Credits',
  timer: 'Study Timer',
  logs: 'Daily Logs',
  quests: 'RPG Quests',
  viva: 'Oral Viva',
  'teacher-radar': 'Class Integrity Radar',
  'teacher-create': 'Create Viva Exam',
  'teacher-materials': 'Course Materials & Slides',
  'teacher-roster': 'Enrolled Roster',
  'teacher-scorecards': 'Verified Scorecards',
};

const MainContent: React.FC = () => {
  const {
    activeTab,
    totalCreditHours,
    canGoBack,
    goBack,
    navigationHistory,
    appEntryMode,
    userRole,
    itAuditSession,
    endITAuditMode,
    subscriptionTier,
    setSubscriptionTier,
  } = useApp();
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(true);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [auditRemainingSec, setAuditRemainingSec] = useState<number>(0);

  useEffect(() => {
    if (!itAuditSession?.isActive) {
      setAuditRemainingSec(0);
      return;
    }
    const updateRemaining = () => {
      const rem = Math.max(0, Math.floor((itAuditSession.expiresAt - Date.now()) / 1000));
      setAuditRemainingSec(rem);
      if (rem <= 0) {
        endITAuditMode();
      }
    };
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [endITAuditMode, itAuditSession]);

  const auditMm = String(Math.floor(auditRemainingSec / 60)).padStart(2, '0');
  const auditSs = String(auditRemainingSec % 60).padStart(2, '0');

  if (appEntryMode === 'landing') {
    return (
      <>
        <LandingView />
        <RoleOnboardingModal />
        <VerificationCertificateModal />
        <ToastContainer />
      </>
    );
  }

  const defaultBackLabel = userRole === 'teacher' ? 'Class Integrity Radar' : 'Dashboard';
  const previousTab =
    navigationHistory.length > 1
      ? navigationHistory[navigationHistory.length - 2]
      : userRole === 'teacher'
      ? 'teacher-radar'
      : 'dashboard';

  const handleToggleSidebar = () => {
    if (window.innerWidth < 768) {
      setIsMobileSidebarOpen((prev) => !prev);
    } else {
      setIsSidebarExpanded((prev) => !prev);
    }
  };

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip bg-[var(--sq-canvas)] text-[var(--sq-text)] transition-colors duration-200">
      {itAuditSession?.isActive && (
        <div
          role="status"
          className="sticky top-0 z-50 bg-indigo-700 text-white px-4 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2 shadow-sm"
        >
          <div className="flex items-center gap-2 min-w-0">
            <ShieldAlert className="w-4 h-4 shrink-0 text-amber-300" />
            <span className="truncate">
              IT-Authorized Faculty Audit Mode ({auditMm}:{auditSs} remaining) — Read-Only | Token:{' '}
              <span className="font-mono font-bold text-amber-200">{itAuditSession.token}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={endITAuditMode}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-3 h-3" />
            <span>Exit Audit Mode</span>
          </button>
        </div>
      )}

      {/* Clean Top Header Bar */}
      <Navbar
        isSidebarExpanded={isSidebarExpanded}
        onToggleSidebar={handleToggleSidebar}
        isMobileSidebarOpen={isMobileSidebarOpen}
        subscriptionTier={subscriptionTier}
        onChangeSubscriptionTier={setSubscriptionTier}
      />

      {/* Left Collapsible Sidebar + Main Content Area */}
      <div className="flex-1 flex min-w-0">
        <Sidebar
          isExpanded={isSidebarExpanded}
          onToggleExpanded={() => setIsSidebarExpanded((prev) => !prev)}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          {/* Main View Container */}
          <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
            {canGoBack && (
              <div className="mb-4 flex items-center">
                <button
                  type="button"
                  onClick={goBack}
                  title={`Back to ${TAB_LABELS[previousTab] || defaultBackLabel}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-xl bg-[var(--sq-surface)] border border-[var(--sq-border)] text-xs font-semibold text-[var(--sq-text-secondary)] hover:text-[var(--sq-accent-fg)] hover:border-[var(--sq-accent-border)] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                  <span className="text-[var(--sq-text-muted)] font-normal hidden sm:inline">
                    · {TAB_LABELS[previousTab] || defaultBackLabel}
                  </span>
                </button>
              </div>
            )}

            {userRole === 'teacher' ? (
              <TeacherPortalView subscriptionTier={subscriptionTier} />
            ) : (
              <>
                {activeTab === 'dashboard' && <DashboardView subscriptionTier={subscriptionTier} />}
                {activeTab === 'courses' && <CoursesView subscriptionTier={subscriptionTier} />}
                {activeTab === 'timer' && <StudyTimerView />}
                {activeTab === 'logs' && <DailyLogView />}
                {activeTab === 'quests' && <RpgQuestsView />}
                <div className={activeTab === 'viva' ? 'block' : 'hidden'}>
                  <OralVivaView subscriptionTier={subscriptionTier} />
                </div>
              </>
            )}
          </main>

          {/* Quiet, clean academic footer */}
          <footer className="border-t border-[var(--sq-border)] py-5 bg-[var(--sq-surface)]/70 transition-colors">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--sq-text-muted)]">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-[var(--sq-accent-fg)]" />
                <span className="font-semibold text-[var(--sq-text)]">StudyQuest</span>
                <span>· Academic Mastery &amp; Course Command</span>
              </div>

              <div className="flex items-center gap-4">
                <span className="tabular-nums">{totalCreditHours} Enrolled Credits</span>
                <span aria-hidden="true">·</span>
                <span>Academic Year 2026</span>
              </div>
            </div>
          </footer>
        </div>
      </div>

      {/* Modals & Toasts */}
      <CourseModal />
      <CalculatorModal />
      <ManualLogModal />
      <VerificationCertificateModal />
      <RoleOnboardingModal />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <MainContent />
      </AppProvider>
    </ErrorBoundary>
  );
}
