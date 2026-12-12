import { StudentProfile, StudySession, Course, Badge, DailyQuest } from '../types';

export interface LevelInfo {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPercent: number;
  totalXp: number;
}

export const LEVEL_TITLES: Record<number, string> = {
  1: 'Novice Scholar',
  2: 'Cozy Cafe Apprentice',
  3: 'Focused Scribe',
  4: 'Library Alchemist',
  5: 'Academic Adventurer',
  6: 'Master of Rigor',
  7: 'Archivist Sage',
  8: 'Lorekeeper Elite',
  9: 'Dean of Knowledge',
  10: 'Grandmaster Polymath',
};

/**
 * Calculates current level and progress from cumulative XP.
 * Level 1: 0 - 300 XP (300 XP needed)
 * Level 2: 300 - 900 XP (600 XP needed)
 * Level 3: 900 - 1800 XP (900 XP needed)
 * etc. Formula: cost for level L is L * 300 XP.
 */
export function calculateLevelInfo(totalXp: number): LevelInfo {
  let level = 1;
  let remainingXp = Math.max(0, totalXp);
  let neededForCurrent = level * 300;

  while (remainingXp >= neededForCurrent && level < 10) {
    remainingXp -= neededForCurrent;
    level += 1;
    neededForCurrent = level * 300;
  }

  // Cap at Level 10
  if (level >= 10) {
    return {
      level: 10,
      title: LEVEL_TITLES[10],
      currentLevelXp: 3000,
      nextLevelXp: 3000,
      progressPercent: 100,
      totalXp,
    };
  }

  const title = LEVEL_TITLES[level] || 'Diligent Scholar';
  const progressPercent = Math.min(100, Math.round((remainingXp / neededForCurrent) * 100));

  return {
    level,
    title,
    currentLevelXp: remainingXp,
    nextLevelXp: neededForCurrent,
    progressPercent,
    totalXp,
  };
}

/**
 * Standard badge list
 */
export const INITIAL_BADGES: Badge[] = [
  {
    id: 'first_brew',
    title: 'First Brew',
    description: 'Complete your first focused study session',
    icon: 'Coffee',
    category: 'sessions',
    requirement: 1,
    isUnlocked: true,
    unlockedAt: '2026-11-01T10:00:00Z',
  },
  {
    id: 'quick_sip',
    title: 'Pomodoro Initiate',
    description: 'Complete a continuous 25-minute study sprint',
    icon: 'Timer',
    category: 'sessions',
    requirement: 25,
    isUnlocked: true,
    unlockedAt: '2026-11-02T14:30:00Z',
  },
  {
    id: 'streak_flame',
    title: 'Warm Hearth',
    description: 'Maintain a 3-day active study streak',
    icon: 'Flame',
    category: 'streak',
    requirement: 3,
    isUnlocked: true,
    unlockedAt: '2026-11-03T18:00:00Z',
  },
  {
    id: 'deep_roast',
    title: 'Deep Roast',
    description: 'Study for at least 2 hours (120 minutes) in a single day',
    icon: 'Sparkles',
    category: 'hours',
    requirement: 120,
    isUnlocked: false,
  },
  {
    id: 'course_mastery',
    title: 'High Rigor Scholar',
    description: 'Log at least 3 hours on a difficulty 4 or 5 course',
    icon: 'GraduationCap',
    category: 'mastery',
    requirement: 180,
    isUnlocked: false,
  },
  {
    id: 'ten_hours',
    title: 'Marathon Scribe',
    description: 'Accumulate 10 total hours of logged study time',
    icon: 'Trophy',
    category: 'hours',
    requirement: 600,
    isUnlocked: false,
  },
  {
    id: 'balanced_mind',
    title: 'Balanced Mind',
    description: 'Study 3 distinct courses in a single week',
    icon: 'BookOpen',
    category: 'mastery',
    requirement: 3,
    isUnlocked: false,
  },
  {
    id: 'level_five',
    title: 'Academic Adventurer',
    description: 'Reach Level 5 in StudyQuest',
    icon: 'Crown',
    category: 'level',
    requirement: 5,
    isUnlocked: false,
  },
  {
    id: 'verified_mastery',
    title: 'Verified Mastery',
    description: 'Score 70% or higher on an AI Oral Viva proof-of-knowledge defense',
    icon: 'ShieldCheck',
    category: 'mastery',
    requirement: 70,
    isUnlocked: false,
  },
];

/**
 * Checks all badge criteria and returns any newly unlocked badges
 */
export function checkAndUnlockBadges(
  badges: Badge[],
  profile: StudentProfile,
  sessions: StudySession[],
  courses: Course[]
): { updatedBadges: Badge[]; newlyUnlocked: Badge[] } {
  const newlyUnlocked: Badge[] = [];
  const totalMinutes = sessions.reduce((sum, s) => sum + s.durationMinutes, 0);

  // Check unique courses studied
  const distinctCoursesStudied = new Set(sessions.map((s) => s.courseId)).size;

  // Check highest minutes on difficulty 4 or 5 course
  const hardCourseIds = new Set(courses.filter((c) => c.difficulty >= 4).map((c) => c.id));
  const hardCourseMinutes = sessions
    .filter((s) => hardCourseIds.has(s.courseId))
    .reduce((sum, s) => sum + s.durationMinutes, 0);

  // Check max daily study minutes
  const dailyTotals: Record<string, number> = {};
  sessions.forEach((s) => {
    const day = s.timestamp.slice(0, 10);
    dailyTotals[day] = (dailyTotals[day] || 0) + s.durationMinutes;
  });
  const maxDayMinutes = Object.values(dailyTotals).reduce((max, val) => Math.max(max, val), 0);

  const updatedBadges = badges.map((b) => {
    if (b.isUnlocked) return b;

    let unlock = false;
    switch (b.id) {
      case 'first_brew':
        unlock = sessions.length >= 1;
        break;
      case 'quick_sip':
        unlock = sessions.some((s) => s.durationMinutes >= 25);
        break;
      case 'streak_flame':
        unlock = profile.currentStreak >= 3;
        break;
      case 'deep_roast':
        unlock = maxDayMinutes >= 120;
        break;
      case 'course_mastery':
        unlock = hardCourseMinutes >= 180;
        break;
      case 'ten_hours':
        unlock = totalMinutes >= 600;
        break;
      case 'balanced_mind':
        unlock = distinctCoursesStudied >= 3;
        break;
      case 'level_five':
        unlock = profile.level >= 5;
        break;
    }

    if (unlock) {
      const unlockedBadge = { ...b, isUnlocked: true, unlockedAt: new Date().toISOString() };
      newlyUnlocked.push(unlockedBadge);
      return unlockedBadge;
    }

    return b;
  });

  return { updatedBadges, newlyUnlocked };
}

/**
 * Generates dynamic daily quests for student
 */
export function getDailyQuests(
  todayMinutes: number,
  dailyTargetMinutes: number,
  todaySessionsCount: number
): DailyQuest[] {
  return [
    {
      id: 'quest_daily_half',
      title: 'Morning Spark',
      description: 'Study for at least 30 minutes today',
      rewardXp: 50,
      completed: todayMinutes >= 30,
      progress: Math.min(30, todayMinutes),
      goal: 30,
      unit: 'min',
    },
    {
      id: 'quest_target_goal',
      title: 'Academic Honor',
      description: `Hit your full daily study target (${dailyTargetMinutes} min)`,
      rewardXp: 120,
      completed: todayMinutes >= dailyTargetMinutes && dailyTargetMinutes > 0,
      progress: Math.min(dailyTargetMinutes, todayMinutes),
      goal: dailyTargetMinutes,
      unit: 'min',
    },
    {
      id: 'quest_double_session',
      title: 'Dual Sprint',
      description: 'Complete 2 dedicated focus sessions today',
      rewardXp: 75,
      completed: todaySessionsCount >= 2,
      progress: Math.min(2, todaySessionsCount),
      goal: 2,
      unit: 'sessions',
    },
  ];
}

/**
 * Returns today's ISO date string 'YYYY-MM-DD' in local time
 */
export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Updates streak based on last recorded study date
 */
export function calculateUpdatedStreak(
  lastDateStr: string | null,
  currentStreak: number
): { streak: number; lastDate: string } {
  const today = getTodayDateString();
  if (lastDateStr === today) {
    return { streak: Math.max(1, currentStreak), lastDate: today };
  }

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;

  if (lastDateStr === yStr) {
    return { streak: currentStreak + 1, lastDate: today };
  }

  // If streak was broken
  return { streak: 1, lastDate: today };
}
