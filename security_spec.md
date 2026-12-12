# StudyQuest Firestore Security Specification

## 1. Data Invariants
1. A `UserStudyProfile` document at `/users/{uid}` is strictly private to the authenticated, email-verified user whose `request.auth.uid == uid`. `role` is bounded strictly to `'student' | 'teacher' | ''` (never `'admin'`).
2. `users/{uid}` documents cannot be listed (`allow list: if false`), preventing profile enumeration.
3. Immutable identity and temporal fields (`uid`, `createdAt`) cannot be altered after creation; `updatedAt` must equal `request.time`.
4. All arrays (`courses`, `sessions`, `badges`, `completedScorecards`) are bounded in size and type-checked, and all strings enforce explicit `.size()` limits.
5. A `VerifiedScorecard` document at `/verified_scorecards/{verificationId}` contains zero PII, is strictly immutable (`allow update, delete: if false`), cannot be listed (`allow list: if false`), can only be created by an authenticated email-verified user with `^SQ-VIVA-[A-Z0-9]+$`, and allows public `get` lookup only by exact `verificationId`.
6. A `ClassVivaExam` at `/class_exams/{examCode}` enforces `^SQ-[A-Z0-9]{4}$`, allows `get` by exact exam code (so students can join by code), restricts `list` strictly to `resource.data.teacherUid == request.auth.uid`, and restricts `create`/`update`/`delete` to the verified owner teacher (`teacherUid == request.auth.uid`) with `questionCount in [3, 4, 5]`.
7. A `ClassVivaAttempt` at `/class_exams/{examCode}/attempts/{attemptId}` enforces `exists(/databases/$(database)/documents/class_exams/$(examCode))`, restricts `create` to verified students with `studentUid == request.auth.uid`, restricts `get`/`list` strictly to the parent exam's `teacherUid == request.auth.uid` or the owning student (`resource.data.studentUid == request.auth.uid`), and is strictly immutable (`allow update, delete: if false`).

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read or write to `/users/uid123`.
2. Authenticated user `uidA` attempting to `get`, `create`, `update`, or `delete` `/users/uidB`.
3. Any user attempting `list` on `/users`, `/verified_scorecards`, or `/class_exams` without `teacherUid == request.auth.uid`.
4. Creating `/users/{uid}` with `uid` field spoofed or `role: "admin"`.
5. Creating or updating `/users/{uid}`, `/class_exams/{code}`, or `/class_exams/{code}/attempts/{id}` with `email_verified == false`.
6. Shadow update injecting a ghost key (`isAdmin: true`, `overrideScore: 100`) onto `/users/{uid}` or `/class_exams/{examCode}`.
7. Modifying immutable `createdAt`, `uid`, `teacherUid`, or `examCode` during an update.
8. Forging client-side `updatedAt` / `createdAt` timestamp not equal to `request.time`.
9. Oversized payload poisoning (e.g., `displayName` > 120 chars, `materialText` > 25000 chars, `questionCount: 99`).
10. Creating `/class_exams/BADCODE` or `/class_exams/SQ-9999/attempts/a1` where the parent exam does not exist.
11. Student `uidB` reading or creating `/class_exams/SQ-8492/attempts/{id}` with spoofed `studentUid: "uidA"`.
12. Any `update` or `delete` attempt against `/verified_scorecards/{verificationId}` or `/class_exams/{examCode}/attempts/{attemptId}`.
