import { ClassVivaAttempt, ClassVivaExam } from '../types';

export const SAMPLE_CLASS_EXAM_CODE = 'SQ-8492';

export const SAMPLE_BST_MATERIAL_TEXT = `// CS-301 Data Structures & Algorithms — Lab 7: Binary Search Tree Pointers & Invariants
struct Node {
    int key;
    Node* left;
    Node* right;
    Node(int k) : key(k), left(nullptr), right(nullptr) {}
};

Node* insertNode(Node* root, int key) {
    if (root == nullptr) {
        return new Node(key);
    }
    if (key < root->key) {
        root->left = insertNode(root->left, key);
    } else if (key > root->key) {
        root->right = insertNode(root->right, key);
    }
    // Duplicate keys are ignored to preserve strict BST ordering
    return root;
}

Node* findMin(Node* root) {
    while (root && root->left != nullptr) {
        root = root->left;
    }
    return root;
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

export const SAMPLE_CLASS_EXAMS: ClassVivaExam[] = [
  {
    examCode: SAMPLE_CLASS_EXAM_CODE,
    teacherUid: 'sample-faculty-cs301',
    teacherName: 'Dr. Tariq Mahmood',
    facultyTitle: 'Associate Professor',
    department: 'Computer Science',
    courseCode: 'CS-301',
    title: 'Lab 7: Binary Search Tree Pointers & Invariants',
    materialName: 'bst_lab7_pointers.cpp',
    materialText: SAMPLE_BST_MATERIAL_TEXT,
    questionCount: 4,
    isActive: true,
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    isSample: true,
  },
];

export const SAMPLE_CLASS_ATTEMPTS: ClassVivaAttempt[] = [
  {
    attemptId: 'att-sq8492-01',
    examCode: SAMPLE_CLASS_EXAM_CODE,
    studentUid: 'sample-stu-1',
    studentName: 'Ayesha Siddiqui',
    rollNumber: '2023-CS-041',
    trueComprehensionScore: 88,
    deepUnderstandingPct: 88,
    surfaceMemorizationPct: 12,
    bluffCount: 0,
    escalated: false,
    topBlindspot: 'Skewed Tree O(h) Stack Complexity',
    conceptBlindspots: ['Skewed Tree O(h) Stack Complexity'],
    verdict: 'Verified Mastery',
    passedMastery: true,
    verificationId: 'SQ-VIVA-A91K42',
    submittedAt: new Date(Date.now() - 3600000 * 14).toISOString(),
  },
  {
    attemptId: 'att-sq8492-02',
    examCode: SAMPLE_CLASS_EXAM_CODE,
    studentUid: 'sample-stu-2',
    studentName: 'Hamza Raza',
    rollNumber: '2023-CS-089',
    trueComprehensionScore: 54,
    deepUnderstandingPct: 48,
    surfaceMemorizationPct: 52,
    bluffCount: 2,
    escalated: true,
    topBlindspot: 'isValidBST Ancestor Bound Propagation (minVal/maxVal)',
    conceptBlindspots: [
      'isValidBST Ancestor Bound Propagation (minVal/maxVal)',
      'deleteNode Two-Child In-Order Successor Re-linking',
    ],
    verdict: 'Developing Mastery',
    passedMastery: false,
    verificationId: 'SQ-VIVA-H42M19',
    submittedAt: new Date(Date.now() - 3600000 * 9).toISOString(),
  },
  {
    attemptId: 'att-sq8492-03',
    examCode: SAMPLE_CLASS_EXAM_CODE,
    studentUid: 'sample-stu-3',
    studentName: 'Zainab Farooq',
    rollNumber: '2023-CS-114',
    trueComprehensionScore: 62,
    deepUnderstandingPct: 58,
    surfaceMemorizationPct: 42,
    bluffCount: 1,
    escalated: true,
    topBlindspot: 'isValidBST Ancestor Bound Propagation (minVal/maxVal)',
    conceptBlindspots: [
      'isValidBST Ancestor Bound Propagation (minVal/maxVal)',
      'insertNode Pointer Return Re-assignment',
    ],
    verdict: 'Developing Mastery',
    passedMastery: false,
    verificationId: 'SQ-VIVA-Z78P31',
    submittedAt: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
  {
    attemptId: 'att-sq8492-04',
    examCode: SAMPLE_CLASS_EXAM_CODE,
    studentUid: 'sample-stu-4',
    studentName: 'Bilal Ahmed Khan',
    rollNumber: '2023-CS-157',
    trueComprehensionScore: 44,
    deepUnderstandingPct: 38,
    surfaceMemorizationPct: 62,
    bluffCount: 3,
    escalated: true,
    topBlindspot: 'isValidBST Ancestor Bound Propagation (minVal/maxVal)',
    conceptBlindspots: [
      'isValidBST Ancestor Bound Propagation (minVal/maxVal)',
      'deleteNode Two-Child In-Order Successor Re-linking',
      'Duplicate Key Pointer Handling',
    ],
    verdict: 'Surface Recall Detected',
    passedMastery: false,
    verificationId: 'SQ-VIVA-B19T64',
    submittedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
];

export function normalizeClassExamCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleaned.startsWith('SQ') && cleaned.length === 6) {
    return `SQ-${cleaned.slice(2)}`;
  }
  if (/^SQ-[A-Z0-9]{4}$/.test(raw.trim().toUpperCase())) {
    return raw.trim().toUpperCase();
  }
  return raw.trim().toUpperCase();
}

export function generateClassExamCode(existingCodes: Set<string>): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 25; attempt++) {
    let suffix = '';
    for (let i = 0; i < 4; i++) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    const candidate = `SQ-${suffix}`;
    if (!existingCodes.has(candidate)) {
      return candidate;
    }
  }
  return `SQ-${String(Math.floor(1000 + Math.random() * 8999))}`;
}
