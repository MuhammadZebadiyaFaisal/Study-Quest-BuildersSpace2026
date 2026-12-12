import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  limit,
  serverTimestamp,
  type Timestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  clearWorkspaceAccessToken,
  setWorkspaceAccessToken,
} from '../firebase';
import { GoogleAuthProvider } from 'firebase/auth';
import {
  Course,
  StudySession,
  StudentProfile,
  Badge,
  CalculatorSettings,
  DailyQuest,
  CompletedVivaRecord,
  VivaScorecard,
  VivaTurn,
  UserRole,
  AppEntryMode,
  RoleProfileDetails,
  VivaQuestionCount,
  ClassVivaExam,
  ClassVivaAttempt,
  CourseMaterial,
  UiThemeStyle,
  SecurityAuditEvent,
  ITAuditSession,
  StudentITTransparencyEntry,
  EnrolledStudent,
  SubscriptionTier,
} from '../types';
import {
  INITIAL_COURSES,
  INITIAL_PROFILE,
  INITIAL_SESSIONS,
} from '../data/initialData';
import {
  SAMPLE_CLASS_EXAMS,
  SAMPLE_CLASS_ATTEMPTS,
  normalizeClassExamCode,
  generateClassExamCode,
} from '../data/classExamSamples';
import { SAMPLE_COURSE_MATERIALS } from '../data/courseMaterialsSamples';
import { SAMPLE_ENROLLED_STUDENTS } from '../data/enrolledStudentsSample';
import {
  INITIAL_BADGES,
  calculateLevelInfo,
  checkAndUnlockBadges,
  calculateUpdatedStreak,
  getTodayDateString,
  getDailyQuests,
} from '../utils/gamification';
import {
  DEFAULT_CALCULATOR_SETTINGS,
  calculateCourseDailyMinutes,
  getTotalDailyMinutes,
  getTotalWeeklyHours,
  getTotalCreditHours,
} from '../utils/calculator';
import { soundController } from '../utils/audio';

interface ToastData {
  id: string;
  title: string;
  message: string;
  type?: 'success' | 'level' | 'badge' | 'info';
  xp?: number;
}

export interface AuthUserInfo {
  uid: string;
  displayName: string;
  photoURL: string;
  email: string | null;
}

export type AppTab =
  | 'dashboard'
  | 'courses'
  | 'timer'
  | 'logs'
  | 'quests'
  | 'viva'
  | 'teacher-radar'
  | 'teacher-create'
  | 'teacher-materials'
  | 'teacher-roster'
  | 'teacher-scorecards';

export interface OralVivaAttachedFile {
  name: string;
  mimeType: string;
  base64: string;
  previewUrl?: string;
}

export interface OralVivaSessionState {
  selectedCourseId: string;
  stage: 'setup' | 'live' | 'scorecard';
  materialName: string;
  textContent: string;
  attachedFile: OralVivaAttachedFile | null;
  materialSummary: string;
  keyAnchors: string[];
  questionCount: VivaQuestionCount;
  joinedExamCode: string | null;
  joinedExamTitle: string;
  joinedExamCourseCode: string;
  joinedExamTeacherName: string;
  currentQuestionNumber: number;
  currentQuestion: string;
  transcript: VivaTurn[];
  answerInput: string;
  scorecard: VivaScorecard | null;
  rewardClaimed: boolean;
  demoFailsafeMode: boolean;
  failsafeActiveNotice: boolean;
  clarificationsByQuestion: Record<string, { romanUrdu: string; urduScript: string }>;
}

interface AppContextType {
  // Navigation & UI state
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  navigationHistory: AppTab[];
  canGoBack: boolean;
  goBack: () => void;
  isCalculatorModalOpen: boolean;
  setIsCalculatorModalOpen: (open: boolean) => void;
  isCourseModalOpen: boolean;
  setIsCourseModalOpen: (open: boolean) => void;
  editingCourse: Course | null;
  setEditingCourse: (course: Course | null) => void;
  isManualLogModalOpen: boolean;
  setIsManualLogModalOpen: (open: boolean) => void;
  selectedCourseForTimer: Course | null;
  setSelectedCourseForTimer: (course: Course | null) => void;
  selectedCourseForViva: Course | null;
  setSelectedCourseForViva: (course: Course | null) => void;
  isDataSaverMode: boolean;
  toggleDataSaverMode: () => void;
  uiThemeStyle: UiThemeStyle;
  setUiThemeStyle: (style: UiThemeStyle) => void;
  toggleUiThemeStyle: () => void;
  subscriptionTier: SubscriptionTier;
  setSubscriptionTier: React.Dispatch<React.SetStateAction<SubscriptionTier>>;

  // Persistent Background Study Timer state
  timerMode: 'pomodoro' | 'stopwatch';
  setTimerMode: (mode: 'pomodoro' | 'stopwatch') => void;
  pomodoroDurationMinutes: number;
  setPomodoroPresetMinutes: (mins: number) => void;
  pomodoroIsRunning: boolean;
  pomodoroRemainingSeconds: number;
  stopwatchIsRunning: boolean;
  stopwatchElapsedSeconds: number;
  isTimerRunning: boolean;
  timerTargetEndTime: number | null;
  timerElapsedSeconds: number;
  activeTimerCourse: Course | null;
  isAmbientOn: boolean;
  toggleAmbientSound: () => void;
  timerSessionNotes: string;
  setTimerSessionNotes: (notes: string) => void;
  toggleTimerRunning: () => void;
  resetActiveTimer: () => void;
  completeAndLogTimer: () => void;

  // Persistent Top-Level Oral Viva Session state
  oralVivaSession: OralVivaSessionState;
  setOralVivaSession: React.Dispatch<React.SetStateAction<OralVivaSessionState>>;
  resetOralVivaSession: () => void;

  // Auth, Portal Role & Onboarding
  authUser: AuthUserInfo | null;
  authReady: boolean;
  isAuthLoading: boolean;
  isSyncingCloud: boolean;
  appEntryMode: AppEntryMode;
  userRole: UserRole;
  roleDetails: RoleProfileDetails;
  needsRoleOnboarding: boolean;
  enterStudentDemo: (verification?: { rollOrEmail?: string; pin?: string }) => boolean;
  enterTeacherDemo: (verificationPin?: string) => boolean;
  returnToCoverPage: () => Promise<void>;
  completeRoleOnboarding: (role: UserRole, details: RoleProfileDetails) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;

  // Zero-Trust Security & Agentic IT Governance
  isFacultyVerified: boolean;
  isStudentVerified: boolean;
  facultyLockoutUntil: number | null;
  studentLockoutUntil: number | null;
  securityAuditLog: SecurityAuditEvent[];
  studentITTransparencyLog: StudentITTransparencyEntry[];
  itAuditSession: ITAuditSession | null;
  verifyFacultyAccess: (opts?: { pin?: string; email?: string }) => { ok: boolean; error?: string };
  verifyStudentAccess: (opts?: { rollOrEmail?: string; pin?: string }) => { ok: boolean; error?: string };
  simulateUnauthorizedFacultyAccess: (actorLabel?: string) => void;
  simulateUnauthorizedStudentAccess: (actorLabel?: string) => void;
  startITAuditMode: (reason: string, targetStudentName: string, token: string) => void;
  endITAuditMode: () => void;

  // Institutional Enrolled Student Roster
  enrolledStudents: EnrolledStudent[];
  activeEnrolledStudent: EnrolledStudent | null;
  addEnrolledStudent: (student: {
    rollId: string;
    fullName: string;
    email: string;
    enrolledCourses: string[];
    pin: string;
  }) => Promise<EnrolledStudent>;
  importEnrolledStudentsCsv: (csvText: string) => Promise<number>;
  toggleEnrolledStudentStatus: (rollId: string) => Promise<void>;

  // Class Viva Exams & Teacher Integrity Radar
  classExams: ClassVivaExam[];
  classAttemptsByCode: Record<string, ClassVivaAttempt[]>;
  isLoadingClassData: boolean;
  createClassExam: (params: {
    courseCode: string;
    title: string;
    materialName: string;
    materialText: string;
    fileDataBase64?: string;
    mimeType?: string;
    questionCount: VivaQuestionCount;
  }) => Promise<ClassVivaExam>;
  lookupClassExam: (rawCode: string) => Promise<ClassVivaExam | null>;
  loadAttemptsForExam: (examCode: string) => Promise<void>;
  submitClassExamAttempt: (params: {
    examCode: string;
    scorecard: VivaScorecard;
    transcript: VivaTurn[];
  }) => Promise<ClassVivaAttempt | null>;

  // Course Lecture Slides & Notes Vault
  courseMaterials: CourseMaterial[];
  isLoadingMaterials: boolean;
  publishCourseMaterial: (params: {
    courseCode: string;
    title: string;
    description: string;
    materialName: string;
    materialText: string;
    fileDataBase64?: string;
    mimeType?: string;
    slideCount?: number;
  }) => Promise<CourseMaterial>;
  deleteCourseMaterial: (materialId: string) => Promise<void>;
  defendCourseMaterialInViva: (material: CourseMaterial) => void;

  // Data
  courses: Course[];
  sessions: StudySession[];
  profile: StudentProfile;
  badges: Badge[];
  calculatorSettings: CalculatorSettings;
  completedScorecards: CompletedVivaRecord[];
  dailyQuests: DailyQuest[];
  toasts: ToastData[];

  // Computed
  totalCreditHours: number;
  totalWeeklyHours: number;
  totalDailyMinutes: number;
  todayLoggedMinutes: number;
  todaySessionsCount: number;

  // Actions
  addCourse: (course: Omit<Course, 'id' | 'createdAt'>) => void;
  updateCourse: (id: string, updates: Partial<Course>) => void;
  deleteCourse: (id: string) => void;
  logStudySession: (session: {
    courseId: string;
    durationMinutes: number;
    mode: 'pomodoro' | 'stopwatch' | 'manual';
    notes?: string;
  }) => void;
  deleteStudySession: (sessionId: string) => void;
  updateCalculatorSettings: (settings: Partial<CalculatorSettings>) => void;
  recalculateAllTargets: () => void;
  toggleTheme: () => void;
  dismissToast: (id: string) => void;
  notifyToast: (toast: Omit<ToastData, 'id'>) => void;
  startQuickTimer: (courseId?: string) => void;
  startOralViva: (courseId?: string) => void;
  awardVivaMasteryReward: (params: {
    courseName: string;
    score: number;
    verificationId: string;
  }) => { xpAwarded: number; badgeUnlocked: boolean };
  recordCompletedVivaScorecard: (params: {
    scorecard: VivaScorecard;
    courseCode: string;
    courseName: string;
  }) => Promise<void>;
  resetToSampleData: () => void;
  exportDataJson: () => string;
  importDataJson: (json: string) => boolean;
}

const STORAGE_KEYS = {
  COURSES: 'studyquest_courses_v1',
  SESSIONS: 'studyquest_sessions_v1',
  PROFILE: 'studyquest_profile_v1',
  BADGES: 'studyquest_badges_v1',
  SETTINGS: 'studyquest_settings_v1',
  SCORECARDS: 'studyquest_scorecards_v1',
  GUEST_EARNED_XP: 'studyquest_guest_earned_xp_v1',
  DATA_SAVER: 'studyquest_datasaver_v1',
  VIVA_SESSION: 'studyquest_oral_viva_session_v1',
  ENTRY_MODE: 'studyquest_entry_mode_v1',
  ROLE_DETAILS: 'studyquest_role_details_v1',
  LOCAL_CLASS_EXAMS: 'studyquest_local_class_exams_v1',
  LOCAL_CLASS_ATTEMPTS: 'studyquest_local_class_attempts_v1',
  UI_THEME: 'studyquest_ui_theme_v1',
  LOCAL_COURSE_MATERIALS: 'studyquest_local_course_materials_v1',
  SECURITY_AUDIT_LOG: 'studyquest_security_audit_log_v1',
  IT_TRANSPARENCY_LOG: 'studyquest_it_transparency_log_v1',
  FACULTY_VERIFIED: 'studyquest_faculty_verified_v1',
  STUDENT_VERIFIED: 'studyquest_student_verified_v1',
  ENROLLED_STUDENTS: 'studyquest_enrolled_students_v1',
  ACTIVE_ENROLLED_STUDENT: 'studyquest_active_enrolled_student_v1',
};

const DEFAULT_ROLE_DETAILS: RoleProfileDetails = {
  rollNumber: '2023-CS-142',
  semester: '6th Semester',
  facultyTitle: 'Lecturer',
  department: 'Computer Science',
  primaryCourseCode: 'CS-301',
};

function readLocalRoleDetails(): RoleProfileDetails {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ROLE_DETAILS);
    if (!raw) return DEFAULT_ROLE_DETAILS;
    return { ...DEFAULT_ROLE_DETAILS, ...(JSON.parse(raw) as Partial<RoleProfileDetails>) };
  } catch {
    return DEFAULT_ROLE_DETAILS;
  }
}

function readLocalClassExams(): ClassVivaExam[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.LOCAL_CLASS_EXAMS);
    const parsed = raw ? (JSON.parse(raw) as ClassVivaExam[]) : [];
    const byCode = new Map<string, ClassVivaExam>();
    SAMPLE_CLASS_EXAMS.forEach((ex) => byCode.set(ex.examCode, ex));
    if (Array.isArray(parsed)) {
      parsed.forEach((ex) => {
        if (ex?.examCode) byCode.set(ex.examCode, ex);
      });
    }
    return Array.from(byCode.values()).sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    );
  } catch {
    return SAMPLE_CLASS_EXAMS;
  }
}

function readLocalClassAttempts(): Record<string, ClassVivaAttempt[]> {
  const initialMap: Record<string, ClassVivaAttempt[]> = {};
  SAMPLE_CLASS_ATTEMPTS.forEach((att) => {
    initialMap[att.examCode] = [...(initialMap[att.examCode] || []), att];
  });
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.LOCAL_CLASS_ATTEMPTS);
    if (!raw) return initialMap;
    const parsed = JSON.parse(raw) as Record<string, ClassVivaAttempt[]>;
    if (parsed && typeof parsed === 'object') {
      for (const [code, list] of Object.entries(parsed)) {
        if (!Array.isArray(list)) continue;
        const existingIds = new Set((initialMap[code] || []).map((a) => a.attemptId));
        const merged = [
          ...list.filter((a) => a && !existingIds.has(a.attemptId)),
          ...(initialMap[code] || []),
        ];
        initialMap[code] = merged;
      }
    }
  } catch {
    // keep default
  }
  return initialMap;
}

function readLocalCourseMaterials(): CourseMaterial[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.LOCAL_COURSE_MATERIALS);
    const parsed = raw ? (JSON.parse(raw) as CourseMaterial[]) : [];
    const byId = new Map<string, CourseMaterial>();
    SAMPLE_COURSE_MATERIALS.forEach((m) => byId.set(m.materialId, m));
    if (Array.isArray(parsed)) {
      parsed.forEach((m) => {
        if (m?.materialId) byId.set(m.materialId, m);
      });
    }
    return Array.from(byId.values()).sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    );
  } catch {
    return SAMPLE_COURSE_MATERIALS;
  }
}

function createDefaultOralVivaSession(defaultCourseId = ''): OralVivaSessionState {
  return {
    selectedCourseId: defaultCourseId,
    stage: 'setup',
    materialName: 'pasted_notes.txt',
    textContent: '',
    attachedFile: null,
    materialSummary: '',
    keyAnchors: [],
    questionCount: 4,
    joinedExamCode: null,
    joinedExamTitle: '',
    joinedExamCourseCode: '',
    joinedExamTeacherName: '',
    currentQuestionNumber: 1,
    currentQuestion: '',
    transcript: [],
    answerInput: '',
    scorecard: null,
    rewardClaimed: false,
    demoFailsafeMode: false,
    failsafeActiveNotice: false,
    clarificationsByQuestion: {},
  };
}

function readPersistedOralVivaSession(defaultCourseId = ''): OralVivaSessionState {
  const base = createDefaultOralVivaSession(defaultCourseId);
  try {
    const raw = sessionStorage.getItem(STORAGE_KEYS.VIVA_SESSION);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<OralVivaSessionState>;
    const qCount = [3, 4, 5].includes(Number(parsed.questionCount))
      ? (Number(parsed.questionCount) as VivaQuestionCount)
      : 4;
    return {
      ...base,
      ...parsed,
      selectedCourseId: parsed.selectedCourseId || defaultCourseId,
      questionCount: qCount,
      stage:
        parsed.stage === 'live' || parsed.stage === 'scorecard'
          ? parsed.stage
          : 'setup',
      keyAnchors: Array.isArray(parsed.keyAnchors) ? parsed.keyAnchors : [],
      transcript: Array.isArray(parsed.transcript) ? parsed.transcript : [],
      clarificationsByQuestion:
        parsed.clarificationsByQuestion && typeof parsed.clarificationsByQuestion === 'object'
          ? parsed.clarificationsByQuestion
          : {},
    };
  } catch {
    return base;
  }
}

const INITIAL_COURSE_IDS = new Set(INITIAL_COURSES.map((c) => c.id));
const INITIAL_SESSION_IDS = new Set(INITIAL_SESSIONS.map((s) => s.id));

function stripUndefinedCourse(c: Course) {
  return {
    id: String(c.id).slice(0, 128),
    name: String(c.name || 'Course').slice(0, 140),
    code: String(c.code || 'COURSE').slice(0, 40),
    creditHours: Number(c.creditHours) || 3,
    priority: c.priority === 'high' || c.priority === 'low' ? c.priority : 'medium',
    difficulty: Math.max(1, Math.min(5, Number(c.difficulty) || 3)),
    color: String(c.color || '#C2410C').slice(0, 24),
    targetDailyMinutes: Math.max(0, Number(c.targetDailyMinutes) || 30),
    instructor: (c.instructor || '').slice(0, 100),
    notes: (c.notes || '').slice(0, 400),
    createdAt: c.createdAt || new Date().toISOString(),
  };
}

function stripUndefinedSession(s: StudySession) {
  return {
    id: String(s.id).slice(0, 128),
    courseId: String(s.courseId || '').slice(0, 128),
    courseName: String(s.courseName || 'Independent Study').slice(0, 140),
    courseColor: String(s.courseColor || '#C2410C').slice(0, 24),
    durationMinutes: Math.max(1, Number(s.durationMinutes) || 1),
    timestamp: s.timestamp || new Date().toISOString(),
    mode: s.mode === 'pomodoro' || s.mode === 'stopwatch' ? s.mode : 'manual',
    xpEarned: Math.max(0, Number(s.xpEarned) || 0),
    notes: (s.notes || '').slice(0, 400),
  };
}

function stripUndefinedBadge(b: Badge) {
  return {
    id: String(b.id).slice(0, 80),
    title: String(b.title).slice(0, 80),
    description: String(b.description).slice(0, 240),
    icon: String(b.icon).slice(0, 40),
    category: b.category,
    requirement: Number(b.requirement) || 0,
    isUnlocked: Boolean(b.isUnlocked),
    unlockedAt: b.unlockedAt || null,
  };
}

function sanitizeCompletedScorecard(sc: CompletedVivaRecord): CompletedVivaRecord {
  const score = Math.max(0, Math.min(100, Math.round(sc.trueComprehensionScore || 0)));
  const deep = Math.max(0, Math.min(100, Math.round(sc.deepUnderstandingPct ?? score)));
  const surface = Math.max(0, 100 - deep);
  return {
    verificationId: String(sc.verificationId).slice(0, 40),
    courseName: String(sc.courseName || 'Oral Viva Defense').slice(0, 160),
    courseCode: String(sc.courseCode || 'COURSE').slice(0, 40),
    trueComprehensionScore: score,
    deepUnderstandingPct: deep,
    surfaceMemorizationPct: surface,
    verdict: String(sc.verdict || 'Completed').slice(0, 80),
    passedMastery: Boolean(sc.passedMastery),
    issuedAt: String(sc.issuedAt || new Date().toISOString()).slice(0, 40),
  };
}

function readGuestLocalState() {
  let courses = INITIAL_COURSES;
  let sessions = INITIAL_SESSIONS;
  let profile = INITIAL_PROFILE;
  let badges = INITIAL_BADGES;
  let calculatorSettings = DEFAULT_CALCULATOR_SETTINGS;
  let completedScorecards: CompletedVivaRecord[] = [];
  let guestEarnedXp = 0;

  try {
    const savedCourses = localStorage.getItem(STORAGE_KEYS.COURSES);
    if (savedCourses) courses = JSON.parse(savedCourses);
  } catch {
    // keep default
  }
  try {
    const savedSessions = localStorage.getItem(STORAGE_KEYS.SESSIONS);
    if (savedSessions) sessions = JSON.parse(savedSessions);
  } catch {
    // keep default
  }
  try {
    const savedProfile = localStorage.getItem(STORAGE_KEYS.PROFILE);
    if (savedProfile) profile = JSON.parse(savedProfile);
  } catch {
    // keep default
  }
  try {
    const savedBadges = localStorage.getItem(STORAGE_KEYS.BADGES);
    if (savedBadges) {
      const parsed = JSON.parse(savedBadges) as Badge[];
      const existingIds = new Set(parsed.map((b) => b.id));
      const missing = INITIAL_BADGES.filter((b) => !existingIds.has(b.id));
      badges = [...parsed, ...missing];
    }
  } catch {
    // keep default
  }
  try {
    const savedSettings = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (savedSettings) calculatorSettings = JSON.parse(savedSettings);
  } catch {
    // keep default
  }
  try {
    const savedScorecards = localStorage.getItem(STORAGE_KEYS.SCORECARDS);
    if (savedScorecards) completedScorecards = JSON.parse(savedScorecards);
  } catch {
    // keep default
  }
  try {
    const savedEarned = localStorage.getItem(STORAGE_KEYS.GUEST_EARNED_XP);
    if (savedEarned) guestEarnedXp = Math.max(0, Number(savedEarned) || 0);
  } catch {
    // keep 0
  }

  return {
    courses,
    sessions,
    profile,
    badges,
    calculatorSettings,
    completedScorecards,
    guestEarnedXp,
  };
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Navigation & Modals
  const [activeTab, setActiveTabState] = useState<AppTab>('dashboard');
  const [navigationHistory, setNavigationHistory] = useState<AppTab[]>(['dashboard']);
  const [isCalculatorModalOpen, setIsCalculatorModalOpen] = useState(false);
  const [isCourseModalOpen, setIsCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [isManualLogModalOpen, setIsManualLogModalOpen] = useState(false);
  const [selectedCourseForTimer, setSelectedCourseForTimer] = useState<Course | null>(null);
  const [selectedCourseForViva, setSelectedCourseForViva] = useState<Course | null>(null);
  const [isDataSaverMode, setIsDataSaverMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.DATA_SAVER) === 'true';
    } catch {
      return false;
    }
  });
  const [uiThemeStyle, setUiThemeStyleState] = useState<UiThemeStyle>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.UI_THEME) === 'warm' ? 'warm' : 'ums';
    } catch {
      return 'ums';
    }
  });
  const [subscriptionTier, setSubscriptionTier] = useState<SubscriptionTier>('pro');
  const [toasts, setToasts] = useState<ToastData[]>([]);

  // Auth, Portal Role & Cloud Sync State
  const [authUser, setAuthUser] = useState<AuthUserInfo | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(false);
  const [isSyncingCloud, setIsSyncingCloud] = useState<boolean>(false);
  const [appEntryMode, setAppEntryMode] = useState<AppEntryMode>(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEYS.ENTRY_MODE);
      if (
        saved === 'student_demo' &&
        sessionStorage.getItem(STORAGE_KEYS.STUDENT_VERIFIED) === 'true'
      ) {
        return 'student_demo';
      }
      if (
        saved === 'teacher_demo' &&
        sessionStorage.getItem(STORAGE_KEYS.FACULTY_VERIFIED) === 'true'
      ) {
        return 'teacher_demo';
      }
    } catch {
      // ignore
    }
    return 'landing';
  });
  const [cloudRole, setCloudRole] = useState<UserRole | ''>('');
  const [isFacultyVerified, setIsFacultyVerified] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(STORAGE_KEYS.FACULTY_VERIFIED) === 'true';
    } catch {
      return false;
    }
  });
  const [isStudentVerified, setIsStudentVerified] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(STORAGE_KEYS.STUDENT_VERIFIED) === 'true';
    } catch {
      return false;
    }
  });
  const [facultyFailedAttempts, setFacultyFailedAttempts] = useState(0);
  const [studentFailedAttempts, setStudentFailedAttempts] = useState(0);
  const [facultyLockoutUntil, setFacultyLockoutUntil] = useState<number | null>(null);
  const [studentLockoutUntil, setStudentLockoutUntil] = useState<number | null>(null);

  const [enrolledStudents, setEnrolledStudents] = useState<EnrolledStudent[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.ENROLLED_STUDENTS);
      const parsed = raw ? (JSON.parse(raw) as EnrolledStudent[]) : [];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {
      // ignore
    }
    try {
      localStorage.setItem(STORAGE_KEYS.ENROLLED_STUDENTS, JSON.stringify(SAMPLE_ENROLLED_STUDENTS));
    } catch {
      // ignore
    }
    return SAMPLE_ENROLLED_STUDENTS;
  });

  const [activeEnrolledStudent, setActiveEnrolledStudent] = useState<EnrolledStudent | null>(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEYS.ACTIVE_ENROLLED_STUDENT);
      return raw ? (JSON.parse(raw) as EnrolledStudent) : null;
    } catch {
      return null;
    }
  });
  const [securityAuditLog, setSecurityAuditLog] = useState<SecurityAuditEvent[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SECURITY_AUDIT_LOG);
      const parsed = raw ? (JSON.parse(raw) as SecurityAuditEvent[]) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [studentITTransparencyLog, setStudentITTransparencyLog] = useState<StudentITTransparencyEntry[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.IT_TRANSPARENCY_LOG);
      const parsed = raw ? (JSON.parse(raw) as StudentITTransparencyEntry[]) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [itAuditSession, setItAuditSession] = useState<ITAuditSession | null>(null);
  const [userRole, setUserRole] = useState<UserRole>(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEYS.ENTRY_MODE);
      if (saved === 'teacher_demo') return 'teacher';
    } catch {
      // ignore
    }
    return 'student';
  });
  const [roleDetails, setRoleDetails] = useState<RoleProfileDetails>(() => readLocalRoleDetails());
  const [needsRoleOnboarding, setNeedsRoleOnboarding] = useState<boolean>(false);

  // Class Viva Exams, Attempts & Course Materials State
  const [classExams, setClassExams] = useState<ClassVivaExam[]>(() => readLocalClassExams());
  const [classAttemptsByCode, setClassAttemptsByCode] = useState<Record<string, ClassVivaAttempt[]>>(
    () => readLocalClassAttempts()
  );
  const [isLoadingClassData, setIsLoadingClassData] = useState<boolean>(false);
  const [courseMaterials, setCourseMaterials] = useState<CourseMaterial[]>(() =>
    readLocalCourseMaterials()
  );
  const [isLoadingMaterials, setIsLoadingMaterials] = useState<boolean>(false);

  // Guest / Active Workspace State
  const initialGuest = readGuestLocalState();
  const [courses, setCourses] = useState<Course[]>(initialGuest.courses);
  const [sessions, setSessions] = useState<StudySession[]>(initialGuest.sessions);
  const [profile, setProfile] = useState<StudentProfile>(initialGuest.profile);
  const [badges, setBadges] = useState<Badge[]>(initialGuest.badges);
  const [calculatorSettings, setCalculatorSettings] = useState<CalculatorSettings>(initialGuest.calculatorSettings);
  const [completedScorecards, setCompletedScorecards] = useState<CompletedVivaRecord[]>(initialGuest.completedScorecards);

  // Persistent Background Study Timer State (Date.now() timestamp driven)
  const [timerMode, setTimerMode] = useState<'pomodoro' | 'stopwatch'>('pomodoro');
  const [pomodoroDurationMinutes, setPomodoroDurationMinutes] = useState<number>(25);
  const [pomodoroIsRunning, setPomodoroIsRunning] = useState<boolean>(false);
  const [pomodoroTargetEndTime, setPomodoroTargetEndTime] = useState<number | null>(null);
  const [pomodoroRemainingSeconds, setPomodoroRemainingSeconds] = useState<number>(25 * 60);
  const [stopwatchIsRunning, setStopwatchIsRunning] = useState<boolean>(false);
  const [stopwatchStartTime, setStopwatchStartTime] = useState<number | null>(null);
  const [stopwatchElapsedSeconds, setStopwatchElapsedSeconds] = useState<number>(0);
  const [isAmbientOn, setIsAmbientOn] = useState<boolean>(false);
  const [timerSessionNotes, setTimerSessionNotes] = useState<string>('');

  // Persistent Top-Level Oral Viva Session State
  const [oralVivaSession, setOralVivaSession] = useState<OralVivaSessionState>(() =>
    readPersistedOralVivaSession(initialGuest.courses[0]?.id || '')
  );

  const cloudCreatedAtRef = useRef<Timestamp | null>(null);
  const isCloudHydratedRef = useRef<boolean>(false);
  const skipNextSyncRef = useRef<boolean>(false);
  const syncTimeoutRef = useRef<number | null>(null);
  const activeTabRef = useRef<AppTab>('dashboard');
  const navigationHistoryRef = useRef<AppTab[]>(['dashboard']);
  const browserDepthRef = useRef<number>(0);
  const completingPomodoroRef = useRef<boolean>(false);

  // Sync entry mode to sessionStorage & default tab if entering teacher demo
  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEYS.ENTRY_MODE, appEntryMode);
    } catch {
      // ignore
    }
  }, [appEntryMode]);

  useEffect(() => {
    if (!authUser) {
      try {
        localStorage.setItem(STORAGE_KEYS.ROLE_DETAILS, JSON.stringify(roleDetails));
      } catch {
        // ignore
      }
    }
  }, [authUser, roleDetails]);

  useEffect(() => {
    const customExams = classExams.filter((e) => !e.isSample);
    try {
      localStorage.setItem(STORAGE_KEYS.LOCAL_CLASS_EXAMS, JSON.stringify(customExams));
    } catch {
      // ignore
    }
  }, [classExams]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.LOCAL_CLASS_ATTEMPTS, JSON.stringify(classAttemptsByCode));
    } catch {
      // ignore
    }
  }, [classAttemptsByCode]);

  useEffect(() => {
    const customMaterials = courseMaterials.filter((m) => !m.isSample);
    try {
      localStorage.setItem(STORAGE_KEYS.LOCAL_COURSE_MATERIALS, JSON.stringify(customMaterials));
    } catch {
      // fallback without giant base64 strings if storage quota reached
      try {
        localStorage.setItem(
          STORAGE_KEYS.LOCAL_COURSE_MATERIALS,
          JSON.stringify(customMaterials.map((m) => ({ ...m, fileDataBase64: undefined })))
        );
      } catch {
        // ignore
      }
    }
  }, [courseMaterials]);

  // Sync UMS Academic vs Warm Studio Theme attribute + theme-color meta
  useEffect(() => {
    const root = document.documentElement;
    if (uiThemeStyle === 'warm') {
      root.setAttribute('data-ui-theme', 'warm');
    } else {
      root.removeAttribute('data-ui-theme');
    }
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', uiThemeStyle === 'warm' ? '#C2410C' : '#1D4ED8');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.UI_THEME, uiThemeStyle);
    } catch {
      // ignore
    }
  }, [uiThemeStyle]);

  // Browser History / PWA Back-Button Navigation Sync
  useEffect(() => {
    const initialTab: AppTab =
      userRole === 'teacher' ? 'teacher-radar' : 'dashboard';
    if (
      userRole === 'teacher' &&
      !activeTabRef.current.startsWith('teacher-')
    ) {
      activeTabRef.current = 'teacher-radar';
      navigationHistoryRef.current = ['teacher-radar'];
      setActiveTabState('teacher-radar');
      setNavigationHistory(['teacher-radar']);
    }

    try {
      window.history.replaceState(
        { studyQuestTab: initialTab, studyQuestStack: [initialTab] },
        '',
        window.location.href
      );
    } catch {
      // ignore if restricted
    }

    const handlePopState = (event: PopStateEvent) => {
      const state = event.state as {
        studyQuestTab?: AppTab;
        studyQuestStack?: AppTab[];
      } | null;

      if (
        state &&
        state.studyQuestTab &&
        Array.isArray(state.studyQuestStack) &&
        state.studyQuestStack.length > 0
      ) {
        const nextStack = state.studyQuestStack;
        navigationHistoryRef.current = nextStack;
        activeTabRef.current = state.studyQuestTab;
        browserDepthRef.current = Math.max(0, nextStack.length - 1);
        setNavigationHistory(nextStack);
        setActiveTabState(state.studyQuestTab);
        return;
      }

      if (activeTabRef.current !== 'dashboard') {
        const nextStack: AppTab[] = ['dashboard'];
        navigationHistoryRef.current = nextStack;
        activeTabRef.current = 'dashboard';
        browserDepthRef.current = 0;
        setNavigationHistory(nextStack);
        setActiveTabState('dashboard');
        try {
          window.history.replaceState(
            { studyQuestTab: 'dashboard', studyQuestStack: nextStack },
            '',
            window.location.href
          );
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const setActiveTab = useCallback((nextTab: AppTab) => {
    if (nextTab === activeTabRef.current) return;
    const nextStack: AppTab[] = [...navigationHistoryRef.current.slice(-24), nextTab];
    navigationHistoryRef.current = nextStack;
    activeTabRef.current = nextTab;
    browserDepthRef.current += 1;
    setNavigationHistory(nextStack);
    setActiveTabState(nextTab);
    try {
      window.history.pushState(
        { studyQuestTab: nextTab, studyQuestStack: nextStack },
        '',
        window.location.href
      );
    } catch {
      // ignore
    }
  }, []);

  const goBack = useCallback(() => {
    if (navigationHistoryRef.current.length > 1) {
      if (browserDepthRef.current > 0) {
        try {
          window.history.back();
          return;
        } catch {
          // fallback below
        }
      }
      const nextStack = navigationHistoryRef.current.slice(0, -1);
      const prevTab = nextStack[nextStack.length - 1] || 'dashboard';
      navigationHistoryRef.current = nextStack;
      activeTabRef.current = prevTab;
      setNavigationHistory(nextStack);
      setActiveTabState(prevTab);
      return;
    }

    if (activeTabRef.current !== 'dashboard') {
      setActiveTab('dashboard');
    }
  }, [setActiveTab]);

  // Persist Oral Viva Session to sessionStorage
  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEYS.VIVA_SESSION, JSON.stringify(oralVivaSession));
    } catch {
      // Fallback if attachedFile base64 exceeds sessionStorage quota
      try {
        sessionStorage.setItem(
          STORAGE_KEYS.VIVA_SESSION,
          JSON.stringify({
            ...oralVivaSession,
            attachedFile: oralVivaSession.attachedFile
              ? { ...oralVivaSession.attachedFile, base64: '', previewUrl: undefined }
              : null,
          })
        );
      } catch {
        // ignore storage errors
      }
    }
  }, [oralVivaSession]);

  const resetOralVivaSession = useCallback(() => {
    setOralVivaSession((prev) => createDefaultOralVivaSession(prev.selectedCourseId || courses[0]?.id || ''));
  }, [courses]);

  // Toast Helper
  const addToast = useCallback((toast: Omit<ToastData, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const newToast: ToastData = { ...toast, id };
    setToasts((prev) => [...prev.slice(-3), newToast]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Publish public non-sensitive verification record to verified_scorecards/{verificationId}
  const publishPublicVerifiedScorecard = useCallback(async (record: CompletedVivaRecord) => {
    if (!auth.currentUser || !auth.currentUser.emailVerified) return;
    const clean = sanitizeCompletedScorecard(record);
    if (!/^SQ-VIVA-[A-Z0-9]+$/.test(clean.verificationId)) return;

    const docPath = `verified_scorecards/${clean.verificationId}`;
    const ref = doc(db, 'verified_scorecards', clean.verificationId);
    try {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        return; // Immutable once published
      }
      await setDoc(ref, {
        ...clean,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }
  }, []);

  // Build strict blueprint-validated Firestore payload for users/{uid}
  const buildUserProfilePayload = useCallback(
    (params: {
      uid: string;
      displayName: string;
      photoURL: string;
      roleValue?: UserRole | '';
      roleDetailsData?: RoleProfileDetails;
      profileData: StudentProfile;
      coursesData: Course[];
      sessionsData: StudySession[];
      badgesData: Badge[];
      settingsData: CalculatorSettings;
      scorecardsData: CompletedVivaRecord[];
      isCreate: boolean;
    }) => {
      const rd = params.roleDetailsData || roleDetails;
      const base = {
        uid: params.uid.slice(0, 128),
        displayName: (params.displayName || 'Scholar').slice(0, 120),
        photoURL: (params.photoURL || '').slice(0, 500),
        role: params.roleValue === 'student' || params.roleValue === 'teacher' ? params.roleValue : '',
        rollNumber: String(rd.rollNumber || '').slice(0, 60),
        semester: String(rd.semester || '').slice(0, 60),
        facultyTitle: String(rd.facultyTitle || '').slice(0, 80),
        department: String(rd.department || '').slice(0, 100),
        primaryCourseCode: String(rd.primaryCourseCode || '').slice(0, 40),
        xp: Math.max(0, Math.min(10000000, Math.round(params.profileData.xp || 0))),
        level: Math.max(1, Math.min(100, Math.round(params.profileData.level || 1))),
        title: String(params.profileData.title || 'Novice Scholar').slice(0, 80),
        currentStreak: Math.max(0, Math.min(10000, Math.round(params.profileData.currentStreak || 0))),
        bestStreak: Math.max(0, Math.min(10000, Math.round(params.profileData.bestStreak || 0))),
        lastStudyDate: String(params.profileData.lastStudyDate || getTodayDateString()).slice(0, 20),
        theme: params.profileData.theme === 'dark' ? 'dark' : 'light',
        courses: params.coursesData.slice(0, 50).map(stripUndefinedCourse),
        sessions: params.sessionsData.slice(0, 250).map(stripUndefinedSession),
        badges: params.badgesData.slice(0, 30).map(stripUndefinedBadge),
        calculatorSettings: {
          studyHoursPerCredit: Number(params.settingsData.studyHoursPerCredit) || 2.0,
          studyDaysPerWeek: Number(params.settingsData.studyDaysPerWeek) || 6,
          difficultyScaling: Boolean(params.settingsData.difficultyScaling),
          minMinutesPerSession: Number(params.settingsData.minMinutesPerSession) || 25,
        },
        completedScorecards: params.scorecardsData.slice(0, 50).map(sanitizeCompletedScorecard),
        updatedAt: serverTimestamp(),
      };

      if (params.isCreate) {
        return {
          ...base,
          createdAt: serverTimestamp(),
        };
      }
      return base;
    },
    [roleDetails]
  );

  // Clear temporary Guest-earned flags once merged into cloud
  const clearGuestMergeCache = () => {
    try {
      localStorage.removeItem(STORAGE_KEYS.GUEST_EARNED_XP);
      localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(INITIAL_COURSES));
      localStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(INITIAL_SESSIONS));
      localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(INITIAL_PROFILE));
      localStorage.setItem(STORAGE_KEYS.BADGES, JSON.stringify(INITIAL_BADGES));
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(DEFAULT_CALCULATOR_SETTINGS));
      localStorage.setItem(STORAGE_KEYS.SCORECARDS, JSON.stringify([]));
    } catch {
      // ignore storage errors
    }
  };

  // Hydrate & merge user profile on Google Sign-In
  const hydrateFromFirestore = useCallback(
    async (user: User) => {
      const uid = user.uid;
      const userDocPath = `users/${uid}`;
      const userRef = doc(db, 'users', uid);

      setIsSyncingCloud(true);
      try {
        const snap = await getDoc(userRef);
        const guest = readGuestLocalState();
        const hasGuestScorecards = guest.completedScorecards.length > 0;
        const guestExtraSessions = guest.sessions.filter((s) => !INITIAL_SESSION_IDS.has(s.id));
        const guestExtraCourses = guest.courses.filter((c) => !INITIAL_COURSE_IDS.has(c.id));

        if (!snap.exists()) {
          // Brand-new Firestore profile: initialize seamlessly with current Guest workspace + Google identity
          const initialLevelInfo = calculateLevelInfo(guest.profile.xp);
          const mergedProfile: StudentProfile = {
            ...guest.profile,
            name: user.displayName || guest.profile.name || 'Scholar',
            photoUrl: user.photoURL || '',
            level: initialLevelInfo.level,
            title: initialLevelInfo.title,
          };

          const createPayload = buildUserProfilePayload({
            uid,
            displayName: mergedProfile.name,
            photoURL: mergedProfile.photoUrl || '',
            roleValue: '',
            roleDetailsData: DEFAULT_ROLE_DETAILS,
            profileData: mergedProfile,
            coursesData: guest.courses,
            sessionsData: guest.sessions,
            badgesData: guest.badges,
            settingsData: guest.calculatorSettings,
            scorecardsData: guest.completedScorecards,
            isCreate: true,
          });

          await setDoc(userRef, createPayload);
          const refreshedSnap = await getDoc(userRef);
          if (refreshedSnap.exists()) {
            cloudCreatedAtRef.current = (refreshedSnap.data().createdAt as Timestamp) || null;
          }

          // Publish any Guest Oral Viva scorecards to public verified_scorecards
          for (const sc of guest.completedScorecards) {
            await publishPublicVerifiedScorecard(sc);
          }

          skipNextSyncRef.current = true;
          setCourses(guest.courses);
          setSessions(guest.sessions);
          setProfile(mergedProfile);
          setBadges(guest.badges);
          setCalculatorSettings(guest.calculatorSettings);
          setCompletedScorecards(guest.completedScorecards);
          setCloudRole('');
          setNeedsRoleOnboarding(true);
          setAppEntryMode('authenticated');
          isCloudHydratedRef.current = true;
          clearGuestMergeCache();

          addToast({
            title: `Welcome, ${mergedProfile.name}!`,
            message: 'Select your Student or Teacher/TA role to finish setup.',
            type: 'success',
          });
        } else {
          // Existing Cloud profile: load cloud data & seamlessly merge any unsynced Guest progress
          const data = snap.data() as Record<string, unknown>;
          cloudCreatedAtRef.current = (data.createdAt as Timestamp) || null;

          const cloudCourses = Array.isArray(data.courses) ? (data.courses as Course[]) : INITIAL_COURSES;
          const cloudSessions = Array.isArray(data.sessions) ? (data.sessions as StudySession[]) : [];
          const cloudBadgesRaw = Array.isArray(data.badges) ? (data.badges as Badge[]) : INITIAL_BADGES;
          const cloudSettings = (data.calculatorSettings as CalculatorSettings) || DEFAULT_CALCULATOR_SETTINGS;
          const cloudScorecards = Array.isArray(data.completedScorecards)
            ? (data.completedScorecards as CompletedVivaRecord[])
            : [];

          // Ensure all latest badges exist
          const cloudBadgeIds = new Set(cloudBadgesRaw.map((b) => b.id));
          const mergedBadgeBase = [
            ...cloudBadgesRaw,
            ...INITIAL_BADGES.filter((b) => !cloudBadgeIds.has(b.id)),
          ];

          // Merge extra guest courses/sessions/scorecards cleanly without duplicating
          const cloudCourseIds = new Set(cloudCourses.map((c) => c.id));
          const newGuestCourses = guestExtraCourses.filter((c) => !cloudCourseIds.has(c.id));
          const mergedCourses = [...cloudCourses, ...newGuestCourses].slice(0, 50);

          const cloudSessionIds = new Set(cloudSessions.map((s) => s.id));
          const newGuestSessions = guestExtraSessions.filter((s) => !cloudSessionIds.has(s.id));
          const mergedSessions = [...newGuestSessions, ...cloudSessions]
            .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''))
            .slice(0, 250);

          const cloudScorecardIds = new Set(cloudScorecards.map((sc) => sc.verificationId));
          const newGuestScorecards = guest.completedScorecards.filter(
            (sc) => !cloudScorecardIds.has(sc.verificationId)
          );
          const mergedScorecards = [...newGuestScorecards, ...cloudScorecards].slice(0, 50);

          const hasMergeableProgress =
            guest.guestEarnedXp > 0 ||
            newGuestSessions.length > 0 ||
            newGuestScorecards.length > 0 ||
            newGuestCourses.length > 0;

          const cloudXp = Number(data.xp) || 0;
          const mergedXp = cloudXp + (hasMergeableProgress ? guest.guestEarnedXp : 0);
          const mergedLevelInfo = calculateLevelInfo(mergedXp);

          const guestUnlockedIds = new Set(
            guest.badges.filter((b) => b.isUnlocked).map((b) => b.id)
          );
          const mergedBadges = mergedBadgeBase.map((b) => {
            if (!b.isUnlocked && hasMergeableProgress && guestUnlockedIds.has(b.id)) {
              return { ...b, isUnlocked: true, unlockedAt: new Date().toISOString() };
            }
            return b;
          });

          const mergedProfile: StudentProfile = {
            name: user.displayName || String(data.displayName || 'Scholar'),
            photoUrl: user.photoURL || String(data.photoURL || ''),
            xp: mergedXp,
            level: mergedLevelInfo.level,
            title: mergedLevelInfo.title,
            currentStreak: Math.max(Number(data.currentStreak) || 0, hasMergeableProgress ? guest.profile.currentStreak : 0),
            bestStreak: Math.max(Number(data.bestStreak) || 0, hasMergeableProgress ? guest.profile.bestStreak : 0),
            lastStudyDate: String(data.lastStudyDate || guest.profile.lastStudyDate || getTodayDateString()),
            avatar: 'google-scholar',
            theme: data.theme === 'dark' ? 'dark' : 'light',
          };

          // Publish any newly merged Guest scorecards to verified_scorecards
          if (hasGuestScorecards) {
            for (const sc of newGuestScorecards) {
              await publishPublicVerifiedScorecard(sc);
            }
          }

          const existingCloudRole =
            data.role === 'student' || data.role === 'teacher' ? (data.role as UserRole) : '';
          const hydratedRoleDetails: RoleProfileDetails = {
            rollNumber: String(data.rollNumber || DEFAULT_ROLE_DETAILS.rollNumber),
            semester: String(data.semester || DEFAULT_ROLE_DETAILS.semester),
            facultyTitle: String(data.facultyTitle || DEFAULT_ROLE_DETAILS.facultyTitle),
            department: String(data.department || DEFAULT_ROLE_DETAILS.department),
            primaryCourseCode: String(data.primaryCourseCode || DEFAULT_ROLE_DETAILS.primaryCourseCode),
          };

          if (hasMergeableProgress || mergedProfile.name !== data.displayName || mergedProfile.photoUrl !== data.photoURL) {
            const updatePayload = buildUserProfilePayload({
              uid,
              displayName: mergedProfile.name,
              photoURL: mergedProfile.photoUrl || '',
              roleValue: existingCloudRole,
              roleDetailsData: hydratedRoleDetails,
              profileData: mergedProfile,
              coursesData: mergedCourses,
              sessionsData: mergedSessions,
              badgesData: mergedBadges,
              settingsData: cloudSettings,
              scorecardsData: mergedScorecards,
              isCreate: false,
            });
            await updateDoc(userRef, updatePayload);
          }

          skipNextSyncRef.current = true;
          setCourses(mergedCourses);
          setSessions(mergedSessions);
          setProfile(mergedProfile);
          setBadges(mergedBadges);
          setCalculatorSettings(cloudSettings);
          setCompletedScorecards(mergedScorecards);
          setCloudRole(existingCloudRole);
          setRoleDetails(hydratedRoleDetails);
          setAppEntryMode('authenticated');

          if (existingCloudRole) {
            setUserRole(existingCloudRole);
            setNeedsRoleOnboarding(false);
            const targetStartTab: AppTab =
              existingCloudRole === 'teacher' ? 'teacher-radar' : 'dashboard';
            activeTabRef.current = targetStartTab;
            navigationHistoryRef.current = [targetStartTab];
            setActiveTabState(targetStartTab);
            setNavigationHistory([targetStartTab]);
          } else {
            setNeedsRoleOnboarding(true);
          }

          isCloudHydratedRef.current = true;
          clearGuestMergeCache();

          if (hasMergeableProgress) {
            addToast({
              title: 'Guest Progress Merged',
              message: `Merged ${guest.guestEarnedXp > 0 ? `+${guest.guestEarnedXp} XP` : 'your recent Guest Mode activity'} into your Google account.`,
              type: 'success',
            });
          }
        }
      } catch (error) {
        console.error(`Firestore hydration failed on ${userDocPath}:`, error);
        const fallbackName =
          user.displayName || (user.email ? user.email.split('@')[0] : '') || 'Scholar';
        setProfile((prev) => ({
          ...prev,
          name: fallbackName,
          photoUrl: user.photoURL || prev.photoUrl || '',
        }));
        setAppEntryMode('authenticated');
        if (!cloudRole) {
          setNeedsRoleOnboarding(true);
        }
        addToast({
          title: `Signed in as ${fallbackName}`,
          message: 'Please select your Student or Faculty / TA role to continue.',
          type: 'info',
        });
      } finally {
        setIsSyncingCloud(false);
      }
    },
    [addToast, buildUserProfilePayload, cloudRole, publishPublicVerifiedScorecard]
  );

  // Firebase Auth state listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        const resolvedName =
          user.displayName || (user.email ? user.email.split('@')[0] : '') || 'Scholar';
        const info: AuthUserInfo = {
          uid: user.uid,
          displayName: resolvedName,
          photoURL: user.photoURL || '',
          email: user.email,
        };
        setAuthUser(info);
        setProfile((prev) => ({
          ...prev,
          name: resolvedName,
          photoUrl: user.photoURL || '',
        }));
        setAuthReady(true);
        void hydrateFromFirestore(user);
      } else {
        isCloudHydratedRef.current = false;
        cloudCreatedAtRef.current = null;
        clearWorkspaceAccessToken();
        setAuthUser(null);
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, [hydrateFromFirestore]);

  const signInWithGoogle = async () => {
    if (isAuthLoading) return;
    setIsAuthLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const cred = GoogleAuthProvider.credentialFromResult(result);
      if (cred?.accessToken) {
        setWorkspaceAccessToken(cred.accessToken);
      }
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        addToast({
          title: 'Sign-In Cancelled',
          message: 'Continuing in Guest Demo Mode.',
          type: 'info',
        });
      } else if (code === 'auth/popup-blocked') {
        addToast({
          title: 'Pop-up Blocked',
          message: 'Please allow pop-ups or open the app in a full tab to sign in with Google.',
          type: 'info',
        });
      } else {
        addToast({
          title: 'Google Sign-In Failed',
          message: error instanceof Error ? error.message : 'Unable to sign in right now.',
          type: 'info',
        });
      }
    } finally {
      setIsAuthLoading(false);
    }
  };

  const signOutUser = async () => {
    if (isAuthLoading) return;
    setIsAuthLoading(true);
    try {
      if (syncTimeoutRef.current !== null) {
        window.clearTimeout(syncTimeoutRef.current);
        syncTimeoutRef.current = null;
      }
      isCloudHydratedRef.current = false;
      cloudCreatedAtRef.current = null;
      clearWorkspaceAccessToken();
      await signOut(auth);

      setCourses(INITIAL_COURSES);
      setSessions(INITIAL_SESSIONS);
      setProfile(INITIAL_PROFILE);
      setBadges(INITIAL_BADGES);
      setCalculatorSettings(DEFAULT_CALCULATOR_SETTINGS);
      setCompletedScorecards([]);
      setCloudRole('');
      setIsFacultyVerified(false);
      setIsStudentVerified(false);
      setActiveEnrolledStudent(null);
      setItAuditSession(null);
      setNeedsRoleOnboarding(false);
      setUserRole('student');
      setAppEntryMode('landing');
      try {
        sessionStorage.removeItem(STORAGE_KEYS.ENTRY_MODE);
        sessionStorage.removeItem(STORAGE_KEYS.FACULTY_VERIFIED);
        sessionStorage.removeItem(STORAGE_KEYS.STUDENT_VERIFIED);
        sessionStorage.removeItem(STORAGE_KEYS.ACTIVE_ENROLLED_STUDENT);
      } catch {
        // ignore
      }

      addToast({
        title: 'Signed Out',
        message: 'Returned to StudyQuest Cover Page.',
        type: 'info',
      });
    } catch (error) {
      addToast({
        title: 'Sign-Out Issue',
        message: error instanceof Error ? error.message : 'Could not complete sign-out.',
        type: 'info',
      });
    } finally {
      setIsAuthLoading(false);
    }
  };

  // Persist to LocalStorage ONLY in Guest Demo Mode (!authUser)
  useEffect(() => {
    if (authUser) return;
    localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(courses));
  }, [authUser, courses]);

  useEffect(() => {
    if (authUser) return;
    localStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(sessions));
  }, [authUser, sessions]);

  useEffect(() => {
    if (authUser) return;
    localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(profile));
  }, [authUser, profile]);

  useEffect(() => {
    if (authUser) return;
    localStorage.setItem(STORAGE_KEYS.BADGES, JSON.stringify(badges));
  }, [authUser, badges]);

  useEffect(() => {
    if (authUser) return;
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(calculatorSettings));
  }, [authUser, calculatorSettings]);

  useEffect(() => {
    if (authUser) return;
    localStorage.setItem(STORAGE_KEYS.SCORECARDS, JSON.stringify(completedScorecards));
  }, [authUser, completedScorecards]);

  // Debounced Cloud Firestore Sync when signed in & hydrated (>= 1s debounce)
  useEffect(() => {
    if (!authUser || !isCloudHydratedRef.current) return;
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }

    if (syncTimeoutRef.current !== null) {
      window.clearTimeout(syncTimeoutRef.current);
    }

    syncTimeoutRef.current = window.setTimeout(() => {
      const uid = authUser.uid;
      const userDocPath = `users/${uid}`;
      const userRef = doc(db, 'users', uid);

      const payload = buildUserProfilePayload({
        uid,
        displayName: authUser.displayName || profile.name,
        photoURL: authUser.photoURL || profile.photoUrl || '',
        roleValue: cloudRole,
        roleDetailsData: roleDetails,
        profileData: profile,
        coursesData: courses,
        sessionsData: sessions,
        badgesData: badges,
        settingsData: calculatorSettings,
        scorecardsData: completedScorecards,
        isCreate: false,
      });

      setIsSyncingCloud(true);
      updateDoc(userRef, payload)
        .catch((err) => {
          handleFirestoreError(err, OperationType.UPDATE, userDocPath);
        })
        .finally(() => {
          setIsSyncingCloud(false);
        });
    }, 1000);

    return () => {
      if (syncTimeoutRef.current !== null) {
        window.clearTimeout(syncTimeoutRef.current);
      }
    };
  }, [
    authUser,
    cloudRole,
    roleDetails,
    courses,
    sessions,
    profile,
    badges,
    calculatorSettings,
    completedScorecards,
    buildUserProfilePayload,
  ]);

  const appendSecurityAudit = useCallback((event: Omit<SecurityAuditEvent, 'id' | 'timestamp'>) => {
    const entry: SecurityAuditEvent = {
      ...event,
      id: `SEC-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      timestamp: new Date().toISOString(),
    };
    setSecurityAuditLog((prev) => {
      const next = [entry, ...prev].slice(0, 50);
      try {
        localStorage.setItem(STORAGE_KEYS.SECURITY_AUDIT_LOG, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const verifyFacultyAccess = useCallback(
    (opts?: { pin?: string; email?: string }): { ok: boolean; error?: string } => {
      if (facultyLockoutUntil && Date.now() < facultyLockoutUntil) {
        const rem = Math.ceil((facultyLockoutUntil - Date.now()) / 1000);
        return {
          ok: false,
          error: `Gate locked for ${rem}s due to 3 failed PIN attempts (Brute-Force Protection).`,
        };
      }

      const candidateEmail = (opts?.email || authUser?.email || '').trim().toLowerCase();
      const candidatePin = (opts?.pin || '').trim();
      const hasInstitutionalEmail = candidateEmail.endsWith('@ist.edu.pk');
      const hasValidPin = candidatePin === '2026';

      if (hasInstitutionalEmail || hasValidPin) {
        setIsFacultyVerified(true);
        setFacultyFailedAttempts(0);
        setFacultyLockoutUntil(null);
        try {
          sessionStorage.setItem(STORAGE_KEYS.FACULTY_VERIFIED, 'true');
        } catch {
          // ignore
        }
        appendSecurityAudit({
          type: 'FACULTY_GATE_VERIFIED',
          actorName: authUser?.displayName || 'Faculty Evaluator',
          actorEmail: candidateEmail || undefined,
          detail: hasInstitutionalEmail
            ? `Verified institutional faculty domain (${candidateEmail})`
            : 'Verified via Faculty Security PIN (Judge Sandbox)',
          severity: 'info',
        });
        return { ok: true };
      }

      const nextAttempts = facultyFailedAttempts + 1;
      setFacultyFailedAttempts(nextAttempts);
      setIsFacultyVerified(false);
      try {
        sessionStorage.removeItem(STORAGE_KEYS.FACULTY_VERIFIED);
      } catch {
        // ignore
      }

      if (nextAttempts >= 3) {
        const lockUntil = Date.now() + 30_000;
        setFacultyLockoutUntil(lockUntil);
        setFacultyFailedAttempts(0);
        appendSecurityAudit({
          type: 'PIN_BRUTE_FORCE_LOCKOUT',
          actorName: authUser?.displayName || 'Unverified User',
          actorEmail: candidateEmail || 'unauthenticated@external',
          detail: 'Faculty Gate locked for 30s after 3 consecutive failed PIN attempts.',
          severity: 'critical',
        });
        return {
          ok: false,
          error: 'PIN_BRUTE_FORCE_LOCKOUT: Faculty Gate locked for 30 seconds after 3 failed attempts.',
        };
      }

      appendSecurityAudit({
        type: 'UNAUTHORIZED_FACULTY_ACCESS_ATTEMPT',
        actorName: authUser?.displayName || 'Unverified User',
        actorEmail: candidateEmail || 'unauthenticated@external',
        detail: `Blocked Faculty / TA Portal entry (Attempt ${nextAttempts}/3): missing @ist.edu.pk email or valid Faculty Security PIN.`,
        severity: 'critical',
      });
      return {
        ok: false,
        error: `Zero-Trust Security Violation (${nextAttempts}/3): Faculty / TA Portal requires a verified @ist.edu.pk email or Faculty Security PIN.`,
      };
    },
    [appendSecurityAudit, authUser, facultyFailedAttempts, facultyLockoutUntil]
  );

  const verifyStudentAccess = useCallback(
    (opts?: { rollOrEmail?: string; pin?: string }): { ok: boolean; error?: string } => {
      if (studentLockoutUntil && Date.now() < studentLockoutUntil) {
        const rem = Math.ceil((studentLockoutUntil - Date.now()) / 1000);
        return {
          ok: false,
          error: `Gate locked for ${rem}s due to 3 failed PIN attempts (Brute-Force Protection).`,
        };
      }

      const candidateId = (opts?.rollOrEmail || '').trim();
      const candidatePin = (opts?.pin || '').trim();
      const needle = candidateId.toLowerCase();

      const matched = enrolledStudents.find(
        (s) =>
          s.rollId.trim().toLowerCase() === needle ||
          s.email.trim().toLowerCase() === needle
      );

      if (!matched) {
        const nextAttempts = studentFailedAttempts + 1;
        setStudentFailedAttempts(nextAttempts);
        setIsStudentVerified(false);
        setActiveEnrolledStudent(null);
        try {
          sessionStorage.removeItem(STORAGE_KEYS.STUDENT_VERIFIED);
          sessionStorage.removeItem(STORAGE_KEYS.ACTIVE_ENROLLED_STUDENT);
        } catch {
          // ignore
        }

        if (nextAttempts >= 3) {
          const lockUntil = Date.now() + 30_000;
          setStudentLockoutUntil(lockUntil);
          setStudentFailedAttempts(0);
          appendSecurityAudit({
            type: 'PIN_BRUTE_FORCE_LOCKOUT',
            actorName: candidateId || 'Unenrolled Student',
            detail: 'Student Gate locked for 30s after 3 consecutive failed attempts.',
            severity: 'critical',
          });
          return {
            ok: false,
            error: 'PIN_BRUTE_FORCE_LOCKOUT: Student Gate locked for 30 seconds after 3 failed attempts.',
          };
        }

        appendSecurityAudit({
          type: 'UNENROLLED_STUDENT_REJECTED',
          actorName: candidateId || 'Unknown Identity',
          actorEmail: candidateId.includes('@') ? candidateId : undefined,
          detail: `Identity not found in University Registrar Roster (Attempt ${nextAttempts}/3).`,
          severity: 'critical',
        });
        return {
          ok: false,
          error: `Identity not found in University Registrar Roster (${nextAttempts}/3).`,
        };
      }

      if (matched.status === 'Suspended') {
        setIsStudentVerified(false);
        setActiveEnrolledStudent(null);
        try {
          sessionStorage.removeItem(STORAGE_KEYS.STUDENT_VERIFIED);
          sessionStorage.removeItem(STORAGE_KEYS.ACTIVE_ENROLLED_STUDENT);
        } catch {
          // ignore
        }
        appendSecurityAudit({
          type: 'SUSPENDED_STUDENT_BLOCKED',
          actorName: `${matched.fullName} (${matched.rollId})`,
          actorEmail: matched.email,
          detail: 'Blocked Student Portal entry: enrollment status is Suspended by Faculty/Registrar.',
          severity: 'critical',
        });
        return {
          ok: false,
          error: 'Enrollment suspended by Faculty/Registrar. Contact your department.',
        };
      }

      if (matched.pin !== candidatePin) {
        const nextAttempts = studentFailedAttempts + 1;
        setStudentFailedAttempts(nextAttempts);
        setIsStudentVerified(false);
        setActiveEnrolledStudent(null);
        try {
          sessionStorage.removeItem(STORAGE_KEYS.STUDENT_VERIFIED);
          sessionStorage.removeItem(STORAGE_KEYS.ACTIVE_ENROLLED_STUDENT);
        } catch {
          // ignore
        }

        if (nextAttempts >= 3) {
          const lockUntil = Date.now() + 30_000;
          setStudentLockoutUntil(lockUntil);
          setStudentFailedAttempts(0);
          appendSecurityAudit({
            type: 'PIN_BRUTE_FORCE_LOCKOUT',
            actorName: `${matched.fullName} (${matched.rollId})`,
            actorEmail: matched.email,
            detail: 'Student Gate locked for 30s after 3 consecutive failed PIN attempts.',
            severity: 'critical',
          });
          return {
            ok: false,
            error: 'PIN_BRUTE_FORCE_LOCKOUT: Student Gate locked for 30 seconds after 3 failed attempts.',
          };
        }

        appendSecurityAudit({
          type: 'UNAUTHORIZED_STUDENT_ACCESS_ATTEMPT',
          actorName: `${matched.fullName} (${matched.rollId})`,
          actorEmail: matched.email,
          detail: `Blocked Student Portal entry (Attempt ${nextAttempts}/3): invalid Student PIN.`,
          severity: 'critical',
        });
        return {
          ok: false,
          error: `Zero-Trust Access Denied (${nextAttempts}/3): Invalid Student PIN.`,
        };
      }

      // Valid active roster match! Hydrate session
      setIsStudentVerified(true);
      setActiveEnrolledStudent(matched);
      setStudentFailedAttempts(0);
      setStudentLockoutUntil(null);
      setProfile((prev) => ({ ...prev, name: matched.fullName }));
      setRoleDetails((prev) => ({ ...prev, rollNumber: matched.rollId }));
      try {
        sessionStorage.setItem(STORAGE_KEYS.STUDENT_VERIFIED, 'true');
        sessionStorage.setItem(STORAGE_KEYS.ACTIVE_ENROLLED_STUDENT, JSON.stringify(matched));
      } catch {
        // ignore
      }
      appendSecurityAudit({
        type: 'STUDENT_GATE_VERIFIED',
        actorName: `${matched.fullName} (${matched.rollId})`,
        actorEmail: matched.email,
        detail: `Verified active roster student (${matched.enrolledCourses.join(', ')}) via Zero-Trust Student Gate.`,
        severity: 'info',
      });
      return { ok: true };
    },
    [appendSecurityAudit, enrolledStudents, studentFailedAttempts, studentLockoutUntil]
  );

  // Sync Enrolled Student Roster with Firestore `enrolled_students` (with resilient local fallback)
  useEffect(() => {
    if (!authUser || !auth.currentUser) return;
    let cancelled = false;
    const syncRoster = async () => {
      try {
        const snap = await getDocs(collection(db, 'enrolled_students'));
        if (cancelled) return;
        if (snap.empty) {
          // Seed Firestore with initial roster if empty (faculty or initial setup)
          for (const st of enrolledStudents) {
            try {
              await setDoc(doc(db, 'enrolled_students', st.rollId), {
                ...st,
                updatedAt: serverTimestamp(),
              });
            } catch {
              // ignore permission error for non-faculty accounts
            }
          }
          return;
        }
        const remoteList: EnrolledStudent[] = [];
        snap.forEach((d) => {
          const data = d.data() as Partial<EnrolledStudent>;
          if (data.rollId && data.fullName) {
            remoteList.push({
              id: data.id || d.id,
              rollId: data.rollId,
              fullName: data.fullName,
              email: data.email || '',
              enrolledCourses: Array.isArray(data.enrolledCourses) ? data.enrolledCourses : [],
              pin: data.pin || '1234',
              status: data.status === 'Suspended' ? 'Suspended' : 'Active',
              createdAt: typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
            });
          }
        });
        if (remoteList.length > 0 && !cancelled) {
          setEnrolledStudents(remoteList);
          try {
            localStorage.setItem(STORAGE_KEYS.ENROLLED_STUDENTS, JSON.stringify(remoteList));
          } catch {
            // ignore
          }
        }
      } catch {
        // Resilient local fallback
      }
    };
    void syncRoster();
    return () => {
      cancelled = true;
    };
  }, [authUser]);

  const persistRosterLocal = useCallback((next: EnrolledStudent[]) => {
    try {
      localStorage.setItem(STORAGE_KEYS.ENROLLED_STUDENTS, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const addEnrolledStudent = useCallback(
    async (student: {
      rollId: string;
      fullName: string;
      email: string;
      enrolledCourses: string[];
      pin: string;
    }): Promise<EnrolledStudent> => {
      const cleanRoll = student.rollId.trim().toUpperCase();
      const entry: EnrolledStudent = {
        id: cleanRoll,
        rollId: cleanRoll,
        fullName: student.fullName.trim(),
        email: student.email.trim().toLowerCase(),
        enrolledCourses: student.enrolledCourses
          .map((c) => c.trim().toUpperCase())
          .filter(Boolean),
        pin: student.pin.trim() || '1234',
        status: 'Active',
        createdAt: new Date().toISOString(),
      };
      setEnrolledStudents((prev) => {
        const filtered = prev.filter((s) => s.rollId.toUpperCase() !== cleanRoll);
        const next = [entry, ...filtered];
        persistRosterLocal(next);
        return next;
      });
      if (authUser && auth.currentUser) {
        try {
          await setDoc(doc(db, 'enrolled_students', cleanRoll), {
            ...entry,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // fallback already persisted locally
        }
      }
      addToast({
        title: 'Student Added to Roster',
        message: `${entry.fullName} (${entry.rollId}) enrolled in ${entry.enrolledCourses.join(', ') || 'General'}.`,
        type: 'success',
      });
      return entry;
    },
    [addToast, authUser, persistRosterLocal]
  );

  const importEnrolledStudentsCsv = useCallback(
    async (csvText: string): Promise<number> => {
      const lines = csvText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const imported: EnrolledStudent[] = [];
      for (const line of lines) {
        if (line.toLowerCase().startsWith('roll') && line.toLowerCase().includes('email')) {
          continue; // skip header row
        }
        const parts = line.split(',').map((p) => p.trim());
        if (parts.length < 3) continue;
        const [rollRaw, nameRaw, emailRaw, coursesRaw = 'CS-301', pinRaw = '1234', statusRaw = 'Active'] = parts;
        if (!rollRaw || !nameRaw) continue;
        const cleanRoll = rollRaw.toUpperCase();
        const courseList = coursesRaw
          .split(/[;|]/)
          .map((c) => c.trim().toUpperCase())
          .filter(Boolean);
        imported.push({
          id: cleanRoll,
          rollId: cleanRoll,
          fullName: nameRaw,
          email: (emailRaw || `${cleanRoll.toLowerCase()}@ist.edu.pk`).toLowerCase(),
          enrolledCourses: courseList.length > 0 ? courseList : ['CS-301'],
          pin: pinRaw || '1234',
          status: statusRaw.toLowerCase() === 'suspended' ? 'Suspended' : 'Active',
          createdAt: new Date().toISOString(),
        });
      }

      if (imported.length === 0) return 0;

      setEnrolledStudents((prev) => {
        const byRoll = new Map<string, EnrolledStudent>();
        prev.forEach((s) => byRoll.set(s.rollId.toUpperCase(), s));
        imported.forEach((s) => byRoll.set(s.rollId.toUpperCase(), s));
        const next = Array.from(byRoll.values());
        persistRosterLocal(next);
        return next;
      });

      if (authUser && auth.currentUser) {
        for (const st of imported) {
          try {
            await setDoc(doc(db, 'enrolled_students', st.rollId), {
              ...st,
              updatedAt: serverTimestamp(),
            });
          } catch {
            // ignore
          }
        }
      }

      addToast({
        title: 'Registrar CSV Imported',
        message: `Imported ${imported.length} student record${imported.length === 1 ? '' : 's'} into Enrolled Roster.`,
        type: 'success',
      });
      return imported.length;
    },
    [addToast, authUser, persistRosterLocal]
  );

  const toggleEnrolledStudentStatus = useCallback(
    async (rollId: string): Promise<void> => {
      const targetKey = rollId.trim().toUpperCase();
      let updatedStudent: EnrolledStudent | null = null;
      setEnrolledStudents((prev) => {
        const next = prev.map((s) => {
          if (s.rollId.toUpperCase() !== targetKey) return s;
          const nextStatus: EnrolledStudent['status'] =
            s.status === 'Active' ? 'Suspended' : 'Active';
          updatedStudent = { ...s, status: nextStatus, updatedAt: new Date().toISOString() };
          return updatedStudent;
        });
        persistRosterLocal(next);
        return next;
      });

      if (updatedStudent && authUser && auth.currentUser) {
        try {
          await setDoc(doc(db, 'enrolled_students', targetKey), {
            ...(updatedStudent as EnrolledStudent),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // ignore
        }
      }
      if (updatedStudent) {
        const st = updatedStudent as EnrolledStudent;
        addToast({
          title: st.status === 'Suspended' ? 'Student Access Revoked' : 'Student Access Restored',
          message: `${st.fullName} (${st.rollId}) is now ${st.status}.`,
          type: 'info',
        });
      }
    },
    [addToast, authUser, persistRosterLocal]
  );

  const simulateUnauthorizedStudentAccess = useCallback(
    (actorLabel = 'Unregistered External Student (guest@unknown.test)') => {
      setIsStudentVerified(false);
      try {
        sessionStorage.removeItem(STORAGE_KEYS.STUDENT_VERIFIED);
      } catch {
        // ignore
      }
      appendSecurityAudit({
        type: 'UNAUTHORIZED_STUDENT_ACCESS_ATTEMPT',
        actorName: actorLabel,
        actorEmail: 'unregistered@external.test',
        detail: 'Zero-Trust Student Gate blocked simulated unregistered student access attempt.',
        severity: 'critical',
      });
      addToast({
        title: 'Zero-Trust Access Denied',
        message: 'Unregistered student access blocked & logged as UNAUTHORIZED_STUDENT_ACCESS_ATTEMPT.',
        type: 'info',
      });
    },
    [addToast, appendSecurityAudit]
  );

  const simulateUnauthorizedFacultyAccess = useCallback(
    (actorLabel = 'External 3rd-Party Spoof (student@gmail.com)') => {
      setIsFacultyVerified(false);
      appendSecurityAudit({
        type: 'UNAUTHORIZED_FACULTY_ACCESS_ATTEMPT',
        actorName: actorLabel,
        actorEmail: 'spoofed-3rd-party@external.test',
        detail: 'Zero-Trust Gate blocked simulated unauthorized 3rd-party Faculty / TA escalation attempt.',
        severity: 'critical',
      });
      addToast({
        title: 'Zero-Trust Security Violation',
        message: 'Unauthorized Faculty access blocked & logged as UNAUTHORIZED_FACULTY_ACCESS_ATTEMPT.',
        type: 'info',
      });
    },
    [addToast, appendSecurityAudit]
  );

  const startITAuditMode = useCallback(
    (reason: string, targetStudentName: string, token: string) => {
      const now = Date.now();
      const session: ITAuditSession = {
        token,
        reason: reason.trim() || 'Audit Flagged Viva',
        facultyName: authUser?.displayName || `${roleDetails.facultyTitle} (${roleDetails.primaryCourseCode})`,
        targetStudentName: targetStudentName.trim() || 'Student Portal',
        startedAt: now,
        expiresAt: now + 15 * 60 * 1000,
        isActive: true,
      };
      setItAuditSession(session);
      appendSecurityAudit({
        type: 'IT_AUDIT_STARTED',
        actorName: session.facultyName,
        actorEmail: authUser?.email || undefined,
        detail: `JIT Read-Only Student Audit (${session.targetStudentName}) — Reason: ${session.reason}`,
        token,
        severity: 'warning',
      });
      const transparencyEntry: StudentITTransparencyEntry = {
        id: `IT-${now}`,
        token,
        facultyName: session.facultyName,
        reason: session.reason,
        timestamp: new Date(now).toISOString(),
      };
      setStudentITTransparencyLog((prev) => {
        const next = [transparencyEntry, ...prev].slice(0, 20);
        try {
          localStorage.setItem(STORAGE_KEYS.IT_TRANSPARENCY_LOG, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      setUserRole('student');
      activeTabRef.current = 'dashboard';
      navigationHistoryRef.current = ['dashboard'];
      setNavigationHistory(['dashboard']);
      setActiveTabState('dashboard');
    },
    [appendSecurityAudit, authUser, roleDetails.facultyTitle, roleDetails.primaryCourseCode]
  );

  const endITAuditMode = useCallback(() => {
    if (itAuditSession) {
      appendSecurityAudit({
        type: 'IT_AUDIT_ENDED',
        actorName: itAuditSession.facultyName,
        actorEmail: authUser?.email || undefined,
        detail: `Ended Read-Only Student Audit (${itAuditSession.targetStudentName})`,
        token: itAuditSession.token,
        severity: 'info',
      });
    }
    setItAuditSession(null);
    setUserRole('teacher');
    activeTabRef.current = 'teacher-radar';
    navigationHistoryRef.current = ['teacher-radar'];
    setNavigationHistory(['teacher-radar']);
    setActiveTabState('teacher-radar');
  }, [appendSecurityAudit, authUser?.email, itAuditSession]);

  // Portal Navigation Helpers (Landing / Student Demo / Teacher Demo / Onboarding)
  const enterStudentDemo = useCallback(
    (verification?: { rollOrEmail?: string; pin?: string }): boolean => {
      const needle = (verification?.rollOrEmail || '').trim().toLowerCase();
      const matchedRoster = needle
        ? enrolledStudents.find(
            (s) =>
              (s.rollId.trim().toLowerCase() === needle ||
                s.email.trim().toLowerCase() === needle) &&
              s.pin === (verification?.pin || '').trim() &&
              s.status === 'Active'
          )
        : undefined;
      const hasValidCreds = Boolean(matchedRoster);
      if (!isStudentVerified && !itAuditSession?.isActive && !hasValidCreds) {
        appendSecurityAudit({
          type: 'UNAUTHORIZED_STUDENT_ACCESS_ATTEMPT',
          actorName: authUser?.displayName || 'Unverified Student',
          detail: 'Blocked direct Student Portal entry without Student Identity Verification.',
          severity: 'critical',
        });
        addToast({
          title: 'Zero-Trust Access Denied',
          message: 'Student Roll ID / Email and Student PIN are required.',
          type: 'info',
        });
        return false;
      }

      if (!isStudentVerified && hasValidCreds) {
        setIsStudentVerified(true);
        try {
          sessionStorage.setItem(STORAGE_KEYS.STUDENT_VERIFIED, 'true');
        } catch {
          // ignore
        }
      }
      if (!itAuditSession?.isActive) {
        setItAuditSession(null);
      }
      setUserRole('student');
      setAppEntryMode(authUser ? 'authenticated' : 'student_demo');
      activeTabRef.current = 'dashboard';
      navigationHistoryRef.current = ['dashboard'];
      browserDepthRef.current = 0;
      setNavigationHistory(['dashboard']);
      setActiveTabState('dashboard');
      try {
        window.history.replaceState(
          { studyQuestTab: 'dashboard', studyQuestStack: ['dashboard'] },
          '',
          window.location.href
        );
      } catch {
        // ignore
      }
      return true;
    },
    [addToast, appendSecurityAudit, authUser, isStudentVerified, itAuditSession?.isActive]
  );

  const enterTeacherDemo = useCallback(
    (verificationPin?: string): boolean => {
      const emailOk = Boolean(authUser?.email?.toLowerCase().endsWith('@ist.edu.pk'));
      const pinOk = verificationPin?.trim() === '2026';
      if (!isFacultyVerified && !emailOk && !pinOk) {
        appendSecurityAudit({
          type: 'UNAUTHORIZED_FACULTY_ACCESS_ATTEMPT',
          actorName: authUser?.displayName || 'Unverified User',
          actorEmail: authUser?.email || 'unauthenticated@external',
          detail: 'Blocked direct Faculty / TA Portal entry without institutional verification.',
          severity: 'critical',
        });
        addToast({
          title: 'Zero-Trust Security Violation',
          message: 'Institutional verification (@ist.edu.pk or Faculty PIN) is required.',
          type: 'info',
        });
        return false;
      }

      if (!isFacultyVerified) {
        setIsFacultyVerified(true);
        try {
          sessionStorage.setItem(STORAGE_KEYS.FACULTY_VERIFIED, 'true');
        } catch {
          // ignore
        }
      }
      setItAuditSession(null);
      setUserRole('teacher');
      setAppEntryMode(authUser ? 'authenticated' : 'teacher_demo');
      activeTabRef.current = 'teacher-radar';
      navigationHistoryRef.current = ['teacher-radar'];
      browserDepthRef.current = 0;
      setNavigationHistory(['teacher-radar']);
      setActiveTabState('teacher-radar');
      try {
        window.history.replaceState(
          { studyQuestTab: 'teacher-radar', studyQuestStack: ['teacher-radar'] },
          '',
          window.location.href
        );
      } catch {
        // ignore
      }
      return true;
    },
    [addToast, appendSecurityAudit, authUser, isFacultyVerified]
  );

  const returnToCoverPage = useCallback(async () => {
    await signOutUser();
  }, []);

  const completeRoleOnboarding = useCallback(
    async (chosenRole: UserRole, details: RoleProfileDetails) => {
      const cleanDetails: RoleProfileDetails = {
        rollNumber: details.rollNumber.trim().slice(0, 60) || DEFAULT_ROLE_DETAILS.rollNumber,
        semester: details.semester.trim().slice(0, 60) || DEFAULT_ROLE_DETAILS.semester,
        facultyTitle: details.facultyTitle.trim().slice(0, 80) || DEFAULT_ROLE_DETAILS.facultyTitle,
        department: details.department.trim().slice(0, 100) || DEFAULT_ROLE_DETAILS.department,
        primaryCourseCode:
          details.primaryCourseCode.trim().toUpperCase().slice(0, 40) ||
          DEFAULT_ROLE_DETAILS.primaryCourseCode,
      };

      setCloudRole(chosenRole);
      setUserRole(chosenRole);
      setRoleDetails(cleanDetails);
      setNeedsRoleOnboarding(false);
      setAppEntryMode('authenticated');

      const startTab: AppTab = chosenRole === 'teacher' ? 'teacher-radar' : 'dashboard';
      activeTabRef.current = startTab;
      navigationHistoryRef.current = [startTab];
      browserDepthRef.current = 0;
      setNavigationHistory([startTab]);
      setActiveTabState(startTab);

      if (authUser && auth.currentUser) {
        const uid = authUser.uid;
        const userRef = doc(db, 'users', uid);
        const payload = buildUserProfilePayload({
          uid,
          displayName: authUser.displayName || profile.name,
          photoURL: authUser.photoURL || profile.photoUrl || '',
          roleValue: chosenRole,
          roleDetailsData: cleanDetails,
          profileData: profile,
          coursesData: courses,
          sessionsData: sessions,
          badgesData: badges,
          settingsData: calculatorSettings,
          scorecardsData: completedScorecards,
          isCreate: !isCloudHydratedRef.current,
        });
        setIsSyncingCloud(true);
        try {
          if (isCloudHydratedRef.current) {
            await updateDoc(userRef, payload);
          } else {
            await setDoc(userRef, payload, { merge: true });
            isCloudHydratedRef.current = true;
          }
        } catch (err) {
          console.warn('Could not sync role onboarding to Firestore:', err);
        } finally {
          setIsSyncingCloud(false);
        }
      }

      addToast({
        title: chosenRole === 'teacher' ? 'Faculty / TA Portal Ready' : 'Student Portal Ready',
        message:
          chosenRole === 'teacher'
            ? `${cleanDetails.facultyTitle} · ${cleanDetails.department} (${cleanDetails.primaryCourseCode})`
            : `Roll No. ${cleanDetails.rollNumber} · ${cleanDetails.semester}`,
        type: 'success',
      });
    },
    [
      addToast,
      authUser,
      badges,
      buildUserProfilePayload,
      calculatorSettings,
      completedScorecards,
      courses,
      profile,
      sessions,
    ]
  );

  // Hydrate Teacher's own Class Viva Exams from Firestore when signed in as Teacher
  useEffect(() => {
    if (!authUser || userRole !== 'teacher') return;
    let cancelled = false;
    const loadTeacherExams = async () => {
      setIsLoadingClassData(true);
      try {
        const q = query(
          collection(db, 'class_exams'),
          where('teacherUid', '==', authUser.uid),
          limit(25)
        );
        const snap = await getDocs(q);
        if (cancelled) return;
        const cloudExams: ClassVivaExam[] = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            examCode: String(data.examCode || d.id),
            teacherUid: String(data.teacherUid || ''),
            teacherName: String(data.teacherName || authUser.displayName),
            facultyTitle: String(data.facultyTitle || 'Faculty'),
            department: String(data.department || 'Academic Department'),
            courseCode: String(data.courseCode || 'COURSE'),
            title: String(data.title || 'Oral Viva Exam'),
            materialName: String(data.materialName || 'exam_prompt.txt'),
            materialText: String(data.materialText || ''),
            fileDataBase64: typeof data.fileDataBase64 === 'string' ? data.fileDataBase64 : undefined,
            mimeType: typeof data.mimeType === 'string' ? data.mimeType : undefined,
            questionCount: ([3, 4, 5].includes(Number(data.questionCount))
              ? Number(data.questionCount)
              : 4) as VivaQuestionCount,
            isActive: Boolean(data.isActive ?? true),
            createdAt: new Date().toISOString(),
          };
        });
        setClassExams((prev) => {
          const map = new Map<string, ClassVivaExam>();
          SAMPLE_CLASS_EXAMS.forEach((s) => map.set(s.examCode, s));
          prev.forEach((e) => map.set(e.examCode, e));
          cloudExams.forEach((e) => map.set(e.examCode, e));
          return Array.from(map.values());
        });
      } catch (error) {
        console.error('Error loading teacher class exams:', error);
      } finally {
        if (!cancelled) setIsLoadingClassData(false);
      }
    };
    void loadTeacherExams();
    return () => {
      cancelled = true;
    };
  }, [authUser, userRole]);

  // Hydrate published Course Lecture Slides & Notes from Firestore
  useEffect(() => {
    let cancelled = false;
    const loadMaterials = async () => {
      setIsLoadingMaterials(true);
      try {
        const q = query(
          collection(db, 'course_materials'),
          where('isPublished', '==', true),
          limit(40)
        );
        const snap = await getDocs(q);
        if (cancelled) return;
        const cloudMaterials: CourseMaterial[] = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            materialId: String(data.materialId || d.id),
            teacherUid: String(data.teacherUid || ''),
            teacherName: String(data.teacherName || 'Faculty'),
            courseCode: String(data.courseCode || 'COURSE'),
            title: String(data.title || 'Course Lecture Material'),
            description: String(data.description || ''),
            materialName: String(data.materialName || 'lecture_notes.txt'),
            materialText: String(data.materialText || ''),
            fileDataBase64: typeof data.fileDataBase64 === 'string' ? data.fileDataBase64 : undefined,
            mimeType: typeof data.mimeType === 'string' ? data.mimeType : undefined,
            slideCount: Math.max(1, Number(data.slideCount) || 1),
            isPublished: Boolean(data.isPublished ?? true),
            createdAt: new Date().toISOString(),
            isSample: false,
          };
        });
        setCourseMaterials((prev) => {
          const map = new Map<string, CourseMaterial>();
          SAMPLE_COURSE_MATERIALS.forEach((m) => map.set(m.materialId, m));
          prev.forEach((m) => map.set(m.materialId, m));
          cloudMaterials.forEach((m) => map.set(m.materialId, m));
          return Array.from(map.values()).sort((a, b) =>
            (b.createdAt || '').localeCompare(a.createdAt || '')
          );
        });
      } catch (err) {
        console.warn('Firestore course_materials fetch skipped/fallback:', err);
      } finally {
        if (!cancelled) setIsLoadingMaterials(false);
      }
    };
    void loadMaterials();
    return () => {
      cancelled = true;
    };
  }, [authUser]);

  const loadAttemptsForExam = useCallback(
    async (rawExamCode: string) => {
      const code = normalizeClassExamCode(rawExamCode);
      if (!code || !authUser) return;
      const targetExam = classExams.find((e) => e.examCode === code);
      if (!targetExam || targetExam.isSample || targetExam.teacherUid !== authUser.uid) {
        return;
      }
      const attemptsPath = `class_exams/${code}/attempts`;
      setIsLoadingClassData(true);
      try {
        const q = query(collection(db, 'class_exams', code, 'attempts'), limit(100));
        const snap = await getDocs(q);
        const cloudAttempts: ClassVivaAttempt[] = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            attemptId: String(data.attemptId || d.id),
            examCode: String(data.examCode || code),
            studentUid: String(data.studentUid || ''),
            studentName: String(data.studentName || 'Student'),
            rollNumber: String(data.rollNumber || ''),
            trueComprehensionScore: Number(data.trueComprehensionScore) || 0,
            deepUnderstandingPct: Number(data.deepUnderstandingPct) || 0,
            surfaceMemorizationPct: Number(data.surfaceMemorizationPct) || 0,
            bluffCount: Number(data.bluffCount) || 0,
            escalated: Boolean(data.escalated),
            topBlindspot: String(data.topBlindspot || ''),
            conceptBlindspots: Array.isArray(data.conceptBlindspots)
              ? data.conceptBlindspots.map(String)
              : [],
            verdict: String(data.verdict || 'Completed'),
            passedMastery: Boolean(data.passedMastery),
            verificationId: String(data.verificationId || ''),
            submittedAt: String(data.submittedAt || new Date().toISOString()),
          };
        });
        setClassAttemptsByCode((prev) => {
          const localList = prev[code] || [];
          const cloudIds = new Set(cloudAttempts.map((a) => a.attemptId));
          const merged = [...cloudAttempts, ...localList.filter((a) => !cloudIds.has(a.attemptId))].sort(
            (a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || '')
          );
          return { ...prev, [code]: merged };
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, attemptsPath);
      } finally {
        setIsLoadingClassData(false);
      }
    },
    [authUser, classExams]
  );

  const createClassExam = useCallback(
    async (params: {
      courseCode: string;
      title: string;
      materialName: string;
      materialText: string;
      fileDataBase64?: string;
      mimeType?: string;
      questionCount: VivaQuestionCount;
    }): Promise<ClassVivaExam> => {
      const existingCodes = new Set(classExams.map((e) => e.examCode));
      const examCode = generateClassExamCode(existingCodes);
      const nowIso = new Date().toISOString();
      const teacherUid = authUser?.uid || 'teacher-demo-uid';
      const teacherName = authUser?.displayName || 'Dr. Tariq Mahmood (Demo)';
      const cleanMaterialText =
        params.materialText.trim().slice(0, 24000) ||
        `Attached exam artifact: ${params.materialName.trim() || 'exam_artifact'}`;

      const cleanExam: ClassVivaExam = {
        examCode,
        teacherUid,
        teacherName: teacherName.slice(0, 120),
        facultyTitle: roleDetails.facultyTitle.slice(0, 80) || 'Lecturer',
        department: roleDetails.department.slice(0, 100) || 'Computer Science',
        courseCode: params.courseCode.trim().toUpperCase().slice(0, 40) || 'CS-301',
        title: params.title.trim().slice(0, 160) || 'Oral Viva Defense',
        materialName: params.materialName.trim().slice(0, 160) || 'exam_material.txt',
        materialText: cleanMaterialText,
        fileDataBase64: params.fileDataBase64,
        mimeType: params.mimeType?.slice(0, 100),
        questionCount: [3, 4, 5].includes(params.questionCount) ? params.questionCount : 4,
        isActive: true,
        createdAt: nowIso,
        updatedAt: nowIso,
        isSample: false,
      };

      if (auth.currentUser && auth.currentUser.emailVerified) {
        const firestorePayload: Record<string, unknown> = {
          examCode: cleanExam.examCode,
          teacherUid: auth.currentUser.uid,
          teacherName: cleanExam.teacherName,
          facultyTitle: cleanExam.facultyTitle,
          department: cleanExam.department,
          courseCode: cleanExam.courseCode,
          title: cleanExam.title,
          materialName: cleanExam.materialName,
          materialText: cleanExam.materialText,
          questionCount: cleanExam.questionCount,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (cleanExam.fileDataBase64 && cleanExam.fileDataBase64.length <= 850000) {
          firestorePayload.fileDataBase64 = cleanExam.fileDataBase64;
        }
        if (cleanExam.mimeType) {
          firestorePayload.mimeType = cleanExam.mimeType;
        }
        try {
          await setDoc(doc(db, 'class_exams', examCode), firestorePayload);
        } catch (err) {
          console.warn(`Could not sync class_exams/${examCode} to Firestore:`, err);
        }
      }

      setClassExams((prev) => [cleanExam, ...prev.filter((e) => e.examCode !== examCode)]);
      addToast({
        title: `Class Viva Created: ${examCode}`,
        message: `${cleanExam.courseCode} · ${cleanExam.questionCount} questions ready for students.`,
        type: 'success',
      });
      return cleanExam;
    },
    [addToast, authUser, classExams, roleDetails]
  );

  const lookupClassExam = useCallback(
    async (rawCode: string): Promise<ClassVivaExam | null> => {
      const code = normalizeClassExamCode(rawCode);
      if (!/^SQ-[A-Z0-9]{4}$/.test(code)) {
        return null;
      }

      const localMatch = classExams.find((e) => e.examCode === code);
      if (localMatch && !localMatch.isSample) {
        return localMatch;
      }

      try {
        const snap = await getDoc(doc(db, 'class_exams', code));
        if (snap.exists()) {
          const data = snap.data() as Record<string, unknown>;
          const cloudExam: ClassVivaExam = {
            examCode: String(data.examCode || code),
            teacherUid: String(data.teacherUid || ''),
            teacherName: String(data.teacherName || 'Instructor'),
            facultyTitle: String(data.facultyTitle || 'Faculty'),
            department: String(data.department || 'Academic Department'),
            courseCode: String(data.courseCode || 'COURSE'),
            title: String(data.title || 'Class Oral Viva'),
            materialName: String(data.materialName || 'exam_prompt.txt'),
            materialText: String(data.materialText || ''),
            fileDataBase64:
              typeof data.fileDataBase64 === 'string'
                ? data.fileDataBase64
                : localMatch?.fileDataBase64,
            mimeType:
              typeof data.mimeType === 'string' ? data.mimeType : localMatch?.mimeType,
            questionCount: ([3, 4, 5].includes(Number(data.questionCount))
              ? Number(data.questionCount)
              : 4) as VivaQuestionCount,
            isActive: Boolean(data.isActive ?? true),
            createdAt: new Date().toISOString(),
            isSample: false,
          };
          setClassExams((prev) => [cloudExam, ...prev.filter((e) => e.examCode !== cloudExam.examCode)]);
          return cloudExam;
        }
      } catch (err) {
        console.warn('Firestore lookupClassExam fallback:', err);
      }

      return localMatch || null;
    },
    [classExams]
  );

  const publishCourseMaterial = useCallback(
    async (params: {
      courseCode: string;
      title: string;
      description: string;
      materialName: string;
      materialText: string;
      fileDataBase64?: string;
      mimeType?: string;
      slideCount?: number;
    }): Promise<CourseMaterial> => {
      const materialId = `mat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const nowIso = new Date().toISOString();
      const teacherUid = authUser?.uid || 'teacher-demo-uid';
      const teacherName = authUser?.displayName || 'Dr. Tariq Mahmood (Faculty)';
      const cleanText =
        params.materialText.trim().slice(0, 24000) ||
        `Course Lecture Material: ${params.materialName.trim()}`;

      const newMat: CourseMaterial = {
        materialId,
        teacherUid,
        teacherName: teacherName.slice(0, 120),
        courseCode: params.courseCode.trim().toUpperCase().slice(0, 40) || 'CS 301',
        title: params.title.trim().slice(0, 160) || 'Lecture Slides & Notes',
        description:
          params.description.trim().slice(0, 500) ||
          'Course lecture slides and structured conceptual review notes.',
        materialName: params.materialName.trim().slice(0, 160) || 'lecture_slides.txt',
        materialText: cleanText,
        fileDataBase64: params.fileDataBase64,
        mimeType: params.mimeType?.slice(0, 100),
        slideCount: Math.max(1, Math.min(500, Math.round(params.slideCount || 12))),
        isPublished: true,
        createdAt: nowIso,
        updatedAt: nowIso,
        isSample: false,
      };

      if (auth.currentUser && auth.currentUser.emailVerified && userRole === 'teacher') {
        const firestorePayload: Record<string, unknown> = {
          materialId: newMat.materialId,
          teacherUid: auth.currentUser.uid,
          teacherName: newMat.teacherName,
          courseCode: newMat.courseCode,
          title: newMat.title,
          description: newMat.description,
          materialName: newMat.materialName,
          materialText: newMat.materialText,
          slideCount: newMat.slideCount,
          isPublished: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (newMat.fileDataBase64 && newMat.fileDataBase64.length <= 850000) {
          firestorePayload.fileDataBase64 = newMat.fileDataBase64;
        }
        if (newMat.mimeType) {
          firestorePayload.mimeType = newMat.mimeType;
        }
        try {
          await setDoc(doc(db, 'course_materials', materialId), firestorePayload);
        } catch (err) {
          console.warn(`Could not sync course_materials/${materialId} to Firestore:`, err);
        }
      }

      setCourseMaterials((prev) => [newMat, ...prev]);
      addToast({
        title: 'Lecture Material Published',
        message: `${newMat.courseCode} · "${newMat.title}" is now live in Student Courses.`,
        type: 'success',
      });
      return newMat;
    },
    [addToast, authUser, userRole]
  );

  const deleteCourseMaterial = useCallback(
    async (materialId: string) => {
      if (userRole !== 'teacher') return;
      const target = courseMaterials.find((m) => m.materialId === materialId);
      setCourseMaterials((prev) => prev.filter((m) => m.materialId !== materialId));
      if (
        auth.currentUser &&
        auth.currentUser.emailVerified &&
        target &&
        !target.isSample &&
        target.teacherUid === auth.currentUser.uid
      ) {
        try {
          await deleteDoc(doc(db, 'course_materials', materialId));
        } catch (err) {
          console.warn(`Could not delete course_materials/${materialId}:`, err);
        }
      }
      addToast({
        title: 'Material Removed',
        message: `"${target?.title || 'Lecture deck'}" removed from the vault.`,
        type: 'info',
      });
    },
    [addToast, courseMaterials, userRole]
  );

  const defendCourseMaterialInViva = useCallback(
    (material: CourseMaterial) => {
      const normalizedTarget = material.courseCode.replace(/[^a-z0-9]/gi, '').toLowerCase();
      const matchedCourse =
        courses.find(
          (c) => c.code.replace(/[^a-z0-9]/gi, '').toLowerCase() === normalizedTarget
        ) || courses[0];

      if (matchedCourse) {
        setSelectedCourseForViva(matchedCourse);
      }

      setOralVivaSession({
        ...createDefaultOralVivaSession(matchedCourse?.id || ''),
        selectedCourseId: matchedCourse?.id || '',
        stage: 'setup',
        materialName: material.materialName,
        textContent: material.fileDataBase64 ? '' : material.materialText,
        attachedFile:
          material.fileDataBase64 && material.mimeType
            ? {
                name: material.materialName,
                mimeType: material.mimeType,
                base64: material.fileDataBase64,
                previewUrl: material.mimeType.startsWith('image/')
                  ? `data:${material.mimeType};base64,${material.fileDataBase64}`
                  : undefined,
              }
            : null,
        joinedExamCode: null,
        joinedExamTitle: material.title,
        joinedExamCourseCode: material.courseCode,
        joinedExamTeacherName: material.teacherName,
      });
      setActiveTab('viva');
      addToast({
        title: 'Lecture Deck Loaded for Defense',
        message: `${material.courseCode} · "${material.materialName}" is ready in Oral Viva.`,
        type: 'success',
      });
    },
    [addToast, courses, setActiveTab]
  );

  const submitClassExamAttempt = useCallback(
    async ({
      examCode,
      scorecard,
      transcript,
    }: {
      examCode: string;
      scorecard: VivaScorecard;
      transcript: VivaTurn[];
    }): Promise<ClassVivaAttempt | null> => {
      const normalizedCode = normalizeClassExamCode(examCode);
      if (!/^SQ-[A-Z0-9]{4}$/.test(normalizedCode)) return null;

      const bluffCount = transcript.filter((t) => t.bluffDetected).length;
      const escalated = scorecard.trueComprehensionScore < 70 || bluffCount > 0;
      const blindspotConcepts = (scorecard.conceptBlindspots || [])
        .map((b) => String(b.concept || '').trim().slice(0, 150))
        .filter(Boolean)
        .slice(0, 10);

      const attemptId = `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const deep = Math.max(0, Math.min(100, Math.round(scorecard.deepUnderstandingPct ?? scorecard.trueComprehensionScore)));
      const surface = Math.max(0, 100 - deep);

      const attempt: ClassVivaAttempt = {
        attemptId,
        examCode: normalizedCode,
        studentUid: authUser?.uid || 'student-demo-uid',
        studentName: (authUser?.displayName || profile.name || 'Student').slice(0, 120),
        rollNumber: (roleDetails.rollNumber || '2023-CS-142').slice(0, 60),
        trueComprehensionScore: Math.max(0, Math.min(100, Math.round(scorecard.trueComprehensionScore))),
        deepUnderstandingPct: deep,
        surfaceMemorizationPct: surface,
        bluffCount: Math.max(0, Math.min(10, bluffCount)),
        escalated,
        topBlindspot: (blindspotConcepts[0] || (escalated ? 'Core Mechanism Clarification Needed' : 'None Detected')).slice(0, 200),
        conceptBlindspots: blindspotConcepts,
        verdict: String(scorecard.verdict || 'Completed').slice(0, 80),
        passedMastery: Boolean(scorecard.passedMastery),
        verificationId: scorecard.verificationId,
        submittedAt: scorecard.generatedAt || new Date().toISOString(),
      };

      // Update local state immediately so Class Integrity Radar reflects attempt in Demo or live mode
      setClassAttemptsByCode((prev) => {
        const list = prev[normalizedCode] || [];
        return {
          ...prev,
          [normalizedCode]: [attempt, ...list],
        };
      });

      // Sync to Firestore if signed in with verified email AND parent doc exists in Firestore
      if (auth.currentUser && auth.currentUser.emailVerified) {
        const targetExam = classExams.find((e) => e.examCode === normalizedCode);
        if (!targetExam?.isSample) {
          const path = `class_exams/${normalizedCode}/attempts/${attemptId}`;
          try {
            await setDoc(doc(db, 'class_exams', normalizedCode, 'attempts', attemptId), {
              ...attempt,
              studentUid: auth.currentUser.uid,
              createdAt: serverTimestamp(),
            });
          } catch (err) {
            console.warn(`Could not sync attempt to ${path}:`, err);
          }
        }
      }

      return attempt;
    },
    [authUser, classExams, profile.name, roleDetails.rollNumber]
  );

  // Sync HTML Theme class
  useEffect(() => {
    const root = document.documentElement;
    if (profile.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [profile.theme]);

  // Sync HTML Data-Saver class & localStorage
  useEffect(() => {
    const root = document.documentElement;
    if (isDataSaverMode) {
      root.classList.add('data-saver');
    } else {
      root.classList.remove('data-saver');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.DATA_SAVER, isDataSaverMode ? 'true' : 'false');
    } catch {
      // ignore
    }
  }, [isDataSaverMode]);

  // Compute Daily & Overall Metrics
  const todayStr = getTodayDateString();

  const todaySessions = sessions.filter((s) => s.timestamp.startsWith(todayStr));
  const todayLoggedMinutes = todaySessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const todaySessionsCount = todaySessions.length;

  const totalCreditHours = getTotalCreditHours(courses);
  const totalWeeklyHours = getTotalWeeklyHours(courses, calculatorSettings);
  const totalDailyMinutes = getTotalDailyMinutes(courses, calculatorSettings);

  const dailyQuests = getDailyQuests(todayLoggedMinutes, totalDailyMinutes, todaySessionsCount);

  const trackGuestXpIncrement = (deltaXp: number) => {
    if (authUser || deltaXp <= 0) return;
    try {
      const prev = Number(localStorage.getItem(STORAGE_KEYS.GUEST_EARNED_XP) || '0') || 0;
      localStorage.setItem(STORAGE_KEYS.GUEST_EARNED_XP, String(prev + deltaXp));
    } catch {
      // ignore
    }
  };

  // Add / Edit / Delete Courses
  const addCourse = (data: Omit<Course, 'id' | 'createdAt'>) => {
    const newCourse: Course = {
      ...data,
      id: `course-${Date.now()}`,
      createdAt: new Date().toISOString(),
      targetDailyMinutes:
        data.targetDailyMinutes ||
        calculateCourseDailyMinutes(
          { creditHours: data.creditHours, difficulty: data.difficulty, priority: data.priority },
          calculatorSettings
        ),
    };

    setCourses((prev) => [...prev, newCourse]);
    addToast({
      title: 'Course Enrolled',
      message: `${newCourse.name} (${newCourse.creditHours} Credits) added to study schedule.`,
      type: 'success',
    });
  };

  const updateCourse = (id: string, updates: Partial<Course>) => {
    setCourses((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const updated = { ...c, ...updates };
        if (
          (updates.creditHours !== undefined ||
            updates.difficulty !== undefined ||
            updates.priority !== undefined) &&
          updates.targetDailyMinutes === undefined
        ) {
          updated.targetDailyMinutes = calculateCourseDailyMinutes(updated, calculatorSettings);
        }
        return updated;
      })
    );
    addToast({
      title: 'Course Updated',
      message: 'Course details and study targets adjusted.',
      type: 'info',
    });
  };

  const deleteCourse = (id: string) => {
    const target = courses.find((c) => c.id === id);
    setCourses((prev) => prev.filter((c) => c.id !== id));
    addToast({
      title: 'Course Removed',
      message: `${target?.name || 'Course'} has been removed from your active courses.`,
      type: 'info',
    });
  };

  // Recalculate all course targets using active settings
  const recalculateAllTargets = () => {
    setCourses((prev) =>
      prev.map((c) => ({
        ...c,
        targetDailyMinutes: calculateCourseDailyMinutes(c, calculatorSettings),
      }))
    );
    addToast({
      title: 'Study Targets Updated',
      message: 'All daily course targets recalculated based on credit hours and difficulty.',
      type: 'success',
    });
  };

  // Update Calculator Settings
  const updateCalculatorSettings = (updates: Partial<CalculatorSettings>) => {
    const nextSettings = { ...calculatorSettings, ...updates };
    setCalculatorSettings(nextSettings);
    setCourses((prev) =>
      prev.map((c) => ({
        ...c,
        targetDailyMinutes: calculateCourseDailyMinutes(c, nextSettings),
      }))
    );
  };

  // Log a Study Session
  const logStudySession = ({
    courseId,
    durationMinutes,
    mode,
    notes,
  }: {
    courseId: string;
    durationMinutes: number;
    mode: 'pomodoro' | 'stopwatch' | 'manual';
    notes?: string;
  }) => {
    if (durationMinutes <= 0) return;

    const course = courses.find((c) => c.id === courseId);
    const courseName = course ? course.name : 'Independent Study';
    const courseColor = course ? course.color : '#C2410C';

    let xpEarned = Math.round(durationMinutes * 10);
    if (course && course.difficulty >= 4) {
      xpEarned += 25;
    }

    const newSession: StudySession = {
      id: `sess-${Date.now()}`,
      courseId,
      courseName,
      courseColor,
      durationMinutes,
      timestamp: new Date().toISOString(),
      mode,
      xpEarned,
      notes: notes || '',
    };

    const nextSessions = [newSession, ...sessions];
    setSessions(nextSessions);

    const { streak: nextStreak, lastDate } = calculateUpdatedStreak(
      profile.lastStudyDate,
      profile.currentStreak
    );
    const nextBestStreak = Math.max(profile.bestStreak, nextStreak);

    const newTotalXp = profile.xp + xpEarned;
    const oldLevelInfo = calculateLevelInfo(profile.xp);
    const newLevelInfo = calculateLevelInfo(newTotalXp);

    trackGuestXpIncrement(xpEarned);

    const updatedProfile: StudentProfile = {
      ...profile,
      xp: newTotalXp,
      level: newLevelInfo.level,
      title: newLevelInfo.title,
      currentStreak: nextStreak,
      bestStreak: nextBestStreak,
      lastStudyDate: lastDate,
    };
    setProfile(updatedProfile);

    soundController.playChime();

    addToast({
      title: 'Session Logged! ☕',
      message: `Completed ${durationMinutes} min of ${courseName}.`,
      type: 'success',
      xp: xpEarned,
    });

    if (newLevelInfo.level > oldLevelInfo.level) {
      soundController.playLevelUp();
      setTimeout(() => {
        addToast({
          title: `Level Up! Reached Level ${newLevelInfo.level} 🌟`,
          message: `You earned the title: "${newLevelInfo.title}". Keep up the focus!`,
          type: 'level',
          xp: 100,
        });
      }, 700);
    }

    const { updatedBadges, newlyUnlocked } = checkAndUnlockBadges(
      badges,
      updatedProfile,
      nextSessions,
      courses
    );

    if (newlyUnlocked.length > 0) {
      setBadges(updatedBadges);
      newlyUnlocked.forEach((badge, idx) => {
        setTimeout(() => {
          soundController.playChime();
          addToast({
            title: `Quest Badge Unlocked: ${badge.title} 🏆`,
            message: badge.description,
            type: 'badge',
          });
        }, 1200 + idx * 800);
      });
    }
  };

  const deleteStudySession = (sessionId: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    addToast({
      title: 'Session Deleted',
      message: 'Study log entry removed.',
      type: 'info',
    });
  };

  const toggleTheme = () => {
    setProfile((prev) => ({
      ...prev,
      theme: prev.theme === 'light' ? 'dark' : 'light',
    }));
  };

  const setUiThemeStyle = useCallback((style: UiThemeStyle) => {
    setUiThemeStyleState(style);
  }, []);

  const toggleUiThemeStyle = useCallback(() => {
    setUiThemeStyleState((prev) => (prev === 'ums' ? 'warm' : 'ums'));
  }, []);

  const toggleDataSaverMode = () => {
    setIsDataSaverMode((prev) => {
      const next = !prev;
      addToast({
        title: next ? '3G / Data-Saver Mode Enabled' : 'Standard Mode Restored',
        message: next
          ? 'TTS auto-muted, animations disabled, and uploads compressed for 3G.'
          : 'Full animations, voice read-aloud, and standard uploads restored.',
        type: 'info',
      });
      return next;
    });
  };

  const logStudySessionRef = useRef(logStudySession);
  logStudySessionRef.current = logStudySession;

  const activeTimerCourse =
    courses.find((c) => c.id === (selectedCourseForTimer?.id || '')) || courses[0] || null;
  const activeTimerCourseRef = useRef(activeTimerCourse);
  activeTimerCourseRef.current = activeTimerCourse;

  // Root Date.now() Background Timer Tick (runs accurately across all tabs & modes)
  useEffect(() => {
    if (!pomodoroIsRunning && !stopwatchIsRunning) return;

    const tick = () => {
      const now = Date.now();

      if (pomodoroIsRunning && pomodoroTargetEndTime !== null) {
        const rem = Math.max(0, Math.ceil((pomodoroTargetEndTime - now) / 1000));
        setPomodoroRemainingSeconds(rem);

        if (rem <= 0 && !completingPomodoroRef.current) {
          completingPomodoroRef.current = true;
          setPomodoroIsRunning(false);
          setPomodoroTargetEndTime(null);
          if (!stopwatchIsRunning && isAmbientOn) {
            soundController.toggleAmbient(false);
            setIsAmbientOn(false);
          }

          logStudySessionRef.current({
            courseId: activeTimerCourseRef.current?.id || 'general',
            durationMinutes: pomodoroDurationMinutes,
            mode: 'pomodoro',
            notes:
              timerSessionNotes ||
              `Completed ${pomodoroDurationMinutes}-minute Pomodoro sprint.`,
          });

          setPomodoroRemainingSeconds(pomodoroDurationMinutes * 60);
          setTimerSessionNotes('');
          window.setTimeout(() => {
            completingPomodoroRef.current = false;
          }, 500);
        }
      }

      if (stopwatchIsRunning && stopwatchStartTime !== null) {
        const elapsed = Math.max(0, Math.floor((now - stopwatchStartTime) / 1000));
        setStopwatchElapsedSeconds(elapsed);
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 250);
    return () => window.clearInterval(intervalId);
  }, [
    pomodoroIsRunning,
    pomodoroTargetEndTime,
    pomodoroDurationMinutes,
    stopwatchIsRunning,
    stopwatchStartTime,
    isAmbientOn,
    timerSessionNotes,
  ]);

  const toggleTimerRunning = () => {
    soundController.playClick();
    const now = Date.now();

    if (timerMode === 'pomodoro') {
      if (pomodoroIsRunning) {
        const rem = pomodoroTargetEndTime
          ? Math.max(0, Math.ceil((pomodoroTargetEndTime - now) / 1000))
          : pomodoroRemainingSeconds;
        setPomodoroIsRunning(false);
        setPomodoroTargetEndTime(null);
        setPomodoroRemainingSeconds(rem);
      } else {
        const baseRem =
          pomodoroRemainingSeconds > 0
            ? pomodoroRemainingSeconds
            : pomodoroDurationMinutes * 60;
        setPomodoroRemainingSeconds(baseRem);
        setPomodoroTargetEndTime(now + baseRem * 1000);
        setPomodoroIsRunning(true);
      }
    } else {
      if (stopwatchIsRunning) {
        const elapsed = stopwatchStartTime
          ? Math.max(0, Math.floor((now - stopwatchStartTime) / 1000))
          : stopwatchElapsedSeconds;
        setStopwatchIsRunning(false);
        setStopwatchStartTime(null);
        setStopwatchElapsedSeconds(elapsed);
      } else {
        setStopwatchStartTime(now - stopwatchElapsedSeconds * 1000);
        setStopwatchIsRunning(true);
      }
    }
  };

  const resetActiveTimer = () => {
    soundController.playClick();
    if (timerMode === 'pomodoro') {
      setPomodoroIsRunning(false);
      setPomodoroTargetEndTime(null);
      setPomodoroRemainingSeconds(pomodoroDurationMinutes * 60);
    } else {
      setStopwatchIsRunning(false);
      setStopwatchStartTime(null);
      setStopwatchElapsedSeconds(0);
    }
  };

  const setPomodoroPresetMinutes = (mins: number) => {
    soundController.playClick();
    setPomodoroDurationMinutes(mins);
    if (!pomodoroIsRunning) {
      setPomodoroTargetEndTime(null);
      setPomodoroRemainingSeconds(mins * 60);
    }
  };

  const completeAndLogTimer = () => {
    soundController.playClick();
    const now = Date.now();

    if (isAmbientOn) {
      soundController.toggleAmbient(false);
      setIsAmbientOn(false);
    }

    let minutesCompleted = 0;
    if (timerMode === 'pomodoro') {
      const rem =
        pomodoroIsRunning && pomodoroTargetEndTime
          ? Math.max(0, Math.ceil((pomodoroTargetEndTime - now) / 1000))
          : pomodoroRemainingSeconds;
      const secondsDone = Math.max(0, pomodoroDurationMinutes * 60 - rem);
      minutesCompleted = Math.max(1, Math.round(secondsDone / 60));
      setPomodoroIsRunning(false);
      setPomodoroTargetEndTime(null);
      setPomodoroRemainingSeconds(pomodoroDurationMinutes * 60);
    } else {
      const elapsed =
        stopwatchIsRunning && stopwatchStartTime
          ? Math.max(0, Math.floor((now - stopwatchStartTime) / 1000))
          : stopwatchElapsedSeconds;
      minutesCompleted = Math.max(1, Math.round(elapsed / 60));
      setStopwatchIsRunning(false);
      setStopwatchStartTime(null);
      setStopwatchElapsedSeconds(0);
    }

    logStudySession({
      courseId: activeTimerCourse?.id || 'general',
      durationMinutes: minutesCompleted,
      mode: timerMode,
      notes: timerSessionNotes || `Focused session for ${minutesCompleted} minutes.`,
    });
    setTimerSessionNotes('');
  };

  const toggleAmbientSound = () => {
    const nextState = !isAmbientOn;
    soundController.toggleAmbient(nextState, 0.08);
    setIsAmbientOn(nextState);
  };

  const isTimerRunning = pomodoroIsRunning || stopwatchIsRunning;
  const timerElapsedSeconds =
    timerMode === 'pomodoro'
      ? Math.max(0, pomodoroDurationMinutes * 60 - pomodoroRemainingSeconds)
      : stopwatchElapsedSeconds;

  const startQuickTimer = (courseId?: string) => {
    if (courseId) {
      const course = courses.find((c) => c.id === courseId);
      if (course) setSelectedCourseForTimer(course);
    } else if (courses.length > 0 && !selectedCourseForTimer) {
      setSelectedCourseForTimer(courses[0]);
    }
    if (userRole === 'student') {
      setActiveTab('timer');
    } else if (!pomodoroIsRunning) {
      setTimerMode('pomodoro');
      const ms = Math.max(1000, pomodoroRemainingSeconds * 1000);
      setPomodoroTargetEndTime(Date.now() + ms);
      setPomodoroIsRunning(true);
    }
  };

  const startOralViva = (courseId?: string) => {
    if (courseId) {
      const course = courses.find((c) => c.id === courseId);
      if (course) {
        setSelectedCourseForViva(course);
        setOralVivaSession((prev) =>
          prev.stage === 'setup' ? { ...prev, selectedCourseId: course.id } : prev
        );
      }
    } else if (courses.length > 0 && !selectedCourseForViva) {
      setSelectedCourseForViva(courses[0]);
    }
    setActiveTab('viva');
  };

  const awardVivaMasteryReward = ({
    courseName,
    score,
    verificationId,
  }: {
    courseName: string;
    score: number;
    verificationId: string;
  }) => {
    if (score < 70) {
      return { xpAwarded: 0, badgeUnlocked: false };
    }

    const xpAwarded = 500;
    const newTotalXp = profile.xp + xpAwarded;
    const oldLevelInfo = calculateLevelInfo(profile.xp);
    const newLevelInfo = calculateLevelInfo(newTotalXp);

    trackGuestXpIncrement(xpAwarded);

    const updatedProfile: StudentProfile = {
      ...profile,
      xp: newTotalXp,
      level: newLevelInfo.level,
      title: newLevelInfo.title,
    };
    setProfile(updatedProfile);

    let badgeUnlockedNow = false;
    const nextBadges = badges.map((b) => {
      if (b.id === 'verified_mastery' && !b.isUnlocked) {
        badgeUnlockedNow = true;
        return { ...b, isUnlocked: true, unlockedAt: new Date().toISOString() };
      }
      return b;
    });

    const { updatedBadges, newlyUnlocked } = checkAndUnlockBadges(
      nextBadges,
      updatedProfile,
      sessions,
      courses
    );
    setBadges(updatedBadges);

    soundController.playChime();
    addToast({
      title: 'Oral Viva Passed!',
      message: `Scored ${score}% on ${courseName} (${verificationId}).`,
      type: 'success',
      xp: xpAwarded,
    });

    if (newLevelInfo.level > oldLevelInfo.level) {
      soundController.playLevelUp();
      setTimeout(() => {
        addToast({
          title: `Level Up! Reached Level ${newLevelInfo.level}`,
          message: `You earned the title: "${newLevelInfo.title}".`,
          type: 'level',
        });
      }, 650);
    }

    if (badgeUnlockedNow) {
      setTimeout(() => {
        soundController.playChime();
        addToast({
          title: 'Quest Badge Unlocked: Verified Mastery',
          message: 'Scored 70%+ on an AI Oral Viva proof-of-knowledge defense.',
          type: 'badge',
        });
      }, 1100);
    }

    newlyUnlocked.forEach((badge, idx) => {
      setTimeout(() => {
        soundController.playChime();
        addToast({
          title: `Quest Badge Unlocked: ${badge.title}`,
          message: badge.description,
          type: 'badge',
        });
      }, 1600 + idx * 700);
    });

    return { xpAwarded, badgeUnlocked: badgeUnlockedNow };
  };

  const recordCompletedVivaScorecard = async ({
    scorecard,
    courseCode,
    courseName,
  }: {
    scorecard: VivaScorecard;
    courseCode: string;
    courseName: string;
  }) => {
    const record = sanitizeCompletedScorecard({
      verificationId: scorecard.verificationId,
      courseName: courseName || 'Oral Viva Defense',
      courseCode: courseCode || 'COURSE',
      trueComprehensionScore: scorecard.trueComprehensionScore,
      deepUnderstandingPct: scorecard.deepUnderstandingPct,
      surfaceMemorizationPct: scorecard.surfaceMemorizationPct,
      verdict: scorecard.verdict,
      passedMastery: scorecard.passedMastery,
      issuedAt: scorecard.generatedAt || new Date().toISOString(),
    });

    setCompletedScorecards((prev) => {
      const filtered = prev.filter((item) => item.verificationId !== record.verificationId);
      return [record, ...filtered].slice(0, 50);
    });

    if (auth.currentUser && auth.currentUser.emailVerified) {
      await publishPublicVerifiedScorecard(record);
    }
  };

  const resetToSampleData = () => {
    setCourses(INITIAL_COURSES);
    setSessions(INITIAL_SESSIONS);
    setProfile((prev) => ({
      ...INITIAL_PROFILE,
      name: authUser?.displayName || INITIAL_PROFILE.name,
      photoUrl: authUser?.photoURL || '',
      theme: prev.theme,
    }));
    setBadges(INITIAL_BADGES);
    setCalculatorSettings(DEFAULT_CALCULATOR_SETTINGS);
    setCompletedScorecards([]);
    if (!authUser) {
      localStorage.removeItem(STORAGE_KEYS.GUEST_EARNED_XP);
    }
    addToast({
      title: 'Sample Data Restored',
      message: 'Demo courses, study history, and quests have been restored.',
      type: 'info',
    });
  };

  const exportDataJson = (): string => {
    const data = {
      courses,
      sessions,
      profile,
      badges,
      calculatorSettings,
      completedScorecards,
      exportedAt: new Date().toISOString(),
      version: '1.1.0',
    };
    return JSON.stringify(data, null, 2);
  };

  const importDataJson = (json: string): boolean => {
    try {
      const data = JSON.parse(json);
      if (Array.isArray(data.courses)) setCourses(data.courses);
      if (Array.isArray(data.sessions)) setSessions(data.sessions);
      if (data.profile) setProfile(data.profile);
      if (Array.isArray(data.badges)) setBadges(data.badges);
      if (data.calculatorSettings) setCalculatorSettings(data.calculatorSettings);
      if (Array.isArray(data.completedScorecards)) setCompletedScorecards(data.completedScorecards);

      addToast({
        title: 'Data Imported Successfully',
        message: 'Your courses and study logs were loaded.',
        type: 'success',
      });
      return true;
    } catch (e) {
      console.error(e);
      addToast({
        title: 'Import Failed',
        message: 'The selected file is not a valid StudyQuest JSON backup.',
        type: 'info',
      });
      return false;
    }
  };

  const homeTab: AppTab = userRole === 'teacher' ? 'teacher-radar' : 'dashboard';
  const canGoBack = activeTab !== homeTab || navigationHistory.length > 1;

  return (
    <AppContext.Provider
      value={{
        activeTab,
        setActiveTab,
        navigationHistory,
        canGoBack,
        goBack,
        isCalculatorModalOpen,
        setIsCalculatorModalOpen,
        isCourseModalOpen,
        setIsCourseModalOpen,
        editingCourse,
        setEditingCourse,
        isManualLogModalOpen,
        setIsManualLogModalOpen,
        selectedCourseForTimer,
        setSelectedCourseForTimer,
        selectedCourseForViva,
        setSelectedCourseForViva,
        timerMode,
        setTimerMode,
        pomodoroDurationMinutes,
        setPomodoroPresetMinutes,
        pomodoroIsRunning,
        pomodoroRemainingSeconds,
        stopwatchIsRunning,
        stopwatchElapsedSeconds,
        isTimerRunning,
        timerTargetEndTime: pomodoroTargetEndTime,
        timerElapsedSeconds,
        activeTimerCourse,
        isAmbientOn,
        toggleAmbientSound,
        timerSessionNotes,
        setTimerSessionNotes,
        toggleTimerRunning,
        resetActiveTimer,
        completeAndLogTimer,
        oralVivaSession,
        setOralVivaSession,
        resetOralVivaSession,
        authUser,
        authReady,
        isAuthLoading,
        isSyncingCloud,
        appEntryMode,
        userRole,
        roleDetails,
        needsRoleOnboarding,
        enterStudentDemo,
        enterTeacherDemo,
        returnToCoverPage,
        completeRoleOnboarding,
        signInWithGoogle,
        signOutUser,
        isFacultyVerified,
        isStudentVerified,
        facultyLockoutUntil,
        studentLockoutUntil,
        securityAuditLog,
        studentITTransparencyLog,
        itAuditSession,
        verifyFacultyAccess,
        verifyStudentAccess,
        simulateUnauthorizedFacultyAccess,
        simulateUnauthorizedStudentAccess,
        startITAuditMode,
        endITAuditMode,
        enrolledStudents,
        activeEnrolledStudent,
        addEnrolledStudent,
        importEnrolledStudentsCsv,
        toggleEnrolledStudentStatus,
        classExams,
        classAttemptsByCode,
        isLoadingClassData,
        createClassExam,
        lookupClassExam,
        loadAttemptsForExam,
        submitClassExamAttempt,
        courseMaterials,
        isLoadingMaterials,
        publishCourseMaterial,
        deleteCourseMaterial,
        defendCourseMaterialInViva,
        courses,
        sessions,
        profile,
        badges,
        calculatorSettings,
        completedScorecards,
        dailyQuests,
        toasts,
        totalCreditHours,
        totalWeeklyHours,
        totalDailyMinutes,
        todayLoggedMinutes,
        todaySessionsCount,
        addCourse,
        updateCourse,
        deleteCourse,
        logStudySession,
        deleteStudySession,
        updateCalculatorSettings,
        recalculateAllTargets,
        toggleTheme,
        uiThemeStyle,
        setUiThemeStyle,
        toggleUiThemeStyle,
        subscriptionTier,
        setSubscriptionTier,
        isDataSaverMode,
        toggleDataSaverMode,
        dismissToast,
        notifyToast: addToast,
        startQuickTimer,
        startOralViva,
        awardVivaMasteryReward,
        recordCompletedVivaScorecard,
        resetToSampleData,
        exportDataJson,
        importDataJson,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
