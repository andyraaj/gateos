import React, { useEffect, useState } from 'react';
import { X, Save, Activity, Brain } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { computeRetrievability, diffDays, evaluateTopicCalibration } from '@gate-os/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/dexieDb.js';
import { useUiStore } from '../stores/uiStore.js';
import { useUpdateTopicNotes } from '../hooks/useOptimisticMutations.js';
import { MathText } from './MathText.js';

export const TopicMasteryDrawer: React.FC = () => {
  const { selectedTopicUuid, setSelectedTopicUuid } = useUiStore();
  const topic = useLiveQuery(
    () => (selectedTopicUuid ? db.topics.get(selectedTopicUuid) : undefined),
    [selectedTopicUuid]
  );
  const [noteDraft, setNoteDraft] = useState('');
  const [editNotes, setEditNotes] = useState(false);
  const updateNotes = useUpdateTopicNotes();

  useEffect(() => {
    if (topic) {
      setNoteDraft(topic.microNoteMarkdown || '');
      setEditNotes(false);
    }
  }, [topic]);

  if (!selectedTopicUuid || !topic) return null;

  const today = new Date().toISOString().slice(0, 10);
  const elapsed = topic.fsrs.lastReviewedAt
    ? diffDays(topic.fsrs.lastReviewedAt, today)
    : 0;
  const retrievabilityPct = Math.round(
    computeRetrievability(elapsed, topic.fsrs.stabilityDays) * 100
  );
  const calib = evaluateTopicCalibration(topic);

  const chartData = (topic.confidenceHistory || []).map((ev, idx) => ({
    step: `${ev.stage.replace('_', ' ')} #${idx + 1}`,
    confidencePct: ev.level * 20,
    accuracyPct: calib.accProb !== null ? Math.round(calib.accProb * 100) : null,
  }));

  const saveNotes = async () => {
    await updateNotes.mutateAsync({ topic, microNoteMarkdown: noteDraft });
    setEditNotes(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-sky-500/15 px-2 py-0.5 font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
                {topic.subjectCode}
              </span>
              {topic.paperTags.map((p) => (
                <span
                  key={p}
                  className="rounded bg-slate-200 px-2 py-0.5 text-[11px] font-semibold dark:bg-slate-800"
                >
                  {p}
                </span>
              ))}
              <span className="rounded bg-violet-500/15 px-2 py-0.5 text-[11px] font-semibold text-violet-600 dark:text-violet-300">
                {topic.status}
              </span>
            </div>
            <h2 className="mt-2 text-lg font-bold leading-snug">{topic.title}</h2>
          </div>
          <button
            type="button"
            onClick={() => setSelectedTopicUuid(null)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* FSRS & Calibration Telemetry */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 p-2.5 dark:border-slate-800">
            <div className="text-[11px] text-slate-500">Retrievability</div>
            <div className="font-mono text-lg font-bold text-emerald-500">
              {retrievabilityPct}%
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 p-2.5 dark:border-slate-800">
            <div className="text-[11px] text-slate-500">Stability (S)</div>
            <div className="font-mono text-lg font-bold">{topic.fsrs.stabilityDays}d</div>
          </div>
          <div className="rounded-xl border border-slate-200 p-2.5 dark:border-slate-800">
            <div className="text-[11px] text-slate-500">Confidence</div>
            <div className="font-mono text-lg font-bold">{topic.confidence}/5</div>
          </div>
          <div className="rounded-xl border border-slate-200 p-2.5 dark:border-slate-800">
            <div className="text-[11px] text-slate-500">Empirical Acc</div>
            <div className="font-mono text-lg font-bold">
              {calib.accProb !== null ? `${Math.round(calib.accProb * 100)}%` : '—'}
            </div>
          </div>
        </div>

        {/* Confidence Lifecycle Chart */}
        <div className="mt-5 rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold">
              <Activity className="h-4 w-4 text-sky-500" />
              End-to-End Confidence Lifecycle
            </h3>
            <span className="text-[11px] text-slate-500">
              Quadrant: <strong>{calib.quadrant.replace(/_/g, ' ')}</strong>
            </span>
          </div>
          {chartData.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              Complete Today’s Target, Revisions, or PYQ sessions to plot confidence trajectory.
            </p>
          ) : (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="step" tick={{ fontSize: 10 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                  <Tooltip trigger="click" />
                  <Line
                    type="monotone"
                    dataKey="confidencePct"
                    name="Confidence %"
                    stroke="#38bdf8"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="accuracyPct"
                    name="Empirical Acc %"
                    stroke="#10b981"
                    strokeDasharray="4 4"
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Micro-Notes Vault */}
        <div className="mt-5 rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold">
              <Brain className="h-4 w-4 text-violet-500" />
              Formula & Micro-Notes (KaTeX + Code)
            </h3>
            <button
              type="button"
              onClick={() => setEditNotes((e) => !e)}
              className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium dark:bg-slate-800"
            >
              {editNotes ? 'Preview' : 'Edit'}
            </button>
          </div>
          {editNotes ? (
            <div className="space-y-2">
              <textarea
                rows={6}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Write concise formulas ($...$ or $$...$$) and C/Python traps..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 p-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="button"
                onClick={saveNotes}
                className="min-h-[44px] flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-500"
              >
                <Save className="h-4 w-4" /> Save Micro-Note
              </button>
            </div>
          ) : (
            <div className="text-sm text-slate-700 dark:text-slate-300">
              {topic.microNoteMarkdown ? (
                <MathText text={topic.microNoteMarkdown} />
              ) : (
                <p className="text-xs text-slate-500">No micro-notes yet. Click Edit to add.</p>
              )}
            </div>
          )}
        </div>

        {topic.lastBlurtingText && (
          <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
            <div className="text-xs font-semibold text-amber-600 dark:text-amber-400">
              Latest Active-Recall Blurting Pad
            </div>
            <p className="mt-1 whitespace-pre-wrap text-xs text-slate-700 dark:text-slate-300">
              {topic.lastBlurtingText}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
