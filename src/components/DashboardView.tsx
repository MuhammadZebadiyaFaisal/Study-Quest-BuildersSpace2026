import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { CourseMaterial, SubscriptionTier } from '../types';
import { calculateLevelInfo } from '../utils/gamification';
import {
  formatMinutes,
  formatHours,
  assessWorkload,
} from '../utils/calculator';
import { predictCourseExamReadiness } from '../utils/mlEngines';
import { buildWhatsAppDigestUrl } from '../utils/pakistaniContext';
import {
  Sparkles,
  Flame,
  Clock,
  BookOpen,
  Play,
  Calculator,
  Plus,
  TrendingUp,
  Target,
  GraduationCap,
  ShieldCheck,
  MessageCircle,
  FolderOpen,
  Eye,
  Mic,
  Layers,
  X,
  FileText,
  Lock,
} from 'lucide-react';

interface DashboardViewProps {
  subscriptionTier?: SubscriptionTier;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ subscriptionTier: propTier }) => {
  const {
    profile,
    authUser,
    courses,
    sessions,
    totalCreditHours,
    totalWeeklyHours,
    totalDailyMinutes,
    todayLoggedMinutes,
    startQuickTimer,
    startOralViva,
    setActiveTab,
    setIsCourseModalOpen,
    setIsCalculatorModalOpen,
    dailyQuests,
    completedScorecards,
    courseMaterials,
    defendCourseMaterialInViva,
    studentITTransparencyLog,
    activeEnrolledStudent,
    subscriptionTier: contextTier,
  } = useApp();

  const activeTier = propTier ?? contextTier;

  const [avatarError, setAvatarError] = useState(false);
  const [previewMaterial, setPreviewMaterial] = useState<CourseMaterial | null>(null);

  const displayName = authUser?.displayName || profile.name;
  const displayPhoto = authUser?.photoURL || profile.photoUrl || '';

  React.useEffect(() => {
    setAvatarError(false);
  }, [displayPhoto]);

  const levelInfo = calculateLevelInfo(profile.xp);
  const workload = assessWorkload(totalCreditHours, totalWeeklyHours);

  // Daily target calculation
  const targetMet = todayLoggedMinutes >= totalDailyMinutes && totalDailyMinutes > 0;
  const progressPercent = totalDailyMinutes > 0
    ? Math.min(100, Math.round((todayLoggedMinutes / totalDailyMinutes) * 100))
    : 0;

  // Compute 7-day study history for the visual chart
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const dateStr = d.toISOString().slice(0, 10);
    const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
    const daySessions = sessions.filter((s) => s.timestamp.startsWith(dateStr));
    const totalMinutes = daySessions.reduce((acc, s) => acc + s.durationMinutes, 0);
    return {
      dateStr,
      dayName,
      totalMinutes,
      isToday: i === 6,
    };
  });

  const maxChartMinutes = Math.max(120, ...last7Days.map((d) => d.totalMinutes));

  // Today's course breakdown
  const todayDateStr = new Date().toISOString().slice(0, 10);
  const todaySessions = sessions.filter((s) => s.timestamp.startsWith(todayDateStr));
  const courseTodayMinutes: Record<string, number> = {};
  todaySessions.forEach((s) => {
    courseTodayMinutes[s.courseId] = (courseTodayMinutes[s.courseId] || 0) + s.durationMinutes;
  });

  // Recent 4 sessions
  const recentSessions = sessions.slice(0, 4);

  // Recent 3 lecture decks
  const recentMaterials = courseMaterials.slice(0, 3);

  // WhatsApp Mentor / Parent Progress Digest URL
  const totalLoggedAllTimeMinutes = sessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const latestPassedVivaRecord = completedScorecards.find((sc) => sc.passedMastery) || null;
  const whatsappDigestUrl = buildWhatsAppDigestUrl({
    studentName: displayName,
    level: levelInfo.level,
    title: levelInfo.title,
    todayMinutes: todayLoggedMinutes,
    totalMinutes: totalLoggedAllTimeMinutes,
    streakDays: profile.currentStreak,
    passedViva: latestPassedVivaRecord
      ? {
          courseCode: latestPassedVivaRecord.courseCode,
          courseName: latestPassedVivaRecord.courseName,
          score: latestPassedVivaRecord.trueComprehensionScore,
          verificationId: latestPassedVivaRecord.verificationId,
        }
      : null,
  });

  return (
    <div className="space-y-6">
      {/* 1. Student Profile Hero Card */}
      {studentITTransparencyLog.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/35 border border-indigo-200 dark:border-indigo-900/60 text-xs">
          <div className="flex items-center gap-2 text-indigo-800 dark:text-indigo-200 font-semibold">
            <ShieldCheck className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <span>IT Access Transparency</span>
            <span className="font-normal text-indigo-700 dark:text-indigo-300">
              · Last Read-Only Audit by {studentITTransparencyLog[0].facultyName} (Token:{' '}
              <span className="font-mono font-bold">{studentITTransparencyLog[0].token}</span>) — Reason:{' '}
              {studentITTransparencyLog[0].reason}
            </span>
          </div>
          <span className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400">
            {new Date(studentITTransparencyLog[0].timestamp).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        </div>
      )}
      <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 sm:p-7 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          {/* Avatar & Rank Info */}
          <div className="flex items-center gap-4">
            <div className="relative">
              <div className="w-16 h-16 rounded-2xl bg-[var(--sq-accent-soft)] border border-[var(--sq-accent-border)] flex items-center justify-center text-[var(--sq-accent-fg)] shadow-inner overflow-hidden">
                {displayPhoto && !avatarError ? (
                  <img
                    src={displayPhoto}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <GraduationCap className="w-9 h-9" />
                )}
              </div>
              <div className="absolute -bottom-1.5 -right-1.5 bg-[var(--sq-accent)] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md shadow-xs">
                Lv.{levelInfo.level}
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-bold text-[var(--sq-text)] font-display">
                  {activeEnrolledStudent?.fullName || displayName}
                </h2>
                {activeEnrolledStudent && (
                  <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300">
                    {activeEnrolledStudent.rollId} · {activeEnrolledStudent.enrolledCourses.join(', ')}
                  </span>
                )}
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-[var(--sq-accent-soft)] border border-[var(--sq-accent-border)] text-[var(--sq-accent-fg)]">
                  {levelInfo.title}
                </span>
              </div>
              <p className="text-xs text-[var(--sq-text-muted)] mt-1">
                Semester Target: {totalCreditHours} Credit Hours · {courses.length} Active Courses ·{' '}
                {authUser ? 'Cloud Synced' : 'Guest Demo Mode'}
              </p>
            </div>
          </div>

          {/* Quick Stats: Streak & Total XP */}
          <div className="flex items-center gap-3 sm:gap-6 pt-4 md:pt-0 border-t md:border-t-0 border-[var(--sq-border)]">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Flame className="w-5 h-5 fill-current" />
              </div>
              <div>
                <div className="text-xs text-[var(--sq-text-muted)]">Active Streak</div>
                <div className="text-sm sm:text-base font-bold text-[var(--sq-text)] tabular-nums">
                  {profile.currentStreak} Days
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-[var(--sq-accent-soft)] border border-[var(--sq-accent-border)] text-[var(--sq-accent-fg)] flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-[var(--sq-text-muted)]">Total Scholar XP</div>
                <div className="text-sm sm:text-base font-bold text-[var(--sq-text)] tabular-nums">
                  {profile.xp.toLocaleString()} XP
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* XP Progress to Next Level */}
        <div className="mt-6 pt-5 border-t border-[var(--sq-border)]">
          <div className="flex items-center justify-between text-xs text-[var(--sq-text-muted)] mb-2 font-medium">
            <span className="flex items-center gap-1.5 text-[var(--sq-accent-fg)] font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              Progress to Level {levelInfo.level + 1}
            </span>
            <span className="tabular-nums">
              {levelInfo.currentLevelXp} / {levelInfo.nextLevelXp} XP ({levelInfo.progressPercent}%)
            </span>
          </div>
          <div className="w-full bg-[var(--sq-subtle)] rounded-full h-2.5 overflow-hidden">
            <div
              className="bg-[var(--sq-accent)] h-full rounded-full transition-all duration-500"
              style={{ width: `${levelInfo.progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* 2. Workload & Daily Target Triple Card Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Study Target Progress Card */}
        <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="w-5 h-5 text-[var(--sq-accent-fg)]" />
                <h3 className="font-bold text-base text-[var(--sq-text)]">
                  Today&apos;s Study Progress
                </h3>
              </div>
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-[var(--sq-subtle)] text-[var(--sq-text-secondary)] tabular-nums">
                {progressPercent}%
              </span>
            </div>

            <div className="mt-5 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-[var(--sq-text)] tabular-nums font-display">
                {formatMinutes(todayLoggedMinutes)}
              </span>
              <span className="text-sm text-[var(--sq-text-muted)] tabular-nums">
                / {formatMinutes(totalDailyMinutes)} Target
              </span>
            </div>

            <div className="mt-3 w-full bg-[var(--sq-subtle)] rounded-full h-3 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  targetMet ? 'bg-emerald-600' : 'bg-[var(--sq-accent)]'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <p className="text-xs text-[var(--sq-text-muted)] mt-3">
              {targetMet
                ? 'Daily target accomplished! Extra study adds bonus XP.'
                : `${formatMinutes(Math.max(0, totalDailyMinutes - todayLoggedMinutes))} remaining to meet your recommended daily quota.`}
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-[var(--sq-border)] flex flex-wrap items-center justify-between gap-2.5">
            <span className="text-xs text-[var(--sq-text-muted)]">
              {todaySessions.length} session{todaySessions.length === 1 ? '' : 's'} logged today
            </span>
            <div className="flex items-center gap-3">
              <a
                href={whatsappDigestUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Send your verified progress digest to parents, teachers, or mentors via WhatsApp"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Share via WhatsApp</span>
              </a>
              <button
                onClick={() => startQuickTimer()}
                className="flex items-center gap-1.5 text-xs font-semibold text-[var(--sq-accent-fg)] hover:underline cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Focus Now
              </button>
            </div>
          </div>
        </div>

        {/* Semester Workload Assessment Card */}
        <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[var(--sq-accent-fg)]" />
                <h3 className="font-bold text-base text-[var(--sq-text)]">
                  Academic Workload
                </h3>
              </div>
              <button
                onClick={() => setIsCalculatorModalOpen(true)}
                className="text-xs text-[var(--sq-text-muted)] hover:text-[var(--sq-accent-fg)] flex items-center gap-1 transition-colors cursor-pointer"
                title="Configure workload formula"
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>Adjust</span>
              </button>
            </div>

            {/* Workload Matrix */}
            <div className="grid grid-cols-2 gap-3 mt-4">
              <div className="p-3 rounded-xl bg-[var(--sq-subtle)] border border-[var(--sq-border)]">
                <div className="text-[11px] text-[var(--sq-text-muted)] uppercase tracking-wider font-semibold">
                  Enrolled Credits
                </div>
                <div className="text-xl font-bold text-[var(--sq-text)] tabular-nums mt-0.5 font-display">
                  {totalCreditHours} <span className="text-xs font-normal text-[var(--sq-text-muted)]">hrs</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[var(--sq-subtle)] border border-[var(--sq-border)]">
                <div className="text-[11px] text-[var(--sq-text-muted)] uppercase tracking-wider font-semibold">
                  Weekly Study Est.
                </div>
                <div className="text-xl font-bold text-[var(--sq-text)] tabular-nums mt-0.5 font-display">
                  {totalWeeklyHours.toFixed(1)} <span className="text-xs font-normal text-[var(--sq-text-muted)]">hrs/wk</span>
                </div>
              </div>
            </div>

            <div className="mt-4 p-3 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)]">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--sq-accent-fg)]">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>{workload.label}</span>
              </div>
              <p className="text-xs text-[var(--sq-text-secondary)] mt-1 leading-relaxed">
                {workload.description}
              </p>
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-[var(--sq-border)] flex items-center justify-between">
            <span className="text-xs text-[var(--sq-text-muted)]">
              Based on standard 2:1 credit formula
            </span>
            <button
              onClick={() => setIsCalculatorModalOpen(true)}
              className="text-xs font-semibold text-[var(--sq-accent-fg)] hover:underline cursor-pointer"
            >
              Formula Details →
            </button>
          </div>
        </div>

        {/* Daily Quests Mini Board */}
        <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-500" />
                <h3 className="font-bold text-base text-[var(--sq-text)]">
                  Today&apos;s Quests
                </h3>
              </div>
              <button
                onClick={() => setActiveTab('quests')}
                className="text-xs font-semibold text-[var(--sq-accent-fg)] hover:underline cursor-pointer"
              >
                View Badges →
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {dailyQuests.map((quest) => (
                <div
                  key={quest.id}
                  className={`p-3 rounded-xl border transition-all ${
                    quest.completed
                      ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60'
                      : 'bg-[var(--sq-canvas)] border-[var(--sq-border)]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold truncate text-[var(--sq-text)]">
                      {quest.title}
                    </span>
                    <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 tabular-nums shrink-0">
                      +{quest.rewardXp} XP
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--sq-text-muted)] mt-0.5 truncate">
                    {quest.description}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex-1 bg-[var(--sq-subtle)] rounded-full h-1.5 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          quest.completed ? 'bg-emerald-600' : 'bg-amber-500'
                        }`}
                        style={{
                          width: `${Math.min(100, Math.round((quest.progress / quest.goal) * 100))}%`,
                        }}
                      />
                    </div>
                    <span className="text-[10px] text-[var(--sq-text-muted)] tabular-nums">
                      {quest.progress}/{quest.goal}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[var(--sq-border)] text-center">
            <span className="text-xs text-[var(--sq-text-muted)]">
              Quests reset every midnight
            </span>
          </div>
        </div>
      </div>

      {/* 3. Today's Course Study Targets Strip */}
      <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h3 className="font-bold text-lg text-[var(--sq-text)] font-display">
              Course Study Targets
            </h3>
            <p className="text-xs text-[var(--sq-text-muted)] mt-0.5">
              Daily study distribution balanced by credit hours and difficulty level
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsCourseModalOpen(true)}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[var(--sq-text)] bg-[var(--sq-subtle)] hover:bg-[var(--sq-elevated)] border border-[var(--sq-border)] rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Course</span>
            </button>
            <button
              onClick={() => setActiveTab('courses')}
              className="text-xs font-semibold text-[var(--sq-accent-fg)] hover:underline px-2 py-1.5 cursor-pointer"
            >
              Manage All →
            </button>
          </div>
        </div>

        {courses.length === 0 ? (
          <div className="text-center py-10 bg-[var(--sq-canvas)] rounded-xl border border-dashed border-[var(--sq-border-strong)]">
            <BookOpen className="w-10 h-10 mx-auto text-[var(--sq-text-muted)] mb-2" />
            <h4 className="font-semibold text-sm text-[var(--sq-text)]">
              No courses added yet
            </h4>
            <p className="text-xs text-[var(--sq-text-muted)] mt-1 max-w-sm mx-auto">
              Add your semester courses to calculate tailored daily study recommendations.
            </p>
            <button
              onClick={() => setIsCourseModalOpen(true)}
              className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[var(--sq-accent)] rounded-lg hover:bg-[var(--sq-accent-hover)] transition-colors cursor-pointer"
            >
              Add First Course
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {courses.map((course) => {
              const studiedToday = courseTodayMinutes[course.id] || 0;
              const courseProgress = course.targetDailyMinutes > 0
                ? Math.min(100, Math.round((studiedToday / course.targetDailyMinutes) * 100))
                : 0;
              const isCourseTargetMet = studiedToday >= course.targetDailyMinutes;
              const bktReadiness = predictCourseExamReadiness(
                course.code,
                completedScorecards,
                sessions,
                courses
              );

              return (
                <div
                  key={course.id}
                  className="bg-[var(--sq-canvas)] border border-[var(--sq-border)] rounded-xl p-4.5 flex flex-col justify-between hover:border-[var(--sq-border-strong)] transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-[var(--sq-text-muted)]">
                      <span className="font-mono font-bold text-[var(--sq-accent-fg)]">
                        {course.code}
                      </span>
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <span>{course.creditHours} Credits</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{course.priority} Priority</span>
                        <span aria-hidden="true">·</span>
                        <span>Diff {course.difficulty}/5</span>
                      </div>
                    </div>

                    <h4 className="font-bold text-sm sm:text-base text-[var(--sq-text)] mt-1.5 truncate">
                      {course.name}
                    </h4>

                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs text-[var(--sq-text-secondary)] mb-1.5">
                        <span className="tabular-nums">
                          {formatMinutes(studiedToday)} studied today
                        </span>
                        <span className="font-semibold tabular-nums text-[var(--sq-text)]">
                          Target: {formatMinutes(course.targetDailyMinutes)}
                        </span>
                      </div>
                      <div className="w-full bg-[var(--sq-subtle)] rounded-full h-2 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isCourseTargetMet ? 'bg-emerald-600' : 'bg-[var(--sq-accent)]'
                          }`}
                          style={{ width: `${courseProgress}%` }}
                        />
                      </div>
                    </div>

                    {/* Bayesian Exam Readiness (BKT) PRO Pill */}
                    <div className="mt-3">
                      {activeTier === 'pro' ? (
                        <div
                          title={`Bayesian Knowledge Tracing: P(Known)=${bktReadiness.pKnown} across ${bktReadiness.sessionsCount} defended viva(s) & logged study hours`}
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-semibold tabular-nums ${
                            bktReadiness.readinessPct >= 75
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                              : bktReadiness.readinessPct >= 50
                              ? 'bg-[var(--sq-accent-soft)] border-[var(--sq-accent-border)] text-[var(--sq-accent-fg)]'
                              : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          <span className="inline-flex items-center px-1 rounded bg-amber-500/20 border border-amber-500/45 text-amber-800 dark:text-amber-300 text-[9px] font-extrabold uppercase tracking-wider">
                            PRO
                          </span>
                          <span>Predicted Exam Readiness: {bktReadiness.readinessPct}%</span>
                        </div>
                      ) : (
                        <div
                          title="Upgrade to StudyQuest PRO to unlock Bayesian Knowledge Tracing (BKT) Exam Readiness predictions"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--sq-subtle)] border border-[var(--sq-border)] text-[11px] font-semibold text-[var(--sq-text-muted)] cursor-help"
                        >
                          <Lock className="w-3 h-3 shrink-0" />
                          <span className="text-[9px] font-extrabold uppercase tracking-wider">PRO</span>
                          <span>Predicted Exam Readiness</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-[var(--sq-border)] flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[var(--sq-text-muted)] truncate">
                      {isCourseTargetMet
                        ? 'Quota Completed'
                        : `${formatMinutes(Math.max(0, course.targetDailyMinutes - studiedToday))} left`}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => startOralViva(course.id)}
                        className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--sq-accent-fg)] border border-[var(--sq-accent-border)] bg-[var(--sq-accent-soft)] hover:opacity-90 rounded-lg transition-opacity cursor-pointer whitespace-nowrap"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Defend (Viva)</span>
                      </button>
                      <button
                        onClick={() => startQuickTimer(course.id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Study</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3B. Recent Course Lecture Slides Quick Access */}
      {recentMaterials.length > 0 && (
        <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[var(--sq-accent-soft)] border border-[var(--sq-accent-border)] text-[var(--sq-accent-fg)] flex items-center justify-center shrink-0">
                <FolderOpen className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-base sm:text-lg text-[var(--sq-text)] font-display">
                  Recent Course Lecture Slides &amp; Notes
                </h3>
                <p className="text-xs text-[var(--sq-text-muted)]">
                  Quickly review faculty-published lecture decks or launch an Oral Viva defense
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('courses')}
              className="text-xs font-semibold text-[var(--sq-accent-fg)] hover:underline cursor-pointer self-start sm:self-center"
            >
              Browse All Materials →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {recentMaterials.map((mat) => (
              <div
                key={mat.materialId}
                className="p-4 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono font-bold px-2 py-0.5 rounded bg-[var(--sq-accent-soft)] border border-[var(--sq-accent-border)] text-[var(--sq-accent-fg)]">
                      {mat.courseCode}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[var(--sq-text-muted)] tabular-nums">
                      <Layers className="w-3 h-3" />
                      {mat.slideCount} slides
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-[var(--sq-text)] mt-2 line-clamp-2 font-display">
                    {mat.title}
                  </h4>
                  <p className="text-xs text-[var(--sq-text-muted)] mt-1 line-clamp-2">
                    {mat.description}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-[var(--sq-border)] flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewMaterial(mat)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--sq-surface)] border border-[var(--sq-border)] hover:border-[var(--sq-accent)] text-[var(--sq-text)] cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-[var(--sq-accent-fg)]" />
                    <span>Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => defendCourseMaterialInViva(mat)}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] text-white cursor-pointer whitespace-nowrap"
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span>Defend in Viva →</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Weekly Study Hours Bar Chart & Recent Activity Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-base text-[var(--sq-text)]">
                  7-Day Study Activity
                </h3>
                <p className="text-xs text-[var(--sq-text-muted)] mt-0.5">
                  Daily logged hours across all enrolled courses
                </p>
              </div>
              <button
                onClick={() => setActiveTab('logs')}
                className="text-xs font-semibold text-[var(--sq-accent-fg)] hover:underline cursor-pointer"
              >
                Full History →
              </button>
            </div>

            <div className="pt-4 pb-2">
              <div className="h-44 flex items-end justify-between gap-2 sm:gap-4 px-2">
                {last7Days.map((day) => {
                  const heightPercent = maxChartMinutes > 0
                    ? Math.max(8, Math.round((day.totalMinutes / maxChartMinutes) * 100))
                    : 8;

                  return (
                    <div
                      key={day.dateStr}
                      className="flex-1 flex flex-col items-center gap-2 h-full justify-end group"
                    >
                      <span className="text-[10px] font-semibold text-[var(--sq-text-muted)] tabular-nums opacity-0 group-hover:opacity-100 transition-opacity">
                        {formatMinutes(day.totalMinutes)}
                      </span>

                      <div className="w-full max-w-[42px] bg-[var(--sq-subtle)] rounded-t-lg overflow-hidden h-full flex items-end">
                        <div
                          className={`w-full rounded-t-lg transition-all duration-500 ${
                            day.isToday
                              ? 'bg-[var(--sq-accent)]'
                              : day.totalMinutes > 0
                              ? 'bg-[var(--sq-accent)]/55 group-hover:bg-[var(--sq-accent)]/75'
                              : 'bg-transparent'
                          }`}
                          style={{ height: `${heightPercent}%` }}
                        />
                      </div>

                      <span
                        className={`text-xs font-medium tabular-nums ${
                          day.isToday
                            ? 'text-[var(--sq-accent-fg)] font-bold'
                            : 'text-[var(--sq-text-muted)]'
                        }`}
                      >
                        {day.dayName}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[var(--sq-border)] flex items-center justify-between text-xs text-[var(--sq-text-muted)]">
            <span>Daily Target: ~{formatMinutes(totalDailyMinutes)}</span>
            <span className="font-medium text-[var(--sq-text)]">
              7-Day Total: {formatHours(last7Days.reduce((a, b) => a + b.totalMinutes, 0))}
            </span>
          </div>
        </div>

        {/* Recent Sessions Activity */}
        <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base text-[var(--sq-text)]">
                Recent Sessions
              </h3>
              <Clock className="w-4 h-4 text-[var(--sq-text-muted)]" />
            </div>

            {recentSessions.length === 0 ? (
              <p className="text-xs text-[var(--sq-text-muted)] py-8 text-center">
                No recent study sessions. Click Study Session to start your first focus sprint!
              </p>
            ) : (
              <div className="space-y-3">
                {recentSessions.map((session) => (
                  <div
                    key={session.id}
                    className="p-3 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)]"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--sq-text)] truncate">
                        {session.courseName}
                      </span>
                      <span className="font-bold text-[var(--sq-accent-fg)] tabular-nums shrink-0">
                        {session.durationMinutes}m
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--sq-text-muted)] mt-1">
                      <span className="capitalize">{session.mode}</span>
                      <span className="text-amber-600 dark:text-amber-400 font-medium tabular-nums">
                        +{session.xpEarned} XP
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-[var(--sq-border)] text-center">
            <button
              onClick={() => setActiveTab('logs')}
              className="text-xs font-semibold text-[var(--sq-accent-fg)] hover:underline cursor-pointer"
            >
              View Full Study Log →
            </button>
          </div>
        </div>
      </div>

      {/* Quick Preview Modal from Dashboard */}
      {previewMaterial && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewMaterial(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Lecture material preview"
        >
          <div className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--sq-border)] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs text-[var(--sq-text-muted)]">
                  <span className="font-mono font-bold text-[var(--sq-accent-fg)]">
                    {previewMaterial.courseCode}
                  </span>{' '}
                  · {previewMaterial.teacherName}
                </div>
                <h3 className="text-base font-bold text-[var(--sq-text)] font-display truncate">
                  {previewMaterial.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewMaterial(null)}
                className="p-1.5 rounded-lg text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] cursor-pointer"
                aria-label="Close preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-6 bg-[var(--sq-canvas)]">
              {previewMaterial.fileDataBase64 && previewMaterial.mimeType === 'application/pdf' ? (
                <iframe
                  title={previewMaterial.materialName}
                  src={`data:application/pdf;base64,${previewMaterial.fileDataBase64}`}
                  className="w-full h-[55vh] rounded-xl border border-[var(--sq-border)] bg-white"
                />
              ) : previewMaterial.fileDataBase64 && previewMaterial.mimeType?.startsWith('image/') ? (
                <img
                  src={`data:${previewMaterial.mimeType};base64,${previewMaterial.fileDataBase64}`}
                  alt={previewMaterial.title}
                  className="max-h-[55vh] mx-auto rounded-xl border border-[var(--sq-border)] object-contain"
                />
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs text-[var(--sq-text-muted)] font-mono">
                    <FileText className="w-4 h-4 text-[var(--sq-accent-fg)]" />
                    <span>{previewMaterial.materialName}</span>
                  </div>
                  <pre className="p-4 rounded-xl bg-[var(--sq-surface)] border border-[var(--sq-border)] text-xs font-mono leading-relaxed text-[var(--sq-text)] whitespace-pre-wrap overflow-x-auto">
                    {previewMaterial.materialText}
                  </pre>
                </div>
              )}
            </div>
            <div className="px-6 py-4 border-t border-[var(--sq-border)] flex justify-end bg-[var(--sq-surface)]">
              <button
                type="button"
                onClick={() => {
                  const target = previewMaterial;
                  setPreviewMaterial(null);
                  defendCourseMaterialInViva(target);
                }}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] text-white cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                <span>Defend Lecture in Oral Viva →</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
