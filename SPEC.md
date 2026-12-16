# GATE-OS 2027 — Spec-Driven Engineering Blueprint & Contract

## Overview & Strategic Context
GATE-OS 2027 is an offline-first MERN Progressive Web Application (PWA) Personal Preparation Assistant for dual **GATE CSE (CS)** and **GATE Data Science & Artificial Intelligence (DA)** preparation across a 15-day rapid syllabus consolidation sprint (starting Dec 16, 2026 through Dec 30, 2026) followed seamlessly by a Post-Sprint Consolidation Mode leading up to the tentative GATE 2027 dates:
- **GATE CS (CS1/CS2: Feb 6, 2027; CS3: Feb 7, 2027)**
- **GATE DA (DA1/DA2: Feb 14, 2027)**

## 1. Domain Strategy & Preloaded GATE 2027 Syllabus Architecture
Three-Track Preparation Architecture:
- **Track 1: Daily Parallel Anchor (Maths & General Aptitude)**
  - General Aptitude (GA) `[Shared: CS 15m + DA 15m = 30/200]`
  - Mathematics `[CS Fixed 13m + DA ~35m historical avg = ~48/200]`
    - `[Shared]` Linear Algebra
    - `[DA-Delta]` Linear Algebra Extensions
    - `[Shared]` Calculus & Optimization
    - `[Shared]` Probability & Statistics
    - `[DA-Delta]` Statistical Inference
    - `[CS-Only]` Discrete Mathematics
- **Track 2: Bucket 1 — Heavy Mastery Parallel Track**
  - Programming, Data Structures & Algorithms `[CS ~19.4m + DA ~16.0m = ~35.4/200]`
    - `[CS-Core]` Programming in C
    - `[DA-Core]` Programming in Python
    - `[Shared]` Data Structures
    - `[Shared]` Core Algorithms
    - `[CS-Delta]` Advanced Algorithms
- **Track 3: Sequential Core Subjects (Exact Default Order)**
  1. Digital Logic (DL) `[CS-Only | 2027 Revised]`
  2. Operating Systems (OS) `[CS-Only]`
  3. DBMS & Data Warehousing (DBMS) `[Shared: CS ~7.1m + DA ~12.0m = ~19.1/200]`
  4. Computer Networks (CN) `[CS-Only | 2027 Streamlined]` + `REMOVED_2027` Legacy-PYQ Filter Guard
  5. Theory of Computation (TOC) `[CS-Only]`
  6. Compiler Design (CD) `[CS-Only]`
  7. Machine Learning (ML) `[DA-Only]`
  8. Artificial Intelligence (AI) `[DA-Only]`
- **Optional COA Rescue Toggle**:
  - Computer Organization & Architecture (COA) `[CS-Only | 2027 Revised | ~7.3 CS Marks]` (default disabled; prominent toggle on Dashboard right after DL).

## 2. Tech Stack & Monorepo Layout
- `/packages/shared`: Zod schemas, TypeScript domain types, GATE 2027 syllabus seed JSON, deterministic FSRS/Calibration/Score formulas.
- `/server`: Node.js 20+, TypeScript, Express.js, Mongoose 8 (Atlas M0-compatible), Zod, JWT Auth (`accessToken` 15m in memory + `refreshToken` 14d in `HttpOnly; Secure; SameSite=Strict` cookie), `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, `pino`, optional LLM coach adapter.
- `/client`: React 18, TypeScript, Vite, Tailwind CSS, Radix/shadcn-style primitives, Recharts, KaTeX, Lucide React, TanStack Query v5, Dexie.js, `vite-plugin-pwa` (Workbox `injectManifest` + `BackgroundSyncPlugin`), Zustand (ephemeral UI state).

## 3. Core Mathematical Algorithms (Deterministic in `/packages/shared`)
- **FSRS-Ebbinghaus Hybrid**:
  - $R(t, S) = (1 + \frac{19}{81} \cdot \frac{t}{S})^{-0.5}$
  - Initial stability $S_0 \in \{0.7, 1.0, 1.5, 2.5, 4.0\}$ days; initial due offset $\{1, 1, 1, 2, 3\}$ days.
  - Review update with grade $1..4$ and confidence $1..5$; target $R = 0.88$ in sprint mode (clamp `[1, 5]`), $0.90$ post-sprint (clamp `[1, 14]`).
  - Daily Review Cap (default 20/day, configurable 15–30) ranked by $\text{RiskScore} = \text{ExamWeight} \times (1 - R(t,S)) \times (1.2 - 0.18 \times \text{Confidence})$.
- **Metacognitive Calibration & Hypercorrection**:
  - $cProb = c \times 0.20$, $accProb = 0.60 \times \text{mockAcc} + 0.40 \times \text{pyqAcc}$ (when $\ge 5$ logged Qs).
  - Quadrants: `ILLUSION_OF_COMPETENCE` ($cProb \ge 0.70, accProb < 0.65$, cuts $S$ by 40%), `CALIBRATED_MASTER`, `HIDDEN_STRENGTH`, `KNOWN_GAP`.
- **GATE Score & Negative Marking**:
  - `netMarks = c1 + 2*c2 + msqMarks + natMarks - (w1 / 3) - (2 * w2 / 3)`
  - `negativeTax = (w1 / 3) + (2 * w2 / 3)`
  - `projectedGateScore = clamp(350 + 550 * (netMarks - Mq) / (Mt - Mq), 0, 1000)`
  - Defaults: CS `{ Mq: 30.0, Mt: 77.01 }`, DA `{ Mq: 26.4, Mt: 72.01 }`.

## 4. MongoDB Schemas, ESR Indexes, OCC, Idempotency & API Contract
- Uniform JSON envelope: `{ success: boolean, data: any, meta?: object, error?: { code, message, details } }`
- Prefix: `/api/v1`
- Optimistic Concurrency Control via Mongoose `__v` + `ETag` / `If-Match` -> `409 Conflict`
- Idempotency via `X-Idempotency-Key` + 7-day TTL `IdempotencyLog`
- Atomic `PATCH /api/v1/targets/:id/complete` inside `session.withTransaction()`

## 5. All 26 Student-Centric Features
1. Confidence-Adaptive FSRS-Ebbinghaus 15-Day Scheduler (20/day cap + Post-Day-15 expansion)
2. Metacognitive Calibration Matrix (2x2 Scatter + Brier-analog + Hypercorrection reset)
3. Active-Recall "Blurting" & Feynman Gate
4. Cross-Subject Interleaved Practice Mixer (30-min mixed drill)
5. 2-Page Digital Formula & Micro-Notes Vault (KaTeX + print-to-PDF)
6. 2027 Syllabus Diff & Legacy-PYQ Filter Guard
7. Embedded Mouse-Only TCS iON GATE Virtual Calculator Replica
8. 4-Bucket Forensic Error Log & Personal Commandments
9. 3-Pass Exam-Hall Pacing Trainer & 3-Min Ego Alarm
10. MCQ Negative-Marking EV & Accuracy-vs-Attempt Lab
11. MSQ & NAT Pre-Submit Guardrail Checklist
12. Dual CS & DA GATE Score & Institute Cutoff Predictor
13. Pre-Mock 5-10 Min Expressive Writing ("Worry Offload") Gate
14. 60-Second Panic Circuit-Breaker (Physiological Sigh + Reappraisal + 5-4-3-2-1)
15. Burnout Early-Warning Radar & Minimum Viable Day (MVD) Toggle
16. Ultradian 90/15 Deep-Focus & Adaptive Pomodoro Studio
17. Circadian Peak-Sync & Exam-Shift Biological Conditioning
18. Sleep Consolidation Guard & Bedtime Wind-Down Nudge
19. "If-Then" Implementation Intention Builder
20. Zeigarnik "Distraction Parking Lot" (Ctrl+K / floating pill)
21. 24-Hour Doubt Diary & Sunk-Cost Timeboxer
22. Ambient Virtual Body-Doubling & Focus Soundscape (Web Audio)
23. Micro-Win Momentum Feed & Streak-Freeze Shield (2 freezes)
24. Cross-Paper Overlap Multiplier ("Study Once, Score Twice")
25. Starred-PYQ 3-to-7 Day Cold Re-Solve Queue
26. Daily Command Briefing & Adaptive Personal Assistant
