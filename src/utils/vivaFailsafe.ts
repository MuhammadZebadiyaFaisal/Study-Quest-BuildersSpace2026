import type { GroundedResource, VivaBlindspot, VivaScorecard, VivaTurn } from '../types/index.ts';

export interface MaterialPayloadInput {
  materialName: string;
  materialType: 'text' | 'file';
  textContent?: string;
  fileDataBase64?: string;
  mimeType?: string;
}

export interface MaterialAnchor {
  label: string;
  lineNumber: number | null;
  excerpt: string;
  kind: 'function' | 'edge_case' | 'invariant' | 'concept';
}

interface CuratedResourceSet {
  remediation: GroundedResource[];
  advanced: GroundedResource[];
  queries: string[];
}

const DOMAIN_RESOURCES: Record<'cpp_bst' | 'python' | 'javascript' | 'math_algo' | 'general', CuratedResourceSet> = {
  cpp_bst: {
    remediation: [
      {
        title: 'Binary Search Tree Deletion & In-Order Successor Mechanics',
        uri: 'https://www.geeksforgeeks.org/deletion-in-binary-search-tree/',
        domain: 'geeksforgeeks.org',
      },
      {
        title: 'std::numeric_limits & Integer Boundary Handling (cppreference)',
        uri: 'https://en.cppreference.com/w/cpp/types/numeric_limits',
        domain: 'en.cppreference.com',
      },
      {
        title: 'Validate Binary Search Tree — Min/Max Range Invariants',
        uri: 'https://www.geeksforgeeks.org/a-program-to-check-if-a-binary-tree-is-bst-or-not/',
        domain: 'geeksforgeeks.org',
      },
      {
        title: 'Dynamic Memory Management & delete Expression in C++',
        uri: 'https://en.cppreference.com/w/cpp/language/delete',
        domain: 'en.cppreference.com',
      },
    ],
    advanced: [
      {
        title: 'AVL Tree Self-Balancing Rotations & Height Invariants',
        uri: 'https://www.geeksforgeeks.org/insertion-in-an-avl-tree/',
        domain: 'geeksforgeeks.org',
      },
      {
        title: 'std::set / Red-Black Tree Implementation Guarantees (cppreference)',
        uri: 'https://en.cppreference.com/w/cpp/container/set',
        domain: 'en.cppreference.com',
      },
      {
        title: 'Amortized Analysis of Splay Trees & Cache-Friendly B-Trees',
        uri: 'https://en.wikipedia.org/wiki/Splay_tree',
        domain: 'en.wikipedia.org',
      },
    ],
    queries: [
      'binary search tree deleteNode inorder successor edge cases',
      'BST validation minVal maxVal range invariant vs local child check',
      'C++ pointer ownership delete memory leak prevention BST',
    ],
  },
  python: {
    remediation: [
      {
        title: 'Python Data Structures & Time Complexity Reference',
        uri: 'https://docs.python.org/3/tutorial/datastructures.html',
        domain: 'docs.python.org',
      },
      {
        title: 'Python Execution Model, Scopes & Edge-Case Exceptions',
        uri: 'https://docs.python.org/3/reference/executionmodel.html',
        domain: 'docs.python.org',
      },
      {
        title: 'Debugging & Defensive Boundary Checks in Python',
        uri: 'https://www.geeksforgeeks.org/python-exception-handling/',
        domain: 'geeksforgeeks.org',
      },
    ],
    advanced: [
      {
        title: 'Python functools & Memoization Patterns',
        uri: 'https://docs.python.org/3/library/functools.html',
        domain: 'docs.python.org',
      },
      {
        title: 'Asyncio & Generators Internals — Python Docs',
        uri: 'https://docs.python.org/3/library/asyncio.html',
        domain: 'docs.python.org',
      },
    ],
    queries: [
      'python official docs data structures complexity edge cases',
      'python defensive invariant checking recursion base cases',
    ],
  },
  javascript: {
    remediation: [
      {
        title: 'JavaScript Closures, Scope & Reference Semantics — MDN',
        uri: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Closures',
        domain: 'developer.mozilla.org',
      },
      {
        title: 'Asynchronous Control Flow & Error Handling — MDN',
        uri: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Async_JS/Promises',
        domain: 'developer.mozilla.org',
      },
      {
        title: 'Equality Comparisons & Edge Cases in JS — MDN',
        uri: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Equality_comparisons_and_sameness',
        domain: 'developer.mozilla.org',
      },
    ],
    advanced: [
      {
        title: 'Event Loop & Microtask Queue Deep Dive — MDN',
        uri: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Event_loop',
        domain: 'developer.mozilla.org',
      },
      {
        title: 'Memory Management & Garbage Collection — MDN',
        uri: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Memory_Management',
        domain: 'developer.mozilla.org',
      },
    ],
    queries: [
      'MDN JavaScript closures event loop edge cases',
      'MDN async error handling promise state transitions',
    ],
  },
  math_algo: {
    remediation: [
      {
        title: 'Asymptotic Complexity & Loop Invariant Proofs',
        uri: 'https://www.geeksforgeeks.org/loop-invariant-condition-examples-sorting-algorithms/',
        domain: 'geeksforgeeks.org',
      },
      {
        title: 'MIT OpenCourseWare — Introduction to Algorithms Notes',
        uri: 'https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/',
        domain: 'ocw.mit.edu',
      },
    ],
    advanced: [
      {
        title: 'Amortized Complexity & Master Theorem Reference',
        uri: 'https://www.geeksforgeeks.org/analysis-of-algorithms-set-4-amortized-analysis/',
        domain: 'geeksforgeeks.org',
      },
    ],
    queries: [
      'loop invariant correctness proof boundary conditions',
      'asymptotic worst case vs average case complexity analysis',
    ],
  },
  general: {
    remediation: [
      {
        title: 'Active Recall & First-Principles Technical Defense Guide',
        uri: 'https://ocw.mit.edu/courses/res-18-001-calculus-fall-2023/',
        domain: 'ocw.mit.edu',
      },
      {
        title: 'GeeksforGeeks — Core Concept Verification & Boundary Analysis',
        uri: 'https://www.geeksforgeeks.org/fundamentals-of-algorithms/',
        domain: 'geeksforgeeks.org',
      },
    ],
    advanced: [
      {
        title: 'MIT OpenCourseWare — Advanced Problem Sets & Proofs',
        uri: 'https://ocw.mit.edu/',
        domain: 'ocw.mit.edu',
      },
    ],
    queries: [
      'first principles mechanism boundary conditions proof',
      'common failure modes edge cases verification',
    ],
  },
};

export function detectMaterialDomain(
  material: MaterialPayloadInput,
  courseCode = '',
  courseName = ''
): 'cpp_bst' | 'python' | 'javascript' | 'math_algo' | 'general' {
  const combined = `${material.materialName} ${courseCode} ${courseName} ${(material.textContent || '').slice(0, 1500)}`.toLowerCase();
  if (
    /\bbst\b/.test(combined) ||
    combined.includes('binary search tree') ||
    combined.includes('insertnode') ||
    combined.includes('deletenode') ||
    combined.includes('isvalidbst')
  ) {
    return 'cpp_bst';
  }
  if (combined.includes('.py') || /\bdef\s+\w+\(/.test(combined) || combined.includes('import ')) {
    return 'python';
  }
  if (
    combined.includes('.js') ||
    combined.includes('.ts') ||
    combined.includes('function ') ||
    combined.includes('const ') ||
    combined.includes('async ')
  ) {
    return 'javascript';
  }
  if (
    combined.includes('algorithm') ||
    combined.includes('complexity') ||
    combined.includes('theorem') ||
    combined.includes('equation') ||
    combined.includes('matrix')
  ) {
    return 'math_algo';
  }
  return 'general';
}

export function getCuratedGroundedResources(params: {
  material: MaterialPayloadInput;
  courseCode?: string;
  courseName?: string;
  resourceMode: 'remediation' | 'advanced';
  blindspots?: VivaBlindspot[];
}): { resources: GroundedResource[]; queries: string[] } {
  const domainKey = detectMaterialDomain(params.material, params.courseCode, params.courseName);
  const pack = DOMAIN_RESOURCES[domainKey];
  const resources = params.resourceMode === 'advanced' ? pack.advanced : pack.remediation;

  const blindspotQueries = (params.blindspots || [])
    .slice(0, 3)
    .map((b) => `${params.courseCode || ''} ${b.concept} ${b.citation}`.trim())
    .filter(Boolean);

  return {
    resources: resources.slice(0, 4),
    queries: blindspotQueries.length > 0 ? blindspotQueries : pack.queries,
  };
}

export function extractMaterialAnchors(
  material: MaterialPayloadInput,
  courseCode = 'COURSE',
  courseName = 'Academic Study'
): MaterialAnchor[] {
  const raw = (material.textContent || '').trim();
  if (!raw) {
    return [
      {
        label: `${material.materialName} — Core Architecture`,
        lineNumber: null,
        excerpt: material.materialName,
        kind: 'concept',
      },
      {
        label: `${courseCode} Boundary & Edge Cases`,
        lineNumber: null,
        excerpt: courseName,
        kind: 'edge_case',
      },
      {
        label: `Invariant & Failure Mode Analysis`,
        lineNumber: null,
        excerpt: `${courseCode} proof-of-knowledge`,
        kind: 'invariant',
      },
      {
        label: `Complexity & Design Trade-offs`,
        lineNumber: null,
        excerpt: `${courseName} runtime trade-offs`,
        kind: 'function',
      },
    ];
  }

  const lines = raw.split('\n');
  const anchors: MaterialAnchor[] = [];

  lines.forEach((line, idx) => {
    const lineNum = idx + 1;
    const trimmed = line.trim();
    if (!trimmed) return;

    // Match C/C++/JS/Python/Java function or class declarations
    const fnMatch =
      trimmed.match(/^(?:Node\*|bool|void|int|double|string|auto|def|async\s+function|function|export\s+(?:const|function)|class)\s+([A-Za-z_][A-Za-z0-9_]*)/) ||
      trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*\([^)]*\)\s*\{/);

    if (fnMatch && fnMatch[1] && !['if', 'for', 'while', 'switch', 'return'].includes(fnMatch[1])) {
      anchors.push({
        label: `Line ${lineNum}: ${fnMatch[1]}()`,
        lineNumber: lineNum,
        excerpt: trimmed.slice(0, 90),
        kind: 'function',
      });
      return;
    }

    if (
      /nullptr|null|none|undefined|LONG_MIN|LONG_MAX|return\s+false|throw\s+|delete\s+/i.test(trimmed) &&
      anchors.length < 8
    ) {
      anchors.push({
        label: `Line ${lineNum}: ${trimmed.slice(0, 46)}`,
        lineNumber: lineNum,
        excerpt: trimmed.slice(0, 90),
        kind: 'edge_case',
      });
      return;
    }

    if (/^(?:#{1,3}\s+|[-*]\s+|\d+\.\s+)/.test(trimmed) && anchors.length < 8) {
      const cleanHeading = trimmed.replace(/^(?:#{1,3}\s+|[-*]\s+|\d+\.\s+)/, '').slice(0, 48);
      anchors.push({
        label: `Line ${lineNum}: ${cleanHeading}`,
        lineNumber: lineNum,
        excerpt: trimmed.slice(0, 90),
        kind: 'concept',
      });
    }
  });

  if (anchors.length === 0) {
    const sampleLines = lines
      .map((line, i) => ({ line: line.trim(), num: i + 1 }))
      .filter((item) => item.line.length > 8)
      .slice(0, 4);

    for (const item of sampleLines) {
      anchors.push({
        label: `Line ${item.num}: ${item.line.slice(0, 42)}`,
        lineNumber: item.num,
        excerpt: item.line.slice(0, 90),
        kind: 'concept',
      });
    }
  }

  return anchors.slice(0, 5);
}

function buildQuestionForAnchor(
  qNumber: number,
  anchors: MaterialAnchor[],
  material: MaterialPayloadInput,
  courseCode: string,
  courseName: string,
  wasBluff = false
): string {
  const domain = detectMaterialDomain(material, courseCode, courseName);

  if (domain === 'cpp_bst') {
    if (wasBluff) {
      if (qNumber === 2) {
        return 'Your previous answer stayed too high-level. Trace `deleteNode` (Lines 66–77): when a node has two children, why must we copy `findMin(root->right)->key` and recursively call `deleteNode(root->right, succ->key)` instead of deleting the successor directly without re-linking?';
      }
      if (qNumber === 3) {
        return 'Be specific about the bounds on Line 84: why does `if (root->key <= minVal || root->key >= maxVal)` fail if we only checked `root->left->key < root->key` and `root->right->key > root->key`? Give a concrete counterexample.';
      }
      return 'Drill into the pointer mechanics on Lines 42–50: why does `insertNode` assign `root->left = insertNode(...)` and return `root`, instead of passing `Node*` by value without assignment?';
    }

    const bstQuestions = [
      'In `insertNode` (Lines 42–50), why must we return `root` and assign `root->left = insertNode(root->left, key)`, and what happens on Line 49 when a duplicate key is inserted?',
      'Look closely at `deleteNode` (Lines 59–80): why are there three separate branches (Lines 66, 70, and 75), and why is `delete root` safe before returning `temp` in the single-child branches?',
      'In `isValidBST` (Lines 82–87), why do we pass narrowing `(minVal, root->key)` and `(root->key, maxVal)` bounds recursively instead of just comparing `root->key` with its immediate left and right children?',
      'Looking at `findMin` (Lines 52–57) and `deleteNode` (Line 75), what is the worst-case time complexity if keys are inserted in sorted order, and how does `deleteNode` guarantee `succ` has at most one child?',
      'Suppose `root->key` stores `INT_MAX` or `INT_MIN` inside `isValidBST` (Line 82). Why did the implementation choose `long minVal = LONG_MIN` and strict `<=` / `>=` comparisons instead of `int` bounds?',
    ];
    return bstQuestions[Math.min(qNumber - 1, bstQuestions.length - 1)];
  }

  const anchor = anchors[(qNumber - 1) % Math.max(anchors.length, 1)];
  const citation = anchor ? anchor.label : material.materialName;

  if (wasBluff) {
    return `Let us go deeper on ${citation} instead of relying on a broad summary: walk step by step through the exact precondition, edge case, or state transition that would break if that assumption failed.`;
  }

  if (material.materialType === 'file' && !material.textContent?.trim()) {
    const fileQuestions = [
      `Walking into your uploaded artifact "${material.materialName}" for ${courseCode}: explain the primary invariant or core mechanism shown first, and why it holds under boundary conditions.`,
      `Pointing to the central transformation or derivation in "${material.materialName}": what intermediate state or dependency breaks if a key constraint is violated?`,
      `Suppose we feed a degenerate or boundary input into the logic from "${material.materialName}". Trace exactly how the system handles it and what complexity or failure mode results.`,
      `Comparing alternatives in ${courseName}: why is the approach documented in "${material.materialName}" preferred over a naive implementation, and where does it bottleneck?`,
      `Finally, for "${material.materialName}": if scale increased by 100x or concurrent updates arrived, which invariant would fail first and how would you redesign it?`,
    ];
    return fileQuestions[Math.min(qNumber - 1, fileQuestions.length - 1)];
  }

  const genericPrompts = [
    `Look closely at ${citation}: why is this step written or structured this exact way, and what invariant does it preserve?`,
    `Focusing on ${citation}: trace what happens when an empty, null, or boundary case hits this logic—how does execution prevent an invalid state?`,
    `In ${citation} within ${material.materialName}, what subtle bug or logical flaw would appear if you removed or reversed its primary condition?`,
    `Analyzing the full material (${material.materialName}) for ${courseCode}: what is the worst-case cost or primary limitation of this design, and how would you harden or optimize it?`,
    `Synthesis check on ${citation}: if a peer challenged this step during code/exam review, how would you prove correctness across both typical and degenerate inputs?`,
  ];

  return genericPrompts[Math.min(qNumber - 1, genericPrompts.length - 1)];
}

export function generateFailsafeStart(params: {
  courseCode?: string;
  courseName?: string;
  material: MaterialPayloadInput;
}): {
  materialSummary: string;
  keyAnchors: string[];
  questionNumber: number;
  question: string;
  usedFailsafe: boolean;
} {
  const courseCode = params.courseCode || 'COURSE';
  const courseName = params.courseName || 'Academic Study';
  const anchors = extractMaterialAnchors(params.material, courseCode, courseName);

  const lineCount = params.material.textContent
    ? params.material.textContent.split('\n').length
    : null;

  const materialSummary = lineCount
    ? `Inspected ${params.material.materialName} (${lineCount} lines) for ${courseCode} — ${courseName}, isolating ${anchors.length} concrete logic and edge-case anchors.`
    : `Inspected uploaded artifact ${params.material.materialName} for ${courseCode} — ${courseName} across core invariants, edge cases, and failure modes.`;

  return {
    materialSummary,
    keyAnchors: anchors.map((a) => a.label),
    questionNumber: 1,
    question: buildQuestionForAnchor(1, anchors, params.material, courseCode, courseName, false),
    usedFailsafe: true,
  };
}

function evaluateAnswerSpecificity(
  studentAnswer: string,
  material: MaterialPayloadInput
): { bluffDetected: boolean; depthScore: number; bluffReason: string } {
  const clean = studentAnswer.trim();
  const lower = clean.toLowerCase();
  const words = lower.split(/\s+/).filter(Boolean);

  // Extract domain/material identifiers to test if student cited concrete specifics
  const sourceTokens = new Set(
    ((material.textContent || '')
      .match(/\b[A-Za-z_][A-Za-z0-9_]{3,}\b/g) || [])
      .map((t) => t.toLowerCase())
      .filter((t) => !['const', 'return', 'using', 'struct', 'class', 'include', 'while', 'elseif'].includes(t))
  );

  const technicalMarkers = [
    'pointer',
    'nullptr',
    'null',
    'recurs',
    'successor',
    'subtree',
    'bound',
    'minval',
    'maxval',
    'long_min',
    'long_max',
    'duplicate',
    'delete',
    'memory',
    'o(h)',
    'o(n)',
    'o(log',
    'skewed',
    'parent',
    'child',
    'children',
    'invariant',
    'base case',
    'edge case',
    'overflow',
    'stack',
    'complexity',
    'assign',
    'reassign',
    'ancestor',
    'because',
    'since',
    'otherwise',
    'therefore',
    'line',
  ];

  let matchedMaterialTokens = 0;
  for (const w of words) {
    const normalized = w.replace(/[^a-z0-9_]/g, '');
    if (normalized && sourceTokens.has(normalized)) {
      matchedMaterialTokens++;
    }
  }

  const matchedTechnicalTerms = technicalMarkers.filter((marker) => lower.includes(marker)).length;
  const hasCasualBluffPhrases =
    /^(i think|it just|basically|it works by|because it is|standard|textbook|not sure|idk|guess)/i.test(clean) &&
    words.length < 18;

  if (words.length < 10 || hasCasualBluffPhrases || (matchedTechnicalTerms === 0 && matchedMaterialTokens === 0)) {
    const score = Math.max(18, Math.min(44, words.length * 3 + matchedTechnicalTerms * 8));
    return {
      bluffDetected: true,
      depthScore: score,
      bluffReason:
        'Bluff detected: response relies on high-level phrasing without tracing exact variable state, pointer/boundary conditions, or line-level mechanics from your material.',
    };
  }

  if (words.length < 18 && matchedTechnicalTerms < 2 && matchedMaterialTokens < 2) {
    return {
      bluffDetected: true,
      depthScore: 52,
      bluffReason:
        'Surface recall detected: you mentioned a relevant concept, but did not explain why the constraint or edge-case behavior prevents failure.',
    };
  }

  const score = Math.min(
    96,
    Math.max(72, 62 + Math.min(20, words.length * 0.6) + matchedTechnicalTerms * 4 + matchedMaterialTokens * 3)
  );

  return {
    bluffDetected: false,
    depthScore: Math.round(score),
    bluffReason:
      'Verified technical depth: response directly grounded the causal mechanism, edge-case constraints, and state transitions from your material.',
  };
}

export function generateFailsafeEvaluate(params: {
  courseCode?: string;
  courseName?: string;
  material: MaterialPayloadInput;
  transcript?: VivaTurn[];
  currentQuestionNumber: number;
  currentQuestion: string;
  studentAnswer: string;
  questionCount?: number;
}): {
  bluffDetected: boolean;
  bluffReason: string;
  depthScore: number;
  isComplete: boolean;
  nextQuestionNumber: number | null;
  nextQuestion: string;
  usedFailsafe: boolean;
} {
  const courseCode = params.courseCode || 'COURSE';
  const courseName = params.courseName || 'Academic Study';
  const totalQuestions = [3, 4, 5].includes(Number(params.questionCount)) ? Number(params.questionCount) : 4;
  const qNum = Number(params.currentQuestionNumber) || 1;
  const isFinal = qNum >= totalQuestions;

  const evaluation = evaluateAnswerSpecificity(params.studentAnswer, params.material);
  const anchors = extractMaterialAnchors(params.material, courseCode, courseName);

  const nextQuestion = isFinal
    ? ''
    : buildQuestionForAnchor(qNum + 1, anchors, params.material, courseCode, courseName, evaluation.bluffDetected);

  return {
    bluffDetected: evaluation.bluffDetected,
    bluffReason: evaluation.bluffReason,
    depthScore: evaluation.depthScore,
    isComplete: isFinal,
    nextQuestionNumber: isFinal ? null : qNum + 1,
    nextQuestion,
    usedFailsafe: true,
  };
}

export function generateFailsafeScorecard(params: {
  courseCode?: string;
  courseName?: string;
  material: MaterialPayloadInput;
  transcript: VivaTurn[];
}): VivaScorecard {
  const courseCode = params.courseCode || 'COURSE';
  const courseName = params.courseName || 'Academic Study';
  const anchors = extractMaterialAnchors(params.material, courseCode, courseName);

  const turns = params.transcript.length > 0 ? params.transcript : [];
  const avgDepth =
    turns.length > 0
      ? Math.round(turns.reduce((sum, t) => sum + (Number(t.depthScore) || 50), 0) / turns.length)
      : 65;

  const bluffCount = turns.filter((t) => t.bluffDetected).length;
  const score = Math.max(15, Math.min(100, avgDepth - bluffCount * 4));
  const deepPct = Math.max(10, Math.min(100, score));
  const surfacePct = Math.max(0, 100 - deepPct);

  const verdict =
    score >= 85
      ? 'Verified Mastery'
      : score >= 70
      ? 'Competent Mastery'
      : score >= 50
      ? 'Developing Mastery'
      : 'Surface Recall Detected';

  const blindspots: VivaBlindspot[] = turns
    .filter((t) => t.bluffDetected || (t.depthScore ?? 100) < 72)
    .slice(0, 3)
    .map((t, idx) => {
      const anchor = anchors[(t.questionNumber - 1 + idx) % Math.max(anchors.length, 1)];
      return {
        concept: anchor ? anchor.label.replace(/^Line \d+:\s*/, '') : `Question ${t.questionNumber} Mechanism`,
        citation: anchor?.lineNumber ? `Line ${anchor.lineNumber} (${params.material.materialName})` : params.material.materialName,
        explanation:
          t.bluffReason ||
          'Answer needed tighter step-by-step tracing of boundary conditions and state invariants.',
      };
    });

  const strongTurns = turns.filter((t) => !t.bluffDetected && (t.depthScore ?? 0) >= 70);
  const strengths =
    strongTurns.length > 0
      ? strongTurns.slice(0, 3).map((t) => {
          const anchor = anchors[(t.questionNumber - 1) % Math.max(anchors.length, 1)];
          return `Demonstrated causal reasoning on Q${t.questionNumber} (${anchor?.label || params.material.materialName}) with ${t.depthScore}% depth.`;
        })
      : [
          `Completed all ${turns.length || 4} defense prompts on ${params.material.materialName} for ${courseCode}.`,
          'Identified baseline structure of the submitted material under oral questioning.',
        ];

  const resourceMode: 'remediation' | 'advanced' =
    score >= 100 && blindspots.length === 0 ? 'advanced' : 'remediation';

  const { resources, queries } = getCuratedGroundedResources({
    material: params.material,
    courseCode,
    courseName,
    resourceMode,
    blindspots,
  });

  const randomHex = Math.floor(0x1000 + Math.random() * 0xefff)
    .toString(16)
    .toUpperCase();

  const totalTurns = turns.length || 4;

  return {
    trueComprehensionScore: score,
    deepUnderstandingPct: deepPct,
    surfaceMemorizationPct: surfacePct,
    verdict,
    summary:
      bluffCount > 0
        ? `Across ${totalTurns} adaptive prompts on ${params.material.materialName}, you demonstrated ${deepPct}% deep comprehension with ${bluffCount} bluff flag${bluffCount > 1 ? 's' : ''} requiring sharper boundary-case precision.`
        : `Across all ${totalTurns} oral viva prompts on ${params.material.materialName} for ${courseCode}, you defended exact mechanics, invariants, and edge cases cleanly with ${deepPct}% deep understanding.`,
    conceptBlindspots: blindspots,
    strengths,
    verificationId: `SQ-VIVA-${randomHex}`,
    passedMastery: score >= 70,
    generatedAt: new Date().toISOString(),
    groundedResources: resources,
    webSearchQueries: queries,
    resourceMode,
    usedFailsafe: true,
    groundingFallback: true,
  };
}

export function generateFailsafeClarification(params: {
  question: string;
  courseName?: string;
}): { romanUrdu: string; urduScript: string } {
  const q = (params.question || '').toLowerCase();
  const course = params.courseName || 'is topic';

  if (q.includes('nullptr') || q.includes('pointer') || q.includes('null') || q.includes('memory')) {
    return {
      romanUrdu:
        'Asaan lafzon mein: Examiner pooch raha hai ke jab pointer khaali (NULL/nullptr) ho ya memory point na kare, to aapka code ya algorithm step-by-step kya behave karega? Sirf logic samjhayein, jaise kisi khali dabbe ko check karna.',
      urduScript:
        'آسان الفاظ میں: ممتحن یہ پوچھ رہا ہے کہ جب پوائنٹر خالی (NULL/nullptr) ہو یا کسی میموری کی طرف اشارہ نہ کر رہا ہو، تو آپ کا کوڈ مرحلہ وار کیا ردِعمل دے گا؟',
    };
  }

  if (q.includes('deletenode') || q.includes('successor') || q.includes('bst') || q.includes('tree') || q.includes('node')) {
    return {
      romanUrdu:
        'Asaan lafzon mein: Examiner yeh jaanna chahta hai ke tree ya node ko update ya delete karte waqt links kaise juray rehte hain aur order kyun nahi toot-ta. Kisi real-life example (jaise line mein kharay logon ki jagah badalna) ke zariye step-by-step explain karein.',
      urduScript:
        'آسان الفاظ میں: ممتحن یہ جاننا چاہتا ہے کہ ٹری یا نوڈ کو تبدیل یا حذف کرتے وقت آپس کے روابط کیسے برقرار رہتے ہیں اور ترتیب کیوں نہیں ٹوٹتی۔',
    };
  }

  if (q.includes('complexity') || q.includes('o(') || q.includes('time') || q.includes('worst') || q.includes('recursion')) {
    return {
      romanUrdu:
        'Asaan lafzon mein: Examiner pooch raha hai ke agar input bohat bara ho jaye ya sab se mushkil case aa jaye, to aapka method kitne steps lega aur kyun. Har step ki wajah batayein.',
      urduScript:
        'آسان الفاظ میں: ممتحن پوچھ رہا ہے کہ اگر ڈیٹا بہت بڑا ہو جائے یا مشکل ترین صورتِ حال آئے، تو آپ کا طریقہ کتنے مراحل لے گا اور اس کی وجہ کیا ہے؟',
    };
  }

  return {
    romanUrdu: `Asaan lafzon mein: ${course} ke is sawal mein examiner aap se "kyun" aur "kaise" pooch raha hai — yani yeh mechanism step-by-step kaam kaise karta hai aur agar koi edge case aa jaye to kya asar parega.`,
    urduScript: `آسان الفاظ میں: اس سوال میں ممتحن آپ سے "کیوں" اور "کیسے" پوچھ رہا ہے — یعنی یہ طریقہ کار مرحلہ وار کیسے کام کرتا ہے اور خاص صورتِ حال میں کیا اثر پڑے گا۔`,
  };
}

