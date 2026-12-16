import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BatteryCharging,
  BookOpen,
  CheckCircle2,
  Crown,
  Flame,
  Gamepad2,
  Search,
  Shield,
  Shuffle,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
  Cell,
} from 'recharts';
import { INSTITUTE_BENCHMARKS, SUBJECT_METADATA, SubjectCode } from '@gate-os/shared';
import { useGateDashboardData } from '../../hooks/useLocalData.js';
import { useClaimMilestone, useUpdateSettings } from '../../hooks/useOptimisticMutations.js';
import { useUiStore } from '../../stores/uiStore.js';

export const CommandHubView: React.FC = () => {
  const data = useGateDashboardData();
  const updateSettings = useUpdateSettings();
  const claimMilestone = useClaimMilestone();
  const { setActiveTab, setSelectedTopicUuid, setRewardsOpen, showToast } = useUiStore();

  const {
    settings,
    flexibleStrategy,
    sprintDayNumber,
    progress,
    rankedRevisions,
    todayTargets,
    meanRetrievabilityPct,
    calibration,
    top3RoiTopics,
    topErrorBucket,
    burnoutRisk,
    mocks,
    pyqs,
    wellbeingLogs,
    todayWellbeing,
    gamification,
  } = data;

  const [rosterSearch, setRosterSearch] = useState('');
  const [editingPhase, setEditingPhase] = useState(false);
  const [phaseLabelDraft, setPhaseLabelDraft] = useState(
    settings?.sprintConfig.activePhaseLabel || 'Core Mastery & PYQ Strategy'
  );
  const [coaDeclined, setCoaDeclined] = useState(false);

  const enableCOA = Boolean(settings?.sprintConfig.enableCOA);
  const isMvd = settings?.sprintConfig.studyMode === 'MVD';

  const toggleMvd = async () => {
    const nextMode = isMvd
      ? flexibleStrategy
        ? 'STRATEGY'
        : data.sprintActive
          ? 'SPRINT'
          : 'CONSOLIDATION'
      : 'MVD';
    await updateSettings.mutateAsync({
      sprintConfig: {
        ...settings!.sprintConfig,
        studyMode: nextMode,
      },
    });
  };

  const togglePlanningStyle = async () => {
    const nextStyle = flexibleStrategy ? 'INTENSIVE_BLOCK' : 'GENERAL_STRATEGY';
    await updateSettings.mutateAsync({
      sprintConfig: {
        ...settings!.sprintConfig,
        planningStyle: nextStyle,
        studyMode: nextStyle === 'GENERAL_STRATEGY' ? 'STRATEGY' : 'SPRINT',
      },
    });
    showToast(
      nextStyle === 'GENERAL_STRATEGY'
        ? 'General Strategy Planning active (flexible adaptive intervals)'
        : 'Intensive Block Mode active',
      'info'
    );
  };

  const savePhaseLabel = async () => {
    if (!settings || !phaseLabelDraft.trim()) return;
    await updateSettings.mutateAsync({
      sprintConfig: {
        ...settings.sprintConfig,
        activePhaseLabel: phaseLabelDraft.trim(),
      },
    });
    setEditingPhase(false);
  };

  const acceptCoaChallenge = async () => {
    await updateSettings.mutateAsync({
      sprintConfig: {
        ...settings!.sprintConfig,
        enableCOA: true,
      },
    });
    showToast('Accepted COA Rescue Challenge (+7.3 CS Marks)!', 'success');
  };

  // Compute 5-axis Performance Radar metrics (0-100) from real telemetry
  const radarData = useMemo(() => {
    const totalPyqs = pyqs.reduce((s, p) => s + p.countSolved, 0);
    const correctPyqs = pyqs.reduce((s, p) => s + p.countCorrect, 0);
    const pyqAcc = totalPyqs > 0 ? Math.round((correctPyqs / totalPyqs) * 100) : 55;
    const avgMockAcc =
      mocks.length > 0
        ? Math.round(mocks.reduce((s, m) => s + m.accuracyPct, 0) / mocks.length)
        : pyqAcc;
    const consistency = Math.min(100, 35 + (settings?.streak.current || 0) * 12);
    const focusCount = wellbeingLogs.reduce(
      (s, w) => s + (w.focusSessions || []).length,
      0
    );
    const discipline = Math.min(100, 40 + focusCount * 12);
    const coverage = Math.min(
      100,
      Math.max(25, Math.round((progress.csProgressPct + progress.daProgressPct) / 2))
    );

    return [
      { metric: 'Accuracy', score: avgMockAcc },
      { metric: 'Consistency', score: consistency },
      { metric: 'Coverage', score: coverage },
      { metric: 'Recall', score: Math.round(meanRetrievabilityPct) },
      { metric: 'Discipline', score: discipline },
    ];
  }, [pyqs, mocks, settings?.streak.current, wellbeingLogs, progress, meanRetrievabilityPct]);

  // Subject Skill Roster (Right Rail)
  const subjectRoster = useMemo(() => {
    return Object.values(SUBJECT_METADATA)
      .filter((m) => (enableCOA ? true : m.code !== 'COA'))
      .map((m) => {
        const stats = progress.bySubject[m.code as SubjectCode];
        const pct = stats?.progressPct || 0;
        const rank =
          pct >= 85
            ? 'Grand Master'
            : pct >= 60
              ? 'Master'
              : pct >= 30
                ? 'Veteran'
                : pct > 0
                  ? 'Amateur'
                  : 'Beginner';
        return { ...m, pct, rank };
      })
      .filter(
        (m) =>
          !rosterSearch.trim() ||
          m.name.toLowerCase().includes(rosterSearch.toLowerCase()) ||
          m.shortName.toLowerCase().includes(rosterSearch.toLowerCase())
      );
  }, [enableCOA, progress.bySubject, rosterSearch]);

  const latestCsMock = mocks.find((m) => m.paper === 'CS');
  const latestDaMock = mocks.find((m) => m.paper === 'DA');
  const currentProjected =
    latestCsMock?.projectedGateScore || latestDaMock?.projectedGateScore || 0;

  const csBenchmarks = INSTITUTE_BENCHMARKS.filter((b) => b.paper === 'CS').slice(0, 3);
  const completedToday = todayTargets.filter((t) => t.isCompleted).length;
  const targetGoal = Math.max(1, todayTargets.length);

  const scatterPoints = calibration.items
    .filter((i) => i.accProb !== null)
    .map((i) => ({
      name: i.title.slice(0, 34),
      confidencePct: Math.round(i.cProb * 100),
      accuracyPct: Math.round((i.accProb || 0) * 100),
      quadrant: i.quadrant,
      topicId: i.topicId,
    }));

  const quadrantColor: Record<string, string> = {
    ILLUSION_OF_COMPETENCE: '#f43f5e',
    CALIBRATED_MASTER: '#10b981',
    HIDDEN_STRENGTH: '#0ea5e9',
    KNOWN_GAP: '#f59e0b',
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* CENTER COLUMN (9 cols on xl) */}
      <div className="space-y-5 xl:col-span-9">
        {/* Hero Welcome Banner (Kuest-inspired with Nano Banana illustration) */}
        <section className="relative overflow-hidden rounded-3xl border border-teal-600/15 bg-gradient-to-r from-[#eef7f6] via-[#f4fbfa] to-[#e6f4f3] p-5 shadow-sm dark:border-teal-500/20 dark:from-slate-900 dark:via-[#0f1f28] dark:to-slate-900 sm:p-6">
          <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-12">
            <div className="space-y-3 md:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-teal-700/10 px-3 py-1 font-mono text-[11px] font-bold text-teal-800 dark:bg-teal-500/20 dark:text-teal-300">
                  {flexibleStrategy
                    ? `GENERAL STRATEGY · DAY ${sprintDayNumber}`
                    : `INTENSIVE BLOCK · DAY ${sprintDayNumber}`}
                </span>
                <button
                  type="button"
                  onClick={togglePlanningStyle}
                  className="rounded-full border border-teal-700/20 bg-white/80 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-teal-300"
                >
                  Switch Mode
                </button>
                <button
                  type="button"
                  onClick={toggleMvd}
                  className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    isMvd
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white/80 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <BatteryCharging className="h-3 w-3" />
                  {isMvd ? 'MVD Active' : 'MVD Mode'}
                </button>
              </div>

              {editingPhase ? (
                <div className="flex items-center gap-2">
                  <input
                    value={phaseLabelDraft}
                    onChange={(e) => setPhaseLabelDraft(e.target.value)}
                    className="rounded-xl border border-teal-600/40 bg-white px-3 py-1.5 text-sm font-bold text-slate-900 dark:bg-slate-950 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={savePhaseLabel}
                    className="rounded-full bg-teal-700 px-3.5 py-1.5 text-xs font-bold text-white"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <h1
                  onClick={() => {
                    setPhaseLabelDraft(
                      settings?.sprintConfig.activePhaseLabel || 'Learn, Strategize & Conquer GATE!'
                    );
                    setEditingPhase(true);
                  }}
                  title="Click to customize your strategy phase title"
                  className="cursor-pointer text-2xl font-extrabold tracking-tight text-slate-900 hover:text-teal-700 dark:text-white dark:hover:text-teal-300 sm:text-[26px]"
                >
                  {settings?.sprintConfig.activePhaseLabel || 'Learn, Strategize & Conquer GATE!'}
                </h1>
              )}

              <p className="max-w-lg text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
                Build your custom daily quests manually, defend your FSRS Memory Shields, and climb
                from <strong>Apprentice</strong> to <strong>GATE Grandmaster</strong> across CS &
                DA.
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setRewardsOpen(true)}
                  className="min-h-[42px] flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-5 text-xs font-bold text-slate-800 shadow-sm transition hover:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  View Rewards ({gamification.milestones.filter((m) => m.unlocked && !m.claimed).length} Chests)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('targets')}
                  className="min-h-[42px] rounded-full bg-teal-700 px-5 text-xs font-bold text-white shadow-md shadow-teal-700/25 transition hover:bg-teal-600"
                >
                  Get Started
                </button>
              </div>
            </div>

            <div className="flex justify-center md:col-span-5 md:justify-end">
              <img
                src="/assets/hero-arena.jpg"
                alt="GATE-OS Study Arena"
                className="h-44 w-auto rounded-2xl object-contain mix-blend-multiply dark:mix-blend-normal sm:h-48"
              />
            </div>
          </div>
        </section>

        {/* Progress-Based Milestone Reward Chests */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-extrabold">
              <Trophy className="h-4 w-4 text-amber-500" />
              Progress-Based Milestone Rewards
            </h2>
            <button
              type="button"
              onClick={() => setRewardsOpen(true)}
              className="text-xs font-bold text-teal-700 hover:underline dark:text-teal-400"
            >
              All Chests, Badges & Gold Shop →
            </button>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {gamification.milestones.slice(0, 3).map((m) => (
              <div
                key={m.id}
                className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                  m.claimed
                    ? 'border-emerald-500/30 bg-emerald-500/5'
                    : m.unlocked
                      ? 'border-amber-400 bg-amber-50/70 dark:bg-amber-500/10'
                      : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src="/assets/badge-chest-reward.jpg"
                    alt={m.title}
                    className={`h-10 w-10 shrink-0 rounded-lg object-cover ${
                      !m.unlocked ? 'grayscale opacity-50' : ''
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold">{m.title}</div>
                    <div className="font-mono text-[10px] text-slate-500">
                      +{m.rewardXp} XP · +{m.rewardGold}G
                    </div>
                  </div>
                </div>
                {m.claimed ? (
                  <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-300">
                    Claimed
                  </span>
                ) : m.unlocked ? (
                  <button
                    type="button"
                    onClick={() => claimMilestone.mutate(m)}
                    className="shrink-0 rounded-full bg-amber-500 px-3 py-1 text-[11px] font-extrabold text-slate-950 hover:bg-amber-400"
                  >
                    Claim
                  </button>
                ) : (
                  <span className="shrink-0 font-mono text-[11px] font-bold text-slate-400">
                    {m.progressPct}%
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* OVERVIEW ROW (3 Cards matching Kuest Overview) */}
        <div>
          <h2 className="mb-3 text-base font-extrabold text-slate-800 dark:text-slate-100">
            Overview
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            {/* Card 1: Player Profile & Exp Level */}
            <div className="flex flex-col items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-4 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900 md:col-span-3">
              <img
                src="/assets/avatar-badge.jpg"
                alt="Aspirant Avatar"
                className="h-24 w-24 rounded-full object-cover"
              />
              <div className="mt-2">
                <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {settings?.name || 'GATE 2027 Aspirant'}
                </div>
                <div className="mt-1 flex items-center justify-center gap-3 font-mono text-xs">
                  <span className="flex items-center gap-1 font-bold text-amber-600">
                    <Crown className="h-3.5 w-3.5" /> Lv. {gamification.level}
                  </span>
                  <span className="flex items-center gap-1 font-bold text-rose-500">
                    <Flame className="h-3.5 w-3.5" /> {settings?.streak.current || 0}d
                  </span>
                </div>
              </div>
              <div className="mt-3 w-full">
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>Exp. Level</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                    {gamification.level}
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all"
                    style={{ width: `${gamification.levelProgressPct}%` }}
                  />
                </div>
                <div className="mt-1 font-mono text-[10px] text-slate-400">
                  {gamification.xpIntoLevel}/{gamification.xpForNextLevel} (
                  {gamification.levelProgressPct}%)
                </div>
              </div>
            </div>

            {/* Card 2: Rank Emblem Showcase */}
            <div className="flex flex-col items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-4 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900 md:col-span-5">
              <img
                src="/assets/rank-emblem.jpg"
                alt="Rank Emblem"
                className="h-28 w-auto rounded-xl object-contain"
              />
              <div className="mt-1">
                <div className="text-lg font-black uppercase tracking-wide text-amber-500">
                  {gamification.rankTitle}
                </div>
                <div className="font-mono text-[11px] text-slate-500">
                  CS {progress.csProgressPct}% · DA {progress.daProgressPct}% ·{' '}
                  {progress.sharedOverlapCount} Shared Synergy
                </div>
              </div>
              <div className="mt-3 flex w-full items-center justify-between gap-3">
                <div className="flex-1 text-left">
                  <div className="flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    <Award className="h-3.5 w-3.5 text-amber-500" /> Rank Points
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500"
                      style={{
                        width: `${Math.min(100, Math.round((gamification.totalXp % 1000) / 10))}%`,
                      }}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('targets')}
                  className="min-h-[38px] shrink-0 rounded-full bg-teal-700 px-4 text-xs font-bold text-white shadow-sm hover:bg-teal-600"
                >
                  Play Now
                </button>
              </div>
            </div>

            {/* Card 3: Performance 5-Axis Radar */}
            <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:col-span-4">
              <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                Performance
              </div>
              <div className="h-48 w-full flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="52%" outerRadius="68%" data={radarData}>
                    <PolarGrid stroke="#cbd5e1" strokeOpacity={0.5} />
                    <PolarAngleAxis
                      dataKey="metric"
                      tick={{ fontSize: 10, fill: '#64748b' }}
                    />
                    <Radar
                      name="Performance"
                      dataKey="score"
                      stroke="#f97316"
                      fill="#fb923c"
                      fillOpacity={0.45}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>

        {/* PRACTICE MODES / MINI GAMES ROW (4 vibrant gradient cards) */}
        <div>
          <h2 className="mb-3 text-base font-extrabold text-slate-800 dark:text-slate-100">
            Practice Arenas
          </h2>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                title: 'Interleaved Mix',
                sub: '30-Min Cross-Subject',
                gradient: 'from-rose-500 via-pink-500 to-fuchsia-500',
                icon: Shuffle,
                tab: 'targets' as const,
              },
              {
                title: 'Formula Vault',
                sub: 'KaTeX & 2027 Guard',
                gradient: 'from-orange-500 via-amber-500 to-yellow-500',
                icon: BookOpen,
                tab: 'syllabus' as const,
              },
              {
                title: 'PYQ Raid Lab',
                sub: `${pyqs.reduce((s, p) => s + p.countSolved, 0)} Solved`,
                gradient: 'from-sky-500 via-blue-500 to-indigo-500',
                icon: Activity,
                tab: 'pyqs' as const,
              },
              {
                title: 'Mock Bosses',
                sub: `${mocks.length} Battles Logged`,
                gradient: 'from-violet-600 via-purple-600 to-indigo-600',
                icon: Gamepad2,
                tab: 'mocks' as const,
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  onClick={() => setActiveTab(card.tab)}
                  className={`group relative cursor-pointer overflow-hidden rounded-2xl bg-gradient-to-br ${card.gradient} p-4 text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-sm font-extrabold">{card.title}</div>
                      <div className="text-[11px] font-medium text-white/85">{card.sub}</div>
                    </div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm transition group-hover:scale-110">
                      <Icon className="h-6 w-6 text-white" />
                    </div>
                  </div>
                  <button
                    type="button"
                    className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[11px] font-extrabold text-slate-900 shadow-sm"
                  >
                    <Gamepad2 className="h-3.5 w-3.5 text-teal-700" /> Play Now
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* BOTTOM ROW: Target Podium (Leaderboard style) + Daily Quests */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Target Institute Podium */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold">Target Institute Podium (GATE Score)</h2>
              <button
                type="button"
                onClick={() => setActiveTab('mocks')}
                className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
              >
                Simulator →
              </button>
            </div>
            <div className="mt-4 grid grid-cols-3 items-end gap-2 text-center">
              {/* 2nd */}
              <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-slate-200 font-mono text-xs font-extrabold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                  2nd
                </div>
                <div className="mt-2 text-xs font-bold truncate">
                  {csBenchmarks[2]?.institute || 'IIT Delhi'}
                </div>
                <div className="font-mono text-[11px] font-bold text-amber-500">
                  {csBenchmarks[2]?.cutoffScore || 800} PTS
                </div>
              </div>
              {/* 1st */}
              <div className="rounded-2xl border border-amber-400/40 bg-gradient-to-b from-amber-50 to-white p-3.5 shadow-sm dark:from-amber-500/15 dark:to-slate-900">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-400 font-mono text-xs font-extrabold text-slate-950 shadow">
                  1st
                </div>
                <div className="mt-2 text-xs font-extrabold truncate">
                  {csBenchmarks[0]?.institute || 'IISc AI'}
                </div>
                <div className="font-mono text-xs font-extrabold text-amber-600 dark:text-amber-300">
                  {csBenchmarks[0]?.cutoffScore || 880} PTS
                </div>
              </div>
              {/* 3rd */}
              <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-orange-100 font-mono text-xs font-extrabold text-orange-700 dark:bg-orange-900/50 dark:text-orange-300">
                  3rd
                </div>
                <div className="mt-2 text-xs font-bold truncate">
                  {csBenchmarks[1]?.institute || 'IISc CDS'}
                </div>
                <div className="font-mono text-[11px] font-bold text-amber-500">
                  {csBenchmarks[1]?.cutoffScore || 790} PTS
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-xl border border-teal-600/20 bg-teal-50/70 px-3.5 py-2.5 text-xs dark:border-teal-500/30 dark:bg-teal-950/30">
              <span className="font-bold text-teal-800 dark:text-teal-300">
                You ({settings?.name?.split(' ')[0] || 'Aspirant'}) · {gamification.rankTitle}
              </span>
              <span className="font-mono font-extrabold text-slate-800 dark:text-slate-100">
                {currentProjected > 0 ? `${currentProjected} PTS` : `${gamification.totalXp} XP`}
              </span>
            </div>
          </section>

          {/* Daily Quest Card */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold">Daily Quest</h2>
              <button
                type="button"
                onClick={() => setActiveTab('targets')}
                className="text-xs font-bold text-teal-700 hover:underline dark:text-teal-400"
              >
                Open Board
              </button>
            </div>
            <div className="mt-3 space-y-3">
              {/* Quest 1: Manual Today's Targets */}
              <div className="rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300">
                      <Swords className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold">Clear Today’s Manual Quests</div>
                      <div className="font-mono text-[11px] font-bold text-amber-500">
                        +{Math.round(50 * gamification.comboMultiplier)} Exp / Quest
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('targets')}
                    className="min-h-[36px] rounded-full bg-teal-700 px-3.5 text-[11px] font-bold text-white hover:bg-teal-600"
                  >
                    {todayTargets.length === 0 ? 'Add Quest' : `${completedToday}/${targetGoal}`}
                  </button>
                </div>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all"
                    style={{
                      width: `${
                        todayTargets.length > 0
                          ? Math.round((completedToday / targetGoal) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>

              {/* Quest 2: Memory Shield Recall */}
              <div className="rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-100 text-cyan-600 dark:bg-cyan-500/20 dark:text-cyan-300">
                      <Shield className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold">Defend FSRS Memory Shields</div>
                      <div className="font-mono text-[11px] font-bold text-cyan-600 dark:text-cyan-400">
                        {rankedRevisions.mandatory.length} Due · +35 Exp / Card
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('targets')}
                    className="min-h-[36px] rounded-full bg-teal-700 px-3.5 text-[11px] font-bold text-white hover:bg-teal-600"
                  >
                    Defend
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Calibration & Micro-Wins (below fold, preserving all analytical depth) */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-extrabold">Metacognitive Calibration Matrix</h2>
                <p className="text-[11px] text-slate-500">
                  Confidence % vs Accuracy % · Brier:{' '}
                  <span className="font-mono font-bold">
                    {calibration.brierAnalog !== null ? calibration.brierAnalog : '—'}
                  </span>
                </p>
              </div>
              {calibration.illusionCount > 0 && (
                <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-500">
                  {calibration.illusionCount} Illusion
                </span>
              )}
            </div>
            {scatterPoints.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                Log 5+ PYQ/Mock questions on a topic to plot the Calibration Quadrant.
              </p>
            ) : (
              <div className="mt-2 h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 10, right: 16, bottom: 10, left: -12 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis type="number" dataKey="confidencePct" domain={[0, 100]} tick={{ fontSize: 10 }} />
                    <YAxis type="number" dataKey="accuracyPct" domain={[0, 100]} tick={{ fontSize: 10 }} />
                    <ZAxis range={[65, 65]} />
                    <ReferenceLine x={70} stroke="#64748b" strokeDasharray="3 3" />
                    <ReferenceLine y={65} stroke="#64748b" strokeDasharray="3 3" />
                    <Tooltip trigger="click" />
                    <Scatter data={scatterPoints}>
                      {scatterPoints.map((pt, idx) => (
                        <Cell
                          key={idx}
                          fill={quadrantColor[pt.quadrant] || '#0ea5e9'}
                          className="cursor-pointer"
                          onClick={() => setSelectedTopicUuid(pt.topicId)}
                        />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-extrabold">Micro-Win Loot Feed</h2>
            <div className="mt-2 max-h-52 space-y-2 overflow-y-auto">
              {(todayWellbeing?.microWins || []).length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  Complete a manual quest or focus block to collect micro-wins!
                </p>
              ) : (
                [...(todayWellbeing?.microWins || [])].reverse().map((w) => (
                  <div
                    key={w.id}
                    className="flex items-start gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-2.5 text-xs"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    <span>{w.text}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT RAIL (3 cols on xl: Weekly Boss + Boss Invitations + Skill Roster) */}
      <aside className="space-y-5 xl:col-span-3">
        {/* Weekly Strategy Boss Battle */}
        <section className="rounded-2xl border border-rose-500/30 bg-gradient-to-br from-slate-900 to-indigo-950 p-4 text-white shadow-md">
          <div className="flex items-center gap-3">
            <img
              src="/assets/badge-boss-slayer.jpg"
              alt="Weekly Strategy Boss"
              className="h-12 w-12 rounded-xl object-cover shadow"
            />
            <div className="min-w-0">
              <div className="font-mono text-[10px] font-bold uppercase text-rose-300">
                Weekly Boss · Tier {gamification.weeklyBoss.tier}
              </div>
              <div className="truncate text-sm font-extrabold">
                {gamification.weeklyBoss.name}
              </div>
            </div>
          </div>
          <div className="mt-3">
            <div className="flex justify-between font-mono text-[11px] text-slate-300">
              <span>BOSS HP</span>
              <span>
                {gamification.weeklyBoss.currentHp} / {gamification.weeklyBoss.maxHp}
              </span>
            </div>
            <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all"
                style={{
                  width: `${Math.round(
                    (gamification.weeklyBoss.currentHp / gamification.weeklyBoss.maxHp) * 100
                  )}%`,
                }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-[10px] text-slate-300">
              <span>Quests, PYQs & Mocks deal DMG!</span>
              <button
                type="button"
                onClick={() => setRewardsOpen(true)}
                className="font-bold text-amber-300 hover:underline"
              >
                {gamification.weeklyBoss.defeatedCount} Slain →
              </button>
            </div>
          </div>
        </section>

        {/* Boss Challenges / Coach Invitations */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
            Strategy Challenges
          </h2>
          <div className="mt-3 space-y-3">
            {!enableCOA && !coaDeclined && (
              <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold">COA Rescue Side-Quest</div>
                    <div className="text-[11px] text-slate-500">
                      Recover +7.3 CS marks (2027 revised)
                    </div>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-amber-500">+7.3m</span>
                </div>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setCoaDeclined(true)}
                    className="min-h-[34px] flex-1 rounded-full border border-slate-300 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    onClick={acceptCoaChallenge}
                    className="min-h-[34px] flex-1 rounded-full bg-teal-700 text-xs font-bold text-white hover:bg-teal-600"
                  >
                    Accept
                  </button>
                </div>
              </div>
            )}

            {/* High ROI Bounty Challenge */}
            {top3RoiTopics[0] && (
              <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold">
                      High-ROI Boss ({top3RoiTopics[0].topic.subjectCode})
                    </div>
                    <div className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">
                      {top3RoiTopics[0].topic.title}
                    </div>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-emerald-600">
                    ROI {top3RoiTopics[0].roiScore}
                  </span>
                </div>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedTopicUuid(top3RoiTopics[0].topic.clientUuid)}
                    className="min-h-[34px] flex-1 rounded-full bg-teal-700 text-xs font-bold text-white hover:bg-teal-600"
                  >
                    Inspect Topic
                  </button>
                </div>
              </div>
            )}

            {/* Burnout / Leak Alert */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
              <div className="flex items-center justify-between font-bold">
                <span className="flex items-center gap-1">
                  <Zap className="h-3.5 w-3.5 text-rose-500" /> Fatigue: {burnoutRisk}
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  {topErrorBucket && topErrorBucket[1] > 0
                    ? `Leak: ${topErrorBucket[0]}`
                    : 'Zero Leaks'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Subject Skill Roster (matching Kuest Friend List) */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
              Skill Roster
            </h2>
            <span className="font-mono text-[11px] text-slate-400">
              {subjectRoster.length} subjects
            </span>
          </div>
          <div className="relative mt-2.5">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              value={rosterSearch}
              onChange={(e) => setRosterSearch(e.target.value)}
              placeholder="Search subject..."
              className="min-h-[36px] w-full rounded-full border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="mt-3 max-h-[420px] space-y-2 overflow-y-auto pr-1">
            {subjectRoster.map((sub) => (
              <button
                key={sub.code}
                type="button"
                onClick={() => setActiveTab('syllabus')}
                className="flex w-full items-center justify-between rounded-xl px-2 py-2 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/70"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-700/10 font-mono text-[10px] font-extrabold text-teal-700 dark:bg-teal-500/20 dark:text-teal-300">
                    {sub.code.slice(0, 3)}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                      {sub.shortName}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {sub.rank} · {sub.pct}%
                    </div>
                  </div>
                </div>
                <Gamepad2 className="h-4 w-4 shrink-0 text-slate-400" />
              </button>
            ))}
          </div>
        </section>
      </aside>
    </div>
  );
};
