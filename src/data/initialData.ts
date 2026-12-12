import { Course, StudentProfile, StudySession } from '../types';
import { calculateCourseDailyMinutes, DEFAULT_CALCULATOR_SETTINGS } from '../utils/calculator';

export const INITIAL_COURSES: Course[] = [
  {
    id: 'course-1',
    code: 'CS 301',
    name: 'Algorithms & Data Structures',
    creditHours: 4,
    priority: 'high',
    difficulty: 4, // Demanding
    color: '#C2410C', // Warm Terracotta
    targetDailyMinutes: 50,
    instructor: 'Prof. Miller',
    notes: 'Focus on Dynamic Programming, Graph Traversals, and Big-O runtime complexities.',
    createdAt: '2026-09-01T00:00:00Z',
  },
  {
    id: 'course-2',
    code: 'CHEM 210',
    name: 'Organic Chemistry & Lab',
    creditHours: 4,
    priority: 'high',
    difficulty: 5, // Rigorous
    color: '#D97706', // Warm Amber
    targetDailyMinutes: 60,
    instructor: 'Dr. Vance',
    notes: 'Synthesis mechanisms, SN1/SN2 pathways, reaction coordinate diagrams.',
    createdAt: '2026-09-01T00:00:00Z',
  },
  {
    id: 'course-3',
    code: 'ECON 202',
    name: 'Macroeconomic Principles',
    creditHours: 3,
    priority: 'medium',
    difficulty: 2, // Manageable
    color: '#0D9488', // Warm Teal
    targetDailyMinutes: 30,
    instructor: 'Prof. Chen',
    notes: 'Monetary policy, fiscal stimulus models, IS-LM framework.',
    createdAt: '2026-09-01T00:00:00Z',
  },
  {
    id: 'course-4',
    code: 'PSYC 101',
    name: 'Cognitive Psychology',
    creditHours: 3,
    priority: 'low',
    difficulty: 2, // Moderate
    color: '#7C3AED', // Muted Violet
    targetDailyMinutes: 25,
    instructor: 'Dr. Aris',
    notes: 'Memory consolidation, perception heuristics, sleep architecture.',
    createdAt: '2026-09-01T00:00:00Z',
  },
  {
    id: 'course-5',
    code: 'MATH 240',
    name: 'Linear Algebra',
    creditHours: 3,
    priority: 'medium',
    difficulty: 3, // Standard
    color: '#B45309', // Warm Bronze
    targetDailyMinutes: 35,
    instructor: 'Prof. Klein',
    notes: 'Eigenvalues, vector spaces, matrix factorizations.',
    createdAt: '2026-09-01T00:00:00Z',
  },
];

// Ensure targetDailyMinutes align with calculator defaults
INITIAL_COURSES.forEach((c) => {
  if (!c.targetDailyMinutes) {
    c.targetDailyMinutes = calculateCourseDailyMinutes(c, DEFAULT_CALCULATOR_SETTINGS);
  }
});

export const INITIAL_PROFILE: StudentProfile = {
  name: 'Alex Rivera',
  xp: 1450, // Enough to be Level 3 "Focused Scribe"
  level: 3,
  title: 'Focused Scribe',
  currentStreak: 3,
  bestStreak: 7,
  lastStudyDate: new Date().toISOString().slice(0, 10),
  avatar: 'coffee-scholar',
  theme: 'light',
};

// Create a series of realistic sessions for the past few days
function getPastDate(daysAgo: number, hour = 14): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, 30, 0, 0);
  return d.toISOString();
}

export const INITIAL_SESSIONS: StudySession[] = [
  // Today's sessions
  {
    id: 'sess-today-1',
    courseId: 'course-1',
    courseName: 'Algorithms & Data Structures',
    courseColor: '#C2410C',
    durationMinutes: 45,
    timestamp: getPastDate(0, 9),
    mode: 'pomodoro',
    xpEarned: 450,
    notes: 'Covered Dijkstra and A* pathfinding graph representations.',
  },
  {
    id: 'sess-today-2',
    courseId: 'course-2',
    courseName: 'Organic Chemistry & Lab',
    courseColor: '#D97706',
    durationMinutes: 35,
    timestamp: getPastDate(0, 11),
    mode: 'stopwatch',
    xpEarned: 350,
    notes: 'Practiced electrophilic aromatic substitution problem set.',
  },
  // Yesterday
  {
    id: 'sess-yest-1',
    courseId: 'course-1',
    courseName: 'Algorithms & Data Structures',
    courseColor: '#C2410C',
    durationMinutes: 50,
    timestamp: getPastDate(1, 14),
    mode: 'pomodoro',
    xpEarned: 500,
    notes: 'Red-Black tree rebalancing and rotations.',
  },
  {
    id: 'sess-yest-2',
    courseId: 'course-3',
    courseName: 'Macroeconomic Principles',
    courseColor: '#0D9488',
    durationMinutes: 30,
    timestamp: getPastDate(1, 16),
    mode: 'pomodoro',
    xpEarned: 300,
    notes: 'Central bank interest rate decisions review.',
  },
  // 2 days ago
  {
    id: 'sess-2d-1',
    courseId: 'course-2',
    courseName: 'Organic Chemistry & Lab',
    courseColor: '#D97706',
    durationMinutes: 60,
    timestamp: getPastDate(2, 10),
    mode: 'pomodoro',
    xpEarned: 600,
    notes: 'Lab prep: distillation setup and spectroscopic tables.',
  },
  {
    id: 'sess-2d-2',
    courseId: 'course-5',
    courseName: 'Linear Algebra',
    courseColor: '#B45309',
    durationMinutes: 40,
    timestamp: getPastDate(2, 15),
    mode: 'stopwatch',
    xpEarned: 400,
    notes: 'Matrix diagonalization and characteristic polynomial.',
  },
  // 3 days ago
  {
    id: 'sess-3d-1',
    courseId: 'course-4',
    courseName: 'Cognitive Psychology',
    courseColor: '#7C3AED',
    durationMinutes: 45,
    timestamp: getPastDate(3, 11),
    mode: 'pomodoro',
    xpEarned: 450,
    notes: 'Working memory capacity vs sensory buffers.',
  },
  // 4 days ago
  {
    id: 'sess-4d-1',
    courseId: 'course-1',
    courseName: 'Algorithms & Data Structures',
    courseColor: '#C2410C',
    durationMinutes: 55,
    timestamp: getPastDate(4, 13),
    mode: 'pomodoro',
    xpEarned: 550,
    notes: 'Dynamic programming memoization vs tabulation tables.',
  },
  {
    id: 'sess-4d-2',
    courseId: 'course-5',
    courseName: 'Linear Algebra',
    courseColor: '#B45309',
    durationMinutes: 30,
    timestamp: getPastDate(4, 17),
    mode: 'manual',
    xpEarned: 300,
    notes: 'Gram-Schmidt orthonormalization practice.',
  },
];
