export type PriorityLevel = 'high' | 'medium' | 'low';

export interface Course {
  id: string;
  name: string;
  code: string;
  creditHours: number; // typically 1 to 6
  priority: PriorityLevel;
  difficulty: number; // 1 (Introductory/Easy) to 5 (Extremely Rigorous)
  color: string; // hex or semantic warm palette
  targetDailyMinutes: number; // daily target computed or custom
  instructor?: string;
  notes?: string;
  createdAt: string;
}

export type TimerMode = 'pomodoro' | 'stopwatch' | 'manual';

export interface StudySession {
  id: string;
  courseId: string;
  courseName: string;
  courseColor: string;
  durationMinutes: number;
  timestamp: string; // ISO string
  mode: TimerMode;
  xpEarned: number;
  notes?: string;
}

export interface StudentProfile {
  name: string;
  xp: number;
  level: number;
  title: string;
  currentStreak: number;
  bestStreak: number;
  lastStudyDate: string; // YYYY-MM-DD
  avatar: string;
  photoUrl?: string;
  theme: 'light' | 'dark';
}

export interface Badge {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: 'streak' | 'hours' | 'sessions' | 'level' | 'mastery';
  requirement: number;
  isUnlocked: boolean;
  unlockedAt?: string;
}

export interface CalculatorSettings {
  studyHoursPerCredit: number; // default: 2.0 hours per credit per week outside class
  studyDaysPerWeek: number; // default: 6 days
  difficultyScaling: boolean; // default: true
  minMinutesPerSession: number; // default: 25
}

export interface DailyQuest {
  id: string;
  title: string;
  description: string;
  rewardXp: number;
  completed: boolean;
  progress: number;
  goal: number;
  unit: string;
}

export interface VivaMaterial {
  materialName: string;
  materialType: 'text' | 'file';
  textContent?: string;
  fileDataBase64?: string;
  mimeType?: string;
  previewUrl?: string;
}

export interface VivaTurn {
  questionNumber: number;
  question: string;
  answer: string;
  bluffDetected: boolean;
  bluffReason: string;
  depthScore: number;
}

export interface VivaBlindspot {
  concept: string;
  citation: string;
  explanation: string;
}

export interface GroundedResource {
  title: string;
  uri: string;
  domain: string;
}

export interface VivaScorecard {
  trueComprehensionScore: number;
  deepUnderstandingPct: number;
  surfaceMemorizationPct: number;
  verdict: string;
  summary: string;
  conceptBlindspots: VivaBlindspot[];
  strengths: string[];
  verificationId: string;
  passedMastery: boolean;
  generatedAt: string;
  groundedResources?: GroundedResource[];
  webSearchQueries?: string[];
  resourceMode?: 'remediation' | 'advanced';
  usedFailsafe?: boolean;
  groundingFallback?: boolean;
}

export interface CompletedVivaRecord {
  verificationId: string;
  courseName: string;
  courseCode: string;
  trueComprehensionScore: number;
  deepUnderstandingPct: number;
  surfaceMemorizationPct: number;
  verdict: string;
  passedMastery: boolean;
  issuedAt: string;
}

export type PublicVerificationRecord = CompletedVivaRecord;

export type UserRole = 'student' | 'teacher';

export type SubscriptionTier = 'standard' | 'pro';

export interface SecurityAuditEvent {
  id: string;
  type:
    | 'UNAUTHORIZED_FACULTY_ACCESS_ATTEMPT'
    | 'UNAUTHORIZED_STUDENT_ACCESS_ATTEMPT'
    | 'UNENROLLED_STUDENT_REJECTED'
    | 'SUSPENDED_STUDENT_BLOCKED'
    | 'FACULTY_GATE_VERIFIED'
    | 'STUDENT_GATE_VERIFIED'
    | 'PIN_BRUTE_FORCE_LOCKOUT'
    | 'IT_AUDIT_STARTED'
    | 'IT_AUDIT_ENDED';
  actorName: string;
  actorEmail?: string;
  detail: string;
  token?: string;
  timestamp: string;
  severity: 'critical' | 'warning' | 'info';
}

export interface ITAuditSession {
  token: string;
  reason: string;
  facultyName: string;
  targetStudentName: string;
  startedAt: number;
  expiresAt: number;
  isActive: boolean;
}

export type EnrolledStudentStatus = 'Active' | 'Suspended';

export interface EnrolledStudent {
  id: string;
  rollId: string;
  fullName: string;
  email: string;
  enrolledCourses: string[];
  pin: string;
  status: EnrolledStudentStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface StudentITTransparencyEntry {
  id: string;
  token: string;
  facultyName: string;
  reason: string;
  timestamp: string;
}

export type AppEntryMode = 'landing' | 'student_demo' | 'teacher_demo' | 'authenticated';

export interface RoleProfileDetails {
  rollNumber: string;
  semester: string;
  facultyTitle: string;
  department: string;
  primaryCourseCode: string;
}

export type UiThemeStyle = 'ums' | 'warm';

export type VivaQuestionCount = 3 | 4 | 5;

export interface ClassVivaExam {
  examCode: string; // e.g., SQ-8492
  teacherUid: string;
  teacherName: string;
  facultyTitle: string;
  department: string;
  courseCode: string;
  title: string;
  materialName: string;
  materialText: string;
  fileDataBase64?: string;
  mimeType?: string;
  questionCount: VivaQuestionCount;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
  isSample?: boolean;
}

export interface CourseMaterial {
  materialId: string;
  teacherUid: string;
  teacherName: string;
  courseCode: string;
  title: string;
  description: string;
  materialName: string;
  materialText: string;
  fileDataBase64?: string;
  mimeType?: string;
  slideCount: number;
  isPublished: boolean;
  createdAt: string;
  updatedAt?: string;
  isSample?: boolean;
}

export interface ClassVivaAttempt {
  attemptId: string;
  examCode: string;
  studentUid: string;
  studentName: string;
  rollNumber: string;
  trueComprehensionScore: number;
  deepUnderstandingPct: number;
  surfaceMemorizationPct: number;
  bluffCount: number;
  escalated: boolean;
  topBlindspot: string;
  conceptBlindspots: string[];
  verdict: string;
  passedMastery: boolean;
  verificationId: string;
  submittedAt: string;
}


