import React, { useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  Calculator,
  CheckSquare,
  Cloud,
  CloudOff,
  Coins,
  Compass,
  FileBarChart2,
  HeartHandshake,
  Inbox,
  Menu,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, ensureLocalSeedData } from './db/dexieDb.js';
import { syncManager } from './sync/outboxWorker.js';
import { NavTab, useUiStore } from './stores/uiStore.js';
import { useUpdateSettings } from './hooks/useOptimisticMutations.js';
import { useGateDashboardData } from './hooks/useLocalData.js';
import { CountdownPill } from './components/CountdownPill.js';
import { VirtualCalculator } from './components/VirtualCalculator.js';
import { PanicBreakerModal } from './components/PanicBreakerModal.js';
import { ParkingLotModal } from './components/ParkingLotModal.js';
import { TopicMasteryDrawer } from './components/TopicMasteryDrawer.js';
import { AuthSyncModal } from './components/AuthSyncModal.js';
import { RewardsHubModal } from './components/RewardsHubModal.js';
import { CommandHubView } from './features/dashboard/CommandHubView.js';
import { TargetsAndRevisionsView } from './features/targets/TargetsAndRevisionsView.js';
import { SyllabusAndVaultView } from './features/syllabus/SyllabusAndVaultView.js';
import { PyqLabView } from './features/pyqs/PyqLabView.js';
import { MockForensicsView } from './features/mocks/MockForensicsView.js';
import { CoachAndWellbeingView } from './features/wellbeing/CoachAndWellbeingView.js';

const DESK_ITEMS: {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'command', label: 'Dashboard', shortLabel: 'Arena', icon: Compass },
  { id: 'targets', label: 'Quests & Recall', shortLabel: 'Quests', icon: CheckSquare },
];

const ARENA_ITEMS: {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'syllabus', label: 'Skill Tree & Vault', shortLabel: 'Skills', icon: BookOpen },
  { id: 'pyqs', label: 'PYQ Raid Lab', shortLabel: 'Raids', icon: Activity },
  { id: 'mocks', label: 'Mock Bosses', shortLabel: 'Bosses', icon: FileBarChart2 },
  { id: 'wellbeing', label: 'Mind & Buffs', shortLabel: 'Buffs', icon: HeartHandshake },
];

const ALL_NAV = [...DESK_ITEMS, ...ARENA_ITEMS];

export const App: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    sidebarCollapsed,
    toggleSidebar,
    setCalcOpen,
    setPanicOpen,
    setParkingLotOpen,
    setAuthModalOpen,
    rewardsOpen,
    setRewardsOpen,
    isOnline,
    pendingOutboxCount,
    isSyncing,
    toastMessage,
  } = useUiStore();

  const [ready, setReady] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const settings = useLiveQuery(() => db.settings.get('active'), []);
  const updateSettings = useUpdateSettings();
  const { gamification, rankedRevisions } = useGateDashboardData();

  useEffect(() => {
    void ensureLocalSeedData().then(() => {
      setReady(true);
      void syncManager.refreshPendingCount();
    });
    const stopListeners = syncManager.startListeners();
    return () => stopListeners();
  }, []);

  const darkMode = settings?.darkMode ?? false;
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  const toggleDarkMode = () => {
    if (!settings) return;
    updateSettings.mutate({ darkMode: !settings.darkMode });
  };

  const syncLabel = !isOnline
    ? 'Offline - Saved Locally'
    : isSyncing
      ? `Syncing (${pendingOutboxCount})`
      : pendingOutboxCount > 0
        ? `Pending (${pendingOutboxCount})`
        : 'Synced';

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f8f8] font-mono text-sm text-teal-700 dark:bg-slate-950 dark:text-teal-300">
        Loading GATE-OS Strategy Arena...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f8f8] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="flex min-h-screen">
        {/* Desktop Clean Left Sidebar (Kuest-inspired) */}
        <aside
          className={`no-print hidden lg:flex flex-col border-r border-slate-200/80 bg-white transition-all dark:border-slate-800 dark:bg-slate-900 ${
            sidebarCollapsed ? 'w-20' : 'w-64'
          }`}
        >
          {/* Brand Logo */}
          <div className="flex h-16 items-center justify-between px-4">
            {!sidebarCollapsed && (
              <div className="flex items-center gap-2.5">
                <div className="grid h-8 w-8 grid-cols-2 gap-0.5 rounded-xl bg-teal-700 p-1.5 shadow-sm">
                  <span className="rounded-sm bg-white" />
                  <span className="rounded-sm bg-amber-300" />
                  <span className="rounded-sm bg-teal-200" />
                  <span className="rounded-sm bg-white" />
                </div>
                <span className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  gate<span className="text-teal-600">.os</span>
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={toggleSidebar}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle sidebar"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-5 w-5" />
              ) : (
                <PanelLeftClose className="h-5 w-5" />
              )}
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto px-3 py-3">
            {/* MY DESK */}
            <div>
              {!sidebarCollapsed && (
                <div className="mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  My Desk
                </div>
              )}
              <nav className="space-y-1">
                {DESK_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`flex min-h-[44px] w-full items-center justify-between rounded-full px-4 text-sm font-semibold transition-all ${
                        active
                          ? 'bg-teal-700 text-white shadow-md shadow-teal-700/20'
                          : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="flex items-center gap-3 truncate">
                        <Icon className="h-4 w-4 shrink-0" />
                        {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                      </span>
                      {!sidebarCollapsed &&
                        item.id === 'targets' &&
                        rankedRevisions.mandatory.length > 0 && (
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                              active
                                ? 'bg-white/20 text-white'
                                : 'bg-teal-700 text-white'
                            }`}
                          >
                            {rankedRevisions.mandatory.length}
                          </span>
                        )}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* ARENA MENU */}
            <div>
              {!sidebarCollapsed && (
                <div className="mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Arena Menu
                </div>
              )}
              <nav className="space-y-1">
                {ARENA_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`flex min-h-[44px] w-full items-center gap-3 rounded-full px-4 text-sm font-semibold transition-all ${
                        active
                          ? 'bg-teal-700 text-white shadow-md shadow-teal-700/20'
                          : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>

          {/* Bottom Rocket Boost Card (matching Kuest promo card) */}
          {!sidebarCollapsed && (
            <div className="p-3">
              <div className="overflow-hidden rounded-2xl bg-[#dff3f6] p-3.5 text-slate-900 dark:bg-teal-950/60 dark:text-slate-100">
                <div className="flex items-center gap-2">
                  <img
                    src="/assets/rocket-boost.jpg"
                    alt="Strategy Boost"
                    className="h-14 w-14 rounded-xl object-cover shadow-sm"
                  />
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wide text-teal-800 dark:text-teal-300">
                      Focus Boost
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                      Run a 90/15 Deep Raid + Brown Noise
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('wellbeing')}
                  className="mt-3 min-h-[38px] w-full rounded-full bg-gradient-to-r from-orange-400 to-amber-500 text-xs font-extrabold text-white shadow-sm hover:brightness-105"
                >
                  Launch Focus Raid →
                </button>
              </div>
            </div>
          )}
        </aside>

        {/* Main Content Area */}
        <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
          {/* Persistent Top Utility Bar */}
          <header className="no-print sticky top-0 z-30 flex min-h-[64px] flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white/90 px-3 py-2 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90 sm:px-5">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-full bg-teal-700 px-2.5 py-1.5 font-mono text-xs font-bold text-white lg:hidden">
                <Trophy className="h-3.5 w-3.5 text-amber-300" /> Lv.{gamification.level}
              </div>
              {settings?.examTargets && <CountdownPill examTargets={settings.examTargets} />}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setRewardsOpen(true)}
                className="min-h-[40px] flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-50 px-3 text-xs font-extrabold text-amber-700 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-300"
                title="Open Rewards Vault, Milestone Chests & Gold Shop"
              >
                <Coins className="h-4 w-4 text-amber-500" />
                <span className="font-mono">{gamification.goldBalance}</span>
                {gamification.milestones.some((m) => m.unlocked && !m.claimed) && (
                  <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping" />
                )}
              </button>

              <div className="hidden xl:flex items-center gap-2 rounded-full border border-teal-600/25 bg-teal-50 px-3 py-1.5 font-mono text-xs font-bold text-teal-800 dark:border-teal-500/30 dark:bg-teal-950/50 dark:text-teal-300">
                <Trophy className="h-3.5 w-3.5 text-amber-500" />
                <span>{gamification.totalXp} XP</span>
                <span className="text-emerald-600 dark:text-emerald-400">
                  {gamification.comboMultiplier}x
                </span>
              </div>

              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className={`min-h-[40px] flex items-center gap-1.5 rounded-full border px-3 text-xs font-medium ${
                  !isOnline
                    ? 'border-amber-500/40 bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'
                    : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {isOnline ? (
                  <Cloud className="h-4 w-4 text-emerald-500" />
                ) : (
                  <CloudOff className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">{syncLabel}</span>
              </button>

              <button
                type="button"
                onClick={() => setCalcOpen(true)}
                className="min-h-[40px] flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold hover:border-teal-500 dark:border-slate-700 dark:bg-slate-800"
                title="TCS iON Virtual Calculator"
              >
                <Calculator className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                <span className="hidden md:inline">V-Calc</span>
              </button>

              <button
                type="button"
                onClick={() => setParkingLotOpen(true)}
                className="min-h-[40px] flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold hover:border-amber-400 dark:border-slate-700 dark:bg-slate-800"
                title="Distraction Parking Lot (Ctrl+K)"
              >
                <Inbox className="h-4 w-4 text-amber-500" />
                <span className="hidden md:inline">Ctrl+K</span>
              </button>

              <button
                type="button"
                onClick={() => setPanicOpen(true)}
                className="min-h-[40px] flex items-center gap-1.5 rounded-full bg-teal-700 px-3 text-xs font-bold text-white shadow-sm hover:bg-teal-600"
                title="60-Second Panic Circuit-Breaker"
              >
                <Wind className="h-4 w-4" />
                <span className="hidden sm:inline">Reset Mind</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!settings) return;
                  updateSettings.mutate({
                    gamificationProfile: {
                      ...settings.gamificationProfile,
                      sfxEnabled: !(settings.gamificationProfile?.sfxEnabled ?? true),
                    },
                  });
                }}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800"
                title="Toggle Celebration Sound FX"
                aria-label="Toggle sound effects"
              >
                {settings?.gamificationProfile?.sfxEnabled ?? true ? (
                  <Volume2 className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                ) : (
                  <VolumeX className="h-4 w-4 text-slate-400" />
                )}
              </button>

              <button
                type="button"
                onClick={toggleDarkMode}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800"
                aria-label="Toggle theme"
              >
                {darkMode ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4 text-slate-600" />
                )}
              </button>
            </div>
          </header>

          {/* Main Route Viewport */}
          <main className="mx-auto w-full max-w-[1400px] flex-1 p-3 sm:p-5">
            {activeTab === 'command' && <CommandHubView />}
            {activeTab === 'targets' && <TargetsAndRevisionsView />}
            {activeTab === 'syllabus' && <SyllabusAndVaultView />}
            {activeTab === 'pyqs' && <PyqLabView />}
            {activeTab === 'mocks' && <MockForensicsView />}
            {activeTab === 'wellbeing' && <CoachAndWellbeingView />}
          </main>
        </div>
      </div>

      {/* Smartphone Thumb-First Bottom Navigation (< 1024px) */}
      <nav className="no-print fixed bottom-0 left-0 right-0 z-40 grid grid-cols-6 border-t border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 lg:hidden">
        {ALL_NAV.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                active ? 'text-teal-700 dark:text-teal-400 font-bold' : 'text-slate-500'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMoreOpen((o) => !o)}
          className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            activeTab === 'wellbeing' ? 'text-teal-700 dark:text-teal-400 font-bold' : 'text-slate-500'
          }`}
        >
          {mobileMoreOpen ? <Menu className="h-5 w-5" /> : <MoreHorizontal className="h-5 w-5" />}
          <span>More</span>
        </button>
      </nav>

      {/* Mobile More Drawer */}
      {mobileMoreOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end bg-slate-950/60 lg:hidden"
          onClick={() => setMobileMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-2xl border-t border-slate-200 bg-white p-4 pb-20 dark:border-slate-700 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 text-xs font-bold text-slate-500 uppercase">
              More Tools & Buffs
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('wellbeing');
                  setMobileMoreOpen(false);
                }}
                className="min-h-[48px] flex items-center gap-2 rounded-xl bg-slate-100 px-3 text-xs font-semibold dark:bg-slate-800"
              >
                <HeartHandshake className="h-4 w-4 text-emerald-500" /> Mind & Buffs
              </button>
              <button
                type="button"
                onClick={() => {
                  setCalcOpen(true);
                  setMobileMoreOpen(false);
                }}
                className="min-h-[48px] flex items-center gap-2 rounded-xl bg-slate-100 px-3 text-xs font-semibold dark:bg-slate-800"
              >
                <Calculator className="h-4 w-4 text-teal-600" /> Virtual Calculator
              </button>
              <button
                type="button"
                onClick={() => {
                  setParkingLotOpen(true);
                  setMobileMoreOpen(false);
                }}
                className="min-h-[48px] flex items-center gap-2 rounded-xl bg-slate-100 px-3 text-xs font-semibold dark:bg-slate-800"
              >
                <Inbox className="h-4 w-4 text-amber-500" /> Parking Lot
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthModalOpen(true);
                  setMobileMoreOpen(false);
                }}
                className="min-h-[48px] flex items-center gap-2 rounded-xl bg-slate-100 px-3 text-xs font-semibold dark:bg-slate-800"
              >
                <Cloud className="h-4 w-4 text-violet-500" /> Cloud Sync
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-20 right-4 z-50 max-w-sm rounded-2xl border px-4 py-3 text-xs font-semibold shadow-xl lg:bottom-6 ${
            toastMessage.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-950/95 text-emerald-200'
              : toastMessage.type === 'warning'
                ? 'border-amber-500/40 bg-amber-950/95 text-amber-200'
                : toastMessage.type === 'error'
                  ? 'border-rose-500/40 bg-rose-950/95 text-rose-200'
                  : 'border-teal-500/40 bg-slate-900/95 text-teal-200'
          }`}
        >
          {toastMessage.text}
        </div>
      )}

      {/* Global Overlays */}
      <VirtualCalculator />
      <PanicBreakerModal />
      <ParkingLotModal />
      <TopicMasteryDrawer />
      <AuthSyncModal />
      <RewardsHubModal open={rewardsOpen} onClose={() => setRewardsOpen(false)} />
    </div>
  );
};

export default App;
