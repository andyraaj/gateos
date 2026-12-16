# GATE-OS 2027 — Offline-First Dual GATE CSE & DA Strategy RPG

[![Build Status](https://img.shields.io/badge/build-passing-0d7a7a?style=flat-square)](#v-model-testing--verification)
[![Tests](https://img.shields.io/badge/V--Model%20Tests-23%20passed-10b981?style=flat-square)](#v-model-testing--verification)
[![Stack](https://img.shields.io/badge/stack-MERN%20%2B%20Dexie%20PWA-0284c7?style=flat-square)](#architecture--tech-stack)
[![GATE 2027](https://img.shields.io/badge/GATE%202027-CS%20%2B%20DA-f59e0b?style=flat-square)](#2027-dual-exam-strategy--syllabus-calibration)

**GATE-OS 2027** (`gate.os`) is an offline-first, contract-driven MERN Progressive Web Application (PWA) designed as a unified personal preparation operating system for **dual GATE Computer Science (CS)** and **GATE Data Science & Artificial Intelligence (DA)** aspirants.

It unifies **General Strategy Planning** (flexible multi-phase preparation with optional Intensive Block & Guilt-Free Minimum Viable Day modes), **Confidence-Adaptive FSRS-Ebbinghaus spaced repetition**, **Metacognitive Calibration & Hypercorrection**, an authentic **Mouse-Only TCS iON Virtual Calculator**, **3-Tier Mock Forensics**, **26 research-backed student psychology modules**, and a **full RPG Gamification Economy** (XP, Levels, Gold Coins, Milestone Reward Chests, Weekly Bosses, 12 Badges, and Custom Real-Life Rewards).

---

## Table of Contents

- [Visual Showcase & Screenshots](#-visual-showcase--screenshots)
- [Core Features & 26 Student-Centric Modules](#-core-features--26-student-centric-modules)
- [Gamification & Behavioral Psychology Engine](#-gamification--behavioral-psychology-engine)
- [2027 Dual-Exam Strategy & Syllabus Calibration](#-2027-dual-exam-strategy--syllabus-calibration)
- [Mathematical & Algorithmic Engines](#-mathematical--algorithmic-engines)
- [Architecture & Tech Stack](#-architecture--tech-stack)
- [Repository Structure](#-repository-structure)
- [Installation & Running Locally](#-installation--running-locally)
- [Environment Variables](#-environment-variables)
- [REST API Reference](#-rest-api-reference)
- [V-Model Testing & Verification](#-v-model-testing--verification)

---

## 📸 Visual Showcase & Screenshots

### 1. Command Arena (3-Column Strategy Dashboard)
Clean light-teal HUD featuring custom Nano Banana 3D illustrations, live dual GATE CS & DA countdowns, General Strategy phase banner, Progress-Based Milestone Chests, Player Profile & Rank Card, 5-axis Performance Radar (`Accuracy`, `Consistency`, `Coverage`, `Recall`, `Discipline`), Weekly Strategy Boss HP Bar, and Searchable Subject Skill Roster.

![Command Arena Desktop](docs/screenshots/01-command-arena.png)

### 2. Rewards Vault, Milestone Chests & Gold Reward Shop
Claim XP & Gold chests as you hit Level and Syllabus milestones, track all 12 Standard + Secret Mystery Badges, and spend Study Gold on Streak Shield Refills, 2x XP Elixirs, or custom real-life break rewards.

![Rewards Vault Modal](docs/screenshots/02-rewards-vault.png)

### 3. Manual Today's Quest Board & FSRS Memory Shield Recall
Add custom daily targets manually without preset clutter, tick to earn XP and shift instantaneously into the risk-ranked FSRS Memory Shield Recall queue (or click again anytime to revert cleanly), complete the 3-minute Active-Recall Blurting Gate, and roll 30-minute Cross-Subject Interleaved Drills.

![Quests and Recall](docs/screenshots/03-quests-and-recall.png)

### 4. Mouse-Only TCS iON GATE Virtual Calculator Replica
Authentic postfix unary operation order (enter `30` then `sin` → `0.5` in `DEG` mode), persistent `MC`/`MR`/`MS`/`M+`/`M-` memory, optional keyboard lock, and a built-in Speed Drill timer.

![TCS iON Virtual Calculator](docs/screenshots/04-virtual-calculator.png)

### 5. Unified 2027 Syllabus Matrix, Diff Guard & 2-Page Formula Vault
Auto-credits `[Shared]` CS + DA subjects, highlights `2027 Explicit` revisions (DL K-Map & Quine-McCluskey; COA control unit & cache mapping), filters out `REMOVED_2027` legacy topics (CN UDP/ARP/DHCP/ICMP/SMTP/FTP/OSI framing), and prints a clean KaTeX cheat sheet.

![Syllabus and Formula Vault](docs/screenshots/05-syllabus-vault.png)

### 6. PYQ Lab & 3-to-7 Day Cold Re-Solve Queue
Track solved PYQs by MCQ/MSQ/NAT mix, accuracy, and confidence, receive automatic alerts when entering legacy 2027-removed keywords, and manage Red-Starred hard problems in a cold pen-and-paper re-solve queue.

![PYQ Raid Lab](docs/screenshots/06-pyq-lab.png)

### 7. 3-Tier Mock Forensics & Exam-Hall Simulator
Segmented Topic-Wise, Subject-Wise, and Full-Length mock logging with Pre-Mock Expressive Worry Offload, editable Top-5 Pre-Test Commandments, 3-Pass 180-min Pacing Clock with 3-min Ego Alarm, MSQ/NAT Guardrail Checklist, 4-Bucket Error Analytics, Negative-Marking EV Lab, and 1000-point GATE Score Predictor.

![Mock Forensics](docs/screenshots/07-mock-forensics.png)

### 8. Mind, Ultradian Studio & Wellbeing Buffs
Includes the 90/15 Ultradian & 50/10 Sprint timer, Web Audio procedural soundscape (`Brown Noise`, `Soft Rain`, `Library Hum`), Morning Sleep Consolidation Guard, 24-Hour Doubt Diary with SLA badges, Circadian Peak-Sync chart, If-Then Implementation Intentions builder, and Full JSON Backup Export/Import.

![Mind and Buffs](docs/screenshots/08-mind-and-buffs.png)

### 9. Mobile-First Responsive Layout (`390×844`)
Thumb-first bottom navigation bar, zero horizontal scroll, and `44px+` WCAG-compliant touch targets across phones and tablets.

![Mobile Responsive View](docs/screenshots/09-mobile-responsive.png)

---

## 🧩 Core Features & 26 Student-Centric Modules

1. **Confidence-Adaptive FSRS-Ebbinghaus Scheduler** with risk-ranked daily review cap (default `20/day`, configurable `15–30`).
2. **Metacognitive Calibration Matrix** (2×2 Confidence vs. Empirical Accuracy scatter quadrant + Brier-analog error + automated Hypercorrection stability reset).
3. **Active-Recall "Blurting" & Feynman Gate** inside every revision card + optional bounded LLM or offline deterministic critique.
4. **Cross-Subject Interleaved Practice Mixer** (one-click 30-min mixed deck pulling Track 1 + Track 2 + Track 3).
5. **2-Page Digital Formula & Micro-Notes Vault** (KaTeX math + syntax-highlighted code + print-to-PDF cheat sheet).
6. **2027 Syllabus Diff & Legacy-PYQ Filter Guard** (`CORE_2027`, `NEW_EXPLICIT_2027`, `REMOVED_2027`).
7. **Mouse-Only TCS iON GATE Virtual Calculator Replica** with postfix evaluation, memory registers, keyboard lock, and speed drill.
8. **4-Bucket Forensic Error Log** (`CONCEPT`, `CALC_VCALC`, `READING_UNIT`, `TIME_EGO`) & **Top-5 Pre-Test Commandments**.
9. **3-Pass Exam-Hall Pacing Trainer & 3-Min Ego Alarm** (`Pass 1: 0–75m`, `Pass 2: 75–150m`, `Pass 3: 150–180m`).
10. **MCQ Negative-Marking EV & Accuracy-vs-Attempt Lab** + What-If Skip Simulator.
11. **MSQ & NAT Pre-Submit Guardrail Checklist**.
12. **Dual CS & DA GATE Score & Institute Cutoff Predictor** (IISc AI/CDS, IIT Delhi, NIT Trichy).
13. **Pre-Mock 5–10 Min Expressive Writing ("Worry Offload") Gate**.
14. **60-Second Panic Circuit-Breaker** (Physiological Sigh SVG pacer + Arousal Reappraisal + Grounding checklist).
15. **Burnout Early-Warning Radar & Guilt-Free Minimum Viable Day (MVD) Toggle**.
16. **Ultradian 90/15 Deep-Focus & Adaptive 50/10 Studio**.
17. **Circadian Peak-Sync & Exam-Shift Biological Conditioning** (`FN 09:30–12:30` / `AN 14:30–17:30`).
18. **Sleep Consolidation Guard & Bedtime Wind-Down Nudge**.
19. **"If-Then" Implementation Intention Builder**.
20. **Zeigarnik "Distraction Parking Lot"** (`Ctrl+K` / top-bar quick capture).
21. **24-Hour Doubt Diary & Sunk-Cost Timeboxer**.
22. **Ambient Virtual Body-Doubling & Web Audio Focus Soundscape**.
23. **Micro-Win Momentum Feed & Streak-Freeze Shields**.
24. **Cross-Paper Overlap Multiplier ("Study Once, Score Twice")** linking shared CS & DA syllabus nodes.
25. **Starred-PYQ 3-to-7 Day Cold Re-Solve Queue**.
26. **Deterministic Daily Command Briefing & Adaptive Coach** (+ optional bounded LLM debrief).

---

## 🎮 Gamification & Behavioral Psychology Engine

| Mechanic | Behavioral Principle | Implementation in GATE-OS 2027 |
| :--- | :--- | :--- |
| **XP, Levels & Rank Tiers** | Competence & Endowed Progress | Earn XP from quests, recall reviews, PYQs, mocks, focus blocks, resolved doubts & cold re-solves; climb from *Apprentice Tactician* to *GATE Grandmaster*. |
| **Gold Coins & Custom Reward Shop** | Operant Conditioning & SDT Autonomy | Earn Study Gold and spend it on *Streak Shield Refills*, *2x XP Focus Elixirs*, or custom real-life rewards you define. |
| **Progress Milestone Chests** | Goal Gradient Effect | 6 unlockable chests (`Lv. 2`, `Lv. 4`, `25% Mastery`, `50% Mastery`, `100 PYQs`, `Boss Slayer`) granting bonus XP, Gold, and Completion Tags. |
| **12 Standard & Secret Badges** | Collection & Curiosity | 9 visible mastery badges + 3 hidden `??? Secret Achievements` (*Zen Breath*, *Dawn/Owl Warrior*, *Zero-Ego Tactician*). |
| **Weekly Strategy Boss Battles** | Flow State & High-Stakes Synthesis | Deal boss damage via daily study actions to defeat multi-tier bosses (*Procrastination Imp* → *Negative-Tax Hydra* → *Syllabus Leviathan* → *GATE Rank Dragon*). |
| **Streak Shields & Audio Chimes** | Loss Aversion & Sensory Feedback | Protect streaks with Freeze Shields and optional Web Audio celebratory chimes. |

---

## 📊 2027 Dual-Exam Strategy & Syllabus Calibration

- **Track 1 (Daily Parallel Anchor)**: General Aptitude (`GA`, Shared 15m CS + 15m DA) & Mathematics (`MATH`, CS 13m + DA ~35m avg across Linear Algebra, Calculus, Probability & Statistics, Statistical Inference, and Discrete Math).
- **Track 2 (Bucket 1 Heavy Mastery)**: Programming in C (`CS`), Programming in Python (`DA`), Shared Data Structures & Core Algorithms, and Advanced Algorithms (`CS`).
- **Track 3 (Sequential Core Chain)**: `DL` → *(optional `COA` Rescue `+7.3 CS marks`)* → `OS` → `DBMS & DW` *(Shared)* → `CN` *(2027 streamlined)* → `TOC` → `CD` → `ML` → `AI`.

---

## 🧮 Mathematical & Algorithmic Engines

All domain math lives deterministically in `@gate-os/shared` so client optimistic updates and server persistence match identically:

- **FSRS Power-Law Retrievability**:
  $$R(t, S) = \left(1 + \frac{19}{81} \cdot \frac{t}{S}\right)^{-0.5}$$
- **Weighted Exam-Risk Priority Queue**:
  $$\text{Risk}(i) = \text{ExamWeight}_i \times \bigl(1 - R_i(t, S_i)\bigr) \times \bigl(1.2 - 0.18 \times \text{Confidence}_i\bigr)$$
- **Metacognitive Calibration & Hypercorrection**:
  Compares `cProb = confidence * 0.20` against empirical `accProb = 0.60 * mockAcc + 0.40 * pyqAcc` ($\ge 5$ logged Qs). Topics in `ILLUSION_OF_COMPETENCE` (`cProb >= 0.70` & `accProb < 0.65`) automatically cut `stabilityDays` by 40% (`S * 0.6`) and schedule immediate active recall.
- **Official GATE Score Estimator**:
  $$\text{Score} = \operatorname{clamp}\!\left(350 + 550 \cdot \frac{M - M_q}{M_t - M_q},\ 0,\ 1000\right)$$
  Pre-calibrated to 2026 benchmarks (`CS`: $M_q = 30.0, M_t = 77.01$; `DA`: $M_q = 26.4, M_t = 72.01$).

---

## 🏗 Architecture & Tech Stack

- **Monorepo**: npm workspaces (`@gate-os/shared`, `@gate-os/server`, `@gate-os/client`)
- **Frontend (`/client`)**: React 18, TypeScript, Vite, Tailwind CSS, Recharts, KaTeX, Lucide React, TanStack Query v5, Zustand, Dexie.js (IndexedDB), `vite-plugin-pwa` (Workbox `injectManifest` + `BackgroundSyncPlugin`)
- **Backend (`/server`)**: Node.js 20+, Express.js, Mongoose 8 (MongoDB Atlas M0-compatible ESR compound indexes & transactions), Zod validation, JWT (`15m` access token in memory + `14d` rotating `HttpOnly; SameSite=Strict` refresh cookie), `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, `pino`
- **Offline-First Sync Engine**:
  - Every mutation writes optimistically in 0 ms to TanStack Query + IndexedDB (`GateOSLocalDB`), appends an idempotent record (`crypto.randomUUID()`) to `outbox`, and drains via `POST /api/v1/sync/batch` on reconnect/focus/45s interval.
  - Optimistic Concurrency Control (`ETag` / `If-Match` against Mongoose `__v`) surfaces non-destructive `409 Conflict` merge prompts.

---

## 📁 Repository Structure

```text
gate-os-2027/
├── SPEC.md                        # Contract-first architecture & specification
├── docker-compose.yml             # Optional local MongoDB 8.0 single-node replica set
├── .env.example                   # Environment template
├── docs/screenshots/              # Application screenshots for documentation
├── packages/
│   └── shared/                    # Isomorphic Zod schemas, 2027 seed, FSRS/Score/RPG math
│       ├── src/
│       └── tests/mathCore.test.ts
├── server/                        # Express + Mongoose API
│   ├── src/
│   │   ├── config/                # Env & DB connection
│   │   ├── middleware/            # JWT auth, Zod sanitize/validate, IdempotencyLog, OCC
│   │   ├── models/                # 7 Mongoose schemas with ESR indexes
│   │   ├── routes/                # auth, targets, topics, pyqs, mocks, wellbeing, assistant, sync
│   │   ├── services/              # coachEngine, llmCoachAdapter, seedUserSyllabus
│   │   ├── devMemory.ts           # Zero-setup local dev runner using MongoMemoryReplSet
│   │   └── seed.ts                # Standalone database seed script
│   └── tests/api.test.ts
└── client/                        # Offline-First React PWA
    ├── public/assets/             # Custom Nano Banana 3D illustrations & badges
    ├── src/
    │   ├── db/dexieDb.ts          # IndexedDB tables & local seed
    │   ├── sync/                  # apiClient + Foreground Outbox Replay Worker
    │   ├── hooks/                 # useLocalData + TanStack optimistic mutations
    │   ├── stores/uiStore.ts      # Ephemeral UI modals & sync state
    │   ├── utils/soundFx.ts       # Web Audio celebration chimes
    │   ├── components/            # VirtualCalculator, PanicBreaker, ParkingLot, RewardsHub, Drawer
    │   ├── features/              # 6 primary routes
    │   └── sw.ts                  # Workbox BackgroundSync service worker
    └── tests/
        ├── offlineDb.test.ts
        └── vModelSystem.test.tsx
```

---

## 🚀 Installation & Running Locally

### Prerequisites
- **Node.js 20+** and **npm 10+**
- **MongoDB** (choose any one option below):
  - **Option A (Zero-Setup In-Memory MongoDB Replica Set)**: No Docker or local MongoDB install required! Uses `mongodb-memory-server` automatically.
  - **Option B (Docker Compose MongoDB 8.0 Replica Set)**: Recommended for persistent local storage.
  - **Option C (MongoDB Atlas M0 Free Tier)**: Use your Atlas `mongodb+srv://...` URI.

### 1. Clone & Install Dependencies

```bash
git clone <your-repo-url>
cd gate
npm install
npm run build --workspace=@gate-os/shared
```

### 2. Configure Environment

Copy `.env.example` to `server/.env` (and optionally create `client/.env` if deploying to a custom API URL):

```bash
cp .env.example server/.env
```

### 3. Run the Application

#### Option A: Zero-Setup Local Mode (In-Memory MongoDB Replica Set)
Starts the auto-seeded Express API on `http://localhost:4000` and the Vite React PWA on `http://localhost:5173`:

```bash
# Terminal 1 — Backend API (auto-seeds demo user aspirant@gate2027.dev / GateSprint2027!)
npm run dev:memory --workspace=@gate-os/server

# Terminal 2 — Frontend PWA
npm run dev --workspace=@gate-os/client
```

#### Option B: Persistent Local MongoDB via Docker Compose

```bash
docker compose up -d
npm run seed
npm run dev
```

Open **`http://localhost:5173`** in your browser. Notice that GATE-OS works **immediately offline-first in IndexedDB** even without signing in; click the **Sync** pill in the top utility bar to connect to the backend API (`aspirant@gate2027.dev` / `GateSprint2027!`) or register a new account.

### 4. Production Build

```bash
npm run build
```

---

## 🔑 Environment Variables

See [`.env.example`](.env.example):

| Variable | Description | Default |
| :--- | :--- | :--- |
| `PORT` | Express API listening port | `4000` |
| `MONGODB_URI` | MongoDB replica set connection string (required for transactions) | `mongodb://localhost:27017/gate_os_2027?replicaSet=rs0` |
| `CLIENT_ORIGIN` | Allowed CORS origin(s) for frontend | `http://localhost:5173` |
| `JWT_ACCESS_SECRET` | Secret for signing 15-minute access JWTs | Dev fallback provided |
| `JWT_REFRESH_SECRET` | Secret for signing 14-day refresh cookies | Dev fallback provided |
| `LLM_API_KEY` | Optional OpenAI API key for Feynman/Error debriefs (blank = 100% deterministic offline mode) | `""` |
| `VITE_API_URL` | Frontend API base URL | `http://localhost:4000/api/v1` |

---

## 🔌 REST API Reference

All endpoints are prefixed with `/api/v1` and return `{ success, data, meta?, error? }`:

- **Auth & Settings**: `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/settings`
- **Targets (Atomic Transactions)**: `GET /targets`, `POST /targets`, `PATCH /targets/:id/complete`, `PATCH /targets/:id/uncomplete`, `DELETE /targets/:id`
- **Topics & FSRS Revisions**: `GET /topics`, `GET /revisions/due`, `GET /revisions/interleaved-drill`, `POST /revisions/:topicId/review` (`If-Match` OCC), `PATCH /topics/:id/notes` (`If-Match` OCC)
- **PYQs**: `GET /pyqs`, `GET /pyqs/summary`, `GET /pyqs/red-stars`, `POST /pyqs`, `PATCH /pyqs/:id/resolve-star`
- **Mocks & Forensics**: `GET /mocks`, `GET /mocks/error-analytics`, `POST /mocks`
- **Wellbeing, Doubts & Focus**: `GET /wellbeing/today`, `PUT /wellbeing/daily`, `POST /focus/sessions`, `POST /doubts`, `PATCH /doubts/:id/resolve`, `POST /parking-lot`, `PATCH /parking-lot/:id/toggle`
- **Assistant & Portability**: `GET /assistant/briefing`, `POST /assistant/debrief`, `GET /backup/export`, `POST /backup/import`
- **Offline Sync**: `POST /sync/batch`

---

## ✅ V-Model Testing & Verification

Run the full V-Model test suite across all 3 workspaces:

```bash
npm test
```

| V-Model Layer | Test Suite | Scope Verified |
| :--- | :--- | :--- |
| **Unit Tests** | `packages/shared/tests/mathCore.test.ts` (`10/10`) | FSRS DSR power-law intervals, 20/day risk-ranked cap & rollover, Flexible Strategy mode, Calibration Quadrants & Hypercorrection, GATE CS/DA score & EV math, 2027 syllabus flags, and RPG XP/Gold/12 Badges/Milestone Chests/Boss Tiers. |
| **Integration Tests** | `server/tests/api.test.ts` (`5/5`) | `MongoMemoryReplSet` transactions (`complete` & `uncomplete`), `X-Idempotency-Key` deduplication, OCC `If-Match` `409 Conflict`, PYQ/Mock hypercorrection, Wellbeing/Doubts, Deterministic Debrief, JSON Export, and `POST /sync/batch`. |
| **System & UAT Tests** | `client/tests/offlineDb.test.ts` (`2/2`) + `client/tests/vModelSystem.test.tsx` (`6/6`) | IndexedDB seeding (no preset targets), manual target add → tick → recall shift → uncheck revert, TCS iON Virtual Calculator (`30 -> sin = 0.5`, `MS/MR`), Milestone Chest claiming & Gold Shop redemption, Outbox batch sync drain, Panic Breaker & Parking Lot, and Command Arena rendering. |

---

## 📄 License

MIT
