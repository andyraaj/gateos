import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Flame, Plus, Star } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { ConfidenceLevel, SUBJECT_METADATA, SubjectCode } from '@gate-os/shared';
import { useGateDashboardData } from '../../hooks/useLocalData.js';
import { useLogPyq, useResolveStarredPyq } from '../../hooks/useOptimisticMutations.js';

export const PyqLabView: React.FC = () => {
  const { topics, pyqs, coldResolveQueue } = useGateDashboardData();
  const logPyq = useLogPyq();
  const resolveStar = useResolveStarredPyq();

  const [subjectCode, setSubjectCode] = useState<SubjectCode>('MATH');
  const [topicTitle, setTopicTitle] = useState('');
  const [countSolved, setCountSolved] = useState(15);
  const [countCorrect, setCountCorrect] = useState(11);
  const [mcq, setMcq] = useState(9);
  const [msq, setMsq] = useState(3);
  const [nat, setNat] = useState(3);
  const [yearRange, setYearRange] = useState('2015-2026');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [confidenceAfter, setConfidenceAfter] = useState<ConfidenceLevel>(3);
  const [starredCount, setStarredCount] = useState(2);
  const [starredNotes, setStarredNotes] = useState('');

  const subjectTopics = useMemo(
    () => topics.filter((t) => t.subjectCode === subjectCode),
    [topics, subjectCode]
  );

  const legacyWarning = useMemo(() => {
    const q = topicTitle.toLowerCase();
    if (!q) return false;
    return subjectTopics.some(
      (t) =>
        t.syllabusStatus === 'REMOVED_2027' &&
        (t.title.toLowerCase().includes(q) ||
          ['udp', 'arp', 'dhcp', 'icmp', 'smtp', 'ftp', 'framing', 'flooding'].some((kw) =>
            q.includes(kw)
          ))
    );
  }, [topicTitle, subjectTopics]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicTitle.trim()) return;
    const matched = subjectTopics.find(
      (t) => t.title.toLowerCase() === topicTitle.trim().toLowerCase()
    );
    await logPyq.mutateAsync({
      subjectCode,
      topicTitle: topicTitle.trim(),
      topicNodeId: matched?._id || matched?.clientUuid,
      countSolved,
      countCorrect,
      questionMix: { mcq, msq, nat },
      yearRange,
      durationMinutes,
      confidenceAfter,
      starredCount,
      starredNotes,
    });
    setTopicTitle('');
    setStarredNotes('');
  };

  // Aggregate by subject
  const subjectStats = useMemo(() => {
    const map: Record<string, { subject: string; solved: number; correct: number }> = {};
    for (const p of pyqs) {
      if (!map[p.subjectCode]) {
        map[p.subjectCode] = { subject: p.subjectCode, solved: 0, correct: 0 };
      }
      map[p.subjectCode].solved += p.countSolved;
      map[p.subjectCode].correct += p.countCorrect;
    }
    return Object.values(map);
  }, [pyqs]);

  const totalSolved = pyqs.reduce((s, p) => s + p.countSolved, 0);
  const totalCorrect = pyqs.reduce((s, p) => s + p.countCorrect, 0);
  const overallAcc = totalSolved > 0 ? Math.round((totalCorrect / totalSolved) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Log PYQ Form */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold">PYQ Lab & Cold Re-Solve Engine</h1>
            <p className="text-xs text-slate-500">
              Select Subject → type/pick Topic → log solved count, question mix, & Red-Starred
              tricky PYQs.
            </p>
          </div>
          <div className="flex gap-3 font-mono text-xs">
            <span className="rounded-xl bg-sky-500/15 px-3 py-1.5 font-bold text-sky-500">
              Total PYQs: {totalSolved}
            </span>
            <span className="rounded-xl bg-emerald-500/15 px-3 py-1.5 font-bold text-emerald-500">
              Accuracy: {overallAcc}%
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-3">
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">Subject</label>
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

          <div className="md:col-span-5">
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Topic (Manual or Pick)
            </label>
            <input
              list="pyq-topic-list"
              value={topicTitle}
              onChange={(e) => setTopicTitle(e.target.value)}
              placeholder="e.g., B+ Trees / K-Map / Bayesian Networks..."
              required
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <datalist id="pyq-topic-list">
              {subjectTopics
                .filter((t) => t.syllabusStatus !== 'REMOVED_2027')
                .map((t) => (
                  <option key={t.clientUuid} value={t.title} />
                ))}
            </datalist>
          </div>

          <div className="grid grid-cols-2 gap-2 md:col-span-4">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                PYQs Solved
              </label>
              <input
                type="number"
                min={1}
                value={countSolved}
                onChange={(e) => setCountSolved(Number(e.target.value))}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                Correct
              </label>
              <input
                type="number"
                min={0}
                max={countSolved}
                value={countCorrect}
                onChange={(e) => setCountCorrect(Number(e.target.value))}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          {legacyWarning && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs text-rose-500 md:col-span-12">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                2027 Syllabus Diff Alert: This keyword matches a topic removed from IIT Madras’s
                2027 syllabus. Double-check before spending sprint time on it.
              </span>
            </div>
          )}

          {/* Optional Granular Fields */}
          <div className="grid grid-cols-3 gap-2 md:col-span-4">
            <div>
              <label className="mb-1 block text-[10px] text-slate-500">MCQ</label>
              <input
                type="number"
                min={0}
                value={mcq}
                onChange={(e) => setMcq(Number(e.target.value))}
                className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-slate-50 px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-slate-500">MSQ</label>
              <input
                type="number"
                min={0}
                value={msq}
                onChange={(e) => setMsq(Number(e.target.value))}
                className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-slate-50 px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-slate-500">NAT</label>
              <input
                type="number"
                min={0}
                value={nat}
                onChange={(e) => setNat(Number(e.target.value))}
                className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-slate-50 px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 md:col-span-5">
            <div>
              <label className="mb-1 block text-[10px] text-slate-500">Years</label>
              <input
                value={yearRange}
                onChange={(e) => setYearRange(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-slate-50 px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-slate-500">Minutes</label>
              <input
                type="number"
                min={1}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-slate-50 px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-rose-500 font-semibold">
                Red-Starred
              </label>
              <input
                type="number"
                min={0}
                value={starredCount}
                onChange={(e) => setStarredCount(Number(e.target.value))}
                className="min-h-[40px] w-full rounded-xl border border-rose-400/50 bg-slate-50 px-2 font-mono text-xs dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="md:col-span-3 flex items-end">
            <button
              type="submit"
              className="min-h-[44px] w-full flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-500"
            >
              <Plus className="h-4 w-4" /> Log PYQ Session
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 md:col-span-6">
            <span className="text-xs text-slate-500">Confidence After PYQs:</span>
            {([1, 2, 3, 4, 5] as ConfidenceLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setConfidenceAfter(lvl)}
                className={`min-h-[40px] rounded-xl border px-3 text-xs font-bold ${
                  confidenceAfter === lvl
                    ? 'border-sky-500 bg-sky-500/15 text-sky-500'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          {starredCount > 0 && (
            <div className="md:col-span-6">
              <input
                value={starredNotes}
                onChange={(e) => setStarredNotes(e.target.value)}
                placeholder="Note question years/numbers for 3-day cold re-solve (e.g. GATE 2021 Q42)..."
                className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          )}
        </form>
      </section>

      {/* Chart + Red-Star 3-to-7 Day Cold Re-Solve Queue */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Star className="h-4 w-4 text-rose-500" />
            Starred-PYQ 3-to-7 Day Cold Re-Solve Queue ({coldResolveQueue.length})
          </h2>
          <p className="text-[11px] text-slate-500">
            Re-solve these starred problems cold on blank paper without hints to eliminate false
            solution-recognition.
          </p>
          <div className="mt-3 max-h-72 space-y-2.5 overflow-y-auto">
            {coldResolveQueue.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                No pending Red-Star PYQs. Star tricky questions when logging sessions above.
              </p>
            ) : (
              coldResolveQueue.map((item) => (
                <div
                  key={item.clientUuid}
                  className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/5 p-3"
                >
                  <div>
                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <span className="font-bold text-rose-500">{item.subjectCode}</span>
                      <span>★ {item.starredCount} Qs</span>
                      {item.nextResolveAt && (
                        <span className="text-slate-500">
                          Due {item.nextResolveAt.slice(0, 10)}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs font-semibold">{item.topicTitle}</div>
                    {item.starredNotes && (
                      <div className="mt-0.5 text-[11px] text-slate-500">{item.starredNotes}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => resolveStar.mutate(item)}
                    className="min-h-[44px] flex shrink-0 items-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <CheckCircle2 className="h-4 w-4" /> Solved Cold
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Flame className="h-4 w-4 text-sky-500" />
            PYQ Volume & Accuracy by Subject
          </h2>
          {subjectStats.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-500">
              Log your first PYQ drill to visualize subject coverage.
            </p>
          ) : (
            <div className="mt-3 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectStats}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="subject" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip trigger="click" />
                  <Bar dataKey="solved" name="Solved" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="correct" name="Correct" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
