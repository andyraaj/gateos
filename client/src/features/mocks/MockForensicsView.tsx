import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckSquare,
  Play,
  Pause,
  RotateCcw,
  Plus,
  Award,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  ConfidenceLevel,
  INSTITUTE_BENCHMARKS,
  SUBJECT_METADATA,
  SubjectCode,
  computeGuessEV,
  computeMockMetrics,
  computeProjectedGateScore,
} from '@gate-os/shared';
import { useGateDashboardData } from '../../hooks/useLocalData.js';
import { useLogMock, useUpdateSettings } from '../../hooks/useOptimisticMutations.js';
import { useUiStore } from '../../stores/uiStore.js';

type TierTab = 'TOPIC_WISE' | 'SUBJECT_WISE' | 'FULL_LENGTH';

export const MockForensicsView: React.FC = () => {
  const { settings, topics, mocks, errorBuckets, guessStats } = useGateDashboardData();
  const logMock = useLogMock();
  const updateSettings = useUpdateSettings();
  const { showToast } = useUiStore();

  const [tierTab, setTierTab] = useState<TierTab>('FULL_LENGTH');

  // Pre-Mock Worry Offload + Commandments
  const [worryText, setWorryText] = useState('');
  const [worryMinutes, setWorryMinutes] = useState<5 | 10>(5);
  const [worrySecsLeft, setWorrySecsLeft] = useState(0);
  const [worryActive, setWorryActive] = useState(false);

  // 3-Pass Exam-Hall Pacing Trainer & 3-Min Ego Alarm
  const [examRunning, setExamRunning] = useState(false);
  const [examElapsedSec, setExamElapsedSec] = useState(0);
  const [questionElapsedSec, setQuestionElapsedSec] = useState(0);

  // MSQ & NAT Pre-Submit Guardrail Checklist
  const [msqChecks, setMsqChecks] = useState([false, false, false, false]);
  const [natChecks, setNatChecks] = useState([false, false]);

  // Commandments Editor
  const [editingCommandments, setEditingCommandments] = useState(false);
  const [commandmentsDraft, setCommandmentsDraft] = useState(
    (settings?.commandments || []).join('\n')
  );

  // Score Predictor Simulator
  const [simPaper, setSimPaper] = useState<'CS' | 'DA'>('CS');
  const [simMarks, setSimMarks] = useState(65);
  const [whatIfSkipWrong, setWhatIfSkipWrong] = useState(3);

  // Mock Form State
  const [paper, setPaper] = useState<'CS' | 'DA'>('CS');
  const [subjectCode, setSubjectCode] = useState<SubjectCode>('DL');
  const [topicTitle, setTopicTitle] = useState('');
  const [testName, setTestName] = useState('');
  const [shiftAligned, setShiftAligned] = useState(true);
  const [durationMinutes, setDurationMinutes] = useState(180);
  const [maxMarks, setMaxMarks] = useState(100);
  const [c1, setC1] = useState(15);
  const [w1, setW1] = useState(3);
  const [c2, setC2] = useState(18);
  const [w2, setW2] = useState(3);
  const [msqCorrect, setMsqCorrect] = useState(3);
  const [msqWrong, setMsqWrong] = useState(1);
  const [msqMarks, setMsqMarks] = useState(5);
  const [natCorrect, setNatCorrect] = useState(5);
  const [natWrong, setNatWrong] = useState(1);
  const [natMarks, setNatMarks] = useState(8);
  const [unattempted, setUnattempted] = useState(11);
  const [guessedAttempted, setGuessedAttempted] = useState(4);
  const [guessedCorrect, setGuessedCorrect] = useState(1);

  // Error log builder
  const [errorEntries, setErrorEntries] = useState<
    {
      questionRef: string;
      subjectCode: SubjectCode;
      bucket: 'CONCEPT' | 'CALC_VCALC' | 'READING_UNIT' | 'TIME_EGO';
      marksLost: number;
      rootCause: string;
      preventionRule: string;
      redStarred: boolean;
    }[]
  >([]);
  const [errQ, setErrQ] = useState('');
  const [errSubj, setErrSubj] = useState<SubjectCode>('DL');
  const [errBucket, setErrBucket] = useState<
    'CONCEPT' | 'CALC_VCALC' | 'READING_UNIT' | 'TIME_EGO'
  >('CONCEPT');
  const [errLost, setErrLost] = useState(2.67);
  const [errCause, setErrCause] = useState('');
  const [errRule, setErrRule] = useState('');

  // Linked topic confidence update
  const [linkedTopicId, setLinkedTopicId] = useState('');
  const [linkedConf, setLinkedConf] = useState<ConfidenceLevel>(3);

  useEffect(() => {
    if (!worryActive || worrySecsLeft <= 0) return;
    const id = window.setInterval(() => setWorrySecsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [worryActive, worrySecsLeft]);

  useEffect(() => {
    if (!examRunning) return;
    const id = window.setInterval(() => {
      setExamElapsedSec((e) => e + 1);
      setQuestionElapsedSec((q) => q + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [examRunning]);

  const currentPass =
    examElapsedSec < 75 * 60
      ? { label: 'PASS 1 (0–75m): Easy & Direct Qs Only', color: 'text-emerald-400' }
      : examElapsedSec < 150 * 60
        ? { label: 'PASS 2 (75–150m): Multi-step & MSQs', color: 'text-sky-400' }
        : { label: 'PASS 3 (150–180m): NAT Verification & Review', color: 'text-amber-400' };

  const egoAlarmTriggered = questionElapsedSec >= 180;

  const livePreview = computeMockMetrics(
    {
      c1,
      w1,
      c2,
      w2,
      msqCorrect,
      msqWrong,
      msqMarks,
      natCorrect,
      natWrong,
      natMarks,
      unattempted,
      guessedAttempted,
      guessedCorrect,
    },
    maxMarks,
    paper,
    paper === 'CS'
      ? settings?.sprintConfig.csCalibration
      : settings?.sprintConfig.daCalibration
  );

  const handleAddError = () => {
    if (!errQ.trim() || !errCause.trim()) return;
    setErrorEntries((prev) => [
      ...prev,
      {
        questionRef: errQ.trim(),
        subjectCode: errSubj,
        bucket: errBucket,
        marksLost: errLost,
        rootCause: errCause.trim(),
        preventionRule: errRule.trim() || 'Add checklist guard before submit',
        redStarred: true,
      },
    ]);
    setErrQ('');
    setErrCause('');
    setErrRule('');
  };

  const handleSaveMock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testName.trim()) return;
    await logMock.mutateAsync({
      tier: tierTab,
      paper,
      subjectCode: tierTab === 'FULL_LENGTH' ? undefined : subjectCode,
      topicTitle: tierTab === 'TOPIC_WISE' ? topicTitle : undefined,
      testName: testName.trim(),
      takenAt: new Date().toISOString(),
      shiftAligned,
      durationMinutes,
      maxMarks,
      breakdown: {
        c1,
        w1,
        c2,
        w2,
        msqCorrect,
        msqWrong,
        msqMarks,
        natCorrect,
        natWrong,
        natMarks,
        unattempted,
        guessedAttempted,
        guessedCorrect,
      },
      preMockWorryText: worryText,
      errorLogs: errorEntries,
      topicConfidenceUpdates: linkedTopicId
        ? [{ topicNodeId: linkedTopicId, newConfidence: linkedConf, attempted: 5, correct: 3 }]
        : [],
    });
    setTestName('');
    setErrorEntries([]);
  };

  const simCalib =
    simPaper === 'CS'
      ? settings?.sprintConfig.csCalibration || { Mq: 30.0, Mt: 77.01 }
      : settings?.sprintConfig.daCalibration || { Mq: 26.4, Mt: 72.01 };
  const simScore = computeProjectedGateScore(simMarks, simCalib);

  const filteredMocks = mocks.filter((m) => m.tier === tierTab);
  const scoreTrendData = [...mocks]
    .reverse()
    .slice(-10)
    .map((m) => ({
      name: m.testName.slice(0, 12),
      score: m.projectedGateScore,
      netMarks: m.netMarks,
      negTax: m.negativeTax,
    }));

  const errorBucketData = [
    { bucket: 'Concept', lost: Number(errorBuckets.CONCEPT.toFixed(1)) },
    { bucket: 'Calc/VCalc', lost: Number(errorBuckets.CALC_VCALC.toFixed(1)) },
    { bucket: 'Read/Unit', lost: Number(errorBuckets.READING_UNIT.toFixed(1)) },
    { bucket: 'Time/Ego', lost: Number(errorBuckets.TIME_EGO.toFixed(1)) },
  ];

  const ev1 = computeGuessEV(1, 2);
  const ev2 = computeGuessEV(2, 2);

  return (
    <div className="space-y-6">
      {/* 3-Tier Selector */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-lg font-bold">3-Tier Mock Forensics & Exam-Hall Simulator</h1>
          <p className="text-xs text-slate-500">
            Topic-Wise → Subject-Wise → Full-Length CS/DA · 4-Bucket Error Log · Negative-Tax EV
          </p>
        </div>
        <div className="flex gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              { id: 'TOPIC_WISE', label: 'Topic-Wise' },
              { id: 'SUBJECT_WISE', label: 'Subject-Wise' },
              { id: 'FULL_LENGTH', label: 'Full-Length' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTierTab(t.id)}
              className={`min-h-[40px] rounded-lg px-3 text-xs font-bold transition ${
                tierTab === t.id
                  ? 'bg-sky-600 text-white shadow'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Pre-Mock Expressive Worry Offload + 3-Pass Pacing Trainer */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Worry Offload & Commandments */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">
              Pre-Mock Expressive Writing ("Worry Offload") & Commandments
            </h2>
            <div className="flex gap-1.5">
              {([5, 10] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setWorryMinutes(m);
                    setWorrySecsLeft(m * 60);
                    setWorryActive(true);
                  }}
                  className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-500"
                >
                  Start {m}m
                </button>
              ))}
            </div>
          </div>
          {worryActive && (
            <div className="mt-2 font-mono text-xs font-bold text-indigo-400">
              Worry Offload Timer: {Math.floor(worrySecsLeft / 60)}:
              {String(worrySecsLeft % 60).padStart(2, '0')} ({worryMinutes}m protocol)
            </div>
          )}
          <textarea
            rows={3}
            value={worryText}
            onChange={(e) => setWorryText(e.target.value)}
            placeholder="Private working-memory clear: dump any exam anxiety or fear before starting the mock..."
            className="mt-2.5 w-full rounded-xl border border-slate-300 bg-slate-50 p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
          />

          <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-500">
                Top-5 Pre-Test Commandments
              </span>
              <button
                type="button"
                onClick={() => {
                  setCommandmentsDraft((settings?.commandments || []).join('\n'));
                  setEditingCommandments((v) => !v);
                }}
                className="text-[11px] text-sky-500 hover:underline"
              >
                {editingCommandments ? 'Cancel' : 'Edit'}
              </button>
            </div>
            {editingCommandments ? (
              <div className="mt-2 space-y-2">
                <textarea
                  rows={5}
                  value={commandmentsDraft}
                  onChange={(e) => setCommandmentsDraft(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await updateSettings.mutateAsync({
                      commandments: commandmentsDraft
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean)
                        .slice(0, 10),
                    });
                    setEditingCommandments(false);
                  }}
                  className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                >
                  Save Commandments
                </button>
              </div>
            ) : (
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-slate-600 dark:text-slate-300">
                {(settings?.commandments || []).map((c, idx) => (
                  <li key={idx}>{c}</li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* 3-Pass Pacing Trainer + MSQ/NAT Guardrails */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">3-Pass Exam-Hall Pacing Trainer & 3-Min Ego Alarm</h2>
            <span className={`font-mono text-xs font-bold ${currentPass.color}`}>
              {Math.floor(examElapsedSec / 60)}m / 180m
            </span>
          </div>
          <div className="mt-2 rounded-xl bg-slate-950 p-3 text-slate-100">
            <div className={`text-xs font-semibold ${currentPass.color}`}>{currentPass.label}</div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono text-2xl font-bold">
                {String(Math.floor(examElapsedSec / 60)).padStart(3, '0')}:
                {String(examElapsedSec % 60).padStart(2, '0')}
              </div>
              <div
                className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold ${
                  egoAlarmTriggered
                    ? 'animate-pulse bg-rose-600 text-white'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                Q Timer: {questionElapsedSec}s {egoAlarmTriggered ? '— 3-MIN EGO ALARM! SKIP!' : ''}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setExamRunning((r) => !r)}
                className="min-h-[40px] flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 text-xs font-semibold text-white"
              >
                {examRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {examRunning ? 'Pause' : 'Start Mock Clock'}
              </button>
              <button
                type="button"
                onClick={() => setQuestionElapsedSec(0)}
                className="min-h-[40px] rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white"
              >
                Next Q (Reset 3m)
              </button>
              <button
                type="button"
                onClick={() => {
                  setExamRunning(false);
                  setExamElapsedSec(0);
                  setQuestionElapsedSec(0);
                }}
                className="min-h-[40px] flex items-center gap-1 rounded-lg bg-slate-800 px-3 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
            </div>
          </div>

          {/* MSQ & NAT Pre-Submit Guardrail Checklist */}
          <div className="mt-3 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
            <div className="flex items-center gap-1.5 font-bold text-sky-500">
              <ShieldCheck className="h-4 w-4" /> MSQ & NAT Pre-Submit Guardrail Checklist
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {['Option A T/F', 'Option B T/F', 'Option C T/F', 'Option D T/F'].map((lbl, i) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() =>
                    setMsqChecks((p) => p.map((v, idx) => (idx === i ? !v : v)))
                  }
                  className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left ${
                    msqChecks[i]
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <CheckSquare className="h-3.5 w-3.5" /> {lbl}
                </button>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {['NAT: Retained D+2 digits via MS/MR', 'NAT: Checked units & decimal places'].map(
                (lbl, i) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() =>
                      setNatChecks((p) => p.map((v, idx) => (idx === i ? !v : v)))
                    }
                    className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left ${
                      natChecks[i]
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <CheckSquare className="h-3.5 w-3.5" /> {lbl}
                  </button>
                )
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Log Mock Test & 4-Bucket Error Form */}
      <form
        onSubmit={handleSaveMock}
        className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold">
            Log {tierTab.replace('_', ' ')} Mock & 4-Bucket Error Forensics
          </h2>
          <div className="flex gap-2 font-mono text-xs">
            <span className="rounded-lg bg-sky-500/15 px-2.5 py-1 font-bold text-sky-500">
              Net: {livePreview.netMarks}/{maxMarks}
            </span>
            <span className="rounded-lg bg-rose-500/15 px-2.5 py-1 font-bold text-rose-500">
              Neg Tax: -{livePreview.negativeTax}
            </span>
            <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 font-bold text-emerald-500">
              Score ~{livePreview.projectedGateScore}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label className="mb-1 block text-[11px] text-slate-500">Test Name</label>
            <input
              value={testName}
              onChange={(e) => setTestName(e.target.value)}
              placeholder="e.g., MadeEasy CS FLT #3 / GateGO DL Topic Test"
              required
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] text-slate-500">Paper</label>
            <select
              value={paper}
              onChange={(e) => setPaper(e.target.value as 'CS' | 'DA')}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="CS">GATE CS</option>
              <option value="DA">GATE DA</option>
            </select>
          </div>
          {tierTab !== 'FULL_LENGTH' && (
            <div className="md:col-span-3">
              <label className="mb-1 block text-[11px] text-slate-500">Subject</label>
              <select
                value={subjectCode}
                onChange={(e) => setSubjectCode(e.target.value as SubjectCode)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {Object.values(SUBJECT_METADATA).map((m) => (
                  <option key={m.code} value={m.code}>
                    {m.shortName}
                  </option>
                ))}
              </select>
            </div>
          )}
          {tierTab === 'TOPIC_WISE' && (
            <div className="md:col-span-3">
              <label className="mb-1 block text-[11px] text-slate-500">Topic</label>
              <input
                value={topicTitle}
                onChange={(e) => setTopicTitle(e.target.value)}
                placeholder="Topic tested"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          )}
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] text-slate-500">Max Marks</label>
            <input
              type="number"
              min={5}
              max={100}
              value={maxMarks}
              onChange={(e) => setMaxMarks(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] text-slate-500">Duration (m)</label>
            <input
              type="number"
              min={5}
              max={200}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="flex items-end md:col-span-2">
            <label className="flex min-h-[44px] w-full cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3 text-xs dark:border-slate-700">
              <input
                type="checkbox"
                checked={shiftAligned}
                onChange={(e) => setShiftAligned(e.target.checked)}
              />
              Shift-Aligned (FN/AN)
            </label>
          </div>
        </div>

        {/* Question Breakdown Inputs */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-7 font-mono text-xs">
          {[
            { label: '1m MCQ ✓', val: c1, set: setC1 },
            { label: '1m MCQ ✗', val: w1, set: setW1 },
            { label: '2m MCQ ✓', val: c2, set: setC2 },
            { label: '2m MCQ ✗', val: w2, set: setW2 },
            { label: 'MSQ Marks', val: msqMarks, set: setMsqMarks },
            { label: 'NAT Marks', val: natMarks, set: setNatMarks },
            { label: 'Unattempted', val: unattempted, set: setUnattempted },
          ].map((f) => (
            <div key={f.label}>
              <label className="mb-1 block text-[10px] text-slate-500">{f.label}</label>
              <input
                type="number"
                min={0}
                value={f.val}
                onChange={(e) => f.set(Number(e.target.value))}
                className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 font-mono text-xs">
          <div>
            <label className="mb-1 block text-[10px] text-slate-500">MSQ ✓ Count</label>
            <input
              type="number"
              min={0}
              value={msqCorrect}
              onChange={(e) => setMsqCorrect(Number(e.target.value))}
              className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] text-slate-500">MSQ ✗ Count</label>
            <input
              type="number"
              min={0}
              value={msqWrong}
              onChange={(e) => setMsqWrong(Number(e.target.value))}
              className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] text-slate-500">Guessed MCQ</label>
            <input
              type="number"
              min={0}
              value={guessedAttempted}
              onChange={(e) => setGuessedAttempted(Number(e.target.value))}
              className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] text-slate-500">Guesses Correct</label>
            <input
              type="number"
              min={0}
              value={guessedCorrect}
              onChange={(e) => setGuessedCorrect(Number(e.target.value))}
              className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>

        {/* 4-Bucket Error Log Adder */}
        <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800 space-y-2.5">
          <div className="text-xs font-bold text-rose-500">
            Add 4-Bucket Forensic Error Entry (Auto Red-Stars for Re-Solve)
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
            <input
              value={errQ}
              onChange={(e) => setErrQ(e.target.value)}
              placeholder="Q#"
              className="min-h-[40px] rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950 sm:col-span-2"
            />
            <select
              value={errSubj}
              onChange={(e) => setErrSubj(e.target.value as SubjectCode)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-slate-50 px-2 text-xs dark:border-slate-700 dark:bg-slate-950 sm:col-span-2"
            >
              {Object.values(SUBJECT_METADATA).map((m) => (
                <option key={m.code} value={m.code}>
                  {m.shortName}
                </option>
              ))}
            </select>
            <select
              value={errBucket}
              onChange={(e) => setErrBucket(e.target.value as typeof errBucket)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-slate-50 px-2 text-xs dark:border-slate-700 dark:bg-slate-950 sm:col-span-3"
            >
              <option value="CONCEPT">CONCEPT Gap</option>
              <option value="CALC_VCALC">CALC / V-Calc Slip</option>
              <option value="READING_UNIT">READING / Unit Trap</option>
              <option value="TIME_EGO">TIME / Ego Sunk-Cost</option>
            </select>
            <input
              type="number"
              step="0.33"
              min={0}
              value={errLost}
              onChange={(e) => setErrLost(Number(e.target.value))}
              placeholder="Lost"
              className="min-h-[40px] rounded-lg border border-slate-300 bg-slate-50 px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 sm:col-span-2"
            />
            <button
              type="button"
              onClick={handleAddError}
              className="min-h-[40px] rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white sm:col-span-3"
            >
              + Add Error
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              value={errCause}
              onChange={(e) => setErrCause(e.target.value)}
              placeholder="Root cause (e.g., Forgot B+ tree leaf pointer vs key)"
              className="min-h-[40px] rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              value={errRule}
              onChange={(e) => setErrRule(e.target.value)}
              placeholder="Prevention commandment (e.g., Draw order-p inequality first)"
              className="min-h-[40px] rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          {errorEntries.length > 0 && (
            <div className="space-y-1">
              {errorEntries.map((e, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between rounded bg-rose-500/10 px-2.5 py-1 text-xs"
                >
                  <span>
                    <strong>{e.questionRef}</strong> [{e.bucket}] — {e.rootCause} (-{e.marksLost}m)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Post-Mock Topic Confidence Update (triggers Hypercorrection check) */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-6">
            <label className="mb-1 block text-[11px] text-slate-500">
              Update Linked Topic Confidence (Triggers Hypercorrection Check)
            </label>
            <select
              value={linkedTopicId}
              onChange={(e) => setLinkedTopicId(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">-- Optional: Select Topic Tested --</option>
              {topics
                .filter((t) => t.syllabusStatus !== 'REMOVED_2027')
                .map((t) => (
                  <option key={t.clientUuid} value={t.clientUuid}>
                    [{t.subjectCode}] {t.title}
                  </option>
                ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <label className="mb-1 block text-[11px] text-slate-500">Post-Mock Conf (1–5)</label>
            <select
              value={linkedConf}
              onChange={(e) => setLinkedConf(Number(e.target.value) as ConfidenceLevel)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n} / 5
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end sm:col-span-3">
            <button
              type="submit"
              className="min-h-[44px] w-full flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 text-sm font-bold text-white hover:bg-sky-500"
            >
              <Plus className="h-4 w-4" /> Save Mock & Analytics
            </button>
          </div>
        </div>
      </form>

      {/* Dual CS & DA GATE Score Predictor + Negative-Marking EV Lab */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-bold">
              <Award className="h-4 w-4 text-emerald-500" />
              Dual CS & DA GATE Score & Institute Cutoff Predictor
            </h2>
            <div className="flex gap-1">
              {(['CS', 'DA'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setSimPaper(p)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                    simPaper === p
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3">
            <div className="flex items-center justify-between text-xs">
              <span>
                Simulated {simPaper} Net Marks: <strong className="font-mono">{simMarks}/100</strong>
              </span>
              <span className="font-mono text-lg font-bold text-emerald-500">
                GATE Score: {simScore} / 1000
              </span>
            </div>
            <input
              type="range"
              min={20}
              max={95}
              value={simMarks}
              onChange={(e) => setSimMarks(Number(e.target.value))}
              className="mt-2 w-full accent-sky-500"
            />
          </div>

          <div className="mt-3 space-y-1.5">
            {INSTITUTE_BENCHMARKS.filter((b) => b.paper === simPaper).map((b) => {
              const delta = simScore - b.cutoffScore;
              return (
                <div
                  key={`${b.institute}-${b.program}`}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-800"
                >
                  <span>
                    <strong>{b.institute}</strong> · {b.program}
                  </span>
                  <span
                    className={`font-mono font-bold ${
                      delta >= 0 ? 'text-emerald-500' : 'text-amber-500'
                    }`}
                  >
                    {b.cutoffScore} ({delta >= 0 ? `+${delta}` : delta})
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* MCQ Negative-Marking EV Lab */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-1.5 text-sm font-bold">
            <AlertCircle className="h-4 w-4 text-rose-500" />
            MCQ Negative-Marking EV & What-If Skip Lab
          </h2>
          <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs">
            <div className="rounded-xl bg-slate-100 p-2.5 dark:bg-slate-800">
              <div className="text-[10px] text-slate-500">Guess Hit Rate</div>
              <div className="text-lg font-bold">
                {guessStats.hitRatePct !== null ? `${guessStats.hitRatePct}%` : '—'}
              </div>
              <div className="text-[10px] text-slate-400">Break-even: 25%</div>
            </div>
            <div className="rounded-xl bg-slate-100 p-2.5 dark:bg-slate-800">
              <div className="text-[10px] text-slate-500">Total Neg Tax</div>
              <div className="text-lg font-bold text-rose-500">
                -{guessStats.totalNegativeTax}m
              </div>
            </div>
            <div className="rounded-xl bg-slate-100 p-2.5 dark:bg-slate-800">
              <div className="text-[10px] text-slate-500">2m EV (1 / 2 elim)</div>
              <div className="text-sm font-bold text-emerald-500">
                +{ev1.evMarks} / +{ev2.evMarks}
              </div>
            </div>
          </div>

          <div className="mt-3 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span>What-If Skip Simulator (2-mark risky MCQs skipped):</span>
              <span className="font-mono font-bold">{whatIfSkipWrong} Qs</span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              value={whatIfSkipWrong}
              onChange={(e) => setWhatIfSkipWrong(Number(e.target.value))}
              className="mt-1.5 w-full accent-rose-500"
            />
            <p className="mt-1 text-slate-500">
              Skipping {whatIfSkipWrong} wild 2-mark MCQ guesses recovers{' '}
              <strong className="font-mono text-emerald-500">
                +{(whatIfSkipWrong * (2 / 3)).toFixed(2)} marks
              </strong>{' '}
              directly!
            </p>
          </div>
        </section>
      </div>

      {/* Charts: Projected Score Trend + 4-Bucket Marks Lost */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="flex items-center gap-1.5 text-sm font-bold">
            <TrendingUp className="h-4 w-4 text-sky-500" /> Projected GATE Score Trend
          </h3>
          {scoreTrendData.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">No mocks logged yet.</p>
          ) : (
            <div className="mt-2 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={scoreTrendData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis domain={[300, 1000]} tick={{ fontSize: 10 }} />
                  <Tooltip trigger="click" />
                  <Line
                    type="monotone"
                    dataKey="score"
                    name="Score (/1000)"
                    stroke="#38bdf8"
                    strokeWidth={2.5}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold">4-Bucket Marks Lost Analytics</h3>
          <div className="mt-2 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={errorBucketData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip trigger="click" />
                <Bar dataKey="lost" name="Marks Lost" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Mocks List in Current Tier */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-bold">
          Logged {tierTab.replace('_', ' ')} Tests ({filteredMocks.length})
        </h3>
        <div className="mt-3 space-y-2">
          {filteredMocks.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500">
              No {tierTab.replace('_', ' ').toLowerCase()} tests logged yet.
            </p>
          ) : (
            filteredMocks.map((m) => (
              <div
                key={m.clientUuid}
                className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-sky-500/15 px-2 py-0.5 font-mono font-bold text-sky-500">
                      {m.paper}
                    </span>
                    <span className="font-bold">{m.testName}</span>
                    {m.shiftAligned && (
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-500">
                        Shift-Aligned
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-slate-500">
                    {new Date(m.takenAt).toLocaleDateString()} · Accuracy {m.accuracyPct}% ·{' '}
                    {m.errorLogs.length} forensic errors
                  </div>
                </div>
                <div className="flex gap-3 font-mono font-bold">
                  <span>
                    {m.netMarks}/{m.maxMarks}m
                  </span>
                  <span className="text-rose-500">-{m.negativeTax} tax</span>
                  <span className="text-emerald-500">Score {m.projectedGateScore}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
