import React, { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Download,
  Headphones,
  HeartPulse,
  HelpCircle,
  Moon,
  Play,
  Pause,
  Plus,
  Upload,
  Volume2,
  CheckCircle2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { SUBJECT_METADATA, SubjectCode } from '@gate-os/shared';
import { db } from '../../db/dexieDb.js';
import { useGateDashboardData } from '../../hooks/useLocalData.js';
import { useUpdateSettings } from '../../hooks/useOptimisticMutations.js';
import { useUiStore } from '../../stores/uiStore.js';

export const CoachAndWellbeingView: React.FC = () => {
  const { today, settings, wellbeingLogs, todayWellbeing, topics, targets, pyqs, mocks } =
    useGateDashboardData();
  const updateSettings = useUpdateSettings();
  const { activeTargetTitle, showToast } = useUiStore();

  // Ultradian 90/15 or Pomodoro 50/10 Timer
  const [focusMode, setFocusMode] = useState<'ULTRADIAN_90' | 'POMODORO_50'>('ULTRADIAN_90');
  const [focusRunning, setFocusRunning] = useState(false);
  const [focusSecsLeft, setFocusSecsLeft] = useState(90 * 60);
  const [focusSubject, setFocusSubject] = useState<SubjectCode>('DL');

  // Web Audio Ambient Soundscape
  const [soundType, setSoundType] = useState<'OFF' | 'BROWN' | 'RAIN' | 'LIBRARY'>('OFF');
  const [volume, setVolume] = useState(0.25);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const sourceNodeRef = useRef<AudioNode | null>(null);

  // Sleep & Energy log
  const [sleepHours, setSleepHours] = useState<number>(todayWellbeing?.sleepHours ?? 7.5);
  const [energyRating, setEnergyRating] = useState<number>(todayWellbeing?.energyRating ?? 4);
  const [anxietyRating, setAnxietyRating] = useState<number>(
    todayWellbeing?.anxietyRating ?? 2
  );

  // 24h Doubt Diary
  const [doubtSubj, setDoubtSubj] = useState<SubjectCode>('DL');
  const [doubtTopic, setDoubtTopic] = useState('');
  const [doubtQ, setDoubtQ] = useState('');

  // If-Then Builder
  const [ifCue, setIfCue] = useState('');
  const [thenAction, setThenAction] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!focusRunning) return;
    const id = window.setInterval(() => {
      setFocusSecsLeft((s) => {
        if (s <= 1) {
          setFocusRunning(false);
          void recordFocusSession(focusMode === 'ULTRADIAN_90' ? 90 : 50);
          return focusMode === 'ULTRADIAN_90' ? 90 * 60 : 50 * 60;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [focusRunning, focusMode]);

  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = volume;
    }
  }, [volume]);

  useEffect(() => {
    return () => {
      try {
        audioCtxRef.current?.close();
      } catch {
        // ignore
      }
    };
  }, []);

  const toggleSoundscape = (type: typeof soundType) => {
    try {
      if (sourceNodeRef.current) {
        (sourceNodeRef.current as AudioBufferSourceNode).stop?.();
        sourceNodeRef.current.disconnect();
        sourceNodeRef.current = null;
      }
      if (type === 'OFF' || type === soundType) {
        setSoundType('OFF');
        return;
      }
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') void ctx.resume();

      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = buffer.getChannelData(0);

      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        if (type === 'BROWN') {
          output[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = output[i];
          output[i] *= 3.5;
        } else if (type === 'RAIN') {
          output[i] = (lastOut + 0.08 * white) / 1.08;
          lastOut = output[i];
          output[i] *= 1.8;
        } else {
          // Soft library hum
          output[i] = (lastOut + 0.03 * white) / 1.03 + 0.05 * Math.sin(i * 0.01);
          lastOut = output[i];
        }
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = type === 'RAIN' ? 1400 : type === 'BROWN' ? 420 : 750;

      const gain = ctx.createGain();
      gain.gain.value = volume;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();

      sourceNodeRef.current = src;
      gainNodeRef.current = gain;
      setSoundType(type);
    } catch {
      showToast('Audio playback unavailable in this browser context', 'warning');
    }
  };

  const recordFocusSession = async (durationMin: number) => {
    const nowIso = new Date().toISOString();
    const hour = new Date().getHours();
    const bucket = `${String(hour).padStart(2, '0')}:00`;
    const session = {
      startedAt: nowIso,
      durationMin,
      mode: focusMode,
      subjectCode: focusSubject,
      timeOfDayBucket: bucket,
      completed: true,
    };
    const wb = await db.wellbeing.get(today);
    if (wb) {
      await db.wellbeing.update(today, {
        focusSessions: [...wb.focusSessions, session],
        microWins: [
          ...wb.microWins,
          {
            id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
            text: `Completed ${durationMin}m ${focusMode === 'ULTRADIAN_90' ? 'Ultradian 90/15' : '50/10 Sprint'} (${focusSubject})`,
            createdAt: nowIso,
          },
        ],
      });
    }
    showToast(`Logged ${durationMin}m deep-focus block! Take a screen-free 15m break.`, 'success');
  };

  const saveSleepWellbeing = async () => {
    const wb = await db.wellbeing.get(today);
    if (wb) {
      await db.wellbeing.update(today, { sleepHours, energyRating, anxietyRating });
    } else {
      await db.wellbeing.put({
        date: today,
        sleepHours,
        energyRating,
        anxietyRating,
        sighCount: 0,
        focusSessions: [],
        doubts: [],
        parkingLotItems: [],
        microWins: [],
        syncState: 'pending',
      });
    }
    showToast(
      sleepHours < 6.5
        ? 'Sleep < 6.5h logged: prioritize light revisions over heavy new derivations today.'
        : 'Sleep & readiness logged!',
      sleepHours < 6.5 ? 'warning' : 'success'
    );
  };

  const addDoubt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doubtTopic.trim() || !doubtQ.trim()) return;
    const wb = await db.wellbeing.get(today);
    const doubt = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      subjectCode: doubtSubj,
      topicTitle: doubtTopic.trim(),
      questionText: doubtQ.trim(),
      createdAt: new Date().toISOString(),
      resolvedAt: null,
      resolutionNote: '',
    };
    if (wb) {
      await db.wellbeing.update(today, { doubts: [doubt, ...(wb.doubts || [])] });
    }
    setDoubtTopic('');
    setDoubtQ('');
    showToast('Doubt queued with 24h SLA — switch to next task without stalling!', 'info');
  };

  const resolveDoubt = async (doubtId: string) => {
    for (const log of wellbeingLogs) {
      const target = log.doubts.find((d) => d.id === doubtId);
      if (target) {
        await db.wellbeing.update(log.date, {
          doubts: log.doubts.map((d) =>
            d.id === doubtId
              ? { ...d, resolvedAt: new Date().toISOString(), resolutionNote: 'Cleared' }
              : d
          ),
        });
        showToast('24h Doubt resolved!', 'success');
        break;
      }
    }
  };

  const handleExportBackup = async () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      schemaVersion: 'gate-os-2027-v1',
      settings,
      topics,
      targets,
      pyqs,
      mocks,
      wellbeing: wellbeingLogs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gate-os-2027-backup-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Full JSON backup exported!', 'success');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (parsed.schemaVersion !== 'gate-os-2027-v1') {
        showToast('Invalid backup file schema version', 'error');
        return;
      }
      if (Array.isArray(parsed.topics)) await db.topics.bulkPut(parsed.topics);
      if (Array.isArray(parsed.targets)) await db.targets.bulkPut(parsed.targets);
      if (Array.isArray(parsed.pyqs)) await db.pyqs.bulkPut(parsed.pyqs);
      if (Array.isArray(parsed.mocks)) await db.mocks.bulkPut(parsed.mocks);
      if (Array.isArray(parsed.wellbeing)) await db.wellbeing.bulkPut(parsed.wellbeing);
      if (parsed.settings) await db.settings.put({ ...parsed.settings, id: 'active' });
      showToast('Backup restored to IndexedDB!', 'success');
    } catch {
      showToast('Failed to parse JSON backup file', 'error');
    }
  };

  // Circadian hour-of-day focus minutes
  const hourBuckets: Record<string, number> = {};
  for (const log of wellbeingLogs) {
    for (const fs of log.focusSessions || []) {
      hourBuckets[fs.timeOfDayBucket] = (hourBuckets[fs.timeOfDayBucket] || 0) + fs.durationMin;
    }
  }
  const circadianData = Object.entries(hourBuckets)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([hour, mins]) => ({ hour, mins }));

  const currentHour = new Date().getHours();
  const bedtimeHour = settings?.sprintConfig.bedtimeHour ?? 23;
  const allDoubts = wellbeingLogs.flatMap((l) => l.doubts || []);

  const totalSec = focusMode === 'ULTRADIAN_90' ? 90 * 60 : 50 * 60;
  const elapsedMin = Math.floor((totalSec - focusSecsLeft) / 60);
  const ultradianPhase =
    focusMode === 'POMODORO_50'
      ? '50/10 High-Velocity Sprint Block'
      : elapsedMin < 10
        ? 'Phase 1 (0–10m): Warmup & Recall Framing'
        : elapsedMin < 75
          ? 'Phase 2 (10–75m): Deep Problem-Solving Wave'
          : 'Phase 3 (75–90m): Blurting Recap & Consolidation';

  return (
    <div className="space-y-6">
      {/* Bedtime Wind-Down Nudge */}
      {currentHour >= bedtimeHour && (
        <div className="flex items-center gap-3 rounded-2xl border border-indigo-500/40 bg-indigo-500/10 p-4 text-xs sm:text-sm">
          <Moon className="h-5 w-5 shrink-0 text-indigo-400" />
          <div>
            <strong>Sleep Consolidation Guard:</strong> It’s past your {bedtimeHour}:00 wind-down
            target. Slow-wave sleep consolidates today’s formulas—wrap up and avoid all-nighter
            cramming.
          </div>
        </div>
      )}

      {/* Ultradian 90/15 Studio + Ambient Soundscape */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h1 className="flex items-center gap-2 text-base font-bold">
              <Clock className="h-4 w-4 text-sky-500" />
              Ultradian 90/15 & Adaptive 50/10 Studio
            </h1>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => {
                  setFocusRunning(false);
                  setFocusMode('ULTRADIAN_90');
                  setFocusSecsLeft(90 * 60);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  focusMode === 'ULTRADIAN_90'
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800'
                }`}
              >
                90/15
              </button>
              <button
                type="button"
                onClick={() => {
                  setFocusRunning(false);
                  setFocusMode('POMODORO_50');
                  setFocusSecsLeft(50 * 60);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  focusMode === 'POMODORO_50'
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800'
                }`}
              >
                50/10
              </button>
            </div>
          </div>

          {activeTargetTitle && (
            <div className="mt-2 rounded-lg bg-sky-500/10 px-3 py-1.5 text-xs text-sky-500">
              Active Target: <strong>{activeTargetTitle}</strong>
            </div>
          )}

          <div className="mt-4 rounded-2xl bg-slate-950 p-5 text-center text-slate-100">
            <div className="text-xs font-semibold text-cyan-400">{ultradianPhase}</div>
            <div className="mt-2 font-mono text-5xl font-bold tracking-tight">
              {String(Math.floor(focusSecsLeft / 60)).padStart(2, '0')}:
              {String(focusSecsLeft % 60).padStart(2, '0')}
            </div>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <select
                value={focusSubject}
                onChange={(e) => setFocusSubject(e.target.value as SubjectCode)}
                className="min-h-[44px] rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs"
              >
                {Object.values(SUBJECT_METADATA).map((m) => (
                  <option key={m.code} value={m.code}>
                    {m.shortName}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setFocusRunning((r) => !r)}
                className="min-h-[44px] flex items-center gap-1.5 rounded-xl bg-sky-600 px-5 text-xs font-bold text-white"
              >
                {focusRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {focusRunning ? 'Pause' : 'Start Block'}
              </button>
              <button
                type="button"
                onClick={() => void recordFocusSession(Math.max(15, elapsedMin || 25))}
                className="min-h-[44px] rounded-xl border border-slate-700 px-3 text-xs font-semibold hover:bg-slate-800"
              >
                Log Block Early
              </button>
            </div>
          </div>
        </section>

        {/* Ambient Virtual Body-Doubling + Sleep Guard */}
        <section className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <Headphones className="h-4 w-4 text-violet-500" />
              Ambient Virtual Body-Doubling & Web Audio Soundscape
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Procedural zero-network soundscape to anchor solo study initiation.
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'BROWN', label: 'Brown Noise' },
                  { id: 'RAIN', label: 'Soft Rain' },
                  { id: 'LIBRARY', label: 'Library Hum' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggleSoundscape(s.id)}
                  className={`min-h-[44px] rounded-xl border text-xs font-semibold transition ${
                    soundType === s.id
                      ? 'border-violet-500 bg-violet-500/15 text-violet-500'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {soundType === s.id ? `■ ${s.label}` : `▶ ${s.label}`}
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs">
              <Volume2 className="h-4 w-4 text-slate-400" />
              <input
                type="range"
                min={0.05}
                max={0.8}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="flex-1 accent-violet-500"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <HeartPulse className="h-4 w-4 text-emerald-500" />
              Morning Sleep Consolidation & Readiness Log
            </h2>
            <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
              <div>
                <label className="block text-[10px] text-slate-500">Sleep (hrs)</label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={14}
                  value={sleepHours}
                  onChange={(e) => setSleepHours(Number(e.target.value))}
                  className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 font-mono dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500">Energy (1–5)</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={energyRating}
                  onChange={(e) => setEnergyRating(Number(e.target.value))}
                  className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 font-mono dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500">Anxiety (1–5)</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={anxietyRating}
                  onChange={(e) => setAnxietyRating(Number(e.target.value))}
                  className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 font-mono dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={saveSleepWellbeing}
              className="mt-3 min-h-[44px] w-full rounded-xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-500"
            >
              Save Today’s Readiness
            </button>
          </div>
        </section>
      </div>

      {/* 24-Hour Doubt Diary + Circadian Peak-Sync */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <HelpCircle className="h-4 w-4 text-amber-500" />
            24-Hour Doubt Diary & Sunk-Cost Timeboxer
          </h2>
          <form onSubmit={addDoubt} className="mt-3 space-y-2">
            <div className="flex gap-2">
              <select
                value={doubtSubj}
                onChange={(e) => setDoubtSubj(e.target.value as SubjectCode)}
                className="min-h-[40px] rounded-xl border border-slate-300 bg-slate-50 px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {Object.values(SUBJECT_METADATA).map((m) => (
                  <option key={m.code} value={m.code}>
                    {m.shortName}
                  </option>
                ))}
              </select>
              <input
                value={doubtTopic}
                onChange={(e) => setDoubtTopic(e.target.value)}
                placeholder="Topic..."
                required
                className="min-h-[40px] flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="flex gap-2">
              <input
                value={doubtQ}
                onChange={(e) => setDoubtQ(e.target.value)}
                placeholder="Exact blocker question (park & resolve within 24h)..."
                required
                className="min-h-[40px] flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                className="min-h-[40px] rounded-xl bg-amber-500 px-3 text-xs font-bold text-slate-950"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </form>

          <div className="mt-3 max-h-56 space-y-2 overflow-y-auto">
            {allDoubts.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No doubts logged. Never lose 2 days spiralling on one concept!
              </p>
            ) : (
              allDoubts.map((d) => {
                const ageHrs = Math.round(
                  (Date.now() - new Date(d.createdAt).getTime()) / 3600000
                );
                return (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-2.5 text-xs dark:border-slate-800"
                  >
                    <div>
                      <div className="flex items-center gap-1.5 font-mono text-[10px]">
                        <span className="font-bold text-sky-500">{d.subjectCode}</span>
                        <span>· {d.topicTitle}</span>
                        {!d.resolvedAt && (
                          <span
                            className={`rounded px-1.5 py-0.5 font-bold ${
                              ageHrs >= 24
                                ? 'bg-rose-500/20 text-rose-500'
                                : 'bg-amber-500/20 text-amber-500'
                            }`}
                          >
                            SLA {Math.max(0, 24 - ageHrs)}h left
                          </span>
                        )}
                      </div>
                      <div className={d.resolvedAt ? 'line-through text-slate-400' : ''}>
                        {d.questionText}
                      </div>
                    </div>
                    {!d.resolvedAt && (
                      <button
                        type="button"
                        onClick={() => void resolveDoubt(d.id)}
                        className="min-h-[36px] shrink-0 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-semibold text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold">Circadian Peak-Sync (Focus Minutes by Hour)</h2>
          <p className="text-[11px] text-slate-500">
            Schedule hardest mocks during official GATE FN (09:30–12:30) or AN (14:30–17:30)
            shifts.
          </p>
          {circadianData.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              Complete an Ultradian 90/15 or 50/10 session to map your peak circadian hours.
            </p>
          ) : (
            <div className="mt-2 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={circadianData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="hour" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip trigger="click" />
                  <Bar dataKey="mins" name="Focus Min" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* If-Then Builder + Data Portability JSON Backup */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold">"If-Then" Implementation Intention Builder</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!ifCue.trim() || !thenAction.trim() || !settings) return;
              await updateSettings.mutateAsync({
                implementationIntentions: [
                  ...settings.implementationIntentions,
                  {
                    id: `if-${Date.now()}`,
                    ifCue: ifCue.trim(),
                    thenAction: thenAction.trim(),
                    active: true,
                  },
                ],
              });
              setIfCue('');
              setThenAction('');
            }}
            className="mt-3 space-y-2"
          >
            <input
              value={ifCue}
              onChange={(e) => setIfCue(e.target.value)}
              placeholder="If [situation/cue]..."
              className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <div className="flex gap-2">
              <input
                value={thenAction}
                onChange={(e) => setThenAction(e.target.value)}
                placeholder="Then [concrete 2-min action]..."
                className="min-h-[40px] flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                className="min-h-[40px] rounded-xl bg-sky-600 px-4 text-xs font-bold text-white"
              >
                Add Rule
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold">Data Ownership: Full JSON Backup & Settings</h2>
          <p className="mt-1 text-xs text-slate-500">
            Export or restore 100% of your topics, FSRS stability history, PYQs, mocks, and notes.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              className="min-h-[44px] flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-xs font-bold text-white hover:bg-sky-500"
            >
              <Download className="h-4 w-4" /> Export Full Backup (JSON)
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <Upload className="h-4 w-4" /> Import Backup
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportBackup}
              className="hidden"
            />
          </div>
          {settings && (
            <div className="mt-3 flex items-center gap-3 text-xs">
              <span>Daily FSRS Cap:</span>
              <input
                type="number"
                min={15}
                max={30}
                value={settings.sprintConfig.dailyReviewCap}
                onChange={(e) =>
                  updateSettings.mutate({
                    sprintConfig: {
                      ...settings.sprintConfig,
                      dailyReviewCap: Math.min(30, Math.max(15, Number(e.target.value))),
                    },
                  })
                }
                className="w-20 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 font-mono dark:border-slate-700 dark:bg-slate-950"
              />
              <span className="text-slate-500">(15–30 topics/day)</span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
