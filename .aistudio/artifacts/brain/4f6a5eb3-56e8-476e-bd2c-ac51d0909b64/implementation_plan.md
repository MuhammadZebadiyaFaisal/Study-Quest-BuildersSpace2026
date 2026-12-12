# StudyQuest: Cozy RPG Student Study & Course Management App

A cozy, gamified study command center designed to make academic planning, daily study tracking, and course management genuinely engaging through RPG progression, smart workload calculations, and focus session tools.

### User Review & Critical Decisions

> [!IMPORTANT]
> The following key decisions have been established based on your feedback and domain design requirements:

- **Gamification Mechanics (Confirmed)**: Full RPG quest progression with student Leveling (Novice Scholar to Grandmaster), Experience Points (XP) earned per study minute and course quest completed, daily streak counter with freeze protection, and unlockable study badges.
- **Smart Workload Calculator (Confirmed)**: Automated study time recommendation engine utilizing the classic Academic Credit Hour rule adjusted by difficulty coefficient ($Target = CreditHours \times DifficultyFactor \div 7$), distributing targeted daily hours across enrolled courses while allowing custom manual adjustments.
- **Visual Aesthetic & Mood (Confirmed)**: Warm Cozy Study Cafe visual theme featuring warm espresso, creamy parchment backgrounds, rich terracotta and amber accents, paired with crisp typography, soft elevation, and zero visual clutter.
- **Tracking & Focus Tooling**: Integrated focus timer supporting both custom Pomodoro intervals and standard stopwatch study tracking, paired with quick session logging and interactive history logs.
- **Data Persistence**: Robust browser local storage with instant auto-save, sample starter courses, and one-click JSON backup/import so students never lose their study logs.

---

### 1. Overview & Core Concept

- **What It Does**: StudyQuest is an all-in-one student productivity and course tracking app that combines structured academic metrics (courses, credit hours, priority, difficulty ratings, and recommended study targets) with an engaging RPG quest system where study sessions earn XP, level up the student's avatar rank, maintain streaks, and unlock academic badges.
- **Target Audience / Persona**: College and high school students juggling multiple courses of varying difficulty who struggle with procrastination or lack visibility into how many hours they actually need to study each day.
- **Key Value**: Replaces anxiety and guesswork with an inviting, cafe-inspired daily hub that calculates exact recommended study hours, rewards every minute focused with RPG progression, and tracks historical study trends.

---

### 2. User Experience & Visual Design

#### Key User Flows
1. **Course & Workload Setup**: The student adds their semester courses (e.g., *Data Structures*, *Organic Chemistry*, *Microeconomics*), assigning credit hours (1–6), priority (High, Medium, Low), and difficulty level (1 to 5).
2. **Workload Analysis & Smart Target Calculation**: The app immediately computes the student's total weekly and daily recommended study hours, breaking down required study time by course based on credit weight and difficulty.
3. **Interactive Study Session (Focus Mode)**: The student selects an active course, sets a focus timer (Pomodoro or open stopwatch), and begins studying. During the session, ambient focus timers tick smoothly.
4. **RPG Quest Completion & XP Rewards**: Upon completing a session or daily target, celebratory micro-animations trigger: XP is awarded, level progress fills up, streaks increment, and achievement badges unlock.
5. **Study Tracker & Analytics**: The student reviews their daily and weekly study graphs, course time distribution, and session history log.

#### Visual Identity & Theme
- **Aesthetic Direction**: Warm Cozy Study Cafe with artisan parchment feel, soft rounded containers, elegant hairline borders, and warm atmospheric lighting cues.
- **Color Palette & Mood**:
  - Neutral Canvas (60%): Warm cream parchment (`#FDFBF7` in light mode, `#1C1917` warm dark roast in dark mode).
  - Structural Surfaces (30%): Soft latte and warm stone cards (`#F5EFEB` light, `#292524` dark) with delicate warm dividers (`#E7DEC8` / `#44403C`).
  - Accent Budget (10%): Rich Terracotta (`#C2410C` / `#EA580C`) for primary CTAs and active states, Warm Amber (`#D97706`) for XP and streaks, Forest Sage (`#15803D`) for completed milestones.
- **Typography & Hierarchy**:
  - Display & Headings: `Plus Jakarta Sans` with bold weights and tight tracking for inviting, modern clarity.
  - Body & Form Controls: `DM Sans` for comfortable reading and clean form fields.
  - Metrics, Timers & Telemetry: Monospace tabular numerals (`tabular-nums font-mono`) for zero-jitter timers and clean credit matrices.
- **Component Styling & Layout**:
  - Top Bar adhering to the 3-Zone Contract: Brand Wordmark (StudyQuest) — Navigation items (Dashboard, Courses, Study Timer, Quest Badges) — Primary Action ("Start Study Session").
  - Clean unboxed metadata discipline: Course credits, difficulty, and priority rendered with clear typographic separators rather than gaudy nested pills.
  - Single-elevation depth with warm hairline borders and subtle hover lift.
- **Interactive Feedback & Motion**:
  - Micro-interactions for level-ups, badge unlocks, and completed quests using lightweight CSS transitions and canvas-free motion.
  - Smooth countdown and stopwatch transitions with pause/resume responsiveness.

---

### 3. Key Product Decisions & Trade-Offs

- **Decision 1: Deterministic Workload Formula vs. Arbitrary Guesswork**:
  - *Chosen Approach*: Standard collegiate formula: Base study hours $= \text{Credits} \times 2\text{ to }3\text{ hours/week}$, scaled dynamically by difficulty factor ($\text{Multiplier} = 0.7 + \text{Difficulty} \times 0.15$). This provides students with scientifically sound daily targets.
  - *Why*: Gives actionable, realistic guidance instead of arbitrary goals. Students can also customize their overall target.
- **Decision 2: Gamification System Depth**:
  - *Chosen Approach*: Intuitive RPG Level system where $1\text{ minute of focus} = 10\text{ XP}$, plus bonus XP for completing daily course targets and maintaining streaks. Badges unlock at progressive milestones (e.g., First Focus, Night Owl, Weekend Warrior, 10-Hour Master).
  - *Why*: Motivates positive study habits without becoming distracting or overly complex.
- **Decision 3: Zero-Friction Browser Storage with Export/Import**:
  - *Chosen Approach*: Client-side persistence using `localStorage` with reactive updates, preloaded realistic demo data (for instant exploration), and one-click JSON backup.
  - *Why*: Instant loading, 100% offline-ready, no forced login wall or credential friction, while ensuring user data isn't trapped.

---

### 4. Technical Architecture & Data Strategy

#### System & Component Architecture
```
┌────────────────────────────────────────────────────────────────────────┐
│                        StudyQuest Application                          │
├────────────────────────────────────────────────────────────────────────┤
│  Top Navigation (Brand · Nav Tabs · Quick Start Action)               │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│  ┌───────────────────────┐  ┌────────────────────────────────────────┐ │
│  │    Student Profile    │  │       Workload & Daily Progress        │ │
│  │   Level & XP Progress │  │  Today's Target vs Logged (Progress)   │ │
│  │   Active Day Streak   │  │  Smart Credit / Difficulty Summary     │ │
│  └───────────────────────┘  └────────────────────────────────────────┘ │
│                                                                        │
│  ┌───────────────────────────────────────────────────────────────────┐ │
│  │                         Active View Container                     │ │
│  │                                                                   │ │
│  │  [Dashboard]          [Courses & Workload]    [Interactive Timer] │ │
│  │  • Today's Tasks      • Course Grid/Table     • Pomodoro / Stopw. │ │
│  │  • Weekly Study Chart • Add/Edit Course Modal • Course Selector   │ │
│  │  • Recent Sessions    • Difficulty & Credits  • Sound / XP Reward │ │
│  │                                                                   │ │
│  │  [RPG Quest Badges]   [Daily Study Logs]      [Smart Calculator]  │ │
│  │  • Unlocked Milestones• Date Filter & History • Custom Tuning     │ │
│  └───────────────────────────────────────────────────────────────────┘ │
│                                                                        │
├────────────────────────────────────────────────────────────────────────┤
│  State Management & Storage: LocalStorage Provider + Reactive Hooks    │
└────────────────────────────────────────────────────────────────────────┘
```

#### Core Data Models
- **Course**:
  - `id`: unique string identifier
  - `name`: string (e.g., "Algorithms & Data Structures")
  - `code`: string (e.g., "CS 301")
  - `creditHours`: number (1–6)
  - `priority`: `'high' | 'medium' | 'low'`
  - `difficulty`: number (1 to 5 stars)
  - `color`: string (warm palette color token)
  - `targetDailyMinutes`: number (calculated or customized)
  - `notes`: string
- **StudySession**:
  - `id`: string
  - `courseId`: string
  - `durationMinutes`: number
  - `timestamp`: ISO date string
  - `mode`: `'pomodoro' | 'stopwatch' | 'manual'`
  - `xpEarned`: number
  - `notes`: string
- **StudentProgress**:
  - `xp`: number
  - `level`: number
  - `currentStreak`: number
  - `lastStudyDate`: string
  - `unlockedBadgeIds`: string[]
- **Badge**:
  - `id`, `name`, `description`, `iconName`, `requirement`, `isUnlocked`

#### State Flow & Interaction Mapping
- **Course Modification**: Modifying credit hours or difficulty dynamically recalculates recommended targets across the entire course load in real time.
- **Focus Timer Execution**: Ticking timer runs with Web Audio chime upon completion; upon finishing, it logs a `StudySession`, awards XP, updates streaks, and checks badge criteria.
- **Manual Log Entry**: Allows adding offline study hours directly into any course with date selection.
