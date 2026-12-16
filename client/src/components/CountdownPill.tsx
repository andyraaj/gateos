import React, { useEffect, useState } from 'react';
import { Clock, Edit3, X } from 'lucide-react';
import type { ExamTarget } from '@gate-os/shared';
import { useUpdateSettings } from '../hooks/useOptimisticMutations.js';

interface CountdownPillProps {
  examTargets: ExamTarget[];
}

function formatCountdown(targetIso: string, nowMs: number) {
  const diff = Math.max(0, new Date(targetIso).getTime() - nowMs);
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);
  return {
    days,
    formatted: `${String(days).padStart(2, '0')}d:${String(hours).padStart(2, '0')}h:${String(
      mins
    ).padStart(2, '0')}m:${String(secs).padStart(2, '0')}s`,
  };
}

export const CountdownPill: React.FC<CountdownPillProps> = ({ examTargets }) => {
  const [nowMs, setNowMs] = useState(Date.now());
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ExamTarget[]>(examTargets);
  const updateSettings = useUpdateSettings();

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setDraft(examTargets);
  }, [examTargets]);

  const primary = examTargets[0];
  const secondary = examTargets[1];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings.mutateAsync({ examTargets: draft });
    setEditing(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-left shadow-sm transition hover:border-sky-400 dark:border-slate-700 dark:bg-slate-900"
        title="Click to configure GATE 2027 exam dates & shifts"
      >
        <Clock className="h-4 w-4 shrink-0 text-sky-500" />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-xs">
          {primary && (
            <span>
              <strong className="text-sky-600 dark:text-sky-400">{primary.code}:</strong>{' '}
              {formatCountdown(primary.examDateTime, nowMs).formatted}
            </span>
          )}
          {secondary && (
            <span className="hidden sm:inline">
              <strong className="text-violet-600 dark:text-violet-400">{secondary.code}:</strong>{' '}
              {formatCountdown(secondary.examDateTime, nowMs).formatted}
            </span>
          )}
        </div>
        <Edit3 className="h-3.5 w-3.5 text-slate-400" />
      </button>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg rounded-2xl border border-slate-700 bg-white p-5 shadow-2xl dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Configure Dual Exam Countdowns</h3>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {draft.map((et, idx) => (
                <div
                  key={et.code}
                  className="rounded-xl border border-slate-200 p-3 dark:border-slate-800 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-sky-500/15 px-2 py-0.5 font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
                      Paper: {et.code}
                    </span>
                    <select
                      value={et.shift}
                      onChange={(e) => {
                        const shift = e.target.value as 'FN' | 'AN';
                        const datePart = et.examDateTime.slice(0, 10);
                        const timePart = shift === 'FN' ? '09:30:00+05:30' : '14:30:00+05:30';
                        setDraft((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, shift, examDateTime: `${datePart}T${timePart}` }
                              : item
                          )
                        );
                      }}
                      className="min-h-[38px] rounded-lg border border-slate-300 bg-slate-50 px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="FN">Forenoon (09:30–12:30)</option>
                      <option value="AN">Afternoon (14:30–17:30)</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      value={et.label}
                      onChange={(e) =>
                        setDraft((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, label: e.target.value } : item
                          )
                        )
                      }
                      className="min-h-[40px] rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                      placeholder="Exam label"
                    />
                    <input
                      type="date"
                      value={et.examDateTime.slice(0, 10)}
                      onChange={(e) => {
                        const timePart =
                          et.shift === 'FN' ? '09:30:00+05:30' : '14:30:00+05:30';
                        setDraft((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, examDateTime: `${e.target.value}T${timePart}` }
                              : item
                          )
                        )
                      }}
                      className="min-h-[40px] rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500">Target GATE Score (/1000):</span>
                    <input
                      type="number"
                      min={350}
                      max={1000}
                      value={et.targetScore}
                      onChange={(e) =>
                        setDraft((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, targetScore: Number(e.target.value) }
                              : item
                          )
                        )
                      }
                      className="w-24 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 font-mono dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="min-h-[44px] rounded-xl border border-slate-300 px-4 text-sm dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white hover:bg-sky-500"
              >
                Save Exam Dates
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};
