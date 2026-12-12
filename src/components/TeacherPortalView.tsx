import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  ClassVivaAttempt,
  CourseMaterial,
  EnrolledStudent,
  SubscriptionTier,
  VivaQuestionCount,
} from '../types';
import { SAMPLE_BST_MATERIAL_TEXT, SAMPLE_CLASS_EXAM_CODE } from '../data/classExamSamples';
import {
  BehavioralRiskResult,
  classifyBehavioralCadenceRisk,
} from '../utils/mlEngines';
import {
  Radar,
  FilePlus2,
  ShieldCheck,
  AlertTriangle,
  Copy,
  Check,
  Upload,
  FileCode2,
  FileText,
  UserCheck,
  CheckCircle2,
  Search,
  Sparkles,
  ExternalLink,
  RefreshCw,
  ArrowRight,
  Users,
  FolderOpen,
  Trash2,
  Layers,
  X,
  Lock,
  Eye,
  ShieldAlert,
  Loader2,
  Download,
} from 'lucide-react';

interface TeacherPortalViewProps {
  subscriptionTier?: SubscriptionTier;
}

export const TeacherPortalView: React.FC<TeacherPortalViewProps> = ({
  subscriptionTier: propTier,
}) => {
  const {
    activeTab,
    setActiveTab,
    authUser,
    classExams,
    classAttemptsByCode,
    createClassExam,
    loadAttemptsForExam,
    isLoadingClassData,
    courseMaterials,
    isLoadingMaterials,
    publishCourseMaterial,
    deleteCourseMaterial,
    roleDetails,
    notifyToast,
    securityAuditLog,
    startITAuditMode,
    enrolledStudents,
    addEnrolledStudent,
    importEnrolledStudentsCsv,
    toggleEnrolledStudentStatus,
    subscriptionTier: contextTier,
  } = useApp();

  const activeTier = propTier ?? contextTier;

  // Enrolled Student Roster Manager State
  const [rosterRollId, setRosterRollId] = useState('');
  const [rosterName, setRosterName] = useState('');
  const [rosterEmail, setRosterEmail] = useState('');
  const [rosterCourses, setRosterCourses] = useState('CS-301, SE-204');
  const [rosterPin, setRosterPin] = useState('1234');
  const [isAddingStudent, setIsAddingStudent] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvInput, setCsvInput] = useState('');
  const [isImportingCsv, setIsImportingCsv] = useState(false);

  // IT Governance Loop Modal State
  const [showITModal, setShowITModal] = useState(false);
  const [itReason, setItReason] = useState('Audit Flagged Viva');
  const [itTargetRollId, setItTargetRollId] = useState(
    enrolledStudents[0]?.rollId || 'STU-2026'
  );
  const [itAgentError, setItAgentError] = useState<string | null>(null);
  const [itAgentStep, setItAgentStep] = useState<0 | 1 | 2 | 3>(0);
  const [isRunningITAgent, setIsRunningITAgent] = useState(false);
  const [mintedToken, setMintedToken] = useState<string | null>(null);

  const handleRunITComplianceAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isRunningITAgent || !itReason.trim()) return;
    setItAgentError(null);
    setIsRunningITAgent(true);
    setItAgentStep(1);
    await new Promise((r) => setTimeout(r, 550));

    // Step 1: Verify against live enrolled_students roster
    const targetStudent = enrolledStudents.find(
      (s) => s.rollId.toUpperCase() === itTargetRollId.toUpperCase()
    );
    const normTeacherCourse = (roleDetails.primaryCourseCode || 'CS-301')
      .replace(/[\s-]+/g, '')
      .toUpperCase();
    const isEnrolledInCourse = Boolean(
      targetStudent?.enrolledCourses.some(
        (c) => c.replace(/[\s-]+/g, '').toUpperCase() === normTeacherCourse
      )
    );

    if (!targetStudent) {
      setIsRunningITAgent(false);
      setItAgentStep(0);
      setItAgentError('Step 1 Failed: Student not found in enrolled_students roster.');
      return;
    }
    if (targetStudent.status !== 'Active') {
      setIsRunningITAgent(false);
      setItAgentStep(0);
      setItAgentError(
        `Step 1 Blocked: ${targetStudent.fullName} (${targetStudent.rollId}) is currently Suspended.`
      );
      return;
    }
    if (!isEnrolledInCourse) {
      setIsRunningITAgent(false);
      setItAgentStep(0);
      setItAgentError(
        `Step 1 Blocked: ${targetStudent.fullName} is not enrolled in ${roleDetails.primaryCourseCode} (${targetStudent.enrolledCourses.join(', ')}).`
      );
      return;
    }

    const token = `IT-JIT-${Math.floor(1000 + Math.random() * 9000)}`;
    setMintedToken(token);
    setItAgentStep(2);
    await new Promise((r) => setTimeout(r, 550));
    setItAgentStep(3);
    await new Promise((r) => setTimeout(r, 600));
    setIsRunningITAgent(false);
    setShowITModal(false);
    setItAgentStep(0);
    startITAuditMode(
      itReason.trim(),
      `${targetStudent.fullName} (${targetStudent.rollId})`,
      token
    );
  };

  const handleAddSingleStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAddingStudent || !rosterRollId.trim() || !rosterName.trim()) return;
    setIsAddingStudent(true);
    try {
      await addEnrolledStudent({
        rollId: rosterRollId,
        fullName: rosterName,
        email: rosterEmail || `${rosterRollId.trim().toLowerCase()}@ist.edu.pk`,
        enrolledCourses: rosterCourses.split(',').map((c) => c.trim()).filter(Boolean),
        pin: rosterPin || '1234',
      });
      setRosterRollId('');
      setRosterName('');
      setRosterEmail('');
    } finally {
      setIsAddingStudent(false);
    }
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isImportingCsv || !csvInput.trim()) return;
    setIsImportingCsv(true);
    try {
      const count = await importEnrolledStudentsCsv(csvInput);
      if (count > 0) {
        setShowCsvModal(false);
        setCsvInput('');
      }
    } finally {
      setIsImportingCsv(false);
    }
  };

  // Radar Exam Selection
  const [selectedExamCode, setSelectedExamCode] = useState<string>(
    classExams[0]?.examCode || SAMPLE_CLASS_EXAM_CODE
  );
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Create Viva Exam Form State
  const [courseCode, setCourseCode] = useState<string>(
    roleDetails.primaryCourseCode || 'CS-301'
  );
  const [examTitle, setExamTitle] = useState<string>('');
  const [materialName, setMaterialName] = useState<string>('lab_prompt.txt');
  const [materialText, setMaterialText] = useState<string>('');
  const [examFileBase64, setExamFileBase64] = useState<string | undefined>(undefined);
  const [examFileMimeType, setExamFileMimeType] = useState<string | undefined>(undefined);
  const [questionCount, setQuestionCount] = useState<VivaQuestionCount>(4);
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [newlyCreatedCode, setNewlyCreatedCode] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Course Materials & Slides Vault Form State
  const [matCourseCode, setMatCourseCode] = useState<string>(
    roleDetails.primaryCourseCode || 'CS 301'
  );
  const [matTitle, setMatTitle] = useState<string>('');
  const [matDescription, setMatDescription] = useState<string>('');
  const [matSlideCount, setMatSlideCount] = useState<number>(12);
  const [matFileName, setMatFileName] = useState<string>('lecture_notes.md');
  const [matText, setMatText] = useState<string>('');
  const [matFileBase64, setMatFileBase64] = useState<string | undefined>(undefined);
  const [matMimeType, setMatMimeType] = useState<string | undefined>(undefined);
  const [isPublishingMat, setIsPublishingMat] = useState<boolean>(false);
  const matFileInputRef = useRef<HTMLInputElement | null>(null);

  // Verified Scorecards Directory Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'escalated' | 'passed'>('all');

  useEffect(() => {
    if (!classExams.some((e) => e.examCode === selectedExamCode) && classExams[0]) {
      setSelectedExamCode(classExams[0].examCode);
    }
  }, [classExams, selectedExamCode]);

  useEffect(() => {
    if (selectedExamCode) {
      void loadAttemptsForExam(selectedExamCode);
    }
  }, [selectedExamCode, loadAttemptsForExam]);

  const activeExam = useMemo(
    () => classExams.find((e) => e.examCode === selectedExamCode) || classExams[0] || null,
    [classExams, selectedExamCode]
  );

  const activeAttempts: ClassVivaAttempt[] = useMemo(() => {
    if (!activeExam) return [];
    return classAttemptsByCode[activeExam.examCode] || [];
  }, [activeExam, classAttemptsByCode]);

  // Aggregate Class-Wide Blindspot Radar
  const radarAnalytics = useMemo(() => {
    const total = activeAttempts.length;
    if (total === 0) {
      return {
        total: 0,
        avgScore: 0,
        escalatedCount: 0,
        totalBluffs: 0,
        topBlindspot: null as { concept: string; count: number; pct: number } | null,
      };
    }

    const avgScore = Math.round(
      activeAttempts.reduce((sum, a) => sum + (a.trueComprehensionScore || 0), 0) / total
    );
    const escalatedCount = activeAttempts.filter((a) => a.escalated).length;
    const totalBluffs = activeAttempts.reduce((sum, a) => sum + (a.bluffCount || 0), 0);

    const conceptCounts = new Map<string, number>();
    for (const att of activeAttempts) {
      const uniqueConcepts = new Set<string>();
      (att.conceptBlindspots || []).forEach((c) => {
        const clean = c.trim();
        if (clean && clean !== 'None Detected') uniqueConcepts.add(clean);
      });
      if (uniqueConcepts.size === 0 && att.topBlindspot && att.topBlindspot !== 'None Detected') {
        uniqueConcepts.add(att.topBlindspot.trim());
      }
      uniqueConcepts.forEach((concept) => {
        conceptCounts.set(concept, (conceptCounts.get(concept) || 0) + 1);
      });
    }

    let topConcept = '';
    let topCount = 0;
    conceptCounts.forEach((count, concept) => {
      if (count > topCount) {
        topCount = count;
        topConcept = concept;
      }
    });

    return {
      total,
      avgScore,
      escalatedCount,
      totalBluffs,
      topBlindspot: topConcept
        ? {
            concept: topConcept,
            count: topCount,
            pct: Math.round((topCount / total) * 100),
          }
        : null,
    };
  }, [activeAttempts]);

  const allScorecardEntries = useMemo(() => {
    const rows: Array<ClassVivaAttempt & { courseCode: string; examTitle: string }> = [];
    for (const exam of classExams) {
      const list = classAttemptsByCode[exam.examCode] || [];
      for (const att of list) {
        rows.push({
          ...att,
          courseCode: exam.courseCode,
          examTitle: exam.title,
        });
      }
    }
    return rows.sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || ''));
  }, [classAttemptsByCode, classExams]);

  const getAttemptBehavioralRisk = (att: ClassVivaAttempt): BehavioralRiskResult =>
    classifyBehavioralCadenceRisk({
      bluffCount: att.bluffCount || 0,
      tabWarnings: att.escalated && att.trueComprehensionScore < 55 ? 2 : att.escalated ? 1 : 0,
      pasteAttempts: att.surfaceMemorizationPct >= 55 ? 1 : 0,
      avgLatencySec: att.surfaceMemorizationPct >= 45 ? 26 : att.bluffCount > 0 ? 16 : 7,
      wpmVariance: att.bluffCount >= 2 ? 48 : att.bluffCount === 1 ? 28 : 14,
    });

  const getStudentBehavioralRisk = (st: EnrolledStudent): BehavioralRiskResult => {
    const matchingAttempt = allScorecardEntries.find(
      (a) =>
        a.rollNumber.trim().toUpperCase() === st.rollId.trim().toUpperCase() ||
        a.studentName.trim().toLowerCase() === st.fullName.trim().toLowerCase()
    );
    const securityHits = securityAuditLog.filter(
      (ev) =>
        ev.severity !== 'info' &&
        (ev.actorName.toLowerCase().includes(st.fullName.toLowerCase()) ||
          ev.detail.toUpperCase().includes(st.rollId.toUpperCase()))
    ).length;

    return classifyBehavioralCadenceRisk({
      tabWarnings:
        (st.status === 'Suspended' ? 2 : 0) +
        Math.min(3, securityHits) +
        (matchingAttempt?.escalated ? 1 : 0),
      pasteAttempts: matchingAttempt && matchingAttempt.surfaceMemorizationPct >= 55 ? 1 : 0,
      avgLatencySec: matchingAttempt
        ? matchingAttempt.surfaceMemorizationPct >= 45
          ? 26
          : matchingAttempt.bluffCount > 0
          ? 16
          : 8
        : st.status === 'Suspended'
        ? 28
        : 8,
      wpmVariance: matchingAttempt
        ? matchingAttempt.bluffCount >= 2
          ? 48
          : matchingAttempt.bluffCount === 1
          ? 28
          : 14
        : st.status === 'Suspended'
        ? 46
        : 12,
      bluffCount: matchingAttempt?.bluffCount ?? 0,
    });
  };

  const renderBehavioralRiskBadge = (risk: BehavioralRiskResult) => {
    if (activeTier !== 'pro') {
      return (
        <span
          title="Upgrade to StudyQuest PRO to unlock Behavioral & Acoustic Cadence Risk scoring"
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--sq-subtle)] border border-[var(--sq-border-strong)] text-[10px] font-bold text-[var(--sq-text-muted)] cursor-help whitespace-nowrap"
        >
          <Lock className="w-2.5 h-2.5 shrink-0" />
          <span>PRO · Risk</span>
        </span>
      );
    }

    const toneClass =
      risk.riskLevel === 'High'
        ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300'
        : risk.riskLevel === 'Medium'
        ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800/60 text-amber-800 dark:text-amber-300'
        : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300';

    return (
      <span
        title={risk.summary}
        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-bold tabular-nums whitespace-nowrap ${toneClass}`}
      >
        <span className="inline-flex items-center px-1 rounded bg-amber-500/20 border border-amber-500/45 text-amber-800 dark:text-amber-300 text-[9px] font-extrabold uppercase tracking-wider">
          PRO
        </span>
        <span>
          {risk.riskLevel} · {risk.riskPct}%
        </span>
      </span>
    );
  };

  const handleExportComplianceCsv = () => {
    if (activeTier !== 'pro') {
      notifyToast({
        title: 'StudyQuest PRO Feature',
        message:
          'Switch to PRO (Judge Demo) in the top navbar to export combined IT Compliance CSV reports.',
        type: 'info',
      });
      return;
    }

    const csvEscape = (val: unknown): string => {
      const s = String(val ?? '');
      if (/[",\n\r]/.test(s)) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };

    const lines: string[] = [
      [
        'Record_Section',
        'ID_Or_Roll',
        'Name_Or_Type',
        'Email_Or_Severity',
        'Courses_Or_Token',
        'Status_Or_Actor',
        'Behavioral_Risk',
        'Details',
        'Timestamp',
      ]
        .map(csvEscape)
        .join(','),
    ];

    enrolledStudents.forEach((st) => {
      const risk = getStudentBehavioralRisk(st);
      lines.push(
        [
          'ENROLLED_ROSTER',
          st.rollId,
          st.fullName,
          st.email,
          st.enrolledCourses.join('; '),
          st.status,
          `${risk.riskLevel} (${risk.riskPct}%)`,
          risk.summary,
          st.createdAt,
        ]
          .map(csvEscape)
          .join(',')
      );
    });

    securityAuditLog.forEach((ev) => {
      lines.push(
        [
          'SECURITY_AUDIT_LOG',
          ev.id,
          ev.type,
          ev.severity.toUpperCase(),
          ev.token || 'N/A',
          ev.actorEmail ? `${ev.actorName} <${ev.actorEmail}>` : ev.actorName,
          'N/A',
          ev.detail,
          ev.timestamp,
        ]
          .map(csvEscape)
          .join(',')
      );
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `StudyQuest-IT-Compliance-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    notifyToast({
      title: 'IT Compliance CSV Exported',
      message: `Downloaded ${enrolledStudents.length} roster record(s) and ${securityAuditLog.length} security audit event(s).`,
      type: 'success',
    });
  };

  const filteredScorecards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allScorecardEntries.filter((row) => {
      if (statusFilter === 'escalated' && !row.escalated) return false;
      if (statusFilter === 'passed' && !row.passedMastery) return false;
      if (!q) return true;
      return (
        row.studentName.toLowerCase().includes(q) ||
        row.rollNumber.toLowerCase().includes(q) ||
        row.verificationId.toLowerCase().includes(q) ||
        row.examCode.toLowerCase().includes(q) ||
        row.courseCode.toLowerCase().includes(q)
      );
    });
  }, [allScorecardEntries, searchQuery, statusFilter]);

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      notifyToast({
        title: `Copied ${code}`,
        message: 'Share this Class Viva Code with students to start their Oral Defense.',
        type: 'success',
      });
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      notifyToast({
        title: 'Copy Unavailable',
        message: `Class Viva Code: ${code}`,
        type: 'info',
      });
    }
  };

  const handleOpenVerification = (verificationId: string) => {
    if (!verificationId) return;
    const url = new URL(window.location.href);
    url.searchParams.set('verify', verificationId);
    window.history.pushState({}, '', `${url.pathname}${url.search}${url.hash}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const readUploadedArtifact = async (
    file: File
  ): Promise<{
    isBinary: boolean;
    text: string;
    base64?: string;
    mimeType?: string;
  }> => {
    const lowerName = file.name.toLowerCase();
    const isTextLike =
      file.type.startsWith('text/') ||
      /\.(txt|md|cpp|cc|cxx|c|h|hpp|py|js|jsx|ts|tsx|java|json)$/i.test(lowerName);

    if (isTextLike) {
      const content = await file.text();
      return {
        isBinary: false,
        text: content.slice(0, 24000),
      };
    }

    const inferredMime =
      file.type ||
      (lowerName.endsWith('.pdf')
        ? 'application/pdf'
        : lowerName.endsWith('.png')
        ? 'image/png'
        : lowerName.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg');

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(new Error('Failed to read uploaded file'));
      reader.readAsDataURL(file);
    });

    const rawBase64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
    if (rawBase64.length > 850000) {
      notifyToast({
        title: 'Large File Attached Locally',
        message:
          'Files over ~620 KB remain ready on this device for Gemini Oral Viva, while Firestore cloud metadata caps inline payloads at 850 KB.',
        type: 'info',
      });
    }

    return {
      isBinary: true,
      text: '',
      base64: rawBase64,
      mimeType: inferredMime,
    };
  };

  const handleUploadPromptFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      notifyToast({
        title: 'File Too Large',
        message: 'Maximum file size is 10 MB.',
        type: 'info',
      });
      e.target.value = '';
      return;
    }

    try {
      const parsed = await readUploadedArtifact(file);
      setMaterialName(file.name);
      if (parsed.isBinary && parsed.base64 && parsed.mimeType) {
        setExamFileBase64(parsed.base64);
        setExamFileMimeType(parsed.mimeType);
        if (!examTitle.trim()) {
          setExamTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
        }
        notifyToast({
          title: 'Artifact Attached',
          message: `${file.name} (${parsed.mimeType}) will be sent directly to Gemini for grounded Oral Viva probing.`,
          type: 'success',
        });
      } else {
        setExamFileBase64(undefined);
        setExamFileMimeType(undefined);
        setMaterialText(parsed.text);
      }
    } catch {
      notifyToast({
        title: 'File Read Error',
        message: 'Could not read the selected file.',
        type: 'info',
      });
    }
    e.target.value = '';
  };

  const handleUseMaterialInVivaExam = (mat: CourseMaterial) => {
    setCourseCode(mat.courseCode);
    setExamTitle(mat.title);
    setMaterialName(mat.materialName);
    if (mat.fileDataBase64 && mat.mimeType) {
      setExamFileBase64(mat.fileDataBase64);
      setExamFileMimeType(mat.mimeType);
      setMaterialText(
        mat.materialText && !mat.materialText.startsWith('Course Lecture Material:')
          ? mat.materialText
          : ''
      );
    } else {
      setExamFileBase64(undefined);
      setExamFileMimeType(undefined);
      setMaterialText(mat.materialText);
    }
    setNewlyCreatedCode(null);
    setActiveTab('teacher-create');
    notifyToast({
      title: 'Material Pre-Loaded',
      message: `${mat.courseCode} · "${mat.materialName}" loaded into Create Viva Exam.`,
      type: 'success',
    });
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreating || !examTitle.trim() || (!materialText.trim() && !examFileBase64)) return;
    setIsCreating(true);
    try {
      const created = await createClassExam({
        courseCode,
        title: examTitle,
        materialName,
        materialText:
          materialText.trim() ||
          `Attached exam artifact: ${materialName}`,
        fileDataBase64: examFileBase64,
        mimeType: examFileMimeType,
        questionCount,
      });
      setNewlyCreatedCode(created.examCode);
      setSelectedExamCode(created.examCode);
    } finally {
      setIsCreating(false);
    }
  };

  const handleUploadCourseMaterialFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      notifyToast({
        title: 'File Too Large',
        message: 'Maximum lecture material size is 10 MB.',
        type: 'info',
      });
      e.target.value = '';
      return;
    }

    try {
      const parsed = await readUploadedArtifact(file);
      setMatFileName(file.name);
      if (parsed.isBinary && parsed.base64 && parsed.mimeType) {
        setMatFileBase64(parsed.base64);
        setMatMimeType(parsed.mimeType);
        if (!matTitle.trim()) {
          setMatTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
        }
      } else {
        setMatFileBase64(undefined);
        setMatMimeType(undefined);
        setMatText(parsed.text);
        if (!matTitle.trim()) {
          setMatTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
        }
      }
    } catch {
      notifyToast({
        title: 'Upload Failed',
        message: 'Could not read lecture file.',
        type: 'info',
      });
    }
    e.target.value = '';
  };

  const normMatCourse = matCourseCode.replace(/[\s-]+/g, '').toUpperCase();
  const existingDecksForCourse = courseMaterials.filter(
    (m) => m.courseCode.replace(/[\s-]+/g, '').toUpperCase() === normMatCourse
  );
  const isStandardDeckCapReached =
    activeTier === 'standard' && existingDecksForCourse.length >= 1;

  const handlePublishMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isStandardDeckCapReached) {
      notifyToast({
        title: 'Standard Tier Limit (1 Deck / Course)',
        message: `Upgrade to StudyQuest PRO (Judge Demo) to publish multiple lecture PDFs for ${matCourseCode}, or delete an existing deck first.`,
        type: 'info',
      });
      return;
    }
    if (isPublishingMat || !matTitle.trim() || (!matText.trim() && !matFileBase64)) return;
    setIsPublishingMat(true);
    try {
      await publishCourseMaterial({
        courseCode: matCourseCode,
        title: matTitle,
        description: matDescription,
        materialName: matFileName,
        materialText:
          matText.trim() ||
          `Course Lecture Material: ${matFileName}`,
        fileDataBase64: matFileBase64,
        mimeType: matMimeType,
        slideCount: matSlideCount,
      });
      setMatTitle('');
      setMatDescription('');
      setMatText('');
      setMatFileName('lecture_notes.md');
      setMatFileBase64(undefined);
      setMatMimeType(undefined);
      setMatSlideCount(12);
    } finally {
      setIsPublishingMat(false);
    }
  };

  if (activeTab === 'teacher-materials') {
    return (
      <div className="space-y-6">
        {/* Header Card */}
        <div className="bg-gradient-to-r from-slate-900/[0.03] via-[var(--sq-surface)] to-indigo-500/[0.04] dark:from-slate-800/40 dark:to-indigo-950/20 border border-[var(--sq-border)] border-l-4 border-l-indigo-600 dark:border-l-indigo-400 rounded-2xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <FolderOpen className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-bold text-[var(--sq-text)] font-display">
                  Course Materials &amp; Lecture Slides Vault
                </h2>
                {activeTier === 'pro' ? (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/45 text-amber-700 dark:text-amber-300 text-[10px] font-extrabold uppercase tracking-wider">
                    PRO · Multi-Lecture Syllabus Bank
                  </span>
                ) : (
                  <span
                    title="Standard tier caps each course at 1 active lecture deck. Upgrade to PRO for unlimited Multi-Lecture Syllabus Bank."
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--sq-subtle)] border border-[var(--sq-border-strong)] text-[var(--sq-text-muted)] text-[10px] font-bold uppercase tracking-wider cursor-help"
                  >
                    <Lock className="w-2.5 h-2.5" />
                    <span>PRO · Multi-Lecture Bank (1/Course Cap)</span>
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-[var(--sq-text-muted)] mt-1">
                Publish lecture slides, PDF decks, diagrams, and annotated code notes by course code. Students view them read-only and defend them in Oral Viva.
              </p>
            </div>
          </div>
          {isLoadingMaterials && (
            <RefreshCw className="w-4 h-4 animate-spin text-[var(--sq-accent-fg)] shrink-0" />
          )}
        </div>

        {/* Publish New Lecture Material Form */}
        <form
          onSubmit={(e) => void handlePublishMaterial(e)}
          className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 shadow-xs space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-[var(--sq-text)] font-display">
                Publish New Lecture Slides / Notes
              </h3>
              <span
                title={
                  activeTier === 'pro'
                    ? 'Multi-Lecture Syllabus Bank enabled: upload multiple PDFs per course'
                    : 'Standard tier caps each course at 1 active deck. Upgrade to StudyQuest PRO for multi-PDF syllabus banks.'
                }
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider ${
                  activeTier === 'pro'
                    ? 'bg-amber-500/15 border border-amber-500/45 text-amber-700 dark:text-amber-300'
                    : 'bg-[var(--sq-subtle)] border border-[var(--sq-border-strong)] text-[var(--sq-text-muted)] cursor-help'
                }`}
              >
                {activeTier !== 'pro' && <Lock className="w-2.5 h-2.5" />}
                <span>PRO</span>
              </span>
            </div>
            <span className="text-[11px] font-medium text-[var(--sq-text-muted)]">
              {activeTier === 'pro'
                ? `${existingDecksForCourse.length} deck(s) in ${matCourseCode} · Unlimited in PRO`
                : `${existingDecksForCourse.length}/1 active deck in ${matCourseCode} (Standard Cap)`}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1.5">
                Course Code
              </label>
              <input
                type="text"
                required
                value={matCourseCode}
                onChange={(e) => setMatCourseCode(e.target.value.toUpperCase())}
                placeholder="CS 301"
                className="w-full px-3.5 py-2.5 text-sm font-mono uppercase rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/35"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1.5">
                Lecture Deck / Notes Title
              </label>
              <input
                type="text"
                required
                value={matTitle}
                onChange={(e) => setMatTitle(e.target.value)}
                placeholder="e.g., Week 7 Lecture Slides: Red-Black Trees & Rotations"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/35"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1.5">
                Slides / Pages
              </label>
              <input
                type="number"
                min={1}
                max={300}
                value={matSlideCount}
                onChange={(e) => setMatSlideCount(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3.5 py-2.5 text-sm tabular-nums rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/35"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1.5">
              Short Summary for Students
            </label>
            <input
              type="text"
              value={matDescription}
              onChange={(e) => setMatDescription(e.target.value)}
              placeholder="Key theorems, edge cases, and lecture concepts covered in this deck..."
              className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/35"
            />
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <label className="text-xs font-semibold text-[var(--sq-text-secondary)]">
                Upload PDF / Diagram / Code or Write Markdown Lecture Notes
              </label>
              <div className="flex items-center gap-2">
                <input
                  ref={matFileInputRef}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.md,.txt,.cpp,.c,.h,.py,.js,.ts,.java"
                  onChange={(e) => void handleUploadCourseMaterialFile(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => matFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[var(--sq-canvas)] border border-[var(--sq-border-strong)] hover:border-[var(--sq-accent)] text-[var(--sq-text)] cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-[var(--sq-accent-fg)]" />
                  <span>Upload PDF / Slide Deck</span>
                </button>
              </div>
            </div>

            {matFileBase64 && (
              <div className="mb-3 p-3.5 rounded-xl bg-[var(--sq-accent-soft)] border border-[var(--sq-accent-border)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-5 h-5 text-[var(--sq-accent-fg)] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--sq-text)] truncate">
                      {matFileName}
                    </div>
                    <div className="text-[11px] text-[var(--sq-text-muted)]">
                      {matMimeType} · Attached and ready for student download &amp; Oral Viva defense
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMatFileBase64(undefined);
                    setMatMimeType(undefined);
                    setMatFileName('lecture_notes.md');
                  }}
                  className="p-1.5 rounded-lg text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] cursor-pointer"
                  aria-label="Remove attached file"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <textarea
              rows={5}
              value={matText}
              onChange={(e) => setMatText(e.target.value)}
              placeholder={
                matFileBase64
                  ? 'Optional supplementary instructor notes or lecture outline to display alongside your PDF...'
                  : 'Paste markdown lecture slides, annotated code examples, or key definitions...'
              }
              className="w-full px-3.5 py-3 text-xs font-mono leading-relaxed rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] placeholder-[var(--sq-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/35"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            {isStandardDeckCapReached && (
              <span
                title="Upgrade to StudyQuest PRO to unlock multi-PDF syllabus banks per course"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 px-3 py-1.5 rounded-lg"
              >
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>Standard tier limit reached (1 deck/{matCourseCode}). Switch to PRO for multi-PDF uploads.</span>
              </span>
            )}
            <button
              type="submit"
              disabled={isPublishingMat || !matTitle.trim() || (!matText.trim() && !matFileBase64)}
              title={
                isStandardDeckCapReached
                  ? 'Upgrade to StudyQuest PRO to upload multiple lecture PDFs per course'
                  : 'Publish lecture material to Student Course Vault'
              }
              className="min-h-[42px] px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] disabled:opacity-50 rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-2"
            >
              {isStandardDeckCapReached ? <Lock className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
              <span>{isPublishingMat ? 'Publishing...' : 'Publish to Course Vault'}</span>
            </button>
          </div>
        </form>

        {/* Published Materials Grid */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[var(--sq-text)] font-display">
              Published Lecture Decks &amp; Notes ({courseMaterials.length})
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {courseMaterials.map((mat) => {
              const fileBadge = mat.mimeType === 'application/pdf'
                ? 'PDF'
                : mat.mimeType?.startsWith('image/')
                ? 'Image'
                : /\.(cpp|c|h|py|js|ts|java)$/i.test(mat.materialName)
                ? 'Code'
                : 'Notes';
              const canDelete =
                !mat.isSample ||
                mat.teacherUid === (authUser?.uid || 'teacher-demo-uid');

              return (
                <div
                  key={mat.materialId}
                  className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-[var(--sq-accent-soft)] border border-[var(--sq-accent-border)] text-[var(--sq-accent-fg)]">
                        {mat.courseCode}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[var(--sq-subtle)] border border-[var(--sq-border)] text-[var(--sq-text-secondary)]">
                          {fileBadge}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-[var(--sq-text-muted)] tabular-nums">
                          <Layers className="w-3 h-3" />
                          {mat.slideCount}
                        </span>
                      </div>
                    </div>

                    <h4 className="text-sm sm:text-base font-bold text-[var(--sq-text)] mt-2.5 font-display line-clamp-2">
                      {mat.title}
                    </h4>

                    <p className="text-xs text-[var(--sq-text-muted)] mt-1.5 line-clamp-2 leading-relaxed">
                      {mat.description}
                    </p>

                    <div className="mt-3 text-[11px] text-[var(--sq-text-muted)] flex items-center justify-between">
                      <span className="truncate font-mono">{mat.materialName}</span>
                      <span className="shrink-0 ml-2">{mat.teacherName}</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[var(--sq-border)] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleUseMaterialInVivaExam(mat)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] text-white transition-colors cursor-pointer"
                    >
                      <span>Use in Viva Exam</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => void deleteCourseMaterial(mat.materialId)}
                        title="Delete Material"
                        className="p-2 rounded-xl border border-[var(--sq-border)] text-[var(--sq-text-muted)] hover:text-red-600 hover:border-red-300 dark:hover:border-red-800 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'teacher-create') {
    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-slate-900/[0.03] via-[var(--sq-surface)] to-indigo-500/[0.04] dark:from-slate-800/40 dark:to-indigo-950/20 border border-[var(--sq-border)] border-l-4 border-l-indigo-600 dark:border-l-indigo-400 rounded-2xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <FilePlus2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-[var(--sq-text)] font-display">
                Create Class Viva Exam
              </h2>
              <p className="text-xs sm:text-sm text-[var(--sq-text-muted)] mt-1">
                Upload a PDF lecture deck, problem sheet, diagram, or code file and generate a unique 6-character Class Viva Code grounded 100% in your artifact.
              </p>
            </div>
          </div>
        </div>

        {newlyCreatedCode && (
          <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4" />
                <span>Class Viva Exam Published!</span>
              </div>
              <div className="text-sm font-bold text-[var(--sq-text)]">
                Share Code:{' '}
                <span className="font-mono text-lg text-[var(--sq-accent-fg)]">
                  {newlyCreatedCode}
                </span>{' '}
                · {questionCount} Questions · Artifact: <span className="font-mono">{materialName}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyCode(newlyCreatedCode)}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-[var(--sq-surface)] border border-[var(--sq-border)] text-[var(--sq-text)] hover:border-[var(--sq-accent)] cursor-pointer flex items-center gap-1.5"
              >
                {copiedCode === newlyCreatedCode ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[var(--sq-accent-fg)]" />
                )}
                <span>{copiedCode === newlyCreatedCode ? 'Copied' : 'Copy Code'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('teacher-radar')}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] text-white cursor-pointer flex items-center gap-1.5"
              >
                <span>Open Class Integrity Radar</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        <form
          onSubmit={(e) => void handleCreateExam(e)}
          className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 shadow-xs space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1.5">
                Course Code
              </label>
              <input
                type="text"
                required
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value.toUpperCase())}
                placeholder="e.g., CS-301"
                className="w-full px-3.5 py-2.5 text-sm font-mono uppercase rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/35"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1.5">
                Viva Exam / Assignment Title
              </label>
              <input
                type="text"
                required
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                placeholder="e.g., Lab 8: AVL Tree Rotations & Balance Invariants"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/35"
              />
            </div>
          </div>

          {/* Question Count Selector: 3, 4, or 5 Questions */}
          <div>
            <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-2">
              Question Count (Adversarial Defense Length)
            </label>
            <div className="grid grid-cols-3 gap-2.5 max-w-md">
              {([3, 4, 5] as VivaQuestionCount[]).map((count) => {
                const isSelected = questionCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setQuestionCount(count)}
                    aria-pressed={isSelected}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--sq-accent)] text-white border-[var(--sq-accent)] shadow-xs'
                        : 'bg-[var(--sq-canvas)] text-[var(--sq-text-secondary)] border-[var(--sq-border)] hover:border-[var(--sq-accent-border)]'
                    }`}
                  >
                    {count} Questions {count === 4 ? '(Default)' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Pick from Published Course Materials */}
          {courseMaterials.length > 0 && (
            <div className="p-3.5 rounded-xl bg-[var(--sq-subtle)] border border-[var(--sq-border)] space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--sq-text-muted)]">
                Quick Attach from Course Materials Vault
              </div>
              <div className="flex flex-wrap gap-2">
                {courseMaterials.slice(0, 6).map((mat) => (
                  <button
                    key={mat.materialId}
                    type="button"
                    onClick={() => handleUseMaterialInVivaExam(mat)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--sq-surface)] border border-[var(--sq-border)] hover:border-[var(--sq-accent)] text-xs font-medium text-[var(--sq-text)] cursor-pointer transition-colors"
                  >
                    <span className="font-mono font-bold text-[var(--sq-accent-fg)]">
                      {mat.courseCode}
                    </span>
                    <span className="truncate max-w-[180px]">{mat.title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Upload File or Paste Problem Statement */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <label className="text-xs font-semibold text-[var(--sq-text-secondary)]">
                Lab Manual / PDF Slides / Reference Solution / Problem Statement
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.cpp,.c,.h,.py,.js,.ts,.java,.txt,.md"
                  onChange={(e) => void handleUploadPromptFile(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[var(--sq-canvas)] border border-[var(--sq-border-strong)] hover:border-[var(--sq-accent)] text-[var(--sq-text)] cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-[var(--sq-accent-fg)]" />
                  <span>Upload PDF / Image / Code</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!examTitle.trim()) {
                      setExamTitle('Lab 7: BST Pointers & Ancestor Invariants');
                    }
                    setExamFileBase64(undefined);
                    setExamFileMimeType(undefined);
                    setMaterialName('bst_lab7_reference.cpp');
                    setMaterialText(SAMPLE_BST_MATERIAL_TEXT);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[var(--sq-canvas)] border border-[var(--sq-border-strong)] hover:border-[var(--sq-accent)] text-[var(--sq-accent-fg)] cursor-pointer"
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  <span>Load Sample Prompt</span>
                </button>
              </div>
            </div>

            {examFileBase64 && (
              <div className="mb-3 p-3.5 rounded-xl bg-[var(--sq-accent-soft)] border border-[var(--sq-accent-border)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-5 h-5 text-[var(--sq-accent-fg)] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--sq-text)] truncate">
                      Attached Artifact: {materialName}
                    </div>
                    <div className="text-[11px] text-[var(--sq-text-muted)]">
                      {examFileMimeType} · Students joining with this code will be probed 100% on this exact file.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setExamFileBase64(undefined);
                    setExamFileMimeType(undefined);
                    setMaterialName('lab_prompt.txt');
                  }}
                  className="p-1.5 rounded-lg text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] cursor-pointer"
                  aria-label="Remove attached artifact"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <textarea
              rows={8}
              required={!examFileBase64}
              value={materialText}
              onChange={(e) => setMaterialText(e.target.value)}
              placeholder={
                examFileBase64
                  ? 'Optional instructor focus notes or specific theorems to emphasize from your attached PDF/image...'
                  : 'Paste the lab problem statement, reference implementation, or key concepts that students must orally defend...'
              }
              className="w-full px-3.5 py-3 text-xs font-mono leading-relaxed rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] placeholder-[var(--sq-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/35"
            />
            <div className="mt-1.5 text-[11px] text-[var(--sq-text-muted)] flex items-center justify-between">
              <span>
                Artifact: {materialName}
                {examFileMimeType ? ` (${examFileMimeType})` : ''}
              </span>
              <span className="tabular-nums">
                {examFileBase64
                  ? `${Math.round((examFileBase64.length * 3) / 4 / 1024)} KB attached`
                  : `${materialText.length.toLocaleString()} chars`}
              </span>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isCreating || !examTitle.trim() || (!materialText.trim() && !examFileBase64)}
              className="min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] disabled:opacity-50 rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>{isCreating ? 'Generating Code...' : 'Generate 6-Char Class Viva Code'}</span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (activeTab === 'teacher-roster') {
    return (
      <div className="space-y-6">
        {/* Header Card */}
        <div className="bg-gradient-to-r from-slate-900/[0.03] via-[var(--sq-surface)] to-indigo-500/[0.04] dark:from-slate-800/40 dark:to-indigo-950/20 border border-[var(--sq-border)] border-l-4 border-l-indigo-600 dark:border-l-indigo-400 rounded-2xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-[var(--sq-text)] font-display">
                Enrolled Student Roster
              </h2>
              <p className="text-xs sm:text-sm text-[var(--sq-text-muted)] mt-1">
                University Registrar roster backed by Firestore <span className="font-mono">enrolled_students</span>. Controls Student Portal Zero-Trust access &amp; IT Governance checks.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportComplianceCsv}
              title={
                activeTier === 'pro'
                  ? 'Download combined Enrolled Roster & Security Audit CSV'
                  : 'Upgrade to StudyQuest PRO to export combined IT Compliance CSV reports'
              }
              className={`px-3.5 py-2 text-xs font-semibold rounded-xl border cursor-pointer flex items-center gap-1.5 shrink-0 transition-colors ${
                activeTier === 'pro'
                  ? 'bg-[var(--sq-surface)] border-[var(--sq-border-strong)] hover:border-amber-500/60 text-[var(--sq-text)]'
                  : 'bg-[var(--sq-subtle)] border-[var(--sq-border)] text-[var(--sq-text-muted)]'
              }`}
            >
              {activeTier === 'pro' ? (
                <Download className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
              <span>Export Compliance CSV</span>
              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/45 text-amber-700 dark:text-amber-300 text-[9px] font-extrabold uppercase tracking-wider">
                PRO
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowCsvModal(true)}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] text-white cursor-pointer flex items-center gap-1.5 shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Registrar CSV</span>
            </button>
          </div>
        </div>

        {/* Add Single Student Form */}
        <form
          onSubmit={(e) => void handleAddSingleStudent(e)}
          className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[var(--sq-text)] font-display">
              Add Single Student
            </h3>
            <span className="text-[11px] text-[var(--sq-text-muted)]">
              Immediately enforced at Student Verification Gate
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1">
                Roll ID
              </label>
              <input
                type="text"
                required
                value={rosterRollId}
                onChange={(e) => setRosterRollId(e.target.value.toUpperCase())}
                placeholder="e.g. 250109-CS"
                className="w-full px-3 py-2 text-xs font-mono uppercase rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/35"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={rosterName}
                onChange={(e) => setRosterName(e.target.value)}
                placeholder="e.g. Omar Qureshi"
                className="w-full px-3 py-2 text-xs rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/35"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1">
                University Email
              </label>
              <input
                type="email"
                value={rosterEmail}
                onChange={(e) => setRosterEmail(e.target.value)}
                placeholder="250109@ist.edu.pk"
                className="w-full px-3 py-2 text-xs rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/35"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1">
                Enrolled Courses
              </label>
              <input
                type="text"
                value={rosterCourses}
                onChange={(e) => setRosterCourses(e.target.value)}
                placeholder="CS-301, SE-204"
                className="w-full px-3 py-2 text-xs font-mono uppercase rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/35"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1">
                Student PIN
              </label>
              <input
                type="text"
                required
                value={rosterPin}
                onChange={(e) => setRosterPin(e.target.value)}
                placeholder="1234"
                className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/35"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isAddingStudent || !rosterRollId.trim() || !rosterName.trim()}
              className="px-4 py-2 text-xs font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
            >
              {isAddingStudent ? 'Enrolling...' : 'Add Student to Roster'}
            </button>
          </div>
        </form>

        {/* Roster Table */}
        <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl shadow-xs overflow-hidden">
          <div className="p-5 border-b border-[var(--sq-border)] flex items-center justify-between">
            <h3 className="text-sm font-bold text-[var(--sq-text)] font-display">
              Active Registrar Records ({enrolledStudents.length})
            </h3>
            <span className="text-[11px] font-mono text-[var(--sq-text-muted)]">
              Collection: enrolled_students
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--sq-subtle)] text-[var(--sq-text-secondary)] border-b border-[var(--sq-border)]">
                  <th className="py-3 px-4 font-semibold">Roll ID</th>
                  <th className="py-3 px-4 font-semibold">Full Name</th>
                  <th className="py-3 px-4 font-semibold">Email</th>
                  <th className="py-3 px-4 font-semibold">Enrolled Courses</th>
                  <th className="py-3 px-4 font-semibold">
                    <span className="inline-flex items-center gap-1">
                      <span>Behavioral Risk</span>
                      <span className="px-1 rounded bg-amber-500/15 border border-amber-500/45 text-amber-700 dark:text-amber-300 text-[9px] font-extrabold uppercase">
                        PRO
                      </span>
                    </span>
                  </th>
                  <th className="py-3 px-4 font-semibold">PIN</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Access Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--sq-border)]">
                {enrolledStudents.map((st) => {
                  const studentRisk = getStudentBehavioralRisk(st);
                  return (
                  <tr key={st.rollId} className="hover:bg-[var(--sq-subtle)]/40">
                    <td className="py-3 px-4 font-mono font-bold text-[var(--sq-accent-fg)]">
                      {st.rollId}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[var(--sq-text)]">
                      {st.fullName}
                    </td>
                    <td className="py-3 px-4 text-[var(--sq-text-secondary)]">
                      {st.email}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[var(--sq-text-secondary)]">
                      {st.enrolledCourses.join(', ')}
                    </td>
                    <td className="py-3 px-4">
                      {renderBehavioralRiskBadge(studentRisk)}
                    </td>
                    <td className="py-3 px-4 font-mono text-[var(--sq-text-muted)]">
                      {st.pin}
                    </td>
                    <td className="py-3 px-4">
                      {st.status === 'Active' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-[11px] font-bold text-red-700 dark:text-red-300">
                          Suspended
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void toggleEnrolledStudentStatus(st.rollId)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                          st.status === 'Active'
                            ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 hover:bg-red-100'
                            : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100'
                        }`}
                      >
                        {st.status === 'Active' ? 'Suspend Access' : 'Restore Active'}
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Import Registrar CSV Modal */}
        {showCsvModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Import Registrar CSV"
          >
            <div className="w-full max-w-lg rounded-2xl bg-[var(--sq-surface)] border border-[var(--sq-border)] shadow-2xl overflow-hidden">
              <div className="p-5 bg-[var(--sq-subtle)] border-b border-[var(--sq-border)] flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[var(--sq-text)] font-display">
                    Import Registrar CSV
                  </h3>
                  <p className="text-xs text-[var(--sq-text-muted)] mt-0.5">
                    Format: Roll ID, Full Name, Email, Courses (semicolon-separated), PIN, Status
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCsvModal(false)}
                  aria-label="Close CSV Import Modal"
                  className="p-1.5 rounded-lg text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={(e) => void handleImportCsv(e)} className="p-5 space-y-4">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      setCsvInput(
                        '250106-CS, Sana Malik, 250106@ist.edu.pk, CS-301;SE-204, 1234, Active\n250107-SE, Usman Raza, 250107@ist.edu.pk, SE-204;CS-301, 1234, Active\n250108-CS, Hira Khan, 250108@ist.edu.pk, CS-301, 1234, Suspended'
                      )
                    }
                    className="px-3 py-1.5 text-[11px] font-semibold rounded-lg bg-[var(--sq-accent-soft)] border border-[var(--sq-accent-border)] text-[var(--sq-accent-fg)] hover:opacity-90 cursor-pointer"
                  >
                    Load Sample Registrar Batch
                  </button>
                </div>

                <textarea
                  rows={5}
                  required
                  value={csvInput}
                  onChange={(e) => setCsvInput(e.target.value)}
                  placeholder="250106-CS, Sana Malik, 250106@ist.edu.pk, CS-301;SE-204, 1234, Active"
                  className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/40"
                />

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCsvModal(false)}
                    className="px-4 py-2 text-xs font-semibold rounded-xl bg-[var(--sq-subtle)] border border-[var(--sq-border)] text-[var(--sq-text)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isImportingCsv || !csvInput.trim()}
                    className="px-4 py-2 text-xs font-semibold rounded-xl bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] text-white disabled:opacity-50 cursor-pointer"
                  >
                    {isImportingCsv ? 'Importing...' : 'Import Batch'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'teacher-scorecards') {
    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-slate-900/[0.03] via-[var(--sq-surface)] to-indigo-500/[0.04] dark:from-slate-800/40 dark:to-indigo-950/20 border border-[var(--sq-border)] border-l-4 border-l-indigo-600 dark:border-l-indigo-400 rounded-2xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-[var(--sq-text)] font-display">
                Verified Scorecards Directory
              </h2>
              <p className="text-xs sm:text-sm text-[var(--sq-text-muted)] mt-1">
                Audit student Proof-of-Knowledge certificates, inspect escalations, and verify SQ-VIVA IDs.
              </p>
            </div>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--sq-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student name, roll no., SQ-8492, or SQ-VIVA ID..."
              className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/35"
            />
          </div>

          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'escalated', label: 'Escalated' },
                { id: 'passed', label: 'Passed 70%+' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                  statusFilter === f.id
                    ? 'bg-[var(--sq-accent)] text-white border-[var(--sq-accent)]'
                    : 'bg-[var(--sq-canvas)] border-[var(--sq-border)] text-[var(--sq-text-secondary)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scorecard Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredScorecards.length === 0 ? (
            <div className="md:col-span-2 p-8 rounded-2xl bg-[var(--sq-surface)] border border-[var(--sq-border)] text-center text-xs text-[var(--sq-text-muted)]">
              No matching student scorecards found.
            </div>
          ) : (
            filteredScorecards.map((item) => (
              <div
                key={item.attemptId}
                className="p-5 rounded-2xl bg-[var(--sq-surface)] border border-[var(--sq-border)] space-y-3 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-[11px] font-mono text-[var(--sq-text-muted)]">
                      <span className="font-bold text-[var(--sq-accent-fg)]">
                        {item.examCode}
                      </span>
                      <span>·</span>
                      <span>{item.courseCode}</span>
                      <span>·</span>
                      <span>{item.rollNumber}</span>
                    </div>
                    <h3 className="text-base font-bold text-[var(--sq-text)] mt-0.5 font-display">
                      {item.studentName}
                    </h3>
                  </div>

                  <div className="text-right">
                    <div
                      className={`text-2xl font-extrabold font-display tabular-nums ${
                        item.trueComprehensionScore >= 70
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {item.trueComprehensionScore}%
                    </div>
                    <div className="text-[11px] text-[var(--sq-text-muted)]">
                      {item.verdict}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--sq-border)] text-xs">
                  {item.escalated ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-[11px] font-bold text-red-700 dark:text-red-300">
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>
                        Escalated ({item.bluffCount} Bluff{item.bluffCount === 1 ? '' : 's'})
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Mastery Verified</span>
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => handleOpenVerification(item.verificationId)}
                    className="inline-flex items-center gap-1 text-xs font-mono font-bold text-[var(--sq-accent-fg)] hover:underline cursor-pointer"
                  >
                    <span>{item.verificationId}</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // DEFAULT TAB: Class Integrity Radar ('teacher-radar')
  return (
    <div className="space-y-6">
      {/* Header & Exam Selector */}
      <div className="bg-gradient-to-r from-slate-900/[0.03] via-[var(--sq-surface)] to-indigo-500/[0.04] dark:from-slate-800/40 dark:to-indigo-950/20 border border-[var(--sq-border)] border-l-4 border-l-indigo-600 dark:border-l-indigo-400 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <Radar className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-[var(--sq-text)] font-display">
                Class Integrity Radar
              </h2>
              <p className="text-xs sm:text-sm text-[var(--sq-text-muted)] mt-1">
                Real-time Oral Defense telemetry, bluff alerts, escalation flags, and class-wide blindspots.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activeExam && (
              <button
                type="button"
                onClick={() => void handleCopyCode(activeExam.examCode)}
                className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border-strong)] hover:border-[var(--sq-accent)] text-[var(--sq-text)] cursor-pointer flex items-center gap-1.5"
              >
                {copiedCode === activeExam.examCode ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[var(--sq-accent-fg)]" />
                )}
                <span>
                  Code: <span className="font-mono font-bold">{activeExam.examCode}</span>
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setItAgentStep(0);
                setMintedToken(null);
                setShowITModal(true);
              }}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/70 text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-950/60 cursor-pointer flex items-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Inspect Student Portal (Request IT Approval)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('teacher-create')}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] text-white cursor-pointer flex items-center gap-1.5"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>New Viva Exam</span>
            </button>
          </div>
        </div>

        {/* Exam Selector Pills */}
        <div className="pt-3 border-t border-[var(--sq-border)] flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[var(--sq-text-muted)] mr-1">
            Active Exams:
          </span>
          {classExams.map((exam) => {
            const isSelected = activeExam?.examCode === exam.examCode;
            return (
              <button
                key={exam.examCode}
                type="button"
                onClick={() => setSelectedExamCode(exam.examCode)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--sq-accent)] text-white border-[var(--sq-accent)]'
                    : 'bg-[var(--sq-canvas)] border-[var(--sq-border)] text-[var(--sq-text-secondary)] hover:border-[var(--sq-accent-border)]'
                }`}
              >
                <span className="font-mono font-bold">{exam.examCode}</span> · {exam.courseCode} ({exam.questionCount}Q)
              </button>
            );
          })}
          {isLoadingClassData && (
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-[var(--sq-accent-fg)] ml-1" />
          )}
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-[var(--sq-surface)] border border-[var(--sq-border)] border-t-2 border-t-slate-500/70 shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--sq-text-muted)]">
            Student Submissions
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-display text-[var(--sq-text)] mt-1 tabular-nums">
            {radarAnalytics.total}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[var(--sq-surface)] border border-[var(--sq-border)] border-t-2 border-t-indigo-600/80 shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--sq-text-muted)]">
            Class Avg Comprehension
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-display text-indigo-700 dark:text-indigo-300 mt-1 tabular-nums">
            {radarAnalytics.avgScore}%
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[var(--sq-surface)] border border-[var(--sq-border)] border-t-2 border-t-red-600/80 shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--sq-text-muted)]">
            Escalated for TA/Faculty
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-display text-red-700 dark:text-red-400 mt-1 tabular-nums">
            {radarAnalytics.escalatedCount}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[var(--sq-surface)] border border-[var(--sq-border)] border-t-2 border-t-amber-500/80 shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--sq-text-muted)]">
            Total Bluff Alerts
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-display text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
            {radarAnalytics.totalBluffs}
          </div>
        </div>
      </div>

      {/* AI Class-Wide Blindspot Alert Card */}
      {radarAnalytics.topBlindspot && (
        <div className="p-6 rounded-2xl bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900/60 shadow-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-red-800 dark:text-red-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>AI Class-Wide Blindspot Alert · {activeExam?.courseCode}</span>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-white/80 dark:bg-black/30 text-xs font-bold text-red-800 dark:text-red-300 tabular-nums">
              {radarAnalytics.topBlindspot.count} of {radarAnalytics.total} students ({radarAnalytics.topBlindspot.pct}%) struggled
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-extrabold text-red-950 dark:text-red-100 font-display">
            #1 Concept to Re-Teach Next Lecture: {radarAnalytics.topBlindspot.concept}
          </h3>
          <p className="text-xs text-red-900 dark:text-red-200 leading-relaxed">
            Most bluff alerts and sub-70% defenses in <span className="font-mono font-semibold">{activeExam?.examCode}</span> clustered around this concept. Consider walking through a counterexample trace in the first 10 minutes of your next class.
          </p>
        </div>
      )}

      {/* Roster Table */}
      <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--sq-border)] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[var(--sq-text)] font-display">
              {activeExam ? `${activeExam.courseCode} — ${activeExam.title}` : 'Exam Roster'}
            </h3>
            <p className="text-xs text-[var(--sq-text-muted)] mt-0.5">
              Click any Verification ID to inspect the student&apos;s cryptographic scorecard certificate.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--sq-text-muted)]">
            <Users className="w-4 h-4 text-[var(--sq-accent-fg)]" />
            <span>{activeAttempts.length} Roster Entries</span>
          </div>
        </div>

        {activeAttempts.length === 0 ? (
          <div className="p-10 text-center space-y-2 text-xs text-[var(--sq-text-muted)]">
            <div className="font-bold text-sm text-[var(--sq-text)]">
              No student submissions yet for {activeExam?.examCode}
            </div>
            <p>
              Switch to Student Portal and enter code <span className="font-mono font-bold text-[var(--sq-accent-fg)]">{activeExam?.examCode}</span> inside Oral Viva to submit a live test defense.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--sq-subtle)] text-[var(--sq-text-secondary)] border-b border-[var(--sq-border)]">
                  <th className="py-3 px-4 font-bold">Student Name</th>
                  <th className="py-3 px-4 font-bold">Roll No.</th>
                  <th className="py-3 px-4 font-bold">True Comprehension %</th>
                  <th className="py-3 px-4 font-bold">Bluff Alerts</th>
                  <th className="py-3 px-4 font-bold">
                    <span className="inline-flex items-center gap-1">
                      <span>Behavioral Risk</span>
                      <span className="px-1 rounded bg-amber-500/15 border border-amber-500/45 text-amber-700 dark:text-amber-300 text-[9px] font-extrabold uppercase">
                        PRO
                      </span>
                    </span>
                  </th>
                  <th className="py-3 px-4 font-bold">Escalation Status</th>
                  <th className="py-3 px-4 font-bold">Verification ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--sq-border)]">
                {activeAttempts.map((att) => {
                  const attemptRisk = getAttemptBehavioralRisk(att);
                  return (
                  <tr
                    key={att.attemptId}
                    className="hover:bg-[var(--sq-subtle)]/50 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-bold text-[var(--sq-text)]">
                      <div>{att.studentName}</div>
                      {att.topBlindspot && att.topBlindspot !== 'None Detected' && (
                        <div className="text-[11px] font-normal text-[var(--sq-text-muted)] truncate max-w-[230px]">
                          Gap: {att.topBlindspot}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[var(--sq-text-secondary)] whitespace-nowrap">
                      {att.rollNumber || '—'}
                    </td>
                    <td className="py-3.5 px-4 font-bold tabular-nums whitespace-nowrap">
                      <span
                        className={
                          att.trueComprehensionScore >= 70
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }
                      >
                        {att.trueComprehensionScore}%
                      </span>
                    </td>
                    <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                      {att.bluffCount > 0 ? (
                        <span className="inline-flex items-center gap-1 font-bold text-red-700 dark:text-red-400">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                          <span>{att.bluffCount}</span>
                        </span>
                      ) : (
                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold">0</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {renderBehavioralRiskBadge(attemptRisk)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {att.escalated ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-[11px] font-bold text-red-700 dark:text-red-300">
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Escalated for Review</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Verified</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleOpenVerification(att.verificationId)}
                        className="inline-flex items-center gap-1 font-mono font-bold text-[var(--sq-accent-fg)] hover:underline cursor-pointer"
                      >
                        <span>{att.verificationId}</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Faculty Security Audit Log */}
      <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl shadow-xs overflow-hidden">
        <div className="p-5 border-b border-[var(--sq-border)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-500/10 border border-slate-500/20 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--sq-text)] font-display">
                Faculty Security &amp; IT Governance Audit Log
              </h3>
              <p className="text-[11px] text-[var(--sq-text-muted)]">
                Zero-Trust role gate blocks, institutional verifications, and JIT IT audit tokens.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[11px] font-mono font-semibold text-[var(--sq-text-muted)]">
              {securityAuditLog.length} event{securityAuditLog.length === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              onClick={handleExportComplianceCsv}
              title={
                activeTier === 'pro'
                  ? 'Download combined Enrolled Roster & Security Audit CSV'
                  : 'Upgrade to StudyQuest PRO to export combined IT Compliance CSV reports'
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                activeTier === 'pro'
                  ? 'bg-[var(--sq-canvas)] border-[var(--sq-border-strong)] hover:border-amber-500/60 text-[var(--sq-text)]'
                  : 'bg-[var(--sq-subtle)] border-[var(--sq-border)] text-[var(--sq-text-muted)]'
              }`}
            >
              {activeTier === 'pro' ? (
                <Download className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
              <span>Export Compliance CSV</span>
              <span className="px-1 rounded bg-amber-500/15 border border-amber-500/45 text-amber-700 dark:text-amber-300 text-[9px] font-extrabold uppercase">
                PRO
              </span>
            </button>
          </div>
        </div>

        {securityAuditLog.length === 0 ? (
          <div className="p-6 text-center text-xs text-[var(--sq-text-muted)]">
            No security or IT audit events logged yet in this session.
          </div>
        ) : (
          <div className="divide-y divide-[var(--sq-border)] max-h-72 overflow-y-auto">
            {securityAuditLog.map((ev) => (
              <div key={ev.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-start gap-2.5 min-w-0">
                  {ev.severity === 'critical' ? (
                    <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  ) : ev.severity === 'warning' ? (
                    <Eye className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-mono text-[11px] font-bold ${
                          ev.severity === 'critical'
                            ? 'text-red-700 dark:text-red-300'
                            : ev.severity === 'warning'
                            ? 'text-indigo-700 dark:text-indigo-300'
                            : 'text-[var(--sq-text)]'
                        }`}
                      >
                        {ev.type}
                      </span>
                      {ev.token && (
                        <span className="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 font-mono text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                          {ev.token}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--sq-text-secondary)] mt-0.5">
                      <span className="font-semibold">{ev.actorName}</span> — {ev.detail}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-[var(--sq-text-muted)] shrink-0">
                  {new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Autonomous IT Compliance Agent Modal */}
      {showITModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Autonomous IT Compliance Agent"
        >
          <div className="w-full max-w-lg rounded-2xl bg-[var(--sq-surface)] border border-[var(--sq-border)] shadow-2xl overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-slate-900/[0.04] via-[var(--sq-subtle)] to-indigo-500/[0.06] border-b border-[var(--sq-border)] flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[var(--sq-text)] font-display">
                    Autonomous IT Compliance Agent
                  </h3>
                  <p className="text-xs text-[var(--sq-text-muted)] mt-0.5">
                    Least-privilege JIT approval required before inspecting a student&apos;s portal.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isRunningITAgent && setShowITModal(false)}
                disabled={isRunningITAgent}
                aria-label="Close IT Compliance Modal"
                className="p-1.5 rounded-lg text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] hover:bg-[var(--sq-elevated)] cursor-pointer disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleRunITComplianceAgent(e)} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1">
                    Audit Reason (Required)
                  </label>
                  <input
                    type="text"
                    required
                    disabled={isRunningITAgent}
                    value={itReason}
                    onChange={(e) => setItReason(e.target.value)}
                    placeholder="e.g., Audit Flagged Viva"
                    className="w-full px-3 py-2 text-sm rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1">
                    Target Enrolled Student
                  </label>
                  <select
                    disabled={isRunningITAgent}
                    value={itTargetRollId}
                    onChange={(e) => {
                      setItTargetRollId(e.target.value);
                      setItAgentError(null);
                    }}
                    className="w-full px-3 py-2 text-sm rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/40"
                  >
                    {enrolledStudents.map((st) => (
                      <option key={st.rollId} value={st.rollId}>
                        {st.fullName} ({st.rollId}) · {st.enrolledCourses.join('/')} [{st.status}]
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {itAgentError && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-900/70 text-xs font-medium text-red-800 dark:text-red-200">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{itAgentError}</span>
                </div>
              )}

              {/* 3-Step Autonomous IT Compliance Agent Trace */}
              <div className="p-3.5 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--sq-text-muted)]">
                  3-Step IT Compliance Trace
                </div>
                {[
                  {
                    step: 1 as const,
                    title: '1. Faculty & Course Enrollment Verification',
                    desc: `Verifying ${roleDetails.facultyTitle} credentials for ${roleDetails.primaryCourseCode}`,
                  },
                  {
                    step: 2 as const,
                    title: '2. Least-Privilege Privacy Scrubber',
                    desc: 'Masking personal private study notes & non-academic records',
                  },
                  {
                    step: 3 as const,
                    title: '3. Minting 15-Min JIT IT Token',
                    desc: mintedToken
                      ? `Token ${mintedToken} authorized (Read-Only, 15:00 TTL)`
                      : 'Generating time-boxed Read-Only JIT token',
                  },
                ].map((s) => {
                  const isDone = itAgentStep > s.step || (itAgentStep === 3 && s.step === 3 && !isRunningITAgent);
                  const isActive = isRunningITAgent && itAgentStep === s.step;
                  const targetStudentForStep1 =
                    s.step === 1
                      ? enrolledStudents.find(
                          (st) => st.rollId.toUpperCase() === itTargetRollId.toUpperCase()
                        )
                      : undefined;
                  const targetRiskForStep1 = targetStudentForStep1
                    ? getStudentBehavioralRisk(targetStudentForStep1)
                    : null;
                  return (
                    <div key={s.step} className="flex items-start gap-2.5 text-xs">
                      <div className="mt-0.5 shrink-0">
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        ) : isActive ? (
                          <Loader2 className="w-4 h-4 animate-spin text-indigo-600 dark:text-indigo-400" />
                        ) : (
                          <div className="w-4 h-4 rounded-full border border-[var(--sq-border-strong)]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--sq-text)]">{s.title}</span>
                          {s.step === 1 && targetRiskForStep1 && renderBehavioralRiskBadge(targetRiskForStep1)}
                        </div>
                        <div className="text-[11px] text-[var(--sq-text-muted)]">{s.desc}</div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="submit"
                disabled={isRunningITAgent || !itReason.trim()}
                className="w-full min-h-[42px] flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
              >
                {isRunningITAgent ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Running IT Compliance Agent...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Request IT Approval &amp; Launch Read-Only Audit</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
