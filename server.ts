import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { GoogleGenAI, Type } from '@google/genai';
import {
  generateFailsafeClarification,
  generateFailsafeEvaluate,
  generateFailsafeScorecard,
  generateFailsafeStart,
  getCuratedGroundedResources,
} from './src/utils/vivaFailsafe.ts';
import type { GroundedResource, VivaTurn } from './src/types/index.ts';

const PORT = Number(process.env.PORT) || 3000;

const GEMINI_FALLBACK_CASCADE = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
] as const;

const CASCADE_RETRY_DELAY_MS = 800;

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'text/plain',
  'text/markdown',
  'text/x-c++src',
  'text/x-csrc',
  'text/x-python',
  'application/javascript',
  'text/javascript',
]);

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/aac',
  'audio/x-m4a',
  'audio/flac',
]);

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function hasConfiguredApiKey(): boolean {
  const apiKey = process.env.GEMINI_API_KEY;
  return Boolean(apiKey && apiKey.trim() !== '' && apiKey !== 'MY_GEMINI_API_KEY');
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractHttpStatus(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const record = err as { status?: unknown; code?: unknown; cause?: { status?: unknown; code?: unknown } };
  if (typeof record.status === 'number') return record.status;
  if (typeof record.code === 'number') return record.code;
  if (typeof record.cause?.status === 'number') return record.cause.status;
  return undefined;
}

function isCascadeRetryableError(err: unknown): boolean {
  const status = extractHttpStatus(err);
  if (status === 503 || status === 429 || status === 404 || status === 500 || status === 502 || status === 504) {
    return true;
  }
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('quota') ||
    msg.includes('404') ||
    msg.includes('not_found') ||
    msg.includes('fetch failed') ||
    msg.includes('network') ||
    msg.includes('econnreset') ||
    msg.includes('econnrefused') ||
    msg.includes('etimedout') ||
    msg.includes('enotfound') ||
    msg.includes('socket hang up')
  );
}

interface MaterialInput {
  materialName: string;
  materialType: 'text' | 'file';
  textContent?: string;
  fileDataBase64?: string;
  mimeType?: string;
}

function truncateText(text: string, maxLen: number): string {
  const clean = text.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 3)}...`;
}

function buildCompactHistory(transcript: Array<Partial<VivaTurn>> = []): string {
  if (!Array.isArray(transcript) || transcript.length === 0) return '(None yet)';
  return transcript
    .slice(-4)
    .map(
      (t) =>
        `Q${t.questionNumber}: ${truncateText(t.question || '', 140)}\nAns: ${truncateText(t.answer || '', 180)}\nAudit: ${
          t.bluffDetected ? `BLUFF (${truncateText(t.bluffReason || '', 90)})` : `OK (${t.depthScore ?? 70}%)`
        }`
    )
    .join('\n---\n');
}

function buildMaterialParts(material: MaterialInput): Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> {
  const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];

  if (material.materialType === 'file' && material.fileDataBase64 && material.mimeType) {
    const cleanMime = material.mimeType.toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(cleanMime)) {
      throw new Error(`Unsupported file MIME type: ${material.mimeType}`);
    }
    const base64Clean = material.fileDataBase64.includes(',')
      ? material.fileDataBase64.split(',')[1]
      : material.fileDataBase64;

    if (base64Clean.length > 14_000_000) {
      throw new Error('Uploaded file exceeds maximum allowed size (10MB).');
    }

    parts.push({
      inlineData: {
        mimeType: cleanMime === 'image/jpg' ? 'image/jpeg' : cleanMime,
        data: base64Clean,
      },
    });
    const extraNotes = (material.textContent || '').trim();
    const hasCustomNotes =
      extraNotes.length > 0 &&
      !extraNotes.startsWith('Attached exam artifact:') &&
      !extraNotes.startsWith('[Attached PDF/Image');
    parts.push({
      text: `Attached Material File: "${material.materialName}".
STRICT GROUNDING MANDATE: Inspect the actual pages, slides, text, diagrams, equations, or code inside this attached file. Generate 100% of your questions, anchors, citations, and grading ONLY from "${material.materialName}". NEVER invent or ask about Binary Search Trees, Lab 7, or unrelated sample problems unless they actually appear in this file.${
        hasCustomNotes ? `\nInstructor Context / Notes:\n${extraNotes.slice(0, 3000)}` : ''
      }`,
    });
  } else {
    const rawText = (material.textContent || '').trim();
    if (!rawText) {
      throw new Error('No study material text or file was provided.');
    }
    // Keep material compact for free-tier TPM limits while preserving line citations
    const cappedText = rawText.length > 6500 ? rawText.slice(0, 6500) : rawText;
    const numberedLines = cappedText
      .split('\n')
      .slice(0, 220)
      .map((line, idx) => `${String(idx + 1).padStart(3, ' ')} | ${line}`)
      .join('\n');

    parts.push({
      text: `Study Material ("${material.materialName}"):\n\`\`\`\n${numberedLines}\n\`\`\`\nSTRICT GROUNDING MANDATE: Generate 100% of your questions, anchors, citations, and grading ONLY from "${material.materialName}" above.`,
    });
  }

  return parts;
}

/**
 * Layer 1: Unified free-tier multi-model fallback cascade.
 * Tries models in exact order:
 * 1) gemini-3.5-flash-lite
 * 2) gemini-3.1-flash-lite
 * 3) gemini-3.8-flash
 * 4) gemini-3.6-flash
 * Waits 800ms on 503/429/404/network errors before retrying the next model.
 */
async function callGeminiWithFallback(payload: {
  ai?: GoogleGenAI;
  contents: unknown;
  config: Record<string, unknown>;
}) {
  const ai = payload.ai || getAiClient();
  let lastError: unknown;

  for (let i = 0; i < GEMINI_FALLBACK_CASCADE.length; i++) {
    const model = GEMINI_FALLBACK_CASCADE[i];
    try {
      return await ai.models.generateContent({
        model,
        contents: payload.contents as never,
        config: payload.config as never,
      });
    } catch (err: unknown) {
      lastError = err;
      const hasNext = i < GEMINI_FALLBACK_CASCADE.length - 1;
      if (hasNext && isCascadeRetryableError(err)) {
        await delay(CASCADE_RETRY_DELAY_MS);
        continue;
      }
      if (!isCascadeRetryableError(err)) {
        throw err;
      }
    }
  }

  throw lastError || new Error('All Gemini models in fallback cascade failed.');
}

function parseJsonSafe<T>(raw: string | undefined, fallbackError: string): T {
  if (!raw) {
    throw new Error(fallbackError);
  }
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

function validateWebResources(
  candidates: Array<{ title?: string; uri?: string; domain?: string }>
): GroundedResource[] {
  const seen = new Set<string>();
  const validated: GroundedResource[] = [];

  for (const item of candidates) {
    const rawUri = (item?.uri || '').trim();
    if (!rawUri) continue;
    try {
      const parsedUrl = new URL(rawUri);
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') continue;
      if (seen.has(rawUri)) continue;
      seen.add(rawUri);
      const domain = parsedUrl.hostname.replace(/^www\./i, '');
      validated.push({
        title: (item?.title || '').trim() || domain,
        uri: rawUri,
        domain,
      });
    } catch {
      // skip invalid URL
    }
  }
  return validated;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  // 1. Start Oral Viva -> Analyze material & generate Question 1
  app.post('/api/viva/start', async (req: Request, res: Response) => {
    const { courseCode, courseName, material, demoFailsafe, questionCount } = req.body as {
      courseCode?: string;
      courseName?: string;
      material?: MaterialInput;
      demoFailsafe?: boolean;
      questionCount?: number;
    };

    const totalQuestions = [3, 4, 5].includes(Number(questionCount)) ? Number(questionCount) : 4;

    if (!material) {
      res.status(400).json({ error: 'Study material payload is required.' });
      return;
    }

    if (demoFailsafe || !hasConfiguredApiKey()) {
      res.json(generateFailsafeStart({ courseCode, courseName, material }));
      return;
    }

    try {
      const materialParts = buildMaterialParts(material);

      const promptPart = {
        text: `Course: ${courseCode || 'COURSE'} — ${courseName || 'Academic Course'}.
Target Material: "${material.materialName}".
You are conducting a strict ${totalQuestions}-question oral viva (proof-of-knowledge defense).
Identify 3-5 concrete anchors (slide numbers, page sections, line numbers, functions, equations, diagram labels, or concepts) directly inside "${material.materialName}".
Craft Question 1 of ${totalQuestions} referencing a specific detail in "${material.materialName}" and asking *why* or *how* it works (not a trivial definition). Never invent Binary Search Trees or Lab 7 if they are not in "${material.materialName}". Keep it concise (1-3 sentences) for voice playback.`,
      };

      const response = await callGeminiWithFallback({
        contents: { parts: [...materialParts, promptPart] },
        config: {
          systemInstruction:
            `You are a strict, forensic university oral viva examiner. Ground 100% of every question and anchor in exact details inside "${material.materialName}". Never reference unrelated sample topics.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              materialSummary: {
                type: Type.STRING,
                description: '1-2 sentence summary of what was detected in the student material.',
              },
              keyAnchors: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 to 5 specific line numbers, functions, or concept anchors found in the material.',
              },
              question: {
                type: Type.STRING,
                description: 'Question 1 of 4, crisp and directly grounded in the material.',
              },
            },
            required: ['materialSummary', 'keyAnchors', 'question'],
          },
        },
      });

      const parsed = parseJsonSafe<{
        materialSummary: string;
        keyAnchors: string[];
        question: string;
      }>(response.text, 'Failed to generate initial viva question.');

      res.json({
        materialSummary: parsed.materialSummary,
        keyAnchors: parsed.keyAnchors || [],
        questionNumber: 1,
        question: parsed.question,
        usedFailsafe: false,
      });
    } catch {
      // Layer 4: Judge-Proof Failsafe fallback if all 4 live Gemini models fail
      res.json(generateFailsafeStart({ courseCode, courseName, material }));
    }
  });

  // 2. Evaluate Student Answer + Bluff Detection + Generate Next Question (if Q < totalQuestions)
  app.post('/api/viva/evaluate', async (req: Request, res: Response) => {
    const {
      courseCode,
      courseName,
      material,
      transcript,
      currentQuestionNumber,
      currentQuestion,
      studentAnswer,
      demoFailsafe,
      questionCount,
    } = req.body as {
      courseCode?: string;
      courseName?: string;
      material?: MaterialInput;
      transcript?: VivaTurn[];
      currentQuestionNumber?: number;
      currentQuestion?: string;
      studentAnswer?: string;
      demoFailsafe?: boolean;
      questionCount?: number;
    };

    if (!material || !currentQuestion || !studentAnswer?.trim()) {
      res.status(400).json({ error: 'Material, current question, and student answer are required.' });
      return;
    }

    const totalQuestions = [3, 4, 5].includes(Number(questionCount)) ? Number(questionCount) : 4;
    const qNum = Number(currentQuestionNumber) || 1;
    const isFinalQuestion = qNum >= totalQuestions;

    if (demoFailsafe || !hasConfiguredApiKey()) {
      res.json(
        generateFailsafeEvaluate({
          courseCode,
          courseName,
          material,
          transcript,
          currentQuestionNumber: qNum,
          currentQuestion,
          studentAnswer: studentAnswer.trim(),
          questionCount: totalQuestions,
        })
      );
      return;
    }

    try {
      const materialParts = buildMaterialParts(material);
      const historyText = buildCompactHistory(transcript);

      const promptPart = {
        text: `Course: ${courseCode || 'COURSE'} — ${courseName || 'Academic Course'}.
Target Material: "${material.materialName}".
Evaluating Question ${qNum} of ${totalQuestions}.

Compact History:
${historyText}

Q${qNum}: ${truncateText(currentQuestion, 260)}
Student Answer: ${truncateText(studentAnswer.trim(), 700)}

Task:
1. Evaluate depth and accuracy strictly against "${material.materialName}".
2. BLUFF DETECTION: bluffDetected=true if vague, evasive, circular, buzzword-heavy, or generic textbook definition without explaining exact logic/edge cases/details from "${material.materialName}".
3. Provide concise 1-2 sentence bluffReason.
4. Provide depthScore (integer 0-100).
5. ${
          isFinalQuestion
            ? `Question ${totalQuestions} complete: set nextQuestion to "".`
            : `Generate Question ${qNum + 1} of ${totalQuestions} (1-3 sentences) grounded strictly inside "${material.materialName}". Never introduce outside sample problems (like BST or Lab 7) unless present in "${material.materialName}". If bluffDetected=true, probe the exact behavior or edge case where they bluffed; otherwise advance to another concrete anchor from "${material.materialName}".`
        }`,
      };

      const response = await callGeminiWithFallback({
        contents: { parts: [...materialParts, promptPart] },
        config: {
          systemInstruction:
            `You are a strict forensic oral viva examiner performing real-time bluff detection strictly grounded in "${material.materialName}".`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              bluffDetected: { type: Type.BOOLEAN },
              bluffReason: { type: Type.STRING },
              depthScore: { type: Type.INTEGER },
              nextQuestion: { type: Type.STRING },
            },
            required: ['bluffDetected', 'bluffReason', 'depthScore', 'nextQuestion'],
          },
        },
      });

      const parsed = parseJsonSafe<{
        bluffDetected: boolean;
        bluffReason: string;
        depthScore: number;
        nextQuestion: string;
      }>(response.text, 'Failed to evaluate answer.');

      res.json({
        bluffDetected: Boolean(parsed.bluffDetected),
        bluffReason: parsed.bluffReason,
        depthScore: Math.max(0, Math.min(100, Math.round(parsed.depthScore ?? 50))),
        isComplete: isFinalQuestion,
        nextQuestionNumber: isFinalQuestion ? null : qNum + 1,
        nextQuestion: isFinalQuestion ? '' : parsed.nextQuestion,
        usedFailsafe: false,
      });
    } catch {
      // Layer 4: Judge-Proof Failsafe fallback if all 4 live Gemini models fail
      res.json(
        generateFailsafeEvaluate({
          courseCode,
          courseName,
          material,
          transcript,
          currentQuestionNumber: qNum,
          currentQuestion,
          studentAnswer: studentAnswer.trim(),
          questionCount: totalQuestions,
        })
      );
    }
  });

  // 2b. Native Gemini Audio Recording -> Transcribe + Evaluate Spoken Explanation + Bluff Detection
  app.post('/api/viva/evaluate-audio', async (req: Request, res: Response) => {
    const {
      courseCode,
      courseName,
      material,
      transcript,
      currentQuestionNumber,
      currentQuestion,
      audioDataBase64,
      audioMimeType,
      demoFailsafe,
      questionCount,
    } = req.body as {
      courseCode?: string;
      courseName?: string;
      material?: MaterialInput;
      transcript?: VivaTurn[];
      currentQuestionNumber?: number;
      currentQuestion?: string;
      audioDataBase64?: string;
      audioMimeType?: string;
      demoFailsafe?: boolean;
      questionCount?: number;
    };

    if (!material || !currentQuestion || !audioDataBase64) {
      res.status(400).json({ error: 'Material, current question, and recorded audio are required.' });
      return;
    }

    const rawMime = (audioMimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
    const normalizedMime = rawMime === 'video/webm' ? 'audio/webm' : rawMime;
    if (!ALLOWED_AUDIO_MIME_TYPES.has(normalizedMime)) {
      res.status(400).json({ error: `Unsupported audio MIME type: ${audioMimeType || 'unknown'}` });
      return;
    }

    const base64Audio = audioDataBase64.includes(',')
      ? audioDataBase64.split(',')[1]
      : audioDataBase64;

    if (!base64Audio || base64Audio.length > 14_000_000) {
      res.status(400).json({ error: 'Recorded audio is empty or exceeds maximum size (10MB).' });
      return;
    }

    if (demoFailsafe || !hasConfiguredApiKey()) {
      res.status(503).json({
        error: 'Audio transcription requires live Gemini connectivity — please type your answer below.',
      });
      return;
    }

    const totalQuestions = [3, 4, 5].includes(Number(questionCount)) ? Number(questionCount) : 4;
    const qNum = Number(currentQuestionNumber) || 1;
    const isFinalQuestion = qNum >= totalQuestions;

    try {
      const materialParts = buildMaterialParts(material);
      const historyText = buildCompactHistory(transcript);

      const audioPart = {
        inlineData: {
          mimeType: normalizedMime,
          data: base64Audio,
        },
      };

      const promptPart = {
        text: `Course: ${courseCode || 'COURSE'} — ${courseName || 'Academic Course'}.
Target Material: "${material.materialName}".
Evaluating Spoken Viva Answer for Question ${qNum} of ${totalQuestions}.

Compact History:
${historyText}

Active Question ${qNum}: ${truncateText(currentQuestion, 260)}

Task:
1. Listen carefully to the attached student audio recording and produce an accurate verbatim "transcription", preserving exact programming, mathematical, and domain terminology. If the audio is silent or unintelligible, return "" for transcription.
2. Evaluate the depth and accuracy of that spoken answer strictly against "${material.materialName}".
3. BLUFF DETECTION: bluffDetected=true if vague, evasive, circular, buzzword-heavy, or generic textbook definition without explaining exact logic/edge cases/details from "${material.materialName}".
4. Provide a concise 1-2 sentence bluffReason and depthScore (integer 0-100).
5. ${
          isFinalQuestion
            ? `Question ${totalQuestions} complete: set nextQuestion to "".`
            : `Generate Question ${qNum + 1} of ${totalQuestions} (1-3 sentences) grounded strictly in "${material.materialName}". Never introduce unrelated BST/Lab 7 prompts unless present in "${material.materialName}". If bluffDetected=true, probe the exact behavior or edge case where they bluffed; otherwise advance to another concrete anchor.`
        }`,
      };

      const response = await callGeminiWithFallback({
        contents: { parts: [...materialParts, audioPart, promptPart] },
        config: {
          systemInstruction:
            `You are a strict forensic university oral viva examiner. Accurately transcribe technical terminology from student audio and perform real-time bluff detection strictly against "${material.materialName}".`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              transcription: { type: Type.STRING },
              bluffDetected: { type: Type.BOOLEAN },
              bluffReason: { type: Type.STRING },
              depthScore: { type: Type.INTEGER },
              nextQuestion: { type: Type.STRING },
            },
            required: ['transcription', 'bluffDetected', 'bluffReason', 'depthScore', 'nextQuestion'],
          },
        },
      });

      const parsed = parseJsonSafe<{
        transcription: string;
        bluffDetected: boolean;
        bluffReason: string;
        depthScore: number;
        nextQuestion: string;
      }>(response.text, 'Failed to transcribe and evaluate spoken answer.');

      const cleanTranscript = (parsed.transcription || '').trim();
      if (!cleanTranscript) {
        res.json({
          emptyTranscript: true,
          transcription: '',
        });
        return;
      }

      res.json({
        emptyTranscript: false,
        transcription: cleanTranscript,
        bluffDetected: Boolean(parsed.bluffDetected),
        bluffReason: parsed.bluffReason,
        depthScore: Math.max(0, Math.min(100, Math.round(parsed.depthScore ?? 50))),
        isComplete: isFinalQuestion,
        nextQuestionNumber: isFinalQuestion ? null : qNum + 1,
        nextQuestion: isFinalQuestion ? '' : parsed.nextQuestion,
        usedFailsafe: false,
      });
    } catch {
      res.status(503).json({
        error: 'Live audio transcription is temporarily unavailable — please type your answer below.',
      });
    }
  });

  // 3. Generate Forensic Competency Scorecard after 4 questions (with Safe Google Search Grounding Fallback)
  app.post('/api/viva/scorecard', async (req: Request, res: Response) => {
    const { courseCode, courseName, material, transcript, demoFailsafe } = req.body as {
      courseCode?: string;
      courseName?: string;
      material?: MaterialInput;
      transcript?: VivaTurn[];
      demoFailsafe?: boolean;
    };

    if (!material || !Array.isArray(transcript) || transcript.length === 0) {
      res.status(400).json({ error: 'Material and completed transcript are required.' });
      return;
    }

    if (demoFailsafe || !hasConfiguredApiKey()) {
      res.json(
        generateFailsafeScorecard({
          courseCode,
          courseName,
          material,
          transcript,
        })
      );
      return;
    }

    type ParsedScorecard = {
      trueComprehensionScore: number;
      deepUnderstandingPct: number;
      surfaceMemorizationPct: number;
      verdict: string;
      summary: string;
      conceptBlindspots: Array<{ concept: string; citation: string; explanation: string }>;
      strengths: string[];
      recommendedResources?: Array<{ title?: string; uri?: string; domain?: string }>;
    };

    try {
      const ai = getAiClient();
      const materialParts = buildMaterialParts(material);
      const compactTranscript = buildCompactHistory(transcript);

      const turnCount = transcript.length;
      const basePromptText = `Course: ${courseCode || 'COURSE'} — ${courseName || 'Academic Course'}.
Material: ${material.materialName}

Compact ${turnCount}-Question Oral Viva Audit:
${compactTranscript}`;

      let parsed: ParsedScorecard | null = null;
      let groundedResources: GroundedResource[] = [];
      let webSearchQueries: string[] = [];
      let groundingFallback = false;

      // Layer 3 Step A: Attempt Google Search Grounding first (without responseSchema/responseMimeType)
      try {
        const searchResponse = await callGeminiWithFallback({
          ai,
          contents: {
            parts: [
              ...materialParts,
              {
                text: `${basePromptText}

Instructions:
1. Evaluate comprehension forensically across all ${turnCount} questions.
2. Use the Google Search tool to find real authoritative study resources (cppreference, MDN, docs.python.org, GeeksforGeeks, or university guides):
   - If score < 100 or blindspots exist, target those Concept Blindspots.
   - If 100% with zero blindspots, set "conceptBlindspots" to [] and search advanced-topic resources.
3. Output a SINGLE valid JSON object wrapped in \`\`\`json ... \`\`\` fences:
{
  "trueComprehensionScore": <integer 0-100>,
  "deepUnderstandingPct": <integer 0-100>,
  "surfaceMemorizationPct": <integer 0-100, sums to 100>,
  "verdict": "<Verified Mastery | Competent Mastery | Developing Mastery | Surface Recall Detected>",
  "summary": "<2-3 sentence forensic evaluation>",
  "conceptBlindspots": [{"concept": "...", "citation": "...", "explanation": "..."}],
  "strengths": ["...", "..."]
}`,
              },
            ],
          },
          config: {
            systemInstruction:
              'You are a strict university oral examination board producing a forensic scorecard grounded via Google Search.',
            tools: [{ googleSearch: {} }],
          },
        });

        const candidate = searchResponse.candidates?.[0] as
          | {
              groundingMetadata?: {
                groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
                webSearchQueries?: string[];
              };
            }
          | undefined;

        const rawChunks = candidate?.groundingMetadata?.groundingChunks || [];
        groundedResources = validateWebResources(
          rawChunks.map((c) => ({ title: c?.web?.title, uri: c?.web?.uri }))
        );

        webSearchQueries = Array.from(
          new Set(
            (candidate?.groundingMetadata?.webSearchQueries || [])
              .map((q) => q.trim())
              .filter(Boolean)
          )
        ).slice(0, 6);

        const rawText = (searchResponse.text || '').trim();
        const fencedMatch = rawText.match(/```json\s*([\s\S]*?)```/i) || rawText.match(/```\s*([\s\S]*?)```/i);
        const candidateJson = fencedMatch ? fencedMatch[1].trim() : rawText;

        try {
          parsed = JSON.parse(candidateJson) as ParsedScorecard;
        } catch {
          const firstBrace = rawText.indexOf('{');
          const lastBrace = rawText.lastIndexOf('}');
          if (firstBrace !== -1 && lastBrace > firstBrace) {
            try {
              parsed = JSON.parse(rawText.slice(firstBrace, lastBrace + 1)) as ParsedScorecard;
            } catch {
              parsed = null;
            }
          }
        }
      } catch {
        // Layer 3 Step B: googleSearch failed (permission/quota/tool error) -> fall back cleanly below
        groundingFallback = true;
      }

      // If googleSearch failed OR returned unparsed JSON OR 0 grounded chunks, run clean JSON fallback with official documentation URLs
      if (!parsed || groundedResources.length === 0) {
        if (!parsed) {
          groundingFallback = true;
        }
        const jsonFallbackResp = await callGeminiWithFallback({
          ai,
          contents: {
            parts: [
              ...materialParts,
              {
                text: `${basePromptText}

Produce the Forensic Competency Scorecard JSON AND recommend 3-4 verified official documentation URLs (strictly real canonical docs on en.cppreference.com, developer.mozilla.org, docs.python.org, www.geeksforgeeks.org, or ocw.mit.edu) targeting any Concept Blindspots (or advanced mastery topics if 100%).`,
              },
            ],
          },
          config: {
            systemInstruction:
              'Return a strict Forensic Competency Scorecard JSON object with verified official documentation links.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                trueComprehensionScore: { type: Type.INTEGER },
                deepUnderstandingPct: { type: Type.INTEGER },
                surfaceMemorizationPct: { type: Type.INTEGER },
                verdict: { type: Type.STRING },
                summary: { type: Type.STRING },
                conceptBlindspots: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      concept: { type: Type.STRING },
                      citation: { type: Type.STRING },
                      explanation: { type: Type.STRING },
                    },
                    required: ['concept', 'citation', 'explanation'],
                  },
                },
                strengths: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                recommendedResources: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      uri: { type: Type.STRING },
                      domain: { type: Type.STRING },
                    },
                    required: ['title', 'uri', 'domain'],
                  },
                },
              },
              required: [
                'trueComprehensionScore',
                'deepUnderstandingPct',
                'surfaceMemorizationPct',
                'verdict',
                'summary',
                'conceptBlindspots',
                'strengths',
                'recommendedResources',
              ],
            },
          },
        });

        const fallbackParsed = parseJsonSafe<ParsedScorecard>(
          jsonFallbackResp.text,
          'Failed to parse scorecard JSON.'
        );

        if (!parsed) {
          parsed = fallbackParsed;
        }
        if (groundedResources.length === 0 && Array.isArray(fallbackParsed.recommendedResources)) {
          groundedResources = validateWebResources(fallbackParsed.recommendedResources);
          if (groundedResources.length > 0) {
            groundingFallback = true;
          }
        }
      }

      const score = Math.max(0, Math.min(100, Math.round(parsed.trueComprehensionScore ?? 0)));
      const deepPct = Math.max(0, Math.min(100, Math.round(parsed.deepUnderstandingPct ?? score)));
      const surfacePct = Math.max(0, 100 - deepPct);
      const verificationId = `SQ-VIVA-${crypto.randomBytes(2).toString('hex').toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;
      const blindspots = Array.isArray(parsed.conceptBlindspots) ? parsed.conceptBlindspots : [];
      const resourceMode: 'remediation' | 'advanced' =
        score >= 100 && blindspots.length === 0 ? 'advanced' : 'remediation';

      // Guarantee authoritative documentation resources even if grounding & JSON omitted them
      if (groundedResources.length === 0) {
        const curated = getCuratedGroundedResources({
          material,
          courseCode,
          courseName,
          resourceMode,
          blindspots,
        });
        groundedResources = curated.resources;
        if (webSearchQueries.length === 0) {
          webSearchQueries = curated.queries;
        }
        groundingFallback = true;
      }

      res.json({
        trueComprehensionScore: score,
        deepUnderstandingPct: deepPct,
        surfaceMemorizationPct: surfacePct,
        verdict: parsed.verdict,
        summary: parsed.summary,
        conceptBlindspots: blindspots,
        strengths: parsed.strengths || [],
        verificationId,
        passedMastery: score >= 70,
        generatedAt: new Date().toISOString(),
        groundedResources,
        webSearchQueries,
        resourceMode,
        usedFailsafe: false,
        groundingFallback,
      });
    } catch {
      // Layer 4: Judge-Proof Failsafe fallback if all 4 live Gemini models fail
      res.json(
        generateFailsafeScorecard({
          courseCode,
          courseName,
          material,
          transcript,
        })
      );
    }
  });

  app.post('/api/viva/clarify', async (req: Request, res: Response) => {
    const { courseCode, courseName, question, demoFailsafe } = req.body as {
      courseCode?: string;
      courseName?: string;
      question?: string;
      demoFailsafe?: boolean;
    };

    const trimmedQuestion = String(question || '').trim();
    if (!trimmedQuestion) {
      res.status(400).json({ error: 'Question text is required.' });
      return;
    }

    if (demoFailsafe || !hasConfiguredApiKey()) {
      res.json({
        ...generateFailsafeClarification({
          question: trimmedQuestion,
          courseName,
        }),
        usedFailsafe: true,
      });
      return;
    }

    try {
      const prompt = `A Pakistani university student from an Urdu-medium background is taking an oral exam in ${courseCode || 'COURSE'} (${courseName || 'Academic Study'}).
Examiner's question: "${trimmedQuestion.slice(0, 600)}"

Provide a concise bilingual clarification so the student clearly understands what the examiner is asking and the technical terminology, using a brief everyday analogy if helpful.
CRITICAL RULES:
- Do NOT reveal, solve, or hint at the technical answer itself.
- Keep "romanUrdu" to 1-2 short sentences in natural Pakistani Roman Urdu.
- Keep "urduScript" to 1-2 short sentences in clear Urdu script (اردو).`;

      const response = await callGeminiWithFallback({
        contents: prompt,
        config: {
          temperature: 0.25,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              romanUrdu: { type: Type.STRING },
              urduScript: { type: Type.STRING },
            },
            required: ['romanUrdu', 'urduScript'],
          },
        },
      });

      const parsed = parseJsonSafe<{ romanUrdu: string; urduScript: string }>(
        response.text,
        'Failed to parse clarification JSON.'
      );

      res.json({
        romanUrdu: parsed.romanUrdu,
        urduScript: parsed.urduScript,
        usedFailsafe: false,
      });
    } catch {
      res.json({
        ...generateFailsafeClarification({
          question: trimmedQuestion,
          courseName,
        }),
        usedFailsafe: true,
      });
    }
  });

  const distPath = path.join(process.cwd(), 'dist');
  const isDev = process.env.NODE_ENV === 'development' || !fs.existsSync(path.join(distPath, 'index.html'));

  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudyQuest server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
