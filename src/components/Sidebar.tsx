import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ThemeStyleSwitcher } from './ThemeStyleSwitcher';
import {
  LayoutDashboard,
  BookOpen,
  Timer,
  CalendarDays,
  Award,
  Mic,
  GraduationCap,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  Download,
  Radar,
  FilePlus2,
  ShieldCheck,
  ArrowLeftRight,
  FolderOpen,
  Users,
} from 'lucide-react';
import type { AppTab } from '../context/AppContext';

interface SidebarProps {
  isExpanded: boolean;
  onToggleExpanded: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export const SIDEBAR_NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'courses', label: 'Courses & Credits', icon: BookOpen },
  { id: 'timer', label: 'Study Timer', icon: Timer },
  { id: 'logs', label: 'Daily Logs', icon: CalendarDays },
  { id: 'quests', label: 'RPG Quests', icon: Award },
  { id: 'viva', label: 'Oral Viva', icon: Mic },
] as const;

export const TEACHER_NAV_ITEMS = [
  { id: 'teacher-radar', label: 'Class Integrity Radar', icon: Radar },
  { id: 'teacher-create', label: 'Create Viva Exam', icon: FilePlus2 },
  { id: 'teacher-materials', label: 'Course Materials & Slides', icon: FolderOpen },
  { id: 'teacher-roster', label: 'Enrolled Roster', icon: Users },
  { id: 'teacher-scorecards', label: 'Verified Scorecards', icon: ShieldCheck },
] as const;

export const Sidebar: React.FC<SidebarProps> = ({
  isExpanded,
  onToggleExpanded,
  isMobileOpen,
  onCloseMobile,
}) => {
  const {
    activeTab,
    setActiveTab,
    profile,
    totalCreditHours,
    userRole,
    roleDetails,
    authUser,
    returnToCoverPage,
    itAuditSession,
    endITAuditMode,
  } = useApp();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);

  const installTooltip = isInstalled
    ? 'StudyQuest is already installed on this device'
    : isInstallable
    ? 'Install StudyQuest App'
    : isIOS
    ? 'Tap Share → Add to Home Screen in Safari'
    : 'Use your browser menu (Install / Add to Home Screen) to install StudyQuest';

  const handleInstallClick = () => {
    if (!isInstalled && isInstallable) {
      void install();
      return;
    }
    setShowIOSGuide(true);
  };

  const navItems = userRole === 'teacher' ? TEACHER_NAV_ITEMS : SIDEBAR_NAV_ITEMS;
  const portalLabel = userRole === 'teacher' ? 'Faculty / TA Portal' : 'Student Portal';
  const displayTitleName = authUser?.displayName || profile.name;
  const subtitleSummary =
    userRole === 'teacher'
      ? `${roleDetails.facultyTitle} · ${roleDetails.primaryCourseCode}`
      : `${totalCreditHours} Credits · ${profile.xp.toLocaleString()} XP`;

  useEffect(() => {
    if (!isMobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileOpen, onCloseMobile]);

  const handleSelectTab = (tabId: AppTab) => {
    setActiveTab(tabId);
    onCloseMobile();
  };

  return (
    <>
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        aria-label="Primary navigation"
        className={`hidden md:flex flex-col shrink-0 sticky top-16 h-[calc(100vh-4rem)] bg-[var(--sq-surface)] border-r border-[var(--sq-border)] transition-[width] duration-200 ease-out select-none ${
          isExpanded ? 'w-64' : 'w-[72px]'
        }`}
      >
        <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
          {isExpanded && (
            <div className="px-3 pt-1 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--sq-text-muted)]">
              {portalLabel}
            </div>
          )}

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                title={!isExpanded ? item.label : undefined}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                className={`group w-full flex items-center min-h-[42px] rounded-xl text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sq-accent)]/40 ${
                  isExpanded ? 'px-3 gap-3 justify-start' : 'px-0 justify-center'
                } ${
                  isActive
                    ? 'bg-[var(--sq-accent-soft)] text-[var(--sq-accent-fg)] font-semibold border border-[var(--sq-accent-border)]'
                    : 'text-[var(--sq-text-secondary)] hover:text-[var(--sq-text)] hover:bg-[var(--sq-subtle)] border border-transparent font-medium'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                    isActive
                      ? 'text-[var(--sq-accent-fg)]'
                      : 'text-[var(--sq-text-muted)] group-hover:text-[var(--sq-text)]'
                  }`}
                />
                {isExpanded && <span className="truncate whitespace-nowrap">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-[var(--sq-border)] space-y-2">
          {isExpanded && (
            <div className="px-3 py-2.5 rounded-xl bg-[var(--sq-subtle)] border border-[var(--sq-border)] text-xs">
              <div className="font-semibold text-[var(--sq-text)] truncate">
                {displayTitleName}
              </div>
              <div className="text-[11px] text-[var(--sq-text-muted)] mt-0.5 tabular-nums truncate">
                {subtitleSummary}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              if (itAuditSession?.isActive) {
                endITAuditMode();
                onCloseMobile();
              } else {
                setShowSignOutConfirm(true);
              }
            }}
            title={itAuditSession?.isActive ? 'Exit IT Audit Mode' : 'Return to Cover Page'}
            aria-label={itAuditSession?.isActive ? 'Exit IT Audit Mode' : 'Return to Cover Page'}
            className={`w-full flex items-center min-h-[38px] rounded-xl text-xs font-semibold text-[var(--sq-text-secondary)] bg-[var(--sq-canvas)] border border-[var(--sq-border)] hover:border-[var(--sq-accent-border)] hover:text-[var(--sq-accent-fg)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sq-accent)]/40 ${
              isExpanded ? 'px-3 gap-2.5 justify-start' : 'px-0 justify-center'
            }`}
          >
            <ArrowLeftRight className="w-4 h-4 shrink-0 text-[var(--sq-accent-fg)]" />
            {isExpanded && (
              <span className="whitespace-nowrap truncate">
                {itAuditSession?.isActive
                  ? 'Exit IT Audit Mode'
                  : userRole === 'teacher'
                  ? 'Return to Cover'
                  : 'Cover Page'}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleInstallClick}
            title={installTooltip}
            aria-label="Install App"
            className={`w-full flex items-center min-h-[38px] rounded-xl text-xs font-semibold text-[var(--sq-accent-fg)] bg-[var(--sq-accent-soft)] border border-[var(--sq-accent-border)] hover:opacity-90 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sq-accent)]/40 ${
              isExpanded ? 'px-3 gap-2.5 justify-start' : 'px-0 justify-center'
            }`}
          >
            <Download className="w-4 h-4 shrink-0" />
            {isExpanded && <span className="whitespace-nowrap">Install App</span>}
          </button>

          <button
            type="button"
            onClick={onToggleExpanded}
            title={isExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
            aria-label={isExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
            className={`w-full flex items-center min-h-[38px] rounded-xl text-xs font-medium text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] hover:bg-[var(--sq-subtle)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sq-accent)]/40 ${
              isExpanded ? 'px-3 gap-2.5 justify-start' : 'px-0 justify-center'
            }`}
          >
            {isExpanded ? (
              <>
                <PanelLeftClose className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">Collapse Sidebar</span>
              </>
            ) : (
              <PanelLeftOpen className="w-4 h-4 shrink-0" />
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />

          <aside className="relative z-10 w-68 max-w-[84vw] h-full bg-[var(--sq-surface)] border-r border-[var(--sq-border)] shadow-2xl flex flex-col">
            <div className="h-16 px-4 flex items-center justify-between border-b border-[var(--sq-border)]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[var(--sq-accent)] text-white flex items-center justify-center shadow-xs">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-base font-bold text-[var(--sq-text)] font-display leading-tight">
                    StudyQuest
                  </div>
                  <div className="text-[11px] text-[var(--sq-text-muted)] leading-tight">
                    {userRole === 'teacher'
                      ? `${roleDetails.facultyTitle} Portal`
                      : `Lv.${profile.level} ${profile.title}`}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg text-[var(--sq-text-secondary)] hover:text-[var(--sq-text)] hover:bg-[var(--sq-subtle)] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
              <div className="px-3 pt-1 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--sq-text-muted)]">
                {portalLabel}
              </div>
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full flex items-center gap-3 px-3 min-h-[44px] rounded-xl text-sm transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[var(--sq-accent-soft)] text-[var(--sq-accent-fg)] font-semibold border border-[var(--sq-accent-border)]'
                        : 'text-[var(--sq-text-secondary)] hover:text-[var(--sq-text)] hover:bg-[var(--sq-subtle)] border border-transparent font-medium'
                    }`}
                  >
                    <Icon
                      className={`w-[18px] h-[18px] shrink-0 ${
                        isActive ? 'text-[var(--sq-accent-fg)]' : 'text-current'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}

              <div className="pt-3 px-1 sm:hidden">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--sq-text-muted)] mb-1.5 px-2">
                  Theme Style
                </div>
                <ThemeStyleSwitcher />
              </div>
            </nav>

            <div className="p-3 border-t border-[var(--sq-border)] space-y-2">
              <button
                type="button"
                onClick={() => {
                  if (itAuditSession?.isActive) {
                    endITAuditMode();
                    onCloseMobile();
                  } else {
                    setShowSignOutConfirm(true);
                  }
                }}
                className="w-full flex items-center justify-center gap-2 px-3 min-h-[40px] rounded-xl text-xs font-semibold text-[var(--sq-text-secondary)] bg-[var(--sq-canvas)] border border-[var(--sq-border)] hover:border-[var(--sq-accent-border)] transition-colors cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4 text-[var(--sq-accent-fg)]" />
                <span>
                  {itAuditSession?.isActive
                    ? 'Exit IT Audit Mode'
                    : userRole === 'teacher'
                    ? 'Return to Cover'
                    : 'Cover Page'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleInstallClick}
                title={installTooltip}
                aria-label="Install App"
                className="w-full flex items-center justify-center gap-2 px-3 min-h-[42px] rounded-xl text-xs font-semibold text-[var(--sq-accent-fg)] bg-[var(--sq-accent-soft)] border border-[var(--sq-accent-border)] transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Install App</span>
              </button>
              <div className="px-3 py-2.5 rounded-xl bg-[var(--sq-subtle)] border border-[var(--sq-border)] text-xs">
                <div className="font-semibold text-[var(--sq-text)] truncate">
                  {displayTitleName}
                </div>
                <div className="text-[11px] text-[var(--sq-text-muted)] mt-0.5 tabular-nums truncate">
                  {subtitleSummary}
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* iOS Safari Add to Home Screen Modal */}
      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install StudyQuest on iOS"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[var(--sq-surface)] border border-[var(--sq-border)] p-6 shadow-xl space-y-3">
            <h3 className="text-base font-bold text-[var(--sq-text)] font-display">
              {isInstalled ? 'StudyQuest Already Installed' : 'Install StudyQuest App'}
            </h3>
            <p className="text-xs text-[var(--sq-text-secondary)] leading-relaxed">
              {isInstalled ? (
                <>StudyQuest is already installed and running as an app on this device.</>
              ) : isIOS ? (
                <>
                  1. Tap the <strong>Share</strong> icon in the Safari toolbar.
                  <br />
                  2. Scroll down and tap <strong>Add to Home Screen</strong>.
                </>
              ) : (
                <>
                  Open your browser&apos;s address bar or menu and select{' '}
                  <strong>Install StudyQuest</strong> or <strong>Add to Home Screen</strong>.
                </>
              )}
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[42px] rounded-xl bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}

      {/* Mandatory Sign-Out Confirmation Modal */}
      {showSignOutConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Sign Out"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[var(--sq-surface)] border border-[var(--sq-border)] p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-[var(--sq-text)] font-display">
              Security Notice
            </h3>
            <p className="text-xs text-[var(--sq-text-secondary)] leading-relaxed">
              Security Notice: Returning to the Cover Page will sign you out and terminate your active session. Confirm Sign Out?
            </p>
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowSignOutConfirm(false)}
                className="flex-1 min-h-[40px] rounded-xl bg-[var(--sq-subtle)] hover:bg-[var(--sq-elevated)] border border-[var(--sq-border)] text-xs font-semibold text-[var(--sq-text)] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSignOutConfirm(false);
                  onCloseMobile();
                  void returnToCoverPage();
                }}
                className="flex-1 min-h-[40px] rounded-xl bg-red-600 hover:bg-red-700 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                Confirm Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
