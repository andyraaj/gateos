import React, { useEffect, useState } from 'react';
import { Wind, X, Check } from 'lucide-react';
import { useUiStore } from '../stores/uiStore.js';
import { db } from '../db/dexieDb.js';

export const PanicBreakerModal: React.FC = () => {
  const { panicOpen, setPanicOpen, showToast } = useUiStore();
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [running, setRunning] = useState(true);
  const [groundingChecked, setGroundingChecked] = useState<boolean[]>([
    false,
    false,
    false,
  ]);

  useEffect(() => {
    if (!panicOpen) {
      setSecondsLeft(60);
      setRunning(true);
      setGroundingChecked([false, false, false]);
      return;
    }
    if (!running || secondsLeft <= 0) return;
    const t = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [panicOpen, running, secondsLeft]);

  if (!panicOpen) return null;

  // 10s cycle: 0-2s Inhale, 2-3.5s Top-up Inhale, 3.5-10s Long Exhale
  const cyclePos = (60 - secondsLeft) % 10;
  const phase =
    cyclePos < 2
      ? { label: 'Inhale Nose (1/2)', scale: 1.15, color: 'text-sky-400' }
      : cyclePos < 4
        ? { label: 'Quick Top-Up Inhale (2/2)', scale: 1.32, color: 'text-cyan-300' }
        : { label: 'Long Slow Exhale Mouth...', scale: 0.85, color: 'text-emerald-400' };

  const handleFinish = async () => {
    const today = new Date().toISOString().slice(0, 10);
    const wb = await db.wellbeing.get(today);
    if (wb) {
      await db.wellbeing.update(today, { sighCount: (wb.sighCount || 0) + 1 });
    }
    setPanicOpen(false);
    showToast('Reset complete. Return to Pass 1 with calm focus.', 'success');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-cyan-400">
            <Wind className="h-5 w-5" />
            <h2 className="text-lg font-bold">60-Second Panic Circuit-Breaker</h2>
          </div>
          <button
            type="button"
            onClick={() => setPanicOpen(false)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Arousal Reappraisal Banner */}
        <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
          <strong>Arousal Reappraisal:</strong> "My racing heart is delivering oxygen to my
          prefrontal cortex. This energy is fuel for recall, not a threat."
        </div>

        {/* Animated Physiological Sigh Pacer */}
        <div className="my-6 flex flex-col items-center">
          <div className="relative flex h-36 w-36 items-center justify-center">
            <div
              className="absolute inset-0 rounded-full bg-cyan-500/20 transition-transform duration-1000 ease-in-out"
              style={{ transform: `scale(${phase.scale})` }}
            />
            <div className="relative z-10 flex h-24 w-24 flex-col items-center justify-center rounded-full border-2 border-cyan-400 bg-slate-950 font-mono">
              <span className="text-2xl font-bold">{secondsLeft}s</span>
            </div>
          </div>
          <p className={`mt-3 text-sm font-semibold ${phase.color}`}>{phase.label}</p>
        </div>

        {/* Grounding Checklist */}
        <div className="space-y-2 text-xs">
          <p className="font-semibold text-slate-400 uppercase tracking-wider">
            Quick Pre-Resume Routine
          </p>
          {[
            'Drop shoulders, unclench jaw, plant both feet flat.',
            'Name 3 objects in front of you + 1 steady sound.',
            'Pick ONE smallest next step (e.g. read Q1 stem only).',
          ].map((item, i) => (
            <button
              key={i}
              type="button"
              onClick={() =>
                setGroundingChecked((prev) => prev.map((v, idx) => (idx === i ? !v : v)))
              }
              className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition ${
                groundingChecked[i]
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                  : 'border-slate-700 bg-slate-800/60 text-slate-300'
              }`}
            >
              <Check
                className={`h-4 w-4 shrink-0 ${
                  groundingChecked[i] ? 'text-emerald-400' : 'text-slate-500'
                }`}
              />
              <span>{item}</span>
            </button>
          ))}
        </div>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="min-h-[44px] flex-1 rounded-xl border border-slate-700 bg-slate-800 text-sm font-medium hover:bg-slate-700"
          >
            {running ? 'Pause Pacer' : 'Resume Pacer'}
          </button>
          <button
            type="button"
            onClick={handleFinish}
            className="min-h-[44px] flex-1 rounded-xl bg-cyan-600 text-sm font-semibold text-white hover:bg-cyan-500"
          >
            I’m Grounded — Return
          </button>
        </div>
      </div>
    </div>
  );
};
