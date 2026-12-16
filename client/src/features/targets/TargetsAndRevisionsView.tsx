import React, { useMemo, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  Plus,
  Shield,
  Shuffle,
  Sparkles,
  Swords,
  Trash2,
} from 'lucide-react';
import { ConfidenceLevel, SUBJECT_METADATA, SubjectCode, TopicNodeDTO } from '@gate-os/shared';
import { useGateDashboardData } from '../../hooks/useLocalData.js';
import {
  useAddTarget,
  useCompleteTarget,
  useDeleteTarget,
  useLogRevision,
  useUncompleteTarget,
} from '../../hooks/useOptimisticMutations.js';
import { useUiStore } from '../../stores/uiStore.js';
import { apiFetch, getAccessToken } from '../../sync/apiClient.js';
import { MathText } from '../../components/MathText.js';

const CONFIDENCE_LABELS: Record<ConfidenceLevel, string> = {
  1: '1 · Lost',
  2: '2 · Shaky',
  3: '3 · Okay',
  4: '4 · Solid',
  5: '5 · Nailed',
};

export const TargetsAndRevisionsView: React.FC = () => {
  const {
    today,
    settings,
    topics,
    todayTargets,
    rankedRevisions,
    effectiveStudyMode,
    gamification,
  } = useGateDashboardData();

  const addTarget = useAddTarget();
  const completeTarget = useCompleteTarget();
  const uncompleteTarget = useUncompleteTarget();
  const deleteTarget = useDeleteTarget();
  const logRevision = useLogRevision();
  const { setSelectedTopicUuid, setActiveTargetTitle, setActiveTab, showToast } = useUiStore();

  // Purely manual target form (no preset list forced)
  const [subjectCode, setSubjectCode] = useState<SubjectCode>('DL');
  const [topicTitle, setTopicTitle] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState(60);
  const [initialConfidence, setInitialConfidence] = useState<ConfidenceLevel>(3);
  const [showOptionalHints, setShowOptionalHints] = useState(false);

  // Revision Blurting state per topic
  const [openBlurtingId, setOpenBlurtingId] = useState<string | null>(null);
  const [blurtDrafts, setBlurtDrafts] = useState<Record<string, string>>({});
  const [revConfidence, setRevConfidence] = useState<Record<string, ConfidenceLevel>>({});
  const [debriefResult, setDebriefResult] = useState<Record<string, string>>({});
  const [showOverflow, setShowOverflow] = useState(false);

  // Interleaved mixer state
  const [interleavedDeck, setInterleavedDeck] = useState<typeof topics>([]);

  const isMvd = effectiveStudyMode === 'MVD';
  const enableCOA = Boolean(settings?.sprintConfig.enableCOA);

  const subjectSuggestions = useMemo(
    () =>
      topics.filter(
        (t) => t.subjectCode === subjectCode && t.syllabusStatus !== 'REMOVED_2027'
      ),
    [topics, subjectCode]
  );

  const handleAddTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicTitle.trim()) return;
    const matched = subjectSuggestions.find(
      (t) => t.title.toLowerCase() === topicTitle.trim().toLowerCase()
    );
    await addTarget.mutateAsync({
      targetDate: today,
      subjectCode,
      topicTitle: topicTitle.trim(),
      topicNodeId: matched?._id || matched?.clientUuid,
      estimatedMinutes,
      initialConfidence,
    });
    setTopicTitle('');
  };

  const generateMixedDrill = () => {
    const pick = (track: string) => {
      const pool = topics.filter(
        (t) => t.track === track && t.syllabusStatus !== 'REMOVED_2027'
      );
      if (pool.length === 0) return null;
      return pool[Math.floor(Math.random() * pool.length)];
    };
    const deck = [pick('T1_PARALLEL'), pick('T2_BUCKET1'), pick('T3_SEQUENTIAL')].filter(
      Boolean
    ) as typeof topics;
    setInterleavedDeck(deck);
    showToast('30-Min Cross-Subject Interleaved Drill generated!', 'info');
  };

  const runFeynmanCritique = async (topic: TopicNodeDTO) => {
    const text = blurtDrafts[topic.clientUuid] || '';
    if (!text.trim()) {
      showToast('Write a short active-recall blurt first!', 'warning');
      return;
    }

    if (getAccessToken() && navigator.onLine) {
      try {
        const res = await apiFetch<{ feedbackMarkdown: string }>('/assistant/debrief', {
          method: 'POST',
          body: JSON.stringify({
            mode: 'FEYNMAN_CRITIQUE',
            subjectCode: topic.subjectCode,
            topicTitle: topic.title,
            studentText: text,
          }),
        });
        setDebriefResult((p) => ({ ...p, [topic.clientUuid]: res.feedbackMarkdown }));
        return;
      } catch {
        // fall through to offline deterministic critique
      }
    }

    const words = text.trim().split(/\s+/).length;
    setDebriefResult((p) => ({
      ...p,
      [topic.clientUuid]: `Offline Feynman Check (${words} words): Verify you stated (1) the formal invariant/formula, (2) 1 boundary condition, and (3) why common MCQ distractors fail. Compare against the Micro-Note below.`,
    }));
  };

  const mandatoryList = isMvd
    ? rankedRevisions.mandatory.slice(0, 10)
    : rankedRevisions.mandatory;

  const questXpReward = Math.round(50 * gamification.comboMultiplier);
  const completedTodayCount = todayTargets.filter((t) => t.isCompleted).length;

  return (
    <div className="space-y-6">
      {/* Today's Manual Quest Board (Hidden in MVD mode) */}
      {!isMvd ? (
        <section className="rounded-3xl border border-cyan-500/30 bg-white p-4 shadow-md dark:bg-slate-900 sm:p-5">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="flex items-center gap-2 text-lg font-extrabold">
                  <Swords className="h-5 w-5 text-cyan-500" />
                  Today’s Manual Quest Board
                </h1>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-500">
                  +{questXpReward} XP / Quest
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Add your own custom targets manually below. Tick to earn XP & shift into Memory
                Shield Recall; click again anytime to revert.
              </p>
            </div>
            <div className="flex items-center gap-2 font-mono text-xs">
              <span className="rounded-xl bg-slate-100 px-3 py-1.5 font-semibold dark:bg-slate-800">
                {completedTodayCount}/{todayTargets.length} Cleared
              </span>
              <span className="text-slate-500">{today}</span>
            </div>
          </div>

          <form onSubmit={handleAddTarget} className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="md:col-span-3">
              <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                Subject Track
              </label>
              <select
                value={subjectCode}
                onChange={(e) => setSubjectCode(e.target.value as SubjectCode)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <optgroup label="Track 1: Parallel Anchor">
                  <option value="GA">GA — General Aptitude</option>
                  <option value="MATH">MATH — Engg & DA Maths</option>
                </optgroup>
                <optgroup label="Track 2: Bucket 1 Parallel">
                  <option value="PDS_ALGO">PDS & Algo (C / Python / DS)</option>
                </optgroup>
                <optgroup label="Track 3: Sequential Core">
                  <option value="DL">Digital Logic (2027 Revised)</option>
                  {enableCOA && <option value="COA">COA Rescue (+7.3 CS)</option>}
                  <option value="OS">Operating Systems</option>
                  <option value="DBMS">DBMS & Data Warehousing</option>
                  <option value="CN">Computer Networks (2027 Cut)</option>
                  <option value="TOC">Theory of Computation</option>
                  <option value="CD">Compiler Design</option>
                  <option value="ML">Machine Learning</option>
                  <option value="AI">Artificial Intelligence</option>
                </optgroup>
              </select>
            </div>

            <div className="md:col-span-5">
              <div className="mb-1 flex items-center justify-between">
                <label className="text-[11px] font-semibold text-slate-500">
                  Target Topic (Manual Entry)
                </label>
                <button
                  type="button"
                  onClick={() => setShowOptionalHints((v) => !v)}
                  className="text-[10px] font-semibold text-sky-500 hover:underline"
                >
                  {showOptionalHints ? 'Hide Syllabus Hints' : 'Optional Syllabus Hints'}
                </button>
              </div>
              <input
                list={showOptionalHints ? 'topic-seed-datalist' : undefined}
                value={topicTitle}
                onChange={(e) => setTopicTitle(e.target.value)}
                placeholder="Type your exact target for today (e.g., K-Map minimization + 15 PYQs)..."
                required
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
              {showOptionalHints && (
                <datalist id="topic-seed-datalist">
                  {subjectSuggestions.map((s) => (
                    <option key={s.clientUuid} value={s.title} />
                  ))}
                </datalist>
              )}
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                Minutes
              </label>
              <input
                type="number"
                min={10}
                max={360}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="flex items-end md:col-span-2">
              <button
                type="submit"
                className="min-h-[44px] w-full flex items-center justify-center gap-1.5 rounded-full bg-teal-700 px-4 text-sm font-bold text-white shadow-sm hover:bg-teal-600"
              >
                <Plus className="h-4 w-4" /> Add Quest
              </button>
            </div>
          </form>

          {/* Initial Confidence Selector */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Starting Confidence:</span>
            {([1, 2, 3, 4, 5] as ConfidenceLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setInitialConfidence(lvl)}
                className={`min-h-[40px] rounded-xl border px-3 text-xs font-medium transition ${
                  initialConfidence === lvl
                    ? 'border-cyan-500 bg-cyan-500/15 font-bold text-cyan-600 dark:text-cyan-300'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                {CONFIDENCE_LABELS[lvl]}
              </button>
            ))}
          </div>

          {/* Target Quest List */}
          <div className="mt-4 space-y-2.5">
            {todayTargets.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 py-8 text-center dark:border-slate-700">
                <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                  No preset targets — Your Quest Board is clean!
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Type a custom topic above and click <strong>Add Quest</strong> to set today’s
                  manual targets.
                </p>
              </div>
            ) : (
              todayTargets.map((tgt) => {
                const meta =
                  SUBJECT_METADATA[tgt.subjectCode as SubjectCode] || SUBJECT_METADATA.DL;
                return (
                  <div
                    key={tgt.clientUuid}
                    className={`flex flex-col justify-between gap-3 rounded-2xl border p-3.5 transition sm:flex-row sm:items-center ${
                      tgt.isCompleted
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-slate-200 bg-slate-50/70 hover:border-cyan-400/60 dark:border-slate-800 dark:bg-slate-950/60'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          tgt.isCompleted
                            ? uncompleteTarget.mutate({ target: tgt })
                            : completeTarget.mutate({ target: tgt })
                        }
                        title={
                          tgt.isCompleted
                            ? 'Click again to revert target and remove from Revision Queue'
                            : 'Complete quest and shift to Revision Queue'
                        }
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-emerald-500/15"
                        aria-label={
                          tgt.isCompleted
                            ? 'Revert completed target from Revision Queue'
                            : 'Complete target and shift to Revision Queue'
                        }
                      >
                        {tgt.isCompleted ? (
                          <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                        ) : (
                          <Circle className="h-6 w-6 text-slate-400 hover:text-cyan-400" />
                        )}
                      </button>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-600 dark:text-cyan-400">
                            {meta.shortName}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">
                            {tgt.estimatedMinutes}m · Conf {tgt.initialConfidence}/5
                          </span>
                          <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-600 dark:text-amber-300">
                            +{questXpReward} XP
                          </span>
                          {tgt.shiftedToRevisionAt && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                              <img
                                src="/assets/badge-quest-seal.jpg"
                                alt="Quest Cleared"
                                className="h-3.5 w-3.5 rounded-full object-cover"
                              />
                              Quest Cleared · Recall Active (click to revert)
                            </span>
                          )}
                        </div>
                        <div
                          className={`mt-1 text-sm font-semibold ${
                            tgt.isCompleted ? 'line-through text-slate-400' : ''
                          }`}
                        >
                          {tgt.topicTitle}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      {!tgt.isCompleted && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTargetTitle(`${meta.shortName}: ${tgt.topicTitle}`);
                            setActiveTab('wellbeing');
                          }}
                          className="min-h-[44px] flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-300 px-3 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          <Clock className="h-3.5 w-3.5" /> Focus Raid
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteTarget.mutate(tgt)}
                        title="Remove target"
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                        aria-label="Delete target"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      ) : (
        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm">
          <strong>Minimum Viable Day (MVD) Active:</strong> New quest intake is paused
          guilt-free. Clear just the Top-10 Memory Shield recalls below + 20 minutes of GA.
        </div>
      )}

      {/* Cross-Subject Interleaved Practice Mixer */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Shuffle className="h-4 w-4 text-violet-500" />
              Cross-Subject Interleaved Combo Drill (30 Min)
            </h2>
            <p className="text-xs text-slate-500">
              Combats blocked-practice illusion by mixing 1 Track-1 + 1 Bucket-1 + 1 Core topic.
            </p>
          </div>
          <button
            type="button"
            onClick={generateMixedDrill}
            className="min-h-[44px] shrink-0 rounded-full bg-teal-700 px-5 text-xs font-bold text-white hover:bg-teal-600"
          >
            Roll 30-Min Mixed Deck
          </button>
        </div>
        {interleavedDeck.length > 0 && (
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {interleavedDeck.map((item) => (
              <button
                key={item.clientUuid}
                type="button"
                onClick={() => setSelectedTopicUuid(item.clientUuid)}
                className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-3 text-left transition hover:border-violet-400"
              >
                <div className="font-mono text-[11px] font-bold text-violet-500">
                  {item.subjectCode} · 10 min
                </div>
                <div className="mt-1 text-xs font-semibold">{item.title}</div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Memory Shield FSRS Revision Queue */}
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-extrabold">
              <Shield className="h-5 w-5 text-emerald-500" />
              Memory Shield Recall Queue ({mandatoryList.length}/
              {settings?.sprintConfig.dailyReviewCap || 20} Daily Cap)
            </h2>
            <p className="text-xs text-slate-500">
              Defend your recall shield (+35 XP per card). Risk-ranked by ExamWeight × Decay ×
              Confidence.
            </p>
          </div>
          {rankedRevisions.overflow.length > 0 && (
            <button
              type="button"
              onClick={() => setShowOverflow((s) => !s)}
              className="min-h-[40px] flex items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 text-xs font-semibold text-amber-600 dark:text-amber-300"
            >
              {rankedRevisions.overflow.length} Protected Overflow
              {showOverflow ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        <div className="mt-4 space-y-3">
          {mandatoryList.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              Memory Shield at 100%! Complete a manual quest above to queue its first FSRS recall
              review.
            </p>
          ) : (
            mandatoryList.map((item) => {
              const t = item.topic;
              const isOpen = openBlurtingId === t.clientUuid;
              const selectedConf = revConfidence[t.clientUuid] || t.confidence;
              const shieldPct = Math.round(item.retrievability * 100);
              return (
                <div
                  key={t.clientUuid}
                  className="rounded-2xl border border-slate-200 p-4 transition hover:border-cyan-500/50 dark:border-slate-800"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-600 dark:text-cyan-400">
                          {t.subjectCode}
                        </span>
                        <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-500">
                          +35 XP
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-rose-500">
                          Risk {item.riskScore} · Shield {shieldPct}%
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          S={t.fsrs.stabilityDays}d · Lv.{t.fsrs.reviewCount}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedTopicUuid(t.clientUuid)}
                        className="mt-1 text-left text-sm font-bold hover:text-cyan-400"
                      >
                        {t.title}
                      </button>
                      <div className="mt-2 h-1.5 max-w-xs overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full ${
                            shieldPct >= 80
                              ? 'bg-emerald-500'
                              : shieldPct >= 60
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                          }`}
                          style={{ width: `${shieldPct}%` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setOpenBlurtingId(isOpen ? null : t.clientUuid)}
                      className="min-h-[44px] flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-3.5 text-xs font-semibold hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
                    >
                      <Brain className="h-4 w-4 text-violet-500" />
                      {isOpen ? 'Hide Recall Gate' : 'Defend Shield & Rate'}
                    </button>
                  </div>

                  {isOpen && (
                    <div className="mt-4 space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                      <div>
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold text-violet-500">
                            Active-Recall "Blurting" & Feynman Gate (3-min blank-slate recall)
                          </label>
                          <button
                            type="button"
                            onClick={() => void runFeynmanCritique(t)}
                            className="flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-violet-500"
                          >
                            <Sparkles className="h-3 w-3" /> Coach Critique
                          </button>
                        </div>
                        <textarea
                          rows={3}
                          value={blurtDrafts[t.clientUuid] ?? t.lastBlurtingText ?? ''}
                          onChange={(e) =>
                            setBlurtDrafts((p) => ({ ...p, [t.clientUuid]: e.target.value }))
                          }
                          placeholder="Without looking at notes, dump the core formulas, invariants, and edge cases..."
                          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                        />
                        {debriefResult[t.clientUuid] && (
                          <div className="mt-2 rounded-xl border border-violet-500/30 bg-violet-500/10 p-2.5 text-xs">
                            {debriefResult[t.clientUuid]}
                          </div>
                        )}
                      </div>

                      {t.microNoteMarkdown && (
                        <details className="rounded-xl border border-slate-200 p-2.5 text-xs dark:border-slate-800">
                          <summary className="cursor-pointer font-semibold text-slate-600 dark:text-slate-300">
                            Reveal Formula Micro-Note (after blurting)
                          </summary>
                          <div className="mt-2">
                            <MathText text={t.microNoteMarkdown} />
                          </div>
                        </details>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-slate-500">Updated Confidence:</span>
                        {([1, 2, 3, 4, 5] as ConfidenceLevel[]).map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() =>
                              setRevConfidence((p) => ({ ...p, [t.clientUuid]: lvl }))
                            }
                            className={`min-h-[40px] rounded-xl border px-2.5 text-xs ${
                              selectedConf === lvl
                                ? 'border-cyan-500 bg-cyan-500/15 font-bold text-cyan-500'
                                : 'border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            {lvl}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {(
                          [
                            { grade: 1, label: '1 · Again (+1d)', cls: 'bg-rose-600 text-white' },
                            {
                              grade: 2,
                              label: '2 · Hard',
                              cls: 'bg-amber-500 text-slate-950',
                            },
                            {
                              grade: 3,
                              label: '3 · Good',
                              cls: 'bg-sky-600 text-white',
                            },
                            {
                              grade: 4,
                              label: '4 · Easy',
                              cls: 'bg-emerald-600 text-white',
                            },
                          ] as const
                        ).map((btn) => (
                          <button
                            key={btn.grade}
                            type="button"
                            onClick={() => {
                              logRevision.mutate({
                                topic: t,
                                grade: btn.grade,
                                confidence: selectedConf,
                                blurtingText: blurtDrafts[t.clientUuid],
                              });
                              setOpenBlurtingId(null);
                            }}
                            className={`min-h-[44px] rounded-xl text-xs font-bold ${btn.cls}`}
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {showOverflow && rankedRevisions.overflow.length > 0 && (
          <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
            <div className="text-xs font-bold text-amber-500">
              Overflow Rollover (Auto-protected for tomorrow)
            </div>
            <div className="mt-2 space-y-1.5">
              {rankedRevisions.overflow.map((o) => (
                <div
                  key={o.topic.clientUuid}
                  className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400"
                >
                  <span>
                    [{o.topic.subjectCode}] {o.topic.title}
                  </span>
                  <span className="font-mono">Risk {o.riskScore}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
