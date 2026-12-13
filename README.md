# StudyQuest — Enterprise AI Oral Defense & Academic Integrity Platform

> **Built for GDGoC BuilderSpace 2026 (Sponsored by S&P Global)**  
> Verifying genuine human comprehension in the era of generative AI through lecture-grounded multimodal oral vivas, client-side ML forensics, and Zero-Trust institutional governance.

---

## 🔗 Live Links & Submission Artifacts

| Artifact | Link / Location | Access Notes |
| :--- | :--- | :--- |
| **Live Web Application** | `[PASTE_YOUR_AI_STUDIO_RUN_APP_URL_HERE]` | Hosted on Google Cloud Run via Google AI Studio |
| **Google Stitch UI Canvas** | `[PASTE_YOUR_GOOGLE_STITCH_SHARE_URL_HERE]` | Interactive design system & Faculty Integrity Radar |
| **4-Minute Demo Walkthrough** | `[PASTE_YOUR_YOUTUBE_OR_DRIVE_VIDEO_URL_HERE]` | End-to-end 2-portal live demo & architecture tour |
| **Stitch UI Export Package** | [`./stitch-ui/`](./stitch-ui/) | Exported HTML/CSS & visual assets committed to repo |
| **Build & Workflow Proofs** | [`./docs/`](./docs/) | Google AI Studio & Antigravity prototyping screenshots |
| **GitHub Repository** | `https://github.com/MuhammadZebadiyaFaisal/Study-Quest-BuildersSpace2026` | Full source code, ML engines & Firestore config |

---

## 🔑 Judge Quick-Start & Demo Credentials

StudyQuest boots with **`PRO (Judge Demo)`** enabled in the top navigation bar so evaluators can immediately test all institutional analytics and ML pipelines, or toggle to **`Standard`** in one click to inspect free-tier SaaS gating.

- **Faculty / TA Portal (Class Integrity Radar, Roster & IT Audit):**
  - **Access PIN:** `2026`
  - **Active Demo Viva Code:** `SQ-8492` (`CS-301`)
- **Student Portal (Oral Viva Defense & Readiness Telemetry):**
  - **Student ID:** `STU-2026`
  - **Access PIN:** `1234`
- **Institutional SaaS Tier Toggle:**
  - Located in the top navigation bar (`Standard | 👑 PRO`) inside either authenticated portal.

---

## 🎯 Problem & Solution

Traditional online quizzes and take-home assessments break down when students can paste prompts directly into external LLMs, while invasive webcam/keystroke proctoring creates severe privacy and accessibility liabilities.

**StudyQuest** replaces surveillance with **adversarial, lecture-grounded oral defense**:
1. **Multimodal Syllabus Grounding:** Faculty upload course lecture PDFs and notes; StudyQuest generates targeted oral viva questions anchored strictly in the instructor's material.
2. **Real-Time Client-Side ML Scoring:** Every student response is evaluated in-browser for semantic grounding against lecture slides and behavioral cadence anomalies—catching surface-level bluffing without transmitting sensitive biometric video streams.
3. **Institutional Data Governance:** Built around S&P Global enterprise principles—enforcing registrar-controlled enrollment whitelists, brute-force authentication lockouts, auditable cross-role access requests, and one-click compliance exports.

---

## 🏗️ System Architecture & Google AI Build Pipeline

StudyQuest was architected and shipped across Google's end-to-end AI developer stack:

```mermaid
flowchart TB
    subgraph Design_Build["1. Design & Agentic Engineering Pipeline"]
        STITCH["Google Stitch<br/>UI/UX Spec & Academic/Warm Themes"]
        AG["Google Antigravity IDE<br/>Zero-Trust RBAC, Roster & ML Engines"]
        AISTUDIO["Google AI Studio<br/>Multimodal Prototyping & Cloud Deployment"]
        STITCH --> AG --> AISTUDIO
    end

    subgraph Client_App["2. React 19 + TypeScript Client (Browser)"]
        LANDING["Zero-Trust Cover & Interactive Sandbox"]
        FACULTY["Faculty / TA Portal<br/>Integrity Radar, Roster & IT Loop"]
        STUDENT["Student Portal<br/>Focus Timer, Quests & Oral Viva"]
        ML["Client-Side ML Engines (src/utils/mlEngines.ts)<br/>TF-IDF Cosine Grounding • Behavioral Risk • Bayesian Readiness"]
        LANDING --> FACULTY
        LANDING --> STUDENT
        FACULTY <--> ML
        STUDENT <--> ML
    end

    subgraph Google_Cloud["3. Google AI, Persistence & Workspace Layer"]
        GEMINI["Gemini Multimodal API<br/>PDF Grounding & Adversarial Examiner"]
        FIRESTORE["Firebase Auth & Cloud Firestore<br/>enrolled_students, Vivas & Audit Logs"]
        WORKSPACE["Google Workspace & Sharing<br/>Calendar Revision • Docs Export • WhatsApp"]
        CLOUDRUN["Google Cloud Run<br/>Serverless Production Hosting (*.run.app)"]
    end

    AISTUDIO --> Client_App
    STUDENT <--> GEMINI
    FACULTY <--> FIRESTORE
    STUDENT <--> FIRESTORE
    STUDENT --> WORKSPACE
    Client_App --> CLOUDRUN
```

- **Frontend & UI System:** React 19, TypeScript, Vite, Tailwind CSS, dual live themes (**UMS Academic** & **Warm Studio**) with **Light / Dark** modes, and PWA support.
- **AI & Multimodal Grounding:** Google Gemini API for adversarial viva questioning, PDF syllabus synthesis, and structured competency scorecards.
- **Backend & Cloud Persistence:** Firebase Authentication and Cloud Firestore (`enrolled_students`, active viva sessions, lecture vaults, and security audit logs) hosted on **Google Cloud Run**.
- **Workspace Integrations:** Direct **Google Calendar** weak-topic revision scheduling, **Google Docs** forensic scorecard export, public certificate verification links, and **WhatsApp** sharing.
- **Client-Side ML Engines (`src/utils/mlEngines.ts`):** Zero-latency TypeScript statistical and NLP scoring engines running directly in the browser.

---

## 🛡️ Enterprise Security, Governance & ML Capabilities

### 1. Zero-Trust Role-Based Access Control (RBAC)
- **Isolated Portal Entry:** Separate authentication gates for **Student** and **Faculty / TA** workflows—preventing horizontal privilege escalation.
- **Brute-Force Rate Limiter:** Automatic lockout protection after 3 consecutive failed PIN attempts, logged to the institutional security audit trail.
- **Mandatory Session Hygiene:** Clicking **`Return to Cover`** executes an immediate state and credential wipe back to the landing surface.

### 2. Registrar Governance & Agentic IT Approval Loop
- **Registrar Roster Control:** Only students registered in the Firestore `enrolled_students` whitelist can join official course assessments.
- **3-Step Autonomous IT Governance Check:** When faculty click **Inspect Student Portal (Request IT Approval)**, an automated governance loop verifies instructor credentials, audits behavioral risk flags, and issues a scoped read-only telemetry token.
- **Compliance CSV Export (`PRO`):** One-click export merging the Enrolled Student Roster with Security Audit Logs for institutional accreditation reviews.

### 3. Client-Side Machine Learning Engines (`src/utils/mlEngines.ts`)
- **TF-IDF & Cosine Semantic Grounding (`computeSemanticGroundingScore`):** Vectorizes student viva responses against uploaded lecture PDF text in real time to display a `Lecture Slide Grounding: XX%` metric inside the **Agent Execution Trace**.
- **Behavioral Cadence & Risk Scorer:** Analyzes response structure, hedging patterns, and cadence anomalies to classify submissions (`Low`, `Medium`, or `High` risk) across the **Class Integrity Radar** and **Enrolled Roster**.
- **Bayesian Exam Readiness Predictor:** Aggregates historical viva mastery and course engagement signals to display a `Predicted Exam Readiness: XX%` badge on student course cards.

---

## 📂 Repository Structure

```text
Study-Quest-BuildersSpace2026/
├── src/
│   ├── components/
│   │   ├── Navbar.tsx               # Role header, Academic/Warm themes & Standard/PRO toggle
│   │   ├── TeacherPortalView.tsx    # Class Integrity Radar, Roster, IT Loop & CSV Export
│   │   ├── OralVivaView.tsx         # PDF-grounded Oral Viva & live Agent Execution Trace
│   │   └── CoursesView.tsx          # Student dashboard & Bayesian Exam Readiness cards
│   ├── utils/
│   │   └── mlEngines.ts             # TF-IDF grounding, behavioral risk & Bayesian ML models
│   ├── types.ts                     # Shared TypeScript interfaces for vivas, logs & tiers
│   └── App.tsx                      # Zero-Trust routing, RBAC gates & global SaaS tier state
├── stitch-ui/                       # Exported Google Stitch UI design system & assets
├── docs/                            # Google AI Studio & Antigravity build workflow proofs
├── firebase-applet-config.json      # Firebase & Firestore project configuration
├── package.json
└── README.md
```

---

## 💻 Local Development Setup

1. **Clone the repository:**
   ```bash
   git clone [https://github.com/MuhammadZebadiyaFaisal/Study-Quest-BuildersSpace2026.git](https://github.com/MuhammadZebadiyaFaisal/Study-Quest-BuildersSpace2026.git)
   cd Study-Quest-BuildersSpace2026
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Create a `.env` file in the root directory and add your keys:
   ```env
   VITE_GEMINI_API_KEY=your_gemini_api_key_here
   VITE_FIREBASE_API_KEY=your_firebase_api_key_here
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173` in your browser.

---

## 👨‍💻 Author

**Muhammad Zebadiya Faisal**  
BS Computer Science — Institute of Space Technology (IST), Islamabad  
*Built for GDGoC BuilderSpace 2026 • S&P Global Track*
