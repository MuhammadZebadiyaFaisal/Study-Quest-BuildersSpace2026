import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { SubscriptionTier, VivaMaterial, VivaTurn, VivaScorecard } from '../types';
import { computeSemanticGroundingScore } from '../utils/mlEngines';
import {
  generateFailsafeClarification,
  generateFailsafeEvaluate,
  generateFailsafeScorecard,
  generateFailsafeStart,
} from '../utils/vivaFailsafe';
import {
  buildWhatsAppDigestUrl,
  compressImageToJpegDataUrl,
} from '../utils/pakistaniContext';
import { calculateLevelInfo } from '../utils/gamification';
import {
  clearWorkspaceAccessToken,
  getWorkspaceAccessToken,
  requestWorkspaceAccessToken,
} from '../firebase';
import {
  buildFallbackCalendarAssets,
  buildPlainTextScorecardDocument,
  downloadIcsFile,
  exportScorecardToGoogleDocs,
  scheduleRevisionInGoogleCalendar,
} from '../utils/workspaceApi';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Upload,
  FileCode2,
  FileText,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Sparkles,
  Check,
  Copy,
  Send,
  RotateCcw,
  Loader2,
  Award,
  BookOpen,
  CheckCircle2,
  X,
  Globe,
  ExternalLink,
  Search,
  Shield,
  Share2,
  CalendarPlus,
  Printer,
  Download,
  Languages,
  MessageCircle,
  WifiOff,
  ChevronDown,
  ChevronUp,
  Cpu,
  KeyRound,
  ArrowRight,
  UserCheck,
  Lock,
} from 'lucide-react';

const SAMPLE_CS301_CODE = `#include <iostream>
#include <climits>
using namespace std;

struct Node {
    int key;
    Node* left;
    Node* right;
    Node(int val) : key(val), left(nullptr), right(nullptr) {}
};

Node* insertNode(Node* root, int key) {
    if (root == nullptr) return new Node(key);
    if (key < root->key) {
        root->left = insertNode(root->left, key);
    } else if (key > root->key) {
        root->right = insertNode(root->right, key);
    }
    return root; // ignore duplicate keys
}

Node* findMin(Node* node) {
    while (node && node->left != nullptr) {
        node = node->left;
    }
    return node;
}

Node* deleteNode(Node* root, int key) {
    if (root == nullptr) return nullptr;
    if (key < root->key) {
        root->left = deleteNode(root->left, key);
    } else if (key > root->key) {
        root->right = deleteNode(root->right, key);
    } else {
        if (root->left == nullptr) {
            Node* temp = root->right;
            delete root;
            return temp;
        } else if (root->right == nullptr) {
            Node* temp = root->left;
            delete root;
            return temp;
        }
        Node* succ = findMin(root->right);
        root->key = succ->key;
        root->right = deleteNode(root->right, succ->key);
    }
    return root;
}

bool isValidBST(Node* root, long minVal = LONG_MIN, long maxVal = LONG_MAX) {
    if (root == nullptr) return true;
    if (root->key <= minVal || root->key >= maxVal) return false;
    return isValidBST(root->left, minVal, root->key) &&
           isValidBST(root->right, root->key, maxVal);
}`;

type VivaStage = 'setup' | 'live' | 'scorecard';

function formatRecordingTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function splitTextIntoSpeechChunks(rawText: string): string[] {
  const cleanText = rawText.replace(/`+/g, '').replace(/\s+/g, ' ').trim();
  if (!cleanText) return [];

  const sentenceMatches = cleanText.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) || [cleanText];
  const chunks: string[] = [];

  for (const rawSentence of sentenceMatches) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;
    if (sentence.length <= 175) {
      chunks.push(sentence);
    } else {
      // Split long sentences on clause punctuation to avoid Chrome SpeechSynthesis cutoff
      const subParts = sentence.split(/(?<=[,;:])\s+/);
      let buffer = '';
      for (const part of subParts) {
        if (!buffer) {
          buffer = part;
        } else if (`${buffer} ${part}`.length <= 175) {
          buffer = `${buffer} ${part}`;
        } else {
          chunks.push(buffer.trim());
          buffer = part;
        }
      }
      if (buffer.trim()) {
        chunks.push(buffer.trim());
      }
    }
  }

  return chunks;
}

interface OralVivaViewProps {
  subscriptionTier?: SubscriptionTier;
}

export const OralVivaView: React.FC<OralVivaViewProps> = ({ subscriptionTier: propTier }) => {
  const {
    courses,
    selectedCourseForViva,
    setSelectedCourseForViva,
    awardVivaMasteryReward,
    recordCompletedVivaScorecard,
    authUser,
    signInWithGoogle,
    notifyToast,
    setActiveTab,
    isDataSaverMode,
    toggleDataSaverMode,
    profile,
    sessions,
    todayLoggedMinutes,
    oralVivaSession,
    setOralVivaSession,
    lookupClassExam,
    submitClassExamAttempt,
    subscriptionTier: contextTier,
  } = useApp();

  const activeTier = propTier ?? contextTier;

  const {
    selectedCourseId,
    stage,
    materialName,
    textContent,
    attachedFile,
    materialSummary,
    keyAnchors,
    questionCount,
    joinedExamCode,
    joinedExamTitle,
    joinedExamCourseCode,
    joinedExamTeacherName,
    currentQuestionNumber,
    currentQuestion,
    transcript,
    answerInput,
    scorecard,
    rewardClaimed,
    demoFailsafeMode,
    failsafeActiveNotice,
    clarificationsByQuestion,
  } = oralVivaSession;

  const updateVivaField = <K extends keyof typeof oralVivaSession>(
    key: K,
    valueOrUpdater:
      | (typeof oralVivaSession)[K]
      | ((prev: (typeof oralVivaSession)[K]) => (typeof oralVivaSession)[K])
  ) => {
    setOralVivaSession((prev) => ({
      ...prev,
      [key]:
        typeof valueOrUpdater === 'function'
          ? (valueOrUpdater as (p: (typeof oralVivaSession)[K]) => (typeof oralVivaSession)[K])(prev[key])
          : valueOrUpdater,
    }));
  };

  const setSelectedCourseId = (v: string) => updateVivaField('selectedCourseId', v);
  const setStage = (v: VivaStage) => updateVivaField('stage', v);
  const setMaterialName = (v: string) => updateVivaField('materialName', v);
  const setTextContent = (v: string) => updateVivaField('textContent', v);
  const setAttachedFile = (v: typeof oralVivaSession.attachedFile) => updateVivaField('attachedFile', v);
  const setMaterialSummary = (v: string) => updateVivaField('materialSummary', v);
  const setKeyAnchors = (v: string[]) => updateVivaField('keyAnchors', v);

  // Student Live Viva Integrity Shield state
  const [focusIntegrityWarnings, setFocusIntegrityWarnings] = useState(0);
  const [pasteBlockedNotice, setPasteBlockedNotice] = useState(false);
  const [submittedVivaCodes, setSubmittedVivaCodes] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('studyquest_submitted_viva_codes_v1');
      const parsed = raw ? (JSON.parse(raw) as string[]) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const lastFocusWarningAtRef = useRef<number>(0);

  useEffect(() => {
    if (stage !== 'live' || !joinedExamCode) return;
    const recordFocusWarning = () => {
      const now = Date.now();
      if (now - lastFocusWarningAtRef.current < 1500) return;
      lastFocusWarningAtRef.current = now;
      setFocusIntegrityWarnings((prev) => prev + 1);
      notifyToast({
        title: 'Focus Integrity Warning',
        message: 'Tab switch or window blur detected during graded Class Viva.',
        type: 'info',
      });
    };
    const onVisibilityChange = () => {
      if (document.hidden) recordFocusWarning();
    };
    const onWindowBlur = () => {
      recordFocusWarning();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [joinedExamCode, notifyToast, stage]);
  const setCurrentQuestionNumber = (v: number) => updateVivaField('currentQuestionNumber', v);
  const setCurrentQuestion = (v: string) => updateVivaField('currentQuestion', v);
  const setTranscript = (v: VivaTurn[]) => updateVivaField('transcript', v);
  const setAnswerInput = (v: string) => updateVivaField('answerInput', v);
  const setScorecard = (v: VivaScorecard | null) => updateVivaField('scorecard', v);
  const setRewardClaimed = (v: boolean) => updateVivaField('rewardClaimed', v);
  const setDemoFailsafeMode = (v: boolean | ((prev: boolean) => boolean)) =>
    updateVivaField('demoFailsafeMode', v);
  const setFailsafeActiveNotice = (v: boolean) => updateVivaField('failsafeActiveNotice', v);
  const setClarificationsByQuestion = (
    v:
      | Record<string, { romanUrdu: string; urduScript: string }>
      | ((
          prev: Record<string, { romanUrdu: string; urduScript: string }>
        ) => Record<string, { romanUrdu: string; urduScript: string }>)
  ) => updateVivaField('clarificationsByQuestion', v);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadingLabel, setLoadingLabel] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Voice & Speech state
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [micBlockedTip, setMicBlockedTip] = useState<string | null>(null);

  // Local UI helper state
  const [copiedReport, setCopiedReport] = useState<boolean>(false);
  const [expandedTurnNumbers, setExpandedTurnNumbers] = useState<number[]>([]);
  const [isAgentTraceExpanded, setIsAgentTraceExpanded] = useState<boolean>(true);
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [isJoiningClassExam, setIsJoiningClassExam] = useState<boolean>(false);
  const [joinCodeError, setJoinCodeError] = useState<string | null>(null);
  const [syncedAttemptCode, setSyncedAttemptCode] = useState<string | null>(null);

  // Google Workspace integration state (Calendar & Docs + fallback)
  const [isSchedulingCalendar, setIsSchedulingCalendar] = useState<boolean>(false);
  const [calendarResult, setCalendarResult] = useState<{
    mode: 'google' | 'fallback';
    htmlLink: string;
    summary: string;
  } | null>(null);
  const [isExportingDoc, setIsExportingDoc] = useState<boolean>(false);
  const [docsResult, setDocsResult] = useState<{
    mode: 'google' | 'fallback';
    docUrl?: string;
    title: string;
  } | null>(null);
  const [showPrintableFallback, setShowPrintableFallback] = useState<boolean>(false);
  const [copiedFallbackDoc, setCopiedFallbackDoc] = useState<boolean>(false);

  // Bilingual Question Clarifier UI toggle state
  const [isClarifierOpen, setIsClarifierOpen] = useState<boolean>(false);
  const [isClarifying, setIsClarifying] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const speechSessionIdRef = useRef<number>(0);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const isSubmittingRef = useRef<boolean>(false);

  // Sync pre-selected course from "Defend (Viva)" buttons only while in setup stage
  useEffect(() => {
    if (selectedCourseForViva && stage === 'setup') {
      setSelectedCourseId(selectedCourseForViva.id);
    }
  }, [selectedCourseForViva, stage]);

  // Preload English TTS voices and clean up audio/mic on unmount
  useEffect(() => {
    const loadVoices = () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const available = window.speechSynthesis.getVoices();
        if (available.length > 0) {
          voicesRef.current = available;
        }
      }
    };

    loadVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    }

    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
      }
      stopSpeaking();
      stopRecording(true);
    };
  }, []);

  const activeCourse = courses.find((c) => c.id === selectedCourseId) || courses[0];

  const pickPreferredEnglishVoice = (): SpeechSynthesisVoice | null => {
    let voices = voicesRef.current;
    if (voices.length === 0 && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) voicesRef.current = voices;
    }
    return (
      voices.find((v) => /^en[-_]/i.test(v.lang) && v.localService) ||
      voices.find((v) => /^en[-_]/i.test(v.lang)) ||
      voices[0] ||
      null
    );
  };

  const stopSpeaking = () => {
    speechSessionIdRef.current += 1;
    activeUtteranceRef.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  const speakQuestion = (text: string, force = false) => {
    if ((isMuted && !force) || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    const chunks = splitTextIntoSpeechChunks(text);
    if (chunks.length === 0) return;

    try {
      speechSessionIdRef.current += 1;
      const activeSessionId = speechSessionIdRef.current;
      window.speechSynthesis.cancel();
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      const preferredVoice = pickPreferredEnglishVoice();

      const speakChunkAt = (chunkIdx: number) => {
        if (speechSessionIdRef.current !== activeSessionId) return;
        if (chunkIdx >= chunks.length) {
          activeUtteranceRef.current = null;
          setIsSpeaking(false);
          return;
        }

        const utterance = new SpeechSynthesisUtterance(chunks[chunkIdx]);
        activeUtteranceRef.current = utterance;
        if (preferredVoice) {
          utterance.voice = preferredVoice;
          utterance.lang = preferredVoice.lang || 'en-US';
        } else {
          utterance.lang = 'en-US';
        }
        utterance.rate = 1.0;
        utterance.pitch = 1.0;

        utterance.onstart = () => {
          if (speechSessionIdRef.current === activeSessionId) {
            setIsSpeaking(true);
          }
        };
        utterance.onend = () => {
          if (speechSessionIdRef.current === activeSessionId) {
            speakChunkAt(chunkIdx + 1);
          }
        };
        utterance.onerror = () => {
          if (speechSessionIdRef.current === activeSessionId) {
            activeUtteranceRef.current = null;
            setIsSpeaking(false);
          }
        };

        setIsSpeaking(true);
        window.speechSynthesis.speak(utterance);
      };

      speakChunkAt(0);
    } catch {
      activeUtteranceRef.current = null;
      setIsSpeaking(false);
    }
  };

  // Auto-mute TTS when 3G / Data-Saver Mode turns on
  useEffect(() => {
    if (isDataSaverMode) {
      setIsMuted(true);
      stopSpeaking();
    }
  }, [isDataSaverMode]);

  // Automatically read new question aloud when entering live stage or advancing question
  useEffect(() => {
    if (stage === 'live' && currentQuestion && !isMuted && !isDataSaverMode) {
      speakQuestion(currentQuestion);
    }
  }, [stage, currentQuestion, isDataSaverMode]);

  // Collapse bilingual clarifier when advancing to a new question
  useEffect(() => {
    setIsClarifierOpen(false);
  }, [currentQuestion]);

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (nextMuted) {
      stopSpeaking();
    } else if (stage === 'live' && currentQuestion && !isDataSaverMode) {
      speakQuestion(currentQuestion, true);
    }
  };

  const handleToggleClarifier = async () => {
    if (!currentQuestion) return;
    if (isClarifierOpen) {
      setIsClarifierOpen(false);
      return;
    }

    setIsClarifierOpen(true);
    if (clarificationsByQuestion[currentQuestion] || isClarifying) {
      return;
    }

    const courseCode = activeCourse?.code || 'COURSE';
    const courseName = activeCourse?.name || 'Academic Study';

    if (demoFailsafeMode) {
      const localClarification = generateFailsafeClarification({
        question: currentQuestion,
        courseName,
      });
      setClarificationsByQuestion((prev) => ({
        ...prev,
        [currentQuestion]: localClarification,
      }));
      return;
    }

    setIsClarifying(true);
    try {
      const res = await fetch('/api/viva/clarify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseCode,
          courseName,
          question: currentQuestion,
          demoFailsafe: demoFailsafeMode,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.romanUrdu) {
        throw new Error('Clarifier unavailable');
      }
      setClarificationsByQuestion((prev) => ({
        ...prev,
        [currentQuestion]: {
          romanUrdu: String(json.romanUrdu),
          urduScript: String(json.urduScript || ''),
        },
      }));
    } catch {
      const fallback = generateFailsafeClarification({
        question: currentQuestion,
        courseName,
      });
      setClarificationsByQuestion((prev) => ({
        ...prev,
        [currentQuestion]: fallback,
      }));
    } finally {
      setIsClarifying(false);
    }
  };

  const cleanupMediaResources = () => {
    if (recordingTimerRef.current !== null) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  };

  const stopRecording = (discard = false) => {
    if (recordingTimerRef.current !== null) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      if (discard) {
        recorder.onstop = null;
        recorder.ondataavailable = null;
      }
      try {
        recorder.stop();
      } catch {
        // ignore
      }
    }
    if (discard) {
      cleanupMediaResources();
      audioChunksRef.current = [];
      setIsRecording(false);
      setRecordingSeconds(0);
    }
  };

  const submitRecordedAudio = async (audioDataBase64: string, audioMimeType: string) => {
    if (isSubmittingRef.current || isLoading) return;

    isSubmittingRef.current = true;
    setErrorMsg(null);
    setMicBlockedTip(null);
    setIsLoading(true);
    setLoadingLabel('Transcribing & evaluating spoken answer...');

    const totalQuestions = questionCount || 4;
    const payload = await getPreparedMaterialPayload();
    const courseCode = joinedExamCourseCode || activeCourse?.code || 'COURSE';
    const courseName = joinedExamTitle || activeCourse?.name || 'Academic Study';

    try {
      const res = await fetch('/api/viva/evaluate-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseCode,
          courseName,
          questionCount: totalQuestions,
          demoFailsafe: demoFailsafeMode,
          material: {
            materialName: payload.materialName,
            materialType: payload.materialType,
            textContent: payload.textContent,
            fileDataBase64: payload.fileDataBase64,
            mimeType: payload.mimeType,
          },
          transcript: buildCompactTranscriptPayload(transcript),
          currentQuestionNumber,
          currentQuestion,
          audioDataBase64,
          audioMimeType,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to transcribe recorded audio.');
      }

      if (data.emptyTranscript || !data.transcription?.trim()) {
        setMicBlockedTip('No speech detected in the recording—please try again or type below.');
        return;
      }

      const transcribedAnswer = String(data.transcription).trim();
      setAnswerInput(transcribedAnswer);

      const newTurn: VivaTurn = {
        questionNumber: currentQuestionNumber,
        question: currentQuestion,
        answer: transcribedAnswer,
        bluffDetected: Boolean(data.bluffDetected),
        bluffReason: data.bluffReason || '',
        depthScore: data.depthScore ?? 50,
      };

      const updatedTranscript = [
        ...transcript.filter((t) => t.questionNumber !== currentQuestionNumber),
        newTurn,
      ].sort((a, b) => a.questionNumber - b.questionNumber);
      setTranscript(updatedTranscript);
      setAnswerInput('');

      // Stay on live stage on final question so user sees examiner critique first,
      // then clicks "View Forensic Scorecard →"
      if (!(data.isComplete || currentQuestionNumber >= totalQuestions)) {
        setCurrentQuestionNumber(data.nextQuestionNumber || currentQuestionNumber + 1);
        setCurrentQuestion(data.nextQuestion);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Audio transcription unavailable — please type your answer below.'
      );
    } finally {
      isSubmittingRef.current = false;
      setIsLoading(false);
      setLoadingLabel('');
    }
  };

  const handleToggleRecording = async () => {
    if (isLoading || isSubmittingRef.current) return;

    if (isRecording) {
      stopRecording(false);
      return;
    }

    setMicBlockedTip(null);
    setErrorMsg(null);
    stopSpeaking();

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMicBlockedTip('Mic blocked in preview frame—open in full tab or type below');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const candidateTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const supportedMime =
        typeof MediaRecorder.isTypeSupported === 'function'
          ? candidateTypes.find((type) => MediaRecorder.isTypeSupported(type)) || ''
          : '';

      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        cleanupMediaResources();
        setIsRecording(false);
        setRecordingSeconds(0);
        setMicBlockedTip('Mic blocked in preview frame—open in full tab or type below');
      };

      recorder.onstop = () => {
        const mimeType = recorder.mimeType || supportedMime || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        audioChunksRef.current = [];
        cleanupMediaResources();
        setIsRecording(false);
        setRecordingSeconds(0);

        if (audioBlob.size < 256) {
          setMicBlockedTip('Recording too short—speak clearly and try again, or type below.');
          return;
        }

        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (dataUrl) {
            void submitRecordedAudio(dataUrl, mimeType);
          }
        };
        reader.readAsDataURL(audioBlob);
      };

      mediaRecorderRef.current = recorder;
      setRecordingSeconds(0);
      setIsRecording(true);
      recorder.start(250);

      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch {
      cleanupMediaResources();
      setIsRecording(false);
      setRecordingSeconds(0);
      setMicBlockedTip('Mic blocked in preview frame—open in full tab or type below');
    }
  };

  const handleLoadSampleCode = () => {
    setAttachedFile(null);
    setMaterialName('bst_implementation.cpp');
    setTextContent(SAMPLE_CS301_CODE);
    setErrorMsg(null);

    const cs301 = courses.find((c) => c.code.toUpperCase().includes('CS 301'));
    if (cs301) {
      setSelectedCourseId(cs301.id);
      setSelectedCourseForViva(cs301);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);

    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('File size must be 10MB or smaller.');
      return;
    }

    const lowerName = file.name.toLowerCase();
    const isTextLike =
      file.type.startsWith('text/') ||
      /\.(cpp|cc|cxx|c|h|hpp|py|js|jsx|ts|tsx|java|txt|md|json)$/i.test(lowerName);

    if (isTextLike) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const content = (ev.target?.result as string) || '';
        setAttachedFile(null);
        setMaterialName(file.name);
        setTextContent(content);
      };
      reader.readAsText(file);
    } else if (
      file.type === 'application/pdf' ||
      file.type.startsWith('image/')
    ) {
      const reader = new FileReader();
      reader.onload = async (ev) => {
        const rawDataUrl = (ev.target?.result as string) || '';
        const isImageFile = file.type.startsWith('image/');
        if (isImageFile && isDataSaverMode) {
          const compressed = await compressImageToJpegDataUrl(rawDataUrl, 800, 0.6);
          setAttachedFile({
            name: file.name,
            mimeType: compressed.mimeType,
            base64: compressed.dataUrl,
            previewUrl: compressed.dataUrl,
          });
        } else {
          setAttachedFile({
            name: file.name,
            mimeType: file.type,
            base64: rawDataUrl,
            previewUrl: isImageFile ? rawDataUrl : undefined,
          });
        }
        setMaterialName(file.name);
      };
      reader.readAsDataURL(file);
    } else {
      setErrorMsg('Unsupported file format. Upload a PDF, image (PNG/JPG/WEBP), or code/text file.');
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const getMaterialPayload = (): VivaMaterial => {
    if (attachedFile) {
      return {
        materialName: attachedFile.name,
        materialType: 'file',
        textContent: textContent.trim() || undefined,
        fileDataBase64: attachedFile.base64,
        mimeType: attachedFile.mimeType,
        previewUrl: attachedFile.previewUrl,
      };
    }
    return {
      materialName: materialName || 'study_material.txt',
      materialType: 'text',
      textContent,
    };
  };

  const getPreparedMaterialPayload = async (): Promise<VivaMaterial> => {
    const basePayload = getMaterialPayload();
    if (
      isDataSaverMode &&
      basePayload.materialType === 'file' &&
      basePayload.fileDataBase64 &&
      basePayload.mimeType?.startsWith('image/')
    ) {
      const compressed = await compressImageToJpegDataUrl(basePayload.fileDataBase64, 800, 0.6);
      return {
        ...basePayload,
        fileDataBase64: compressed.dataUrl,
        mimeType: compressed.mimeType,
        previewUrl: compressed.dataUrl,
      };
    }
    return basePayload;
  };

  const buildCompactTranscriptPayload = (items: VivaTurn[]) =>
    items.slice(-5).map((t) => ({
      questionNumber: t.questionNumber,
      question: t.question.slice(0, 200),
      answer: t.answer.slice(0, 260),
      bluffDetected: t.bluffDetected,
      bluffReason: (t.bluffReason || '').slice(0, 140),
      depthScore: t.depthScore,
    }));

  const handleJoinClassExam = async (codeOverride?: string) => {
    const rawCode = codeOverride ?? joinCodeInput;
    if (!rawCode.trim() || isJoiningClassExam) return;
    setJoinCodeError(null);
    setIsJoiningClassExam(true);
    try {
      const exam = await lookupClassExam(rawCode);
      if (!exam) {
        setJoinCodeError(
          'Class Viva Code not found. Check the 6-character code (e.g., SQ-8492) and try again.'
        );
        return;
      }

      if (submittedVivaCodes.includes(exam.examCode)) {
        setJoinCodeError(
          `Attempt Locked: You have already submitted a graded attempt for Class Viva ${exam.examCode}.`
        );
        return;
      }

      setFocusIntegrityWarnings(0);
      setPasteBlockedNotice(false);

      const matchingCourse = courses.find(
        (c) => c.code.trim().toUpperCase() === exam.courseCode.trim().toUpperCase()
      );

      const hasBinaryArtifact = Boolean(exam.fileDataBase64 && exam.mimeType);
      const isImageArtifact = Boolean(hasBinaryArtifact && exam.mimeType?.startsWith('image/'));
      const previewDataUrl =
        hasBinaryArtifact && exam.fileDataBase64
          ? exam.fileDataBase64.startsWith('data:')
            ? exam.fileDataBase64
            : `data:${exam.mimeType};base64,${exam.fileDataBase64}`
          : '';

      setOralVivaSession((prev) => ({
        ...prev,
        selectedCourseId: matchingCourse?.id || prev.selectedCourseId,
        joinedExamCode: exam.examCode,
        joinedExamTitle: exam.title,
        joinedExamCourseCode: exam.courseCode,
        joinedExamTeacherName: exam.teacherName,
        questionCount: exam.questionCount,
        materialName: exam.materialName,
        textContent: hasBinaryArtifact
          ? exam.materialText && !exam.materialText.startsWith('Attached exam artifact:')
            ? exam.materialText
            : ''
          : exam.materialText,
        attachedFile:
          hasBinaryArtifact && exam.mimeType
            ? {
                name: exam.materialName,
                mimeType: exam.mimeType,
                base64: exam.fileDataBase64!,
                previewUrl: isImageArtifact ? previewDataUrl : undefined,
              }
            : null,
      }));
      setJoinCodeInput(exam.examCode);
      notifyToast({
        title: `Joined Class Viva ${exam.examCode}`,
        message: `${exam.courseCode} · ${exam.questionCount} questions by ${exam.teacherName}.`,
        type: 'success',
      });
    } finally {
      setIsJoiningClassExam(false);
    }
  };

  const handleLeaveClassExam = () => {
    setOralVivaSession((prev) => ({
      ...prev,
      joinedExamCode: null,
      joinedExamTitle: '',
      joinedExamCourseCode: '',
      joinedExamTeacherName: '',
      questionCount: 4,
    }));
    setJoinCodeInput('');
    setJoinCodeError(null);
  };

  const handleStartViva = async () => {
    if (isSubmittingRef.current || isLoading) return;
    if (!attachedFile && !textContent.trim()) {
      setErrorMsg('Please upload a file, paste your notes/code, or load the CS 301 sample first.');
      return;
    }

    const totalQuestions = questionCount || 4;
    isSubmittingRef.current = true;
    setErrorMsg(null);
    setSyncedAttemptCode(null);
    setExpandedTurnNumbers([]);
    setIsLoading(true);
    setLoadingLabel('Examiner inspecting material & preparing Question 1...');

    const payload = await getPreparedMaterialPayload();
    const courseCode = joinedExamCourseCode || activeCourse?.code || 'COURSE';
    const courseName = joinedExamTitle || activeCourse?.name || 'Academic Study';

    try {
      let data: {
        materialSummary: string;
        keyAnchors: string[];
        questionNumber: number;
        question: string;
        usedFailsafe?: boolean;
      };

      if (demoFailsafeMode) {
        data = generateFailsafeStart({ courseCode, courseName, material: payload });
      } else {
        try {
          const res = await fetch('/api/viva/start', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              courseCode,
              courseName,
              questionCount: totalQuestions,
              demoFailsafe: demoFailsafeMode,
              material: {
                materialName: payload.materialName,
                materialType: payload.materialType,
                textContent: payload.textContent,
                fileDataBase64: payload.fileDataBase64,
                mimeType: payload.mimeType,
              },
            }),
          });

          const json = await res.json();
          if (!res.ok) {
            throw new Error(json.error || 'Live service unavailable');
          }
          data = json;
        } catch {
          // Seamless browser-level Judge-Proof failsafe if venue network drops
          data = generateFailsafeStart({ courseCode, courseName, material: payload });
        }
      }

      setFailsafeActiveNotice(Boolean(data.usedFailsafe));
      setMaterialSummary(data.materialSummary || '');
      setKeyAnchors(data.keyAnchors || []);
      setCurrentQuestionNumber(1);
      setCurrentQuestion(data.question);
      setTranscript([]);
      setScorecard(null);
      setRewardClaimed(false);
      setAnswerInput('');
      setStage('live');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start Oral Viva.');
    } finally {
      isSubmittingRef.current = false;
      setIsLoading(false);
      setLoadingLabel('');
    }
  };

  const handleSubmitAnswer = async () => {
    if (!answerInput.trim() || isLoading || isSubmittingRef.current) return;

    const totalQuestions = questionCount || 4;
    isSubmittingRef.current = true;
    stopRecording(true);
    stopSpeaking();
    setErrorMsg(null);
    setIsLoading(true);
    setLoadingLabel('Examiner analyzing response...');

    const submittedAnswer = answerInput.trim();
    const payload = await getPreparedMaterialPayload();
    const courseCode = joinedExamCourseCode || activeCourse?.code || 'COURSE';
    const courseName = joinedExamTitle || activeCourse?.name || 'Academic Study';

    try {
      let data: {
        bluffDetected: boolean;
        bluffReason: string;
        depthScore: number;
        isComplete: boolean;
        nextQuestionNumber: number | null;
        nextQuestion: string;
        usedFailsafe?: boolean;
      };

      if (demoFailsafeMode) {
        data = generateFailsafeEvaluate({
          courseCode,
          courseName,
          material: payload,
          transcript,
          currentQuestionNumber,
          currentQuestion,
          studentAnswer: submittedAnswer,
          questionCount: totalQuestions,
        });
      } else {
        try {
          const res = await fetch('/api/viva/evaluate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              courseCode,
              courseName,
              questionCount: totalQuestions,
              demoFailsafe: demoFailsafeMode,
              material: {
                materialName: payload.materialName,
                materialType: payload.materialType,
                textContent: payload.textContent,
                fileDataBase64: payload.fileDataBase64,
                mimeType: payload.mimeType,
              },
              transcript: buildCompactTranscriptPayload(transcript),
              currentQuestionNumber,
              currentQuestion,
              studentAnswer: submittedAnswer,
            }),
          });

          const json = await res.json();
          if (!res.ok) {
            throw new Error(json.error || 'Live evaluation unavailable');
          }
          data = json;
        } catch {
          // Seamless browser-level Judge-Proof failsafe if venue network drops
          data = generateFailsafeEvaluate({
            courseCode,
            courseName,
            material: payload,
            transcript,
            currentQuestionNumber,
            currentQuestion,
            studentAnswer: submittedAnswer,
            questionCount: totalQuestions,
          });
        }
      }

      if (data.usedFailsafe) {
        setFailsafeActiveNotice(true);
      }

      const newTurn: VivaTurn = {
        questionNumber: currentQuestionNumber,
        question: currentQuestion,
        answer: submittedAnswer,
        bluffDetected: Boolean(data.bluffDetected),
        bluffReason: data.bluffReason || '',
        depthScore: data.depthScore ?? 50,
      };

      const updatedTranscript = [
        ...transcript.filter((t) => t.questionNumber !== currentQuestionNumber),
        newTurn,
      ].sort((a, b) => a.questionNumber - b.questionNumber);
      setTranscript(updatedTranscript);
      setAnswerInput('');

      // On the final question, keep the student on 'live' so they inspect the examiner's critique
      // and click "View Forensic Scorecard →" intentionally.
      if (!(data.isComplete || currentQuestionNumber >= totalQuestions)) {
        setCurrentQuestionNumber(data.nextQuestionNumber || currentQuestionNumber + 1);
        setCurrentQuestion(data.nextQuestion);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Evaluation failed. Please retry.');
    } finally {
      isSubmittingRef.current = false;
      setIsLoading(false);
      setLoadingLabel('');
    }
  };

  const requestScorecard = async (completedTranscript: VivaTurn[]) => {
    const payload = await getPreparedMaterialPayload();
    const courseCode = joinedExamCourseCode || activeCourse?.code || 'COURSE';
    const courseName = joinedExamTitle || activeCourse?.name || 'Academic Study';
    setLoadingLabel('Compiling Forensic Competency Scorecard...');

    let scoreData: VivaScorecard;

    if (demoFailsafeMode) {
      scoreData = generateFailsafeScorecard({
        courseCode,
        courseName,
        material: payload,
        transcript: completedTranscript,
      });
    } else {
      try {
        const scoreRes = await fetch('/api/viva/scorecard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            courseCode,
            courseName,
            demoFailsafe: demoFailsafeMode,
            material: {
              materialName: payload.materialName,
              materialType: payload.materialType,
              textContent: payload.textContent,
              fileDataBase64: payload.fileDataBase64,
              mimeType: payload.mimeType,
            },
            transcript: buildCompactTranscriptPayload(completedTranscript),
          }),
        });

        const json = (await scoreRes.json()) as VivaScorecard & { error?: string };
        if (!scoreRes.ok) {
          throw new Error(json.error || 'Scorecard service unavailable');
        }
        scoreData = json;
      } catch {
        // Seamless browser-level Judge-Proof failsafe if venue network drops
        scoreData = generateFailsafeScorecard({
          courseCode,
          courseName,
          material: payload,
          transcript: completedTranscript,
        });
      }
    }

    if (scoreData.usedFailsafe) {
      setFailsafeActiveNotice(true);
    }

    setScorecard(scoreData);
    setStage('scorecard');

    if (scoreData.trueComprehensionScore >= 70 && !rewardClaimed) {
      awardVivaMasteryReward({
        courseName: courseName || 'Oral Viva Defense',
        score: scoreData.trueComprehensionScore,
        verificationId: scoreData.verificationId,
      });
      setRewardClaimed(true);
    }

    void recordCompletedVivaScorecard({
      scorecard: scoreData,
      courseCode,
      courseName,
    }).catch((err) => {
      console.error('Failed to persist Oral Viva scorecard:', err);
    });

    if (joinedExamCode) {
      setSubmittedVivaCodes((prev) => {
        if (prev.includes(joinedExamCode)) return prev;
        const next = [...prev, joinedExamCode];
        try {
          localStorage.setItem('studyquest_submitted_viva_codes_v1', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      void submitClassExamAttempt({
        examCode: joinedExamCode,
        scorecard: scoreData,
        transcript: completedTranscript,
      })
        .then((attempt) => {
          if (attempt) {
            setSyncedAttemptCode(attempt.examCode);
          }
        })
        .catch((err) => {
          console.error('Failed to sync attempt to Class Integrity Radar:', err);
        });
    }
  };

  const handleRetryScorecard = async () => {
    const requiredTurns = questionCount || 4;
    if (isLoading || isSubmittingRef.current || transcript.length < requiredTurns) return;
    isSubmittingRef.current = true;
    setErrorMsg(null);
    setIsLoading(true);
    try {
      await requestScorecard(transcript);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate Forensic Scorecard.');
    } finally {
      isSubmittingRef.current = false;
      setIsLoading(false);
      setLoadingLabel('');
    }
  };

  const handleResetViva = () => {
    stopSpeaking();
    stopRecording(true);
    setStage('setup');
    setTranscript([]);
    setScorecard(null);
    setCurrentQuestion('');
    setCurrentQuestionNumber(1);
    setAnswerInput('');
    setErrorMsg(null);
    setMicBlockedTip(null);
    setRewardClaimed(false);
    setFailsafeActiveNotice(false);
    setCalendarResult(null);
    setDocsResult(null);
    setShowPrintableFallback(false);
    setIsClarifierOpen(false);
    setClarificationsByQuestion({});
    setExpandedTurnNumbers([]);
    setSyncedAttemptCode(null);
  };

  const handleScheduleRevision = async () => {
    if (!scorecard || isSchedulingCalendar) return;
    setIsSchedulingCalendar(true);
    const courseName = activeCourse?.name || 'Oral Viva Defense';
    const courseCode = activeCourse?.code || 'COURSE';

    try {
      let token = getWorkspaceAccessToken();
      if (!token) {
        token = await requestWorkspaceAccessToken(false);
      }

      try {
        const res = await scheduleRevisionInGoogleCalendar({
          accessToken: token,
          courseName,
          courseCode,
          materialName,
          scorecard,
        });
        setCalendarResult({
          mode: 'google',
          htmlLink: res.htmlLink,
          summary: res.summary,
        });
        notifyToast({
          title: 'Revision Scheduled in Google Calendar',
          message: `30-min session added for tomorrow: "${res.summary}".`,
          type: 'success',
        });
      } catch (apiErr) {
        const status = (apiErr as { status?: number })?.status;
        if (status === 401 || status === 403) {
          clearWorkspaceAccessToken();
          const refreshedToken = await requestWorkspaceAccessToken(true);
          const res = await scheduleRevisionInGoogleCalendar({
            accessToken: refreshedToken,
            courseName,
            courseCode,
            materialName,
            scorecard,
          });
          setCalendarResult({
            mode: 'google',
            htmlLink: res.htmlLink,
            summary: res.summary,
          });
          notifyToast({
            title: 'Revision Scheduled in Google Calendar',
            message: `30-min session added for tomorrow: "${res.summary}".`,
            type: 'success',
          });
        } else {
          throw apiErr;
        }
      }
    } catch {
      const fallback = buildFallbackCalendarAssets({
        courseName,
        courseCode,
        materialName,
        scorecard,
      });
      downloadIcsFile(fallback.icsContent, `StudyQuest-Revision-${courseCode}.ics`);
      setCalendarResult({
        mode: 'fallback',
        htmlLink: fallback.googleCalendarTemplateUrl,
        summary: fallback.summary,
      });
      notifyToast({
        title: 'Calendar File Downloaded (.ics)',
        message: 'Google Calendar permissions were skipped — import the .ics file or use the quick-add link.',
        type: 'info',
      });
    } finally {
      setIsSchedulingCalendar(false);
    }
  };

  const handleExportToGoogleDocs = async () => {
    if (!scorecard || isExportingDoc) return;
    setIsExportingDoc(true);
    const courseName = activeCourse?.name || 'Oral Viva Defense';
    const courseCode = activeCourse?.code || 'COURSE';

    try {
      let token = getWorkspaceAccessToken();
      if (!token) {
        token = await requestWorkspaceAccessToken(false);
      }

      try {
        const res = await exportScorecardToGoogleDocs({
          accessToken: token,
          courseName,
          courseCode,
          materialName,
          scorecard,
          transcript,
        });
        setDocsResult({
          mode: 'google',
          docUrl: res.docUrl,
          title: res.title,
        });
        setShowPrintableFallback(false);
        notifyToast({
          title: 'Exported to Google Docs',
          message: `Created "${res.title}" in your Google Docs.`,
          type: 'success',
        });
      } catch (apiErr) {
        const status = (apiErr as { status?: number })?.status;
        if (status === 401 || status === 403) {
          clearWorkspaceAccessToken();
          const refreshedToken = await requestWorkspaceAccessToken(true);
          const res = await exportScorecardToGoogleDocs({
            accessToken: refreshedToken,
            courseName,
            courseCode,
            materialName,
            scorecard,
            transcript,
          });
          setDocsResult({
            mode: 'google',
            docUrl: res.docUrl,
            title: res.title,
          });
          setShowPrintableFallback(false);
          notifyToast({
            title: 'Exported to Google Docs',
            message: `Created "${res.title}" in your Google Docs.`,
            type: 'success',
          });
        } else {
          throw apiErr;
        }
      }
    } catch {
      setDocsResult({
        mode: 'fallback',
        title: `StudyQuest Scorecard - ${courseCode} (${scorecard.verificationId})`,
      });
      setShowPrintableFallback(true);
      notifyToast({
        title: 'Printable Scorecard Ready',
        message: 'Google Docs permissions were skipped — opened printable & copyable scorecard view.',
        type: 'info',
      });
    } finally {
      setIsExportingDoc(false);
    }
  };

  const handleCopyFallbackDoc = async () => {
    if (!scorecard) return;
    const text = buildPlainTextScorecardDocument({
      courseName: activeCourse?.name || 'Oral Viva Defense',
      courseCode: activeCourse?.code || 'COURSE',
      materialName,
      scorecard,
      transcript,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedFallbackDoc(true);
      setTimeout(() => setCopiedFallbackDoc(false), 2500);
      notifyToast({
        title: 'Scorecard Document Copied',
        message: 'Formatted scorecard copied to clipboard.',
        type: 'success',
      });
    } catch {
      notifyToast({
        title: 'Copy Unavailable',
        message: 'Clipboard access was blocked by the browser.',
        type: 'info',
      });
    }
  };

  const handleDownloadTxtDoc = () => {
    if (!scorecard) return;
    const text = buildPlainTextScorecardDocument({
      courseName: activeCourse?.name || 'Oral Viva Defense',
      courseCode: activeCourse?.code || 'COURSE',
      materialName,
      scorecard,
      transcript,
    });
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `StudyQuest-Scorecard-${scorecard.verificationId}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const getVerificationShareUrl = (verificationId: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set('verify', verificationId);
    return url.toString();
  };

  const handleOpenVerificationModal = () => {
    if (!scorecard) return;
    const url = new URL(window.location.href);
    url.searchParams.set('verify', scorecard.verificationId);
    window.history.pushState({}, '', `${url.pathname}${url.search}${url.hash}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const handleCopyReport = async () => {
    if (!scorecard) return;
    const shareUrl = getVerificationShareUrl(scorecard.verificationId);

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedReport(true);
      notifyToast({
        title: 'Verification Link Copied',
        message: authUser
          ? `Shareable URL for ${scorecard.verificationId} copied to clipboard.`
          : `Link copied. Sign in with Google to publish ${scorecard.verificationId} for anyone to verify.`,
        type: 'success',
      });
      setTimeout(() => setCopiedReport(false), 2500);
    } catch {
      notifyToast({
        title: 'Copy Unavailable',
        message: 'Clipboard access was blocked by the browser.',
        type: 'info',
      });
    }
  };

  const codeLines = textContent ? textContent.split('\n') : [];
  const totalQuestions = questionCount || 4;
  const finalTurnCompleted =
    transcript.length >= totalQuestions &&
    transcript.some((t) => t.questionNumber === totalQuestions);
  const toggleTurnExpanded = (qNumber: number) => {
    setExpandedTurnNumbers((prev) =>
      prev.includes(qNumber) ? prev.filter((n) => n !== qNumber) : [...prev, qNumber]
    );
  };
  const hasBluffAlert = transcript.some((t) => t.bluffDetected);
  const isHumanEscalated = Boolean(
    scorecard && (scorecard.trueComprehensionScore < 70 || hasBluffAlert)
  );

  const showAgentTrace =
    (stage === 'setup' && isLoading) || stage === 'live' || stage === 'scorecard';

  const traceStep1Status: 'completed' | 'active' | 'pending' =
    stage !== 'setup' ? 'completed' : isLoading ? 'active' : 'pending';
  const traceStep2Status: 'completed' | 'active' | 'pending' =
    stage === 'scorecard' || finalTurnCompleted
      ? 'completed'
      : stage === 'live'
      ? 'active'
      : 'pending';
  const traceStep3Status: 'completed' | 'active' | 'pending' =
    stage === 'scorecard'
      ? 'completed'
      : stage === 'live' && finalTurnCompleted && isLoading
      ? 'active'
      : 'pending';

  const latestAnswerForGrounding =
    answerInput.trim() ||
    (transcript.length > 0 ? transcript[transcript.length - 1].answer : '');

  const lectureCorpus = useMemo(
    () => [textContent, materialSummary, keyAnchors.join(' ')].filter(Boolean).join('\n'),
    [textContent, materialSummary, keyAnchors]
  );

  const semanticGroundingPct = useMemo(() => {
    if (!latestAnswerForGrounding) return null;
    return computeSemanticGroundingScore(latestAnswerForGrounding, lectureCorpus);
  }, [latestAnswerForGrounding, lectureCorpus]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 sm:p-7 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[var(--sq-accent-soft)] border border-[var(--sq-accent-border)] text-[var(--sq-accent-fg)] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-[var(--sq-text)] font-display">
                AI Oral Viva &amp; Proof-of-Knowledge Examiner
              </h2>
              <p className="text-xs sm:text-sm text-[var(--sq-text-muted)] mt-1">
                Defend your notes, code, or lecture slides in a strict {totalQuestions}-question oral exam with real-time bluff detection. Score 70%+ to earn +500 XP and the Verified Mastery badge.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleDataSaverMode}
              aria-pressed={isDataSaverMode}
              title={
                isDataSaverMode
                  ? '3G / Data-Saver Mode active: TTS muted & uploads compressed. Click to restore standard mode.'
                  : 'Enable 3G / Data-Saver Mode (<5KB/turn text mode)'
              }
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                isDataSaverMode
                  ? 'bg-[var(--sq-accent-soft)] border-[var(--sq-accent-border)] text-[var(--sq-accent-fg)]'
                  : 'bg-[var(--sq-canvas)] border-[var(--sq-border)] text-[var(--sq-text-muted)] hover:border-[var(--sq-accent-border)]'
              }`}
            >
              <WifiOff className="w-3.5 h-3.5" />
              <span>{isDataSaverMode ? '3G Saver: On' : '3G / Data Saver'}</span>
            </button>

            <button
              type="button"
              onClick={() => setDemoFailsafeMode((prev) => !prev)}
              title="Auto tries live Gemini models with instant fallback; Failsafe Demo runs locally without network calls"
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                demoFailsafeMode
                  ? 'bg-[var(--sq-accent-soft)] border-[var(--sq-accent-border)] text-[var(--sq-accent-fg)]'
                  : 'bg-[var(--sq-canvas)] border-[var(--sq-border)] text-[var(--sq-text-muted)] hover:border-[var(--sq-accent-border)]'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>{demoFailsafeMode ? 'Failsafe: Demo' : 'Failsafe: Auto'}</span>
            </button>

            <button
              onClick={handleToggleMute}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                isMuted
                  ? 'bg-[var(--sq-canvas)] border-[var(--sq-border)] text-[var(--sq-text-muted)]'
                  : 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800/60 text-amber-800 dark:text-amber-300'
              }`}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span>{isMuted ? 'Voice Off' : isSpeaking ? 'Speaking...' : 'Voice On'}</span>
            </button>

            {stage !== 'setup' && (
              <button
                onClick={handleResetViva}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[var(--sq-text-secondary)] bg-[var(--sq-subtle)] hover:bg-[var(--sq-elevated)] border border-[var(--sq-border)] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>New Viva</span>
              </button>
            )}
          </div>
        </div>

        {isDataSaverMode && (
          <div className="mt-3 pt-2.5 border-t border-[var(--sq-border)] flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-[var(--sq-accent-fg)]">
            <span className="inline-flex items-center gap-1.5">
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span>Low-Bandwidth Text Mode Active (&lt;5KB/turn)</span>
            </span>
            <span className="text-[var(--sq-text-muted)]">
              TTS auto-muted · Image uploads compressed (max 800px JPEG)
            </span>
          </div>
        )}
      </div>

      {/* Error Alert */}
      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-800 dark:text-red-300 flex items-start justify-between gap-3 text-xs sm:text-sm">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
          <button
            onClick={() => setErrorMsg(null)}
            className="p-1 hover:opacity-75 cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Visible 3-Stage Live Agent Execution Trace (Setup Loading, Live & Scorecard) */}
      {showAgentTrace && (
        <div className="sticky top-16 z-20 bg-[var(--sq-surface)]/95 backdrop-blur-md border border-[var(--sq-border)] rounded-2xl px-4 sm:px-5 py-3.5 shadow-sm">
          <button
            type="button"
            onClick={() => setIsAgentTraceExpanded((prev) => !prev)}
            className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[var(--sq-accent-soft)] border border-[var(--sq-accent-border)] text-[var(--sq-accent-fg)] flex items-center justify-center shrink-0">
                <Cpu className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0 flex items-center gap-2">
                <span className="text-xs font-bold text-[var(--sq-text)]">
                  Agent Execution Trace
                </span>
                {isLoading && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--sq-accent-soft)] text-[10px] font-bold text-[var(--sq-accent-fg)] uppercase tracking-wider">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--sq-accent)] animate-pulse" />
                    Running
                  </span>
                )}
                <span className="text-[11px] text-[var(--sq-text-muted)] hidden sm:inline">
                  3-stage autonomous verification pipeline
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 text-[11px] font-semibold text-[var(--sq-text-muted)]">
              <span>{isAgentTraceExpanded ? 'Hide' : 'Show'}</span>
              {isAgentTraceExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </div>
          </button>

          {isAgentTraceExpanded && (
            <div className="mt-3 pt-3 border-t border-[var(--sq-border)] space-y-2.5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {[
                  {
                    step: 1,
                    name: 'Artifact Parser & Concept Extractor',
                    status: traceStep1Status,
                    detail:
                      traceStep1Status === 'active'
                        ? `Parsing ${materialName || 'submitted artifact'}...`
                        : keyAnchors.length > 0
                        ? `Anchored to ${materialName} (${keyAnchors.length} concepts)`
                        : `Anchored to ${materialName}`,
                  },
                  {
                    step: 2,
                    name: 'Adversarial Examiner & Bluff Detector',
                    status: traceStep2Status,
                    detail:
                      traceStep2Status === 'completed'
                        ? `${transcript.length}/${totalQuestions} turns audited (${transcript.filter((t) => t.bluffDetected).length} bluff${transcript.filter((t) => t.bluffDetected).length === 1 ? '' : 's'})`
                        : traceStep2Status === 'active'
                        ? isLoading
                          ? `Auditing Turn ${currentQuestionNumber} of ${totalQuestions}...`
                          : `Probing Turn ${currentQuestionNumber} of ${totalQuestions}`
                        : `Queued for ${totalQuestions}-turn defense`,
                  },
                  {
                    step: 3,
                    name: 'Grounded Remediation & Escalation Agent',
                    status: traceStep3Status,
                    detail:
                      stage === 'scorecard' && scorecard
                        ? isHumanEscalated
                          ? 'Escalated for Instructor/TA Review'
                          : 'Mastery Verified & Grounded'
                        : traceStep3Status === 'active'
                        ? 'Compiling Forensic Scorecard...'
                        : 'Awaiting defense completion',
                  },
                ].map((agent) => (
                  <div
                    key={agent.step}
                    className={`p-3 rounded-xl border text-xs transition-colors ${
                      agent.status === 'completed'
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60'
                        : agent.status === 'active'
                        ? 'bg-[var(--sq-accent-soft)] border-[var(--sq-accent-border)]'
                        : 'bg-[var(--sq-canvas)] border-[var(--sq-border)] opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--sq-text)]">
                        {agent.step}. {agent.name}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                          agent.status === 'completed'
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : agent.status === 'active'
                            ? 'text-[var(--sq-accent-fg)]'
                            : 'text-[var(--sq-text-muted)]'
                        }`}
                      >
                        {agent.status === 'active' && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--sq-accent)] animate-pulse" />
                        )}
                        {agent.status === 'completed'
                          ? 'Done'
                          : agent.status === 'active'
                          ? 'Running...'
                          : 'Queued'}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--sq-text-secondary)] mt-1">
                      {agent.detail}
                    </div>
                  </div>
                ))}
              </div>

              {/* TF-IDF Semantic Grounding Readout */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  {activeTier === 'pro' ? (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/45 text-amber-700 dark:text-amber-300 text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                      PRO
                    </span>
                  ) : (
                    <span
                      title="Upgrade to StudyQuest PRO to unlock live TF-IDF Lecture Slide Grounding telemetry"
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--sq-subtle)] border border-[var(--sq-border-strong)] text-[var(--sq-text-muted)] text-[10px] font-bold uppercase tracking-wider shrink-0 cursor-help"
                    >
                      <Lock className="w-2.5 h-2.5" />
                      <span>PRO</span>
                    </span>
                  )}
                  <span className="font-semibold text-[var(--sq-text)]">
                    TF-IDF Semantic Vectorizer:
                  </span>
                  {activeTier === 'pro' ? (
                    <span className="font-mono font-bold tabular-nums text-[var(--sq-accent-fg)]">
                      {semanticGroundingPct !== null
                        ? `Lecture Slide Grounding: ${semanticGroundingPct}%`
                        : 'Lecture Slide Grounding: Awaiting response'}
                    </span>
                  ) : (
                    <span
                      title="Upgrade to StudyQuest PRO to view live TF-IDF Lecture Slide Grounding %"
                      className="text-[11px] text-[var(--sq-text-muted)] cursor-help"
                    >
                      Lecture Slide Grounding: Locked (PRO)
                    </span>
                  )}
                </div>
                {activeTier === 'pro' && semanticGroundingPct !== null && (
                  <span className="text-[11px] text-[var(--sq-text-muted)]">
                    Real-time cosine similarity vs. {materialName}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* STAGE 1: SETUP SCREEN */}
      {stage === 'setup' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Setup Form */}
          <div className="lg:col-span-8 bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 shadow-xs space-y-5">
            {/* Compact Join Class Viva Bar */}
            <div className="p-4 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[var(--sq-accent-soft)] text-[var(--sq-accent-fg)] flex items-center justify-center shrink-0">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[var(--sq-text)]">
                      Have a Teacher&apos;s Class Viva Code?
                    </div>
                    <div className="text-[11px] text-[var(--sq-text-muted)]">
                      Enter a 6-character code (try <button type="button" onClick={() => void handleJoinClassExam('SQ-8492')} className="font-mono font-bold text-[var(--sq-accent-fg)] underline hover:no-underline cursor-pointer">SQ-8492</button>) to join an assigned viva &amp; sync your scorecard.
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => {
                      setJoinCodeInput(e.target.value.toUpperCase());
                      setJoinCodeError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleJoinClassExam();
                      }
                    }}
                    placeholder="e.g. SQ-8492"
                    aria-label="Class Viva Code"
                    className="w-32 px-3 py-2 text-xs font-mono font-bold uppercase rounded-lg bg-[var(--sq-surface)] border border-[var(--sq-border-strong)] text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/40"
                  />
                  <button
                    type="button"
                    onClick={() => void handleJoinClassExam()}
                    disabled={isJoiningClassExam || !joinCodeInput.trim()}
                    className="px-3.5 py-2 min-h-[36px] text-xs font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {isJoiningClassExam ? 'Joining...' : 'Join Code'}
                  </button>
                </div>
              </div>

              {joinCodeError && (
                <div className="text-[11px] font-medium text-red-700 dark:text-red-300">
                  {joinCodeError}
                </div>
              )}

              {joinedExamCode && (
                <div className="pt-2 border-t border-[var(--sq-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      Joined Class Viva: <span className="font-mono">{joinedExamCode}</span> · {joinedExamCourseCode} · {totalQuestions} Questions ({joinedExamTeacherName})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleLeaveClassExam}
                    className="text-[11px] font-semibold text-[var(--sq-text-muted)] hover:text-[var(--sq-accent-fg)] underline cursor-pointer"
                  >
                    Switch to Self-Practice
                  </button>
                </div>
              )}
            </div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex-1">
                <label className="block text-xs font-semibold text-[var(--sq-text-secondary)] mb-1.5">
                  Select Enrolled Course to Defend
                </label>
                <select
                  value={selectedCourseId}
                  onChange={(e) => {
                    setSelectedCourseId(e.target.value);
                    const found = courses.find((c) => c.id === e.target.value);
                    if (found) setSelectedCourseForViva(found);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-sm font-semibold text-[var(--sq-text)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/40 cursor-pointer"
                >
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.code} - {course.name} ({course.creditHours} Credits · Diff {course.difficulty}/5)
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleLoadSampleCode}
                className="w-full sm:w-auto min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[var(--sq-accent-fg)] bg-[var(--sq-canvas)] border border-[var(--sq-border-strong)] hover:border-[var(--sq-accent)] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileCode2 className="w-4 h-4 text-[var(--sq-accent-fg)]" />
                <span>Load Sample CS 301 Code</span>
              </button>
            </div>

            {/* Multimodal Upload Zone */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[var(--sq-text-secondary)]">
                  Upload Study Artifact (Lecture PDF, Handwritten Notes Image, or Code File)
                </label>
                {attachedFile && (
                  <button
                    type="button"
                    onClick={() => {
                      setAttachedFile(null);
                      setMaterialName('pasted_notes.txt');
                    }}
                    className="text-xs text-[var(--sq-accent-fg)] hover:underline cursor-pointer"
                  >
                    Remove File
                  </button>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.cpp,.c,.h,.py,.js,.jsx,.ts,.tsx,.java,.txt,.md"
                onChange={handleFileUpload}
                className="hidden"
              />

              {attachedFile ? (
                <div className="p-4 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {attachedFile.previewUrl ? (
                      <img
                        src={attachedFile.previewUrl}
                        alt={attachedFile.name}
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 rounded-lg object-cover border border-[var(--sq-border)] shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-[var(--sq-accent-soft)] text-[var(--sq-accent-fg)] flex items-center justify-center shrink-0">
                        <FileText className="w-6 h-6" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[var(--sq-text)] truncate">
                        {attachedFile.name}
                      </div>
                      <div className="text-xs text-[var(--sq-text-muted)] mt-0.5">
                        {attachedFile.mimeType} · Ready for multimodal inspection
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 text-xs font-semibold text-[var(--sq-text-secondary)] bg-[var(--sq-subtle)] rounded-lg hover:bg-[var(--sq-elevated)] transition-colors cursor-pointer shrink-0"
                  >
                    Replace
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full p-5 rounded-xl bg-[var(--sq-canvas)] border border-dashed border-[var(--sq-border-strong)] hover:border-[var(--sq-accent)] transition-colors flex flex-col items-center justify-center text-center gap-2 cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-[var(--sq-subtle)] text-[var(--sq-accent-fg)] flex items-center justify-center">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-[var(--sq-text)]">
                    Click to upload PDF, diagram/handwritten notes image, or code (.cpp, .py, .js, .txt)
                  </div>
                  <div className="text-[11px] text-[var(--sq-text-muted)]">
                    Supports PDF slides, PNG/JPG/WEBP note photos, and source code up to 10MB
                  </div>
                </button>
              )}
            </div>

            {/* Direct Paste Code / Notes Area */}
            {!attachedFile && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[var(--sq-text-secondary)]">
                    Or Paste Lecture Notes / Source Code Directly
                  </label>
                  <span className="text-[11px] text-[var(--sq-text-muted)] tabular-nums font-mono">
                    {materialName} · {textContent ? `${textContent.split('\n').length} lines` : 'Empty'}
                  </span>
                </div>
                <textarea
                  rows={10}
                  value={textContent}
                  onChange={(e) => {
                    setTextContent(e.target.value);
                    if (!materialName) setMaterialName('pasted_notes.txt');
                  }}
                  placeholder="Paste your C++/Python/JS implementation, proof derivation, or study notes here — or click 'Load Sample CS 301 Code' above for an instant 1-click live viva..."
                  className="w-full px-3.5 py-3 text-xs font-mono leading-relaxed rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] placeholder-[var(--sq-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/30"
                />
              </div>
            )}

            <div className="pt-2 flex items-center justify-end">
              <button
                type="button"
                onClick={handleStartViva}
                disabled={isLoading || (!attachedFile && !textContent.trim())}
                className="w-full sm:w-auto min-h-[44px] flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-sm transition-all cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{loadingLabel || 'Preparing Examiner...'}</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" />
                    <span>Start {totalQuestions}-Question Oral Viva</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right Rules & Reward Card */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 shadow-xs space-y-4">
              <h3 className="font-bold text-base text-[var(--sq-text)] font-display">
                How the Defense Works
              </h3>

              <div className="space-y-3 text-xs text-[var(--sq-text-secondary)] leading-relaxed">
                <div className="p-3 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)]">
                  <div className="font-bold text-[var(--sq-text)] mb-0.5">
                    1. Grounded Multimodal Probing
                  </div>
                  The examiner inspects your exact code lines, handwritten diagrams, or PDF slides and asks {totalQuestions} targeted questions—one at a time.
                </div>

                <div className="p-3 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)]">
                  <div className="font-bold text-[var(--sq-text)] mb-0.5">
                    2. Real-Time Bluff Detection
                  </div>
                  Generic textbook definitions trigger a live Bluff Alert and a sharper follow-up probing exact edge cases and execution logic.
                </div>

                <div className="p-3 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)]">
                  <div className="font-bold text-[var(--sq-text)] mb-0.5">
                    3. Forensic Scorecard & +500 XP
                  </div>
                  Receive a Deep vs. Surface comprehension breakdown with line citations. Score 70%+ to earn +500 XP and unlock the Verified Mastery badge.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STAGE 2: LIVE EXAMINER LOOP */}
      {stage === 'live' && (
        <div className="space-y-4">
          {joinedExamCode && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-slate-900/[0.04] dark:bg-slate-800/50 border border-[var(--sq-border)] text-xs">
              <div className="flex items-center gap-2 font-semibold text-[var(--sq-text)]">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Live Viva Integrity Shield Active</span>
                <span className="text-[11px] font-normal text-[var(--sq-text-muted)]">
                  · Single-Attempt Locked · Copy-Paste Disabled
                </span>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-lg font-mono text-[11px] font-bold border ${
                  focusIntegrityWarnings > 0
                    ? 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-900/60 text-red-700 dark:text-red-300'
                    : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                Focus Integrity Warnings: {focusIntegrityWarnings}
              </span>
            </div>
          )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left/Main Viva Dialogue (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            {/* Progress & Detected Anchors */}
            <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--sq-text-muted)]">
                  <span className="font-mono font-bold text-[var(--sq-accent-fg)]">
                    {joinedExamCourseCode || activeCourse?.code}
                  </span>
                  {joinedExamCode && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-bold text-[var(--sq-accent-fg)]">
                        Class {joinedExamCode}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="text-[var(--sq-text)]">{materialName}</span>
                </div>
                <span className="text-xs font-bold text-[var(--sq-accent-fg)] tabular-nums">
                  {finalTurnCompleted
                    ? `All ${totalQuestions} Questions Answered`
                    : `Question ${currentQuestionNumber} of ${totalQuestions}`}
                </span>
              </div>

              {/* Dynamic N-Step Progress Bar */}
              <div
                className="grid gap-2"
                style={{ gridTemplateColumns: `repeat(${totalQuestions}, minmax(0, 1fr))` }}
              >
                {Array.from({ length: totalQuestions }, (_, idx) => idx + 1).map((step) => {
                  const isAnswered = transcript.some((t) => t.questionNumber === step);
                  return (
                    <div
                      key={step}
                      className={`h-2 rounded-full transition-colors ${
                        isAnswered
                          ? 'bg-emerald-600'
                          : step === currentQuestionNumber
                          ? 'bg-[var(--sq-accent)]'
                          : 'bg-[var(--sq-border)]'
                      }`}
                    />
                  );
                })}
              </div>

              {materialSummary && (
                <p className="text-xs text-[var(--sq-text-secondary)] mt-3 leading-relaxed">
                  {materialSummary}
                </p>
              )}

              {keyAnchors.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--sq-text-muted)]">
                  <span className="font-semibold text-[var(--sq-text)]">Focus Anchors:</span>
                  {keyAnchors.map((anchor, idx) => (
                    <React.Fragment key={idx}>
                      {idx > 0 && <span aria-hidden="true">·</span>}
                      <span>{anchor}</span>
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>

            {/* Completed Turns Transcript */}
            {transcript.length > 0 && (
              <div className="space-y-3">
                {transcript.map((turn, idx) => (
                  <div
                    key={`live-turn-${turn.questionNumber}-${idx}`}
                    className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="text-xs font-bold text-[var(--sq-text-muted)]">
                        Question {turn.questionNumber}
                      </div>
                      {turn.bluffDetected ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-red-500/40 text-red-700 dark:text-red-300 text-xs font-bold shrink-0">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                          <span>Bluff Alert</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold shrink-0">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Depth Verified ({turn.depthScore}%)</span>
                        </span>
                      )}
                    </div>

                    <p className="text-xs sm:text-sm font-semibold text-[var(--sq-text)]">
                      {turn.question}
                    </p>

                    <div className="p-3 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-xs text-[var(--sq-text-secondary)]">
                      <span className="font-semibold text-[var(--sq-text)]">Your Answer: </span>
                      {turn.answer}
                    </div>

                    <div
                      className={`text-xs leading-relaxed px-3 py-2 rounded-xl border ${
                        turn.bluffDetected
                          ? 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-400/50 text-amber-900 dark:text-amber-200'
                          : 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-400/40 text-emerald-800 dark:text-emerald-200'
                      }`}
                    >
                      <span className="font-semibold">Examiner Note: </span>
                      {turn.bluffReason}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Final Turn Complete Transition Card OR Active Question & Response Card */}
            {finalTurnCompleted ? (
              <div className="bg-[var(--sq-surface)] border border-emerald-500/45 rounded-2xl p-6 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>All {totalQuestions} Oral Defense Turns Evaluated</span>
                    </div>
                    <h4 className="text-base sm:text-lg font-bold text-[var(--sq-text)] font-display">
                      Review the examiner&apos;s final critique above, then inspect your Forensic Competency Scorecard.
                    </h4>
                  </div>

                  <button
                    type="button"
                    onClick={handleRetryScorecard}
                    disabled={isLoading}
                    className="w-full sm:w-auto min-h-[46px] flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] disabled:opacity-60 disabled:cursor-not-allowed rounded-xl shadow-sm transition-all cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{loadingLabel || 'Compiling Forensic Scorecard...'}</span>
                      </>
                    ) : (
                      <>
                        <span>View Forensic Scorecard</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-[var(--sq-surface)] border border-[var(--sq-accent-border)] rounded-2xl p-6 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--sq-accent-fg)]">
                    Active Examiner Question ({currentQuestionNumber}/{totalQuestions})
                  </span>
                  <div className="flex items-center gap-3">
                    {isSpeaking && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-400/50 text-[11px] font-semibold text-amber-800 dark:text-amber-200">
                        <Volume2 className="w-3 h-3 animate-pulse" />
                        <span>Examiner Speaking...</span>
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => speakQuestion(currentQuestion, true)}
                      className="flex items-center gap-1.5 text-xs font-semibold text-[var(--sq-text-muted)] hover:text-[var(--sq-accent-fg)] cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Read Aloud</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleClarifier()}
                      aria-expanded={isClarifierOpen}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        isClarifierOpen
                          ? 'bg-[var(--sq-accent-soft)] border-[var(--sq-accent)] text-[var(--sq-accent-fg)]'
                          : 'bg-[var(--sq-canvas)] border-[var(--sq-border)] text-[var(--sq-text-secondary)] hover:border-[var(--sq-accent)] hover:text-[var(--sq-accent-fg)]'
                      }`}
                    >
                      <Languages className="w-3.5 h-3.5" />
                      <span>اردو / Roman Urdu Help</span>
                    </button>
                  </div>
                </div>

                <p className="text-base sm:text-lg font-bold text-[var(--sq-text)] font-display leading-snug">
                  {currentQuestion}
                </p>

                {isClarifierOpen && (
                  <div className="p-3.5 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-accent-border)] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--sq-accent-fg)]">
                        Bilingual Question Clarifier (No Answer Hint)
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsClarifierOpen(false)}
                        className="text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] cursor-pointer"
                        aria-label="Close bilingual clarifier"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {isClarifying ? (
                      <div className="flex items-center gap-2 text-xs text-[var(--sq-text-muted)] py-1">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--sq-accent-fg)]" />
                        <span>Translating examiner question into easy Roman Urdu &amp; Urdu...</span>
                      </div>
                    ) : clarificationsByQuestion[currentQuestion] ? (
                      <div className="space-y-2 text-xs leading-relaxed">
                        <p className="text-[var(--sq-text)]">
                          <span className="font-bold text-[var(--sq-accent-fg)]">Roman Urdu: </span>
                          {clarificationsByQuestion[currentQuestion].romanUrdu}
                        </p>
                        {clarificationsByQuestion[currentQuestion].urduScript && (
                          <p
                            dir="rtl"
                            lang="ur"
                            className="text-sm text-[var(--sq-text-secondary)] font-medium pt-1 border-t border-[var(--sq-border)] leading-loose"
                          >
                            {clarificationsByQuestion[currentQuestion].urduScript}
                          </p>
                        )}
                      </div>
                    ) : null}
                  </div>
                )}

                {/* Voice + Typed Answer Area */}
                <div className="space-y-3 pt-2">
                  <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleToggleRecording}
                      disabled={isLoading}
                      className={`w-full sm:w-auto min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        isRecording
                          ? 'bg-red-600 text-white border-red-600 shadow-sm animate-pulse'
                          : 'bg-[var(--sq-canvas)] text-[var(--sq-text)] border-[var(--sq-border-strong)] hover:border-[var(--sq-accent)]'
                      }`}
                    >
                      {isRecording ? (
                        <>
                          <MicOff className="w-4 h-4" />
                          <span>Recording... Click to Stop</span>
                          <span className="ml-1 px-1.5 py-0.5 rounded bg-black/25 font-mono text-[11px] tabular-nums">
                            {formatRecordingTimer(recordingSeconds)}
                          </span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-4 h-4 text-[var(--sq-accent-fg)]" />
                          <span>Speak Answer (Voice)</span>
                        </>
                      )}
                    </button>

                    {micBlockedTip && (
                      <span className="text-[11px] font-medium text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 border border-amber-400/50 px-2.5 py-1 rounded-lg">
                        {micBlockedTip}
                      </span>
                    )}
                  </div>

                  <textarea
                    rows={4}
                    value={answerInput}
                    onChange={(e) => setAnswerInput(e.target.value)}
                    onPaste={(e) => {
                      if (joinedExamCode) {
                        e.preventDefault();
                        setPasteBlockedNotice(true);
                      }
                    }}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                        e.preventDefault();
                        handleSubmitAnswer();
                      }
                    }}
                    disabled={isLoading}
                    placeholder="Speak your explanation using the microphone button above, or type your defense directly here..."
                    className="w-full px-3.5 py-3 text-sm rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text)] placeholder-[var(--sq-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/30"
                  />

                  {pasteBlockedNotice && joinedExamCode && (
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-red-700 dark:text-red-300">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Copy-paste is disabled during graded Class Vivas. Type or speak your own explanation.</span>
                    </div>
                  )}

                  {isLoading && (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-accent-border)] text-xs font-semibold text-[var(--sq-accent-fg)]">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--sq-accent-fg)]" />
                      <span>{loadingLabel || 'Examiner analyzing response...'}</span>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span className="text-[11px] text-[var(--sq-text-muted)]">
                      {failsafeActiveNotice
                        ? 'Offline failsafe active — defending directly against your uploaded material.'
                        : 'Tip: Explain exact lines, edge cases, and why—not just definitions.'}
                    </span>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={handleSubmitAnswer}
                        disabled={isLoading || !answerInput.trim()}
                        className="w-full sm:w-auto min-h-[44px] flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-sm transition-all cursor-pointer"
                      >
                        {isLoading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Analyzing...</span>
                          </>
                        ) : (
                          <>
                            <Send className="w-4 h-4" />
                            <span>
                              {currentQuestionNumber >= totalQuestions
                                ? 'Submit Final Answer'
                                : 'Submit Answer'}
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Reference Material Panel (5 cols) */}
          <div className="lg:col-span-5 bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-5 shadow-xs lg:sticky lg:top-20">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--sq-border)]">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--sq-text)] truncate">
                <BookOpen className="w-4 h-4 text-[var(--sq-accent-fg)] shrink-0" />
                <span className="truncate">Submitted Material: {materialName}</span>
              </div>
            </div>

            <div className="mt-3 max-h-[520px] overflow-auto rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] p-3">
              {attachedFile?.previewUrl ? (
                <img
                  src={attachedFile.previewUrl}
                  alt={attachedFile.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-auto rounded-lg object-contain"
                />
              ) : attachedFile && attachedFile.mimeType === 'application/pdf' && attachedFile.base64 ? (
                <div className="space-y-2">
                  <iframe
                    src={
                      attachedFile.base64.startsWith('data:')
                        ? attachedFile.base64
                        : `data:application/pdf;base64,${attachedFile.base64}`
                    }
                    title={attachedFile.name}
                    className="w-full h-[460px] rounded-lg border border-[var(--sq-border)] bg-white"
                  />
                  <div className="text-[11px] text-[var(--sq-text-muted)] text-center">
                    {attachedFile.name} · Attached to Gemini multimodal context
                  </div>
                </div>
              ) : attachedFile ? (
                <div className="py-10 text-center space-y-2">
                  <FileText className="w-10 h-10 mx-auto text-[var(--sq-accent-fg)]" />
                  <div className="text-sm font-bold text-[var(--sq-text)]">
                    {attachedFile.name}
                  </div>
                  <p className="text-xs text-[var(--sq-text-muted)]">
                    Document attached to Gemini multimodal context.
                  </p>
                </div>
              ) : (
                <pre className="text-[11px] font-mono leading-relaxed text-[var(--sq-text)] whitespace-pre overflow-x-auto">
                  {codeLines.map((line, idx) => (
                    <div key={idx} className="flex gap-3 hover:bg-[var(--sq-subtle)] px-1 rounded">
                      <span className="text-[var(--sq-text-muted)] select-none w-6 text-right shrink-0 tabular-nums">
                        {idx + 1}
                      </span>
                      <span>{line || ' '}</span>
                    </div>
                  ))}
                </pre>
              )}
            </div>
          </div>
        </div>
        </div>
      )}

      {/* STAGE 3: FORENSIC COMPETENCY SCORECARD */}
      {stage === 'scorecard' && scorecard && (
        <div className="space-y-6">
          {/* Top Verdict & Score Hero */}
          <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 sm:p-8 shadow-xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--sq-text-muted)]">
                  <span className="font-mono font-bold text-[var(--sq-accent-fg)]">
                    {joinedExamCourseCode || activeCourse?.code}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{materialName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-semibold text-[var(--sq-text)]">
                    {scorecard.verificationId}
                  </span>
                  {syncedAttemptCode && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-400/50 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="w-3 h-3" />
                      Synced to {syncedAttemptCode} Radar
                    </span>
                  )}
                </div>

                <h3 className="text-2xl sm:text-3xl font-extrabold text-[var(--sq-text)] mt-2 font-display">
                  Forensic Competency Scorecard: {scorecard.verdict}
                </h3>
                <p className="text-xs sm:text-sm text-[var(--sq-text-secondary)] mt-2 max-w-2xl leading-relaxed">
                  {scorecard.summary}
                </p>

                {isHumanEscalated && (
                  <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-xs font-bold text-red-700 dark:text-red-300">
                    <UserCheck className="w-4 h-4 shrink-0" />
                    <span>Human-in-the-Loop: Escalated for Instructor/TA Review</span>
                  </div>
                )}
              </div>

              {/* Score Ring / Box */}
              <div className="shrink-0 p-5 rounded-2xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-center min-w-[180px]">
                <div className="text-xs font-semibold text-[var(--sq-text-muted)]">
                  True Comprehension
                </div>
                <div
                  className={`text-4xl font-extrabold font-display tabular-nums mt-1 ${
                    scorecard.trueComprehensionScore >= 70
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-[var(--sq-accent-fg)]'
                  }`}
                >
                  {scorecard.trueComprehensionScore}%
                </div>
                <div className="text-[11px] font-semibold mt-1 text-[var(--sq-text-muted)]">
                  {scorecard.trueComprehensionScore >= 70
                    ? 'Passed (70%+ Threshold)'
                    : 'Below 70% Mastery Threshold'}
                </div>
              </div>
            </div>

            {/* Deep Understanding vs Surface Memorization Bar */}
            <div className="mt-6 pt-6 border-t border-[var(--sq-border)]">
              <div className="flex items-center justify-between text-xs font-semibold mb-2">
                <span className="text-emerald-700 dark:text-emerald-300 tabular-nums">
                  Deep Understanding: {scorecard.deepUnderstandingPct}%
                </span>
                <span className="text-amber-600 dark:text-amber-400 tabular-nums">
                  Surface Memorization: {scorecard.surfaceMemorizationPct}%
                </span>
              </div>
              <div className="w-full h-3.5 rounded-full bg-amber-100 dark:bg-amber-950/60 overflow-hidden flex">
                <div
                  className="bg-emerald-600 h-full transition-all duration-500"
                  style={{ width: `${scorecard.deepUnderstandingPct}%` }}
                />
                <div
                  className="bg-amber-500 h-full transition-all duration-500"
                  style={{ width: `${scorecard.surfaceMemorizationPct}%` }}
                />
              </div>
            </div>

            {/* Actions: Shareable Verification Link + Preview + XP Banner */}
            <div className="mt-6 pt-5 border-t border-[var(--sq-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                {scorecard.trueComprehensionScore >= 70 ? (
                  <div className="flex items-center gap-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>+500 Scholar XP awarded &amp; &quot;Verified Mastery&quot; badge unlocked in RPG Quests!</span>
                  </div>
                ) : (
                  <div className="text-xs text-[var(--sq-text-muted)]">
                    Score 70% or higher to earn +500 XP and the Verified Mastery badge.
                  </div>
                )}
                {!authUser && (
                  <div className="text-[11px] text-[var(--sq-text-muted)]">
                    Saved locally in Guest Mode.{' '}
                    <button
                      type="button"
                      onClick={() => void signInWithGoogle()}
                      className="font-semibold text-[var(--sq-accent-fg)] underline hover:no-underline cursor-pointer"
                    >
                      Sign in with Google
                    </button>{' '}
                    to publish your public verification certificate to Cloud Firestore.
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 shrink-0">
                <a
                  href={buildWhatsAppDigestUrl({
                    studentName: authUser?.displayName || profile.name,
                    level: calculateLevelInfo(profile.xp).level,
                    title: calculateLevelInfo(profile.xp).title,
                    todayMinutes: todayLoggedMinutes,
                    totalMinutes: sessions.reduce((acc, s) => acc + s.durationMinutes, 0),
                    streakDays: profile.currentStreak,
                    passedViva: scorecard.passedMastery
                      ? {
                          courseCode: activeCourse?.code || 'COURSE',
                          courseName: activeCourse?.name || 'Oral Viva Defense',
                          score: scorecard.trueComprehensionScore,
                          verificationId: scorecard.verificationId,
                        }
                      : null,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Send this verified Oral Viva result and study summary via WhatsApp"
                  className="w-full sm:w-auto min-h-[42px] flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-950/50 border border-emerald-400/50 hover:bg-emerald-200/80 dark:hover:bg-emerald-900/60 rounded-xl transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Share via WhatsApp</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopyReport}
                  className="w-full sm:w-auto min-h-[42px] flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-[var(--sq-text)] bg-[var(--sq-canvas)] border border-[var(--sq-border-strong)] hover:border-[var(--sq-accent)] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedReport ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5 text-[var(--sq-accent-fg)]" />}
                  <span>{copiedReport ? 'Link Copied!' : 'Copy Verification Link'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenVerificationModal}
                  className="w-full sm:w-auto min-h-[42px] flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[var(--sq-text)] bg-[var(--sq-canvas)] border border-[var(--sq-border-strong)] hover:border-[var(--sq-accent)] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--sq-accent-fg)]" />
                  <span>Preview Certificate</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('quests')}
                  className="w-full sm:w-auto min-h-[42px] flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[var(--sq-accent)] hover:bg-[var(--sq-accent-hover)] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>View RPG Quests</span>
                </button>
              </div>
            </div>

            {/* Google Workspace Ecosystem Actions: Calendar Revision & Google Docs Export */}
            <div className="mt-5 pt-5 border-t border-[var(--sq-border)] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--sq-accent-fg)]">
                    Google Workspace Remediation &amp; Export
                  </h4>
                  <p className="text-[11px] text-[var(--sq-text-muted)] mt-0.5">
                    Book tomorrow&apos;s 30-minute weak-topic revision on Google Calendar or save this Forensic Scorecard to Google Docs.
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleScheduleRevision()}
                  disabled={isSchedulingCalendar}
                  className="w-full sm:w-auto min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[var(--sq-text)] bg-[var(--sq-canvas)] border border-[var(--sq-border-strong)] hover:border-[var(--sq-accent)] rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isSchedulingCalendar ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[var(--sq-accent-fg)]" />
                  ) : (
                    <CalendarPlus className="w-4 h-4 text-[var(--sq-accent-fg)]" />
                  )}
                  <span>
                    {isSchedulingCalendar
                      ? 'Scheduling Revision...'
                      : 'Schedule Weak-Topic Revision (Google Calendar)'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleExportToGoogleDocs()}
                  disabled={isExportingDoc}
                  className="w-full sm:w-auto min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[var(--sq-text)] bg-[var(--sq-canvas)] border border-[var(--sq-border-strong)] hover:border-[var(--sq-accent)] rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isExportingDoc ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[var(--sq-accent-fg)]" />
                  ) : (
                    <FileText className="w-4 h-4 text-[var(--sq-accent-fg)]" />
                  )}
                  <span>
                    {isExportingDoc
                      ? 'Exporting to Google Docs...'
                      : 'Export Scorecard to Google Docs'}
                  </span>
                </button>
              </div>

              {/* Confirmation Badges with Direct Links */}
              {(calendarResult || docsResult) && (
                <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 pt-1">
                  {calendarResult && (
                    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-400/50 text-xs">
                      <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200 min-w-0">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span className="font-semibold truncate">
                          {calendarResult.mode === 'google'
                            ? 'Scheduled in Google Calendar'
                            : 'Downloaded .ics Revision Event'}
                        </span>
                      </div>
                      <a
                        href={calendarResult.htmlLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300 hover:underline shrink-0"
                      >
                        <span>{calendarResult.mode === 'google' ? 'View Event' : 'Add to Calendar'}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}

                  {docsResult && (
                    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-400/50 text-xs">
                      <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200 min-w-0">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span className="font-semibold truncate">
                          {docsResult.mode === 'google'
                            ? 'Saved to Google Docs'
                            : 'Printable Scorecard Ready'}
                        </span>
                      </div>
                      {docsResult.mode === 'google' && docsResult.docUrl ? (
                        <a
                          href={docsResult.docUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300 hover:underline shrink-0"
                        >
                          <span>Open Doc</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowPrintableFallback((prev) => !prev)}
                          className="font-bold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer shrink-0"
                        >
                          {showPrintableFallback ? 'Hide Preview' : 'Show Preview'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Printable / Copyable Scorecard Fallback View when Google Docs OAuth is declined */}
              {showPrintableFallback && (
                <div className="p-4 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border-strong)] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="text-xs font-bold text-[var(--sq-text)]">
                      Printable / Copyable Scorecard Document (Offline Fallback)
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyFallbackDoc}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-lg bg-[var(--sq-subtle)] text-[var(--sq-text)] hover:bg-[var(--sq-elevated)] transition-colors cursor-pointer"
                      >
                        {copiedFallbackDoc ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedFallbackDoc ? 'Copied!' : 'Copy Full Document'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadTxtDoc}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-lg bg-[var(--sq-subtle)] text-[var(--sq-text)] hover:bg-[var(--sq-elevated)] transition-colors cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>Download .txt</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-lg bg-[var(--sq-accent)] text-white hover:bg-[var(--sq-accent-hover)] transition-colors cursor-pointer"
                      >
                        <Printer className="w-3 h-3" />
                        <span>Print / Save PDF</span>
                      </button>
                    </div>
                  </div>
                  <pre className="max-h-64 overflow-auto p-3 rounded-lg bg-[var(--sq-surface)] border border-[var(--sq-border)] text-[11px] font-mono leading-relaxed text-[var(--sq-text)] whitespace-pre-wrap">
                    {buildPlainTextScorecardDocument({
                      courseName: activeCourse?.name || 'Oral Viva Defense',
                      courseCode: activeCourse?.code || 'COURSE',
                      materialName,
                      scorecard,
                      transcript,
                    })}
                  </pre>
                </div>
              )}
            </div>
          </div>

          {/* Blindspots & Strengths Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Exact Concept Blindspots */}
            <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-[var(--sq-accent-fg)]" />
                <h4 className="font-bold text-base text-[var(--sq-text)] font-display">
                  Exact Concept Blindspots
                </h4>
              </div>

              {scorecard.conceptBlindspots.length === 0 ? (
                <p className="text-xs text-[var(--sq-text-muted)]">
                  No critical concept blindspots identified.
                </p>
              ) : (
                <div className="space-y-3">
                  {scorecard.conceptBlindspots.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-xs sm:text-sm text-[var(--sq-text)]">
                          {item.concept}
                        </span>
                        <span className="text-[11px] font-mono font-semibold text-[var(--sq-accent-fg)]">
                          {item.citation}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--sq-text-secondary)] mt-1.5 leading-relaxed">
                        {item.explanation}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Strengths & Viva Review */}
            <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <h4 className="font-bold text-base text-[var(--sq-text)] font-display">
                  Demonstrated Strengths &amp; Turn Audit
                </h4>
              </div>

              <div className="space-y-2">
                {scorecard.strengths.map((str, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-400/40 text-xs text-emerald-800 dark:text-emerald-200"
                  >
                    {str}
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-[var(--sq-border)] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[var(--sq-text-muted)]">
                    {transcript.length}-Question Defense Audit
                  </div>
                  <span className="text-[11px] text-[var(--sq-text-muted)]">
                    Click any turn to inspect full Q&amp;A
                  </span>
                </div>
                {transcript.map((turn, idx) => {
                  const isExpanded = expandedTurnNumbers.includes(turn.questionNumber);
                  return (
                    <div
                      key={`scorecard-turn-${turn.questionNumber}-${idx}`}
                      className="rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => toggleTurnExpanded(turn.questionNumber)}
                        aria-expanded={isExpanded}
                        className="w-full p-3 flex items-center justify-between gap-2.5 text-left hover:bg-[var(--sq-subtle)] transition-colors cursor-pointer text-xs"
                      >
                        <span className="truncate font-semibold text-[var(--sq-text)]">
                          Q{turn.questionNumber}: {turn.question}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          {turn.bluffDetected ? (
                            <span className="text-[11px] font-bold text-red-700 dark:text-red-300">
                              Bluff Alert
                            </span>
                          ) : (
                            <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                              {turn.depthScore}%
                            </span>
                          )}
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4 text-[var(--sq-text-muted)]" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-[var(--sq-text-muted)]" />
                          )}
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="px-3.5 pb-3.5 pt-2 border-t border-[var(--sq-border)] space-y-2.5 text-xs">
                          <div>
                            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--sq-text-muted)]">
                              Full Question
                            </div>
                            <p className="mt-0.5 text-[var(--sq-text)] leading-relaxed font-medium">
                              {turn.question}
                            </p>
                          </div>

                          <div className="p-2.5 rounded-lg bg-[var(--sq-surface)] border border-[var(--sq-border)]">
                            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--sq-text-muted)]">
                              Your Exact Answer
                            </div>
                            <p className="mt-0.5 text-[var(--sq-text-secondary)] leading-relaxed">
                              {turn.answer}
                            </p>
                          </div>

                          <div
                            className={`p-2.5 rounded-lg border leading-relaxed ${
                              turn.bluffDetected
                                ? 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-400/40 text-amber-900 dark:text-amber-200'
                                : 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-400/40 text-emerald-800 dark:text-emerald-200'
                            }`}
                          >
                            <span className="font-bold">Examiner Critique ({turn.depthScore}%): </span>
                            {turn.bluffReason || 'Evaluated against submitted material anchors.'}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Verified Study Resources (Grounded via Google Search) */}
          <div className="bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[var(--sq-accent-soft)] text-[var(--sq-accent-fg)] flex items-center justify-center shrink-0">
                  <Globe className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-base text-[var(--sq-text)] font-display">
                    Verified Study Resources (Grounded via Google Search)
                  </h4>
                  <p className="text-xs text-[var(--sq-text-muted)] mt-0.5">
                    {scorecard.resourceMode === 'advanced'
                      ? 'Perfect defense with zero blindspots! Explore these authoritative advanced-topic resources for deeper mastery.'
                      : 'Authoritative references matched directly to your identified concept blindspots.'}
                  </p>
                </div>
              </div>
              {scorecard.resourceMode === 'advanced' && (
                <span className="self-start sm:self-center text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                  Advanced Mastery Track
                </span>
              )}
            </div>

            {scorecard.groundedResources && scorecard.groundedResources.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {scorecard.groundedResources.map((resource, idx) => (
                  <a
                    key={`${resource.uri}-${idx}`}
                    href={resource.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group p-4 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] hover:border-[var(--sq-accent)] transition-colors flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="inline-block text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-[var(--sq-subtle)] text-[var(--sq-accent-fg)] border border-[var(--sq-border)] truncate max-w-[200px]">
                          {resource.domain}
                        </span>
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-[var(--sq-text)] group-hover:text-[var(--sq-accent-fg)] mt-1.5 line-clamp-2 transition-colors">
                        {resource.title}
                      </div>
                    </div>
                    <ExternalLink className="w-4 h-4 text-[var(--sq-text-muted)] group-hover:text-[var(--sq-accent-fg)] shrink-0 mt-1 transition-colors" />
                  </a>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-xs text-[var(--sq-text-muted)]">
                No direct web grounding links were returned for this session. Use the suggested Google Search topics below to review authoritative references.
              </div>
            )}

            {scorecard.webSearchQueries && scorecard.webSearchQueries.length > 0 && (
              <div className="pt-3 border-t border-[var(--sq-border)] flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-[var(--sq-text-muted)] flex items-center gap-1 mr-1">
                  <Search className="w-3 h-3" />
                  Search Suggestions:
                </span>
                {scorecard.webSearchQueries.map((query, idx) => (
                  <a
                    key={idx}
                    href={`https://www.google.com/search?q=${encodeURIComponent(query)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-lg bg-[var(--sq-canvas)] border border-[var(--sq-border)] text-[var(--sq-text-secondary)] hover:border-[var(--sq-accent)] hover:text-[var(--sq-accent-fg)] transition-colors"
                  >
                    <span>{query}</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
