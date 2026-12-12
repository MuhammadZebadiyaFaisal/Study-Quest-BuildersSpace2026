import React from 'react';
import { useApp } from '../context/AppContext';
import { calculateLevelInfo, LEVEL_TITLES } from '../utils/gamification';
import {
  Trophy,
  Flame,
  Sparkles,
  Award,
  Crown,
  CheckCircle2,
  Lock,
  Coffee,
  Timer,
  GraduationCap,
  BookOpen,
  ShieldCheck,
} from 'lucide-react';

const BADGE_ICONS: Record<string, React.ElementType> = {
  Coffee,
  Timer,
  Flame,
  Sparkles,
  GraduationCap,
  Trophy,
  BookOpen,
  Crown,
  ShieldCheck,
};

export const RpgQuestsView: React.FC = () => {
  const { profile, badges, dailyQuests } = useApp();
  const levelInfo = calculateLevelInfo(profile.xp);

  const unlockedCount = badges.filter((b) => b.isUnlocked).length;

  return (
    <div className="space-y-6">
      {/* RPG Rank Hero Banner */}
      <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 sm:p-7 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-[var(--sq-accent-soft)] border border-[var(--sq-accent-border)] flex items-center justify-center text-[var(--sq-accent-fg)] shadow-inner">
              <Crown className="w-9 h-9" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-bold text-[var(--sq-text)] font-display">
                  Level {levelInfo.level}: {levelInfo.title}
                </h2>
              </div>
              <p className="text-xs text-[var(--sq-text-muted)] mt-1">
                Total XP Earned: {profile.xp.toLocaleString()} XP · {unlockedCount} of {badges.length} Badges Unlocked
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 pt-4 md:pt-0 border-t md:border-t-0 border-[var(--sq-border)]">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Flame className="w-5 h-5 fill-current" />
              </div>
              <div>
                <div className="text-xs text-[var(--sq-text-muted)]">Streak Multiplier</div>
                <div className="text-sm font-bold text-[var(--sq-text)] tabular-nums">
                  {profile.currentStreak} Days Active
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Level XP Bar */}
        <div className="mt-6 pt-5 border-t border-[var(--sq-border)]">
          <div className="flex items-center justify-between text-xs text-[var(--sq-text-muted)] mb-2 font-medium">
            <span>
              XP to Level {levelInfo.level + 1} ({LEVEL_TITLES[levelInfo.level + 1] || 'Next Rank'})
            </span>
            <span className="tabular-nums">
              {levelInfo.currentLevelXp} / {levelInfo.nextLevelXp} XP ({levelInfo.progressPercent}%)
            </span>
          </div>
          <div className="w-full bg-[var(--sq-subtle)] rounded-full h-3 overflow-hidden">
            <div
              className="bg-[var(--sq-accent)] h-full rounded-full transition-all duration-500"
              style={{ width: `${levelInfo.progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Daily Quests Section */}
      <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-bold text-lg text-[var(--sq-text)] font-display">
              Active Daily Quests
            </h3>
            <p className="text-xs text-[var(--sq-text-muted)] mt-0.5">
              Complete these tasks every day to earn bonus XP and maintain your academic momentum.
            </p>
          </div>
          <Sparkles className="w-5 h-5 text-amber-500" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {dailyQuests.map((quest) => (
            <div
              key={quest.id}
              className={`p-4 rounded-xl border transition-all ${
                quest.completed
                  ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-400/60'
                  : 'bg-[var(--sq-canvas)] border-[var(--sq-border)]'
              }`}
            >
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-sm text-[var(--sq-text)]">
                  {quest.title}
                </h4>
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 tabular-nums">
                  +{quest.rewardXp} XP
                </span>
              </div>
              <p className="text-xs text-[var(--sq-text-secondary)] mt-1.5 leading-relaxed">
                {quest.description}
              </p>

              <div className="mt-4">
                <div className="flex items-center justify-between text-xs text-[var(--sq-text-muted)] mb-1">
                  <span>Progress</span>
                  <span className="tabular-nums font-semibold">
                    {quest.progress} / {quest.goal} {quest.unit}
                  </span>
                </div>
                <div className="w-full bg-[var(--sq-subtle)] rounded-full h-2 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      quest.completed ? 'bg-emerald-600' : 'bg-amber-500'
                    }`}
                    style={{
                      width: `${Math.min(100, Math.round((quest.progress / quest.goal) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              {quest.completed && (
                <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Quest Completed!</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Achievement Badges Showcase */}
      <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 shadow-xs">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="font-bold text-lg text-[var(--sq-text)] font-display">
              Achievement Badges ({unlockedCount}/{badges.length})
            </h3>
            <p className="text-xs text-[var(--sq-text-muted)] mt-0.5">
              Unlock prestigious badges by reaching focus milestones, streaks, and subject mastery.
            </p>
          </div>
          <Trophy className="w-5 h-5 text-[var(--sq-accent-fg)]" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {badges.map((badge) => {
            const Icon = BADGE_ICONS[badge.icon] || Award;
            const isUnlocked = badge.isUnlocked;

            return (
              <div
                key={badge.id}
                className={`p-4 rounded-xl border transition-all flex flex-col justify-between ${
                  isUnlocked
                    ? 'bg-[var(--sq-canvas)] border-[var(--sq-border)] hover:border-[var(--sq-accent)]'
                    : 'bg-[var(--sq-subtle)] border-dashed border-[var(--sq-border-strong)] opacity-75'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        isUnlocked
                          ? 'bg-[var(--sq-accent-soft)] text-[var(--sq-accent-fg)]'
                          : 'bg-[var(--sq-elevated)] text-[var(--sq-text-muted)]'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    {isUnlocked ? (
                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Unlocked
                      </span>
                    ) : (
                      <span className="text-[11px] text-[var(--sq-text-muted)] flex items-center gap-1">
                        <Lock className="w-3.5 h-3.5" />
                        Locked
                      </span>
                    )}
                  </div>

                  <h4 className="font-bold text-sm text-[var(--sq-text)] mt-3">
                    {badge.title}
                  </h4>
                  <p className="text-xs text-[var(--sq-text-secondary)] mt-1 leading-relaxed">
                    {badge.description}
                  </p>
                </div>

                {isUnlocked && badge.unlockedAt && (
                  <div className="mt-3 pt-2 border-t border-[var(--sq-border)] text-[10px] text-[var(--sq-text-muted)] tabular-nums">
                    Unlocked {new Date(badge.unlockedAt).toLocaleDateString()}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Rank Roadmap Table */}
      <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 shadow-xs">
        <h3 className="font-bold text-base text-[var(--sq-text)] mb-1 font-display">
          Scholar Progression Roadmap
        </h3>
        <p className="text-xs text-[var(--sq-text-muted)] mb-4">
          How your academic title evolves as you log focus time and conquer difficult courses.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {Object.entries(LEVEL_TITLES).map(([lvlStr, title]) => {
            const lvl = Number(lvlStr);
            const isCurrent = levelInfo.level === lvl;
            const isPassed = levelInfo.level > lvl;

            return (
              <div
                key={lvl}
                className={`p-3 rounded-xl border text-xs transition-colors ${
                  isCurrent
                    ? 'bg-[var(--sq-accent-soft)] border-[var(--sq-accent)] text-[var(--sq-accent-fg)] font-semibold ring-1 ring-[var(--sq-accent)]'
                    : isPassed
                    ? 'bg-[var(--sq-canvas)] border-[var(--sq-border)] text-emerald-700 dark:text-emerald-300'
                    : 'bg-[var(--sq-subtle)] border-[var(--sq-border)] text-[var(--sq-text-muted)]'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span>Level {lvl}</span>
                  {isPassed && <CheckCircle2 className="w-3.5 h-3.5" />}
                  {isCurrent && <span className="text-[10px]">CURRENT</span>}
                </div>
                <div className="mt-1 font-medium truncate text-[var(--sq-text)]">
                  {title}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
