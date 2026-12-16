import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  FileText,
  Printer,
  ShieldAlert,
  ArrowUp,
  ArrowDown,
  Search,
} from 'lucide-react';
import { SUBJECT_METADATA, SubjectCode } from '@gate-os/shared';
import { useGateDashboardData } from '../../hooks/useLocalData.js';
import { useUpdateSettings } from '../../hooks/useOptimisticMutations.js';
import { useUiStore } from '../../stores/uiStore.js';
import { MathText } from '../../components/MathText.js';

export const SyllabusAndVaultView: React.FC = () => {
  const { topics, settings, progress } = useGateDashboardData();
  const updateSettings = useUpdateSettings();
  const { setSelectedTopicUuid } = useUiStore();

  const [viewMode, setViewMode] = useState<'syllabus' | 'vault' | 'removed'>('syllabus');
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [paperFilter, setPaperFilter] = useState<'ALL' | 'CS' | 'DA'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const enableCOA = Boolean(settings?.sprintConfig.enableCOA);
  const seqOrder = settings?.sprintConfig.sequentialOrder || [
    'DL',
    'OS',
    'DBMS',
    'CN',
    'TOC',
    'CD',
    'ML',
    'AI',
  ];

  const moveSeq = async (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= seqOrder.length) return;
    const copy = [...seqOrder];
    const [item] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, item);
    await updateSettings.mutateAsync({
      sprintConfig: {
        ...settings!.sprintConfig,
        sequentialOrder: copy as SubjectCode[],
      },
    });
  };

  const filteredTopics = useMemo(() => {
    return topics.filter((t) => {
      if (viewMode === 'removed') {
        if (t.syllabusStatus !== 'REMOVED_2027') return false;
      } else {
        if (t.syllabusStatus === 'REMOVED_2027') return false;
      }
      if (subjectFilter !== 'ALL' && t.subjectCode !== subjectFilter) return false;
      if (paperFilter !== 'ALL' && !t.paperTags.includes(paperFilter)) return false;
      if (
        searchQuery.trim() &&
        !t.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !t.microNoteMarkdown.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [topics, viewMode, subjectFilter, paperFilter, searchQuery]);

  return (
    <div className="space-y-5">
      {/* Header & Tabs */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-lg font-bold">
            GATE 2027 Unified Syllabus, Diff Guard & Formula Vault
          </h1>
          <p className="text-xs text-slate-500">
            Auto-credits Shared CS+DA nodes · Highlights 2027 CN/DL/COA changes · Prints 48-Hr
            Cheat Sheet
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setViewMode('syllabus')}
            className={`min-h-[40px] flex items-center gap-1.5 rounded-xl px-3 text-xs font-semibold ${
              viewMode === 'syllabus'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" /> Syllabus Matrix
          </button>
          <button
            type="button"
            onClick={() => setViewMode('vault')}
            className={`min-h-[40px] flex items-center gap-1.5 rounded-xl px-3 text-xs font-semibold ${
              viewMode === 'vault'
                ? 'bg-violet-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800'
            }`}
          >
            <FileText className="h-3.5 w-3.5" /> 2-Page Formula Vault
          </button>
          <button
            type="button"
            onClick={() => setViewMode('removed')}
            className={`min-h-[40px] flex items-center gap-1.5 rounded-xl px-3 text-xs font-semibold ${
              viewMode === 'removed'
                ? 'bg-rose-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800'
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" /> Removed in 2027
          </button>
        </div>
      </div>

      {/* Filters & Sequential Order Controls */}
      <div className="no-print grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <Search className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search topics, formulas, removed CN topics..."
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="ALL">All Subjects</option>
            {Object.values(SUBJECT_METADATA).map((m) => (
              <option key={m.code} value={m.code}>
                {m.shortName} — {m.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-1.5 md:col-span-2">
          {(['ALL', 'CS', 'DA'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPaperFilter(p)}
              className={`min-h-[44px] flex-1 rounded-xl text-xs font-bold ${
                paperFilter === p
                  ? 'bg-sky-600 text-white'
                  : 'border border-slate-300 dark:border-slate-700'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-end md:col-span-2">
          {viewMode === 'vault' ? (
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] w-full flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              <Printer className="h-4 w-4" /> Print Cheat Sheet
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                updateSettings.mutate({
                  sprintConfig: { ...settings!.sprintConfig, enableCOA: !enableCOA },
                })
              }
              className={`min-h-[44px] w-full rounded-xl px-3 text-xs font-semibold ${
                enableCOA
                  ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/40'
                  : 'bg-amber-500/15 text-amber-500 border border-amber-500/40'
              }`}
            >
              COA: {enableCOA ? 'Enabled' : 'Disabled'}
            </button>
          )}
        </div>
      </div>

      {/* Sequential Reordering Bar */}
      {viewMode === 'syllabus' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 text-xs font-bold text-slate-500 uppercase">
            Track 3 Sequential Core Priority Order (Reorder Anytime)
          </div>
          <div className="flex flex-wrap gap-2">
            {seqOrder.map((code, idx) => (
              <div
                key={code}
                className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-mono dark:border-slate-800 dark:bg-slate-950"
              >
                <span className="font-bold">
                  {idx + 1}.{code}
                </span>
                <span className="text-[10px] text-slate-500">
                  ({progress.bySubject[code as SubjectCode]?.progressPct ?? 0}%)
                </span>
                <button
                  type="button"
                  onClick={() => void moveSeq(idx, -1)}
                  disabled={idx === 0}
                  className="p-1 text-slate-400 hover:text-sky-500 disabled:opacity-30"
                  aria-label="Move up"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void moveSeq(idx, 1)}
                  disabled={idx === seqOrder.length - 1}
                  className="p-1 text-slate-400 hover:text-sky-500 disabled:opacity-30"
                  aria-label="Move down"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Removed in 2027 Legacy PYQ Filter Guard Alert */}
      {viewMode === 'removed' && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs sm:text-sm">
          <strong className="text-rose-500">
            2027 Legacy-PYQ Filter Guard (IIT Madras Official Diff):
          </strong>{' '}
          Skip PYQs purely testing the topics below—they were removed from the explicit 2027
          GATE CS phrasing (especially Computer Networks UDP, ARP, DHCP, ICMP, SMTP, FTP, Framing,
          Bridging, Flooding).
        </div>
      )}

      {/* Topic Cards / Vault */}
      {viewMode === 'vault' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 print:grid-cols-2">
          {filteredTopics
            .filter((t) => t.microNoteMarkdown?.trim())
            .map((t) => (
              <div
                key={t.clientUuid}
                onClick={() => setSelectedTopicUuid(t.clientUuid)}
                className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-violet-400 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-violet-500">
                    {t.subjectCode} · {t.subtag}
                  </span>
                  <span className="text-[11px] text-slate-400">Click to edit</span>
                </div>
                <h3 className="mt-1 text-sm font-bold">{t.title}</h3>
                <div className="mt-2 text-xs text-slate-700 dark:text-slate-300">
                  <MathText text={t.microNoteMarkdown} />
                </div>
              </div>
            ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredTopics.map((t) => (
            <button
              key={t.clientUuid}
              type="button"
              onClick={() => setSelectedTopicUuid(t.clientUuid)}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-sky-500 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-sky-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-600 dark:text-sky-400">
                    {t.subjectCode}
                  </span>
                  {t.paperTags.map((p) => (
                    <span
                      key={p}
                      className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-semibold dark:bg-slate-800"
                    >
                      {p}
                    </span>
                  ))}
                  {t.syllabusStatus === 'NEW_EXPLICIT_2027' && (
                    <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-300">
                      2027 Explicit
                    </span>
                  )}
                  {t.syllabusStatus === 'REMOVED_2027' && (
                    <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-500">
                      REMOVED 2027
                    </span>
                  )}
                  <span className="ml-auto font-mono text-[11px] text-slate-500">
                    Wt {t.examWeight} · Conf {t.confidence}/5
                  </span>
                </div>
                <h3 className="mt-2 text-sm font-semibold">{t.title}</h3>
              </div>
              <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
                <span>Status: {t.status}</span>
                <span>
                  PYQs: {t.stats.pyqsCorrect}/{t.stats.pyqsSolved}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
