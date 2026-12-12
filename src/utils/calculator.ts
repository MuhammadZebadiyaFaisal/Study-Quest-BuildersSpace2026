import { Course, CalculatorSettings, PriorityLevel } from '../types';

export const DEFAULT_CALCULATOR_SETTINGS: CalculatorSettings = {
  studyHoursPerCredit: 2.0, // standard collegiate 2:1 rule
  studyDaysPerWeek: 6,      // 6 active study days + 1 rest day
  difficultyScaling: true,
  minMinutesPerSession: 25,
};

// Difficulty multiplier map
export const DIFFICULTY_MULTIPLIERS: Record<number, number> = {
  1: 0.75, // Introductory / Easy
  2: 0.88, // Moderate / Manageable
  3: 1.00, // Standard University Rigor
  4: 1.25, // Demanding / Concept-Heavy
  5: 1.50, // Extremely Rigorous / STEM Lab / Intensive
};

// Priority weight map
export const PRIORITY_MULTIPLIERS: Record<PriorityLevel, number> = {
  low: 0.85,
  medium: 1.0,
  high: 1.20,
};

/**
 * Calculates recommended weekly study hours for an individual course.
 */
export function calculateWeeklyHours(
  course: Pick<Course, 'creditHours' | 'difficulty' | 'priority'>,
  settings: CalculatorSettings = DEFAULT_CALCULATOR_SETTINGS
): number {
  const baseWeeklyHours = course.creditHours * settings.studyHoursPerCredit;
  
  if (!settings.difficultyScaling) {
    return Number(baseWeeklyHours.toFixed(1));
  }

  const diffMultiplier = DIFFICULTY_MULTIPLIERS[course.difficulty] || 1.0;
  const prioMultiplier = PRIORITY_MULTIPLIERS[course.priority] || 1.0;

  const total = baseWeeklyHours * diffMultiplier * prioMultiplier;
  return Number(total.toFixed(1));
}

/**
 * Calculates recommended daily study minutes for a course, rounded to 5-minute increments.
 */
export function calculateCourseDailyMinutes(
  course: Pick<Course, 'creditHours' | 'difficulty' | 'priority'>,
  settings: CalculatorSettings = DEFAULT_CALCULATOR_SETTINGS
): number {
  const weeklyHours = calculateWeeklyHours(course, settings);
  const dailyHours = weeklyHours / Math.max(1, settings.studyDaysPerWeek);
  const rawMinutes = dailyHours * 60;
  
  // Round to nearest 5 minutes for clean scheduling
  const rounded = Math.round(rawMinutes / 5) * 5;
  return Math.max(15, rounded); // at least 15 min
}

/**
 * Total credit hours across all enrolled courses.
 */
export function getTotalCreditHours(courses: Course[]): number {
  return courses.reduce((sum, c) => sum + (Number(c.creditHours) || 0), 0);
}

/**
 * Total recommended weekly hours across all courses.
 */
export function getTotalWeeklyHours(
  courses: Course[],
  settings: CalculatorSettings = DEFAULT_CALCULATOR_SETTINGS
): number {
  return courses.reduce((sum, c) => sum + calculateWeeklyHours(c, settings), 0);
}

/**
 * Total recommended daily minutes across all courses.
 */
export function getTotalDailyMinutes(
  courses: Course[],
  settings: CalculatorSettings = DEFAULT_CALCULATOR_SETTINGS
): number {
  return courses.reduce((sum, c) => sum + (c.targetDailyMinutes || calculateCourseDailyMinutes(c, settings)), 0);
}

/**
 * Human-readable evaluation of semester workload
 */
export interface WorkloadAssessment {
  status: 'light' | 'balanced' | 'rigorous' | 'heavy';
  label: string;
  description: string;
  recommendedAction: string;
}

export function assessWorkload(
  totalCredits: number,
  weeklyStudyHours: number
): WorkloadAssessment {
  if (totalCredits <= 12 && weeklyStudyHours < 22) {
    return {
      status: 'light',
      label: 'Light Workload',
      description: 'You have plenty of breathing room for deep conceptual mastery and personal projects.',
      recommendedAction: 'Great time to build strong foundational notes and study habits early.',
    };
  }

  if (totalCredits <= 16 && weeklyStudyHours <= 36) {
    return {
      status: 'balanced',
      label: 'Balanced Semester',
      description: 'Standard full-time college load with healthy distribution between classes and personal life.',
      recommendedAction: 'Stick to daily 25-minute Pomodoro sessions to avoid last-minute cramming.',
    };
  }

  if (weeklyStudyHours <= 48) {
    return {
      status: 'rigorous',
      label: 'High Academic Rigor',
      description: 'Substantial commitment requiring disciplined daily time blocks and weekend review.',
      recommendedAction: 'Protect your rest days and prioritize high-difficulty courses earlier in the day.',
    };
  }

  return {
    status: 'heavy',
    label: 'Intensive Load Warning',
    description: 'Very heavy study demand exceeding 48 hours/week. High risk of burnout if unmanaged.',
    recommendedAction: 'Consider adjusting credit hours or scheduling strict breaks between focus blocks.',
  };
}

/**
 * Formats minutes into human-readable string: e.g. "2h 15m" or "45m"
 */
export function formatMinutes(minutes: number): string {
  const m = Math.round(minutes);
  if (m < 60) return `${m}m`;
  const hrs = Math.floor(m / 60);
  const remaining = m % 60;
  if (remaining === 0) return `${hrs}h`;
  return `${hrs}h ${remaining}m`;
}

/**
 * Formats minutes into decimal hours: e.g. 1.8h
 */
export function formatHours(minutes: number): string {
  const hrs = minutes / 60;
  return `${hrs.toFixed(1)}h`;
}
