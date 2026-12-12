import React from 'react';
import { useApp } from '../context/AppContext';
import { ThemeStyleSwitcher } from './ThemeStyleSwitcher';
import { SubscriptionTier } from '../types';
import {
  GraduationCap,
  Sun,
  Moon,
  Play,
  Flame,
  LogIn,
  LogOut,
  Loader2,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Crown,
} from 'lucide-react';

interface NavbarProps {
  isSidebarExpanded: boolean;
  onToggleSidebar: () => void;
  isMobileSidebarOpen: boolean;
  subscriptionTier?: SubscriptionTier;
  onChangeSubscriptionTier?: (tier: SubscriptionTier) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  isSidebarExpanded,
  onToggleSidebar,
  isMobileSidebarOpen,
  subscriptionTier: propTier,
  onChangeSubscriptionTier,
}) => {
  const {
    setActiveTab,
    profile,
    toggleTheme,
    startQuickTimer,
    authUser,
    isAuthLoading,
    isSyncingCloud,
    signInWithGoogle,
    signOutUser,
    isTimerRunning,
    timerMode,
    pomodoroIsRunning,
    pomodoroRemainingSeconds,
    stopwatchIsRunning,
    stopwatchElapsedSeconds,
    activeTimerCourse,
    userRole,
    subscriptionTier: contextTier,
    setSubscriptionTier: contextSetTier,
  } = useApp();

  const activeTier = propTier ?? contextTier;
  const handleTierChange = (tier: SubscriptionTier) => {
    if (onChangeSubscriptionTier) {
      onChangeSubscriptionTier(tier);
    } else {
      contextSetTier(tier);
    }
  };

  const liveTimerSeconds =
    pomodoroIsRunning && (timerMode === 'pomodoro' || !stopwatchIsRunning)
      ? pomodoroRemainingSeconds
      : stopwatchElapsedSeconds;
  const liveTimerFormatted = `${String(Math.floor(liveTimerSeconds / 60)).padStart(2, '0')}:${String(
    liveTimerSeconds % 60
  ).padStart(2, '0')}`;
  const liveCourseLabel = activeTimerCourse?.code || 'Study';

  const [avatarImgError, setAvatarImgError] = React.useState(false);

  React.useEffect(() => {
    setAvatarImgError(false);
  }, [authUser?.photoURL]);

  const isFaculty = userRole === 'teacher';

  return (
    <header className="sticky top-0 z-40 bg-[var(--sq-surface)]/92 backdrop-blur-md border-b border-[var(--sq-border)] transition-colors duration-200">
      <div className="w-full px-4 sm:px-6">
        <div className="flex items-center justify-between gap-3 h-16">
          {/* Left side: Decluttered role-specific institutional identity */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label={isSidebarExpanded ? 'Toggle navigation sidebar' : 'Expand navigation sidebar'}
              aria-expanded={isMobileSidebarOpen || isSidebarExpanded}
              title="Toggle navigation sidebar"
              className="p-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[var(--sq-text-secondary)] hover:text-[var(--sq-text)] hover:bg-[var(--sq-subtle)] border border-[var(--sq-border)] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sq-accent)]/40"
            >
              <Menu className="w-4 h-4 md:hidden" />
              {isSidebarExpanded ? (
                <PanelLeftClose className="w-4 h-4 hidden md:block" />
              ) : (
                <PanelLeftOpen className="w-4 h-4 hidden md:block" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab(isFaculty ? 'teacher-radar' : 'dashboard')}
              className="flex items-center gap-2.5 text-left group cursor-pointer focus-visible:outline-none min-w-0"
            >
              <div className="w-9 h-9 rounded-xl bg-[var(--sq-accent)] text-white flex items-center justify-center shadow-xs group-hover:bg-[var(--sq-accent-hover)] transition-colors shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-base sm:text-lg font-bold tracking-tight text-[var(--sq-text)] font-display whitespace-nowrap truncate">
                  StudyQuest
                </span>
                <span className="text-[var(--sq-border-strong)] hidden sm:inline">·</span>
                <span className="hidden sm:inline text-xs font-semibold text-[var(--sq-text-secondary)] whitespace-nowrap">
                  {isFaculty ? 'Faculty / TA Portal' : 'Student Portal'}
                </span>
                {!isFaculty && (
                  <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded-md bg-[var(--sq-accent-soft)] border border-[var(--sq-accent-border)] text-[11px] text-[var(--sq-accent-fg)] font-semibold whitespace-nowrap">
                    Lv.{profile.level} {profile.title}
                  </span>
                )}
              </div>
            </button>
          </div>

          {/* Right side: Strictly decluttered controls by role */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Student-only: Live Timer Pill (only when active) & Streak */}
            {!isFaculty && isTimerRunning && (
              <button
                type="button"
                onClick={() => setActiveTab('timer')}
                title={`Active Study Timer (${liveTimerFormatted} · ${liveCourseLabel}) — Click to open Study Timer`}
                className="flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-lg bg-[var(--sq-accent-soft)] border border-[var(--sq-accent-border)] text-[var(--sq-accent-fg)] text-xs font-bold font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="w-2 h-2 rounded-full bg-[var(--sq-accent)] animate-pulse shrink-0" />
                <span>{liveTimerFormatted}</span>
                <span className="hidden sm:inline font-sans font-semibold">
                  · {liveCourseLabel}
                </span>
              </button>
            )}

            {!isFaculty && (
              <div
                title={`Current active study streak: ${profile.currentStreak} day${profile.currentStreak === 1 ? '' : 's'}`}
                className="flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 text-xs font-semibold tabular-nums cursor-default shrink-0"
              >
                <Flame className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 fill-amber-500" />
                <span>{profile.currentStreak}d</span>
              </div>
            )}

            {/* SaaS Tier Segmented Toggle: Standard vs PRO (Judge Demo) */}
            <div
              role="group"
              aria-label="Subscription tier toggle"
              title={
                activeTier === 'pro'
                  ? 'StudyQuest PRO (Judge Demo) active: ML engines, unlimited syllabus decks, and CSV compliance exports unlocked'
                  : 'Standard tier active: PRO features show upgrade lock tooltips'
              }
              className="hidden sm:inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--sq-subtle)] border border-[var(--sq-border)] text-[11px] shrink-0"
            >
              <span className="hidden xl:inline text-[10px] font-semibold text-[var(--sq-text-muted)] pl-1.5 pr-1 whitespace-nowrap">
                Tier:
              </span>
              <button
                type="button"
                onClick={() => handleTierChange('standard')}
                aria-pressed={activeTier === 'standard'}
                className={`px-2 py-1 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeTier === 'standard'
                    ? 'bg-[var(--sq-surface)] text-[var(--sq-text)] border border-[var(--sq-border-strong)] shadow-xs'
                    : 'text-[var(--sq-text-muted)] hover:text-[var(--sq-text)]'
                }`}
              >
                Standard
              </button>
              <button
                type="button"
                onClick={() => handleTierChange('pro')}
                aria-pressed={activeTier === 'pro'}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  activeTier === 'pro'
                    ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/45 shadow-xs'
                    : 'text-[var(--sq-text-muted)] hover:text-amber-700 dark:hover:text-amber-300'
                }`}
              >
                <Crown className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="hidden lg:inline">PRO (Judge Demo)</span>
                <span className="lg:hidden">PRO</span>
              </button>
            </div>

            {/* Theme Style Switcher (UMS Academic vs Warm Studio) */}
            <div className="hidden md:block">
              <ThemeStyleSwitcher compact />
            </div>

            {/* Dark / Light Mode Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              title={`Switch to ${profile.theme === 'light' ? 'Dark' : 'Light'} Mode`}
              className="p-2 min-w-[34px] min-h-[34px] flex items-center justify-center text-[var(--sq-text-secondary)] hover:text-[var(--sq-text)] hover:bg-[var(--sq-subtle)] border border-transparent hover:border-[var(--sq-border)] rounded-lg transition-colors cursor-pointer shrink-0"
              aria-label="Toggle dark or light mode"
            >
              {profile.theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {/* Google Profile / Sign In */}
            {authUser ? (
              <div className="flex items-center gap-1.5 pl-1.5 pr-1 py-1 rounded-lg bg-[var(--sq-subtle)] border border-[var(--sq-border)] shrink-0">
                {authUser.photoURL && !avatarImgError ? (
                  <img
                    src={authUser.photoURL}
                    alt={authUser.displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarImgError(true)}
                    className="w-6 h-6 rounded-md object-cover shrink-0"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-md bg-[var(--sq-accent)] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    {authUser.displayName.charAt(0).toUpperCase()}
                  </div>
                )}
                <span className="hidden md:inline text-xs font-semibold text-[var(--sq-text)] max-w-[130px] truncate">
                  {authUser.displayName}
                </span>
                {isSyncingCloud && (
                  <Loader2
                    className="w-3 h-3 animate-spin text-[var(--sq-accent-fg)] shrink-0"
                    aria-label="Syncing to Cloud Firestore"
                  />
                )}
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  disabled={isAuthLoading}
                  title={`Signed in as ${authUser.displayName} — Sign Out`}
                  aria-label="Sign out"
                  className="flex items-center gap-1 px-1.5 py-1 text-[11px] font-medium text-[var(--sq-text-secondary)] hover:text-[var(--sq-accent-fg)] hover:bg-[var(--sq-elevated)] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={isAuthLoading}
                title="Sign in with Google to sync courses, XP, and verified scorecards to Cloud Firestore"
                aria-label="Sign in with Google"
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[34px] text-xs font-semibold text-[var(--sq-text)] bg-[var(--sq-subtle)] hover:bg-[var(--sq-elevated)] border border-[var(--sq-border-strong)] rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 shrink-0"
              >
                {isAuthLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--sq-accent-fg)]" />
                ) : (
                  <LogIn className="w-3.5 h-3.5 text-[var(--sq-accent-fg)]" />
                )}
                <span className="hidden sm:inline">Sign in with Google</span>
                <span className="sm:hidden">Sign in</span>
              </button>
            )}

            {/* Primary CTA Button (Role-Specific) */}
            {isFaculty ? (
              <button
                type="button"
                onClick={() => setActiveTab('teacher-create')}
                className="flex items-center gap-1.5 px-3 sm:px-4 py-2 min-h-[36px] text-xs sm:text-sm font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] rounded-lg shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">New Viva Exam</span>
                <span className="sm:hidden">New Exam</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => startQuickTimer()}
                className="flex items-center gap-1.5 px-3 sm:px-4 py-2 min-h-[36px] text-xs sm:text-sm font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] rounded-lg shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                <span className="hidden sm:inline">Study Session</span>
                <span className="sm:hidden">Study</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
