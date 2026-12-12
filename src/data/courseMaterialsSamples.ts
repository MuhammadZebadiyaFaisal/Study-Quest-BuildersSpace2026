import { CourseMaterial } from '../types';

export const SAMPLE_COURSE_MATERIALS: CourseMaterial[] = [
  {
    materialId: 'mat-cs301-wk6',
    teacherUid: 'sample-faculty-cs301',
    teacherName: 'Prof. Miller',
    courseCode: 'CS 301',
    title: 'Week 6 Lecture Slides: Graph Shortest Paths & Dijkstra Invariants',
    description:
      'Annotated slide deck covering greedy relaxation, priority queue decrease-key trade-offs, and why negative edge weights invalidate Dijkstra.',
    materialName: 'CS301_Week6_Dijkstra_Slides.md',
    slideCount: 18,
    isPublished: true,
    isSample: true,
    createdAt: '2026-09-12T09:00:00Z',
    materialText: `# CS 301 · Week 6 Lecture Slides — Graph Shortest Paths (Dijkstra's Algorithm)

## Slide 1: Core Relaxation Invariant
- Maintain dist[v] = shortest known weight from source s to vertex v.
- Initialization: dist[s] = 0; dist[v] = +INFINITY for all v != s.
- Edge Relaxation (u -> v with weight w):
  if (dist[u] + w < dist[v]) {
      dist[v] = dist[u] + w;
      parent[v] = u;
  }

## Slide 2: Why Non-Negative Weights Are Mandatory
- Greedy Choice Property: Once u is popped from the min-heap with minimum dist[u], dist[u] is FINAL.
- Proof sketch: Any alternative path from s to u must leave the settled set S via some edge (x -> y) with dist[y] >= dist[u]. Because all edge weights w >= 0, extending s -> y -> ... -> u cannot yield total weight < dist[u].
- Counterexample if w < 0: Edge A->C (+2), A->B (+5), B->C (-4). Dijkstra pops C first with dist[C]=2, locking it permanently before discovering A->B->C = 1.

## Slide 3: Lazy Deletion vs. Decrease-Key in C++ std::priority_queue
- Standard std::priority_queue does not support decrease-key in O(log V).
- Pattern: Push duplicate (newDist, v) pairs and skip stale heap entries:
  if (d > dist[u]) continue; // Critical stale-entry guard
- Without the stale-entry check, vertices can be re-expanded multiple times, degrading worst-case time.`,
  },
  {
    materialId: 'mat-pf001-ptrs',
    teacherUid: 'sample-faculty-pf001',
    teacherName: 'Dr.Tariq Mahmood (CS Faculty)',
    courseCode: 'PF 001',
    title: 'Week 4 Lab Notes: Dynamic Memory, Pointers & Pass-by-Reference',
    description:
      'Complete lecture notes on stack vs heap allocation, dangling pointers after delete[], and pointer-to-pointer parameters in C++.',
    materialName: 'PF001_Week4_Pointers_Heap_Notes.cpp',
    slideCount: 14,
    isPublished: true,
    isSample: true,
    createdAt: '2026-09-10T11:30:00Z',
    materialText: `// PF 001 — Week 4 Lecture Notes: Heap Memory & Pointer Ownership in C++
#include <iostream>

// Slide 1: Why passing a raw pointer by value fails to resize a caller's buffer
void resizeBufferBroken(int* arr, int newCap) {
    arr = new int[newCap]; // Only reassigns local copy of pointer! Caller buffer leaks/unchanged.
}

// Correct: pass pointer by reference (int*& arr)
void resizeBufferSafe(int*& arr, int oldSize, int newCap) {
    if (newCap <= 0) return;
    int* next = new int[newCap];
    int copyCount = oldSize < newCap ? oldSize : newCap;
    for (int i = 0; i < copyCount; ++i) {
        next[i] = arr != nullptr ? arr[i] : 0;
    }
    delete[] arr;   // Free old heap block before reassigning
    arr = next;     // Mutate caller's pointer cleanly
}

// Slide 2: Preventing Dangling Pointers & Double Free
void releaseBuffer(int*& ptr) {
    delete[] ptr;
    ptr = nullptr; // Nullify after free so subsequent delete[] ptr is a safe no-op
}`,
  },
  {
    materialId: 'mat-math240-eigen',
    teacherUid: 'sample-faculty-math240',
    teacherName: 'Prof. Klein',
    courseCode: 'MATH 240',
    title: 'Week 5 Lecture Notes: Eigenvalues, Nullspace & Diagonalization',
    description:
      'Step-by-step derivation of det(A - lambda I) = 0, geometric vs algebraic multiplicity, and when A = PDP^-1 exists.',
    materialName: 'MATH240_Week5_Eigenvalues_Slides.md',
    slideCount: 12,
    isPublished: true,
    isSample: true,
    createdAt: '2026-09-08T14:00:00Z',
    materialText: `# MATH 240 · Week 5 Lecture Notes — Eigenvalues & Diagonalization

## Theorem 1: Characteristic Equation & Nullspace
- Scalar lambda is an eigenvalue of square matrix A iff A*v = lambda*v has a NON-ZERO vector v.
- Equivalently, (A - lambda*I)v = 0 has nontrivial solutions, so nullity(A - lambda*I) >= 1 and det(A - lambda*I) = 0.
- Warning: Zero vector v = 0 is ALWAYS excluded as an eigenvector, though lambda = 0 IS allowed as an eigenvalue (meaning A is singular!).

## Theorem 2: Geometric vs Algebraic Multiplicity
- Algebraic Multiplicity (AM): exponent of (lambda - lambda_i) in det(A - lambda*I).
- Geometric Multiplicity (GM): dim(Null(A - lambda_i*I)) = n - rank(A - lambda_i*I).
- Fundamental Inequality: 1 <= GM <= AM.
- Matrix A is diagonalizable (A = P D P^-1) over R iff every eigenvalue satisfies GM == AM (so n linearly independent eigenvectors exist to form invertible P).`,
  },
];
