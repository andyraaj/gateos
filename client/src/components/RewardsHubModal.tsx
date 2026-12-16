import React, { useState } from 'react';
import { Coins, Lock, Plus, Shield, Sparkles, Trophy, X, Gift, CheckCircle2 } from 'lucide-react';
import { useGateDashboardData } from '../hooks/useLocalData.js';
import {
  useAddCustomReward,
  useClaimMilestone,
  useRedeemReward,
} from '../hooks/useOptimisticMutations.js';

interface RewardsHubModalProps {
  open: boolean;
  onClose: () => void;
}

export const RewardsHubModal: React.FC<RewardsHubModalProps> = ({ open, onClose }) => {
  const { settings, gamification } = useGateDashboardData();
  const claimMilestone = useClaimMilestone();
  const redeemReward = useRedeemReward();
  const addCustomReward = useAddCustomReward();

  const [tab, setTab] = useState<'chests' | 'badges' | 'shop'>('chests');
  const [newTitle, setNewTitle] = useState('');
  const [newCost, setNewCost] = useState(100);

  if (!open) return null;

  const rewards = settings?.gamificationProfile?.customRewards || [];
  const unlockedBadges = gamification.achievements.filter((a) => a.unlocked).length;
  const claimableCount = gamification.milestones.filter((m) => m.unlocked && !m.claimed).length;

  const handleAddReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await addCustomReward.mutateAsync({ title: newTitle.trim(), costGold: newCost });
    setNewTitle('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-gradient-to-r from-teal-700 to-indigo-800 px-5 py-4 text-white dark:border-slate-800">
          <div className="flex items-center gap-3">
            <img
              src="/assets/badge-chest-reward.jpg"
              alt="Rewards Chest"
              className="h-11 w-11 rounded-xl object-cover shadow"
            />
            <div>
              <h2 className="text-lg font-extrabold">Rewards Vault, Chests & Badges</h2>
              <p className="text-xs text-teal-100">
                Lv. {gamification.level} {gamification.rankTitle} · {gamification.totalXp} XP ·{' '}
                {unlockedBadges}/{gamification.achievements.length} Badges
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3.5 py-1.5 font-mono text-sm font-extrabold text-amber-300 ring-1 ring-amber-300/40">
              <Coins className="h-4 w-4" /> {gamification.goldBalance} Gold
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
              aria-label="Close rewards vault"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2.5 dark:border-slate-800 dark:bg-slate-950">
          <button
            type="button"
            onClick={() => setTab('chests')}
            className={`min-h-[40px] flex items-center gap-1.5 rounded-full px-4 text-xs font-bold ${
              tab === 'chests'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Gift className="h-3.5 w-3.5" /> Milestone Chests
            {claimableCount > 0 && (
              <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] text-slate-950">
                {claimableCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab('badges')}
            className={`min-h-[40px] flex items-center gap-1.5 rounded-full px-4 text-xs font-bold ${
              tab === 'badges'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Trophy className="h-3.5 w-3.5" /> Badges & Secret Tags ({unlockedBadges}/
            {gamification.achievements.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('shop')}
            className={`min-h-[40px] flex items-center gap-1.5 rounded-full px-4 text-xs font-bold ${
              tab === 'shop'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Coins className="h-3.5 w-3.5" /> Gold Reward Shop
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'chests' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {gamification.milestones.map((m) => (
                <div
                  key={m.id}
                  className={`flex items-center justify-between gap-3 rounded-2xl border p-4 ${
                    m.claimed
                      ? 'border-emerald-500/30 bg-emerald-500/5'
                      : m.unlocked
                        ? 'border-amber-400 bg-amber-50/70 shadow-sm dark:bg-amber-500/10'
                        : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <img
                      src="/assets/badge-chest-reward.jpg"
                      alt="Milestone Chest"
                      className={`h-14 w-14 rounded-xl object-cover ${
                        !m.unlocked ? 'grayscale opacity-50' : ''
                      }`}
                    />
                    <div>
                      <div className="text-sm font-extrabold">{m.title}</div>
                      <div className="text-xs text-slate-500">{m.requirementLabel}</div>
                      <div className="mt-1 flex flex-wrap gap-1.5 font-mono text-[11px]">
                        <span className="rounded bg-teal-500/15 px-1.5 py-0.5 font-bold text-teal-600 dark:text-teal-300">
                          +{m.rewardXp} XP
                        </span>
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-bold text-amber-600 dark:text-amber-300">
                          +{m.rewardGold} Gold
                        </span>
                        <span className="rounded bg-violet-500/15 px-1.5 py-0.5 font-semibold text-violet-600 dark:text-violet-300">
                          Tag: {m.completionTag}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-40 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-teal-600"
                          style={{ width: `${m.progressPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {m.claimed ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" /> Claimed
                      </span>
                    ) : m.unlocked ? (
                      <button
                        type="button"
                        onClick={() => claimMilestone.mutate(m)}
                        className="min-h-[40px] rounded-full bg-amber-500 px-4 text-xs font-extrabold text-slate-950 shadow hover:bg-amber-400"
                      >
                        Claim Chest
                      </button>
                    ) : (
                      <span className="font-mono text-xs font-bold text-slate-400">
                        {m.progressPct}%
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'badges' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {gamification.achievements.map((b) => {
                const hiddenSecret = b.isSecret && !b.unlocked;
                return (
                  <div
                    key={b.id}
                    className={`rounded-2xl border p-3.5 transition ${
                      b.unlocked
                        ? 'border-amber-400/50 bg-gradient-to-br from-amber-50/70 to-white dark:from-amber-500/10 dark:to-slate-900'
                        : 'border-slate-200 bg-slate-50/60 opacity-75 dark:border-slate-800 dark:bg-slate-950/60'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <img
                        src={b.iconAsset}
                        alt={b.title}
                        className={`h-12 w-12 rounded-xl object-cover ${
                          !b.unlocked ? 'grayscale opacity-50' : ''
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-xs font-extrabold">
                            {hiddenSecret ? '??? Secret Achievement' : b.title}
                          </span>
                          {!b.unlocked && <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {hiddenSecret ? 'Keep exploring GATE-OS tools to unlock!' : b.description}
                        </p>
                        <div className="mt-2 flex items-center justify-between font-mono text-[10px]">
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-bold text-emerald-600 dark:text-emerald-300">
                            +{b.xpBonus} XP
                          </span>
                          <span className="text-slate-500">
                            {b.progress}/{b.target}
                          </span>
                        </div>
                        {b.unlocked && (
                          <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-teal-700/10 px-2 py-0.5 text-[10px] font-bold text-teal-700 dark:bg-teal-500/20 dark:text-teal-300">
                            <Sparkles className="h-3 w-3" /> {b.completionTag}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'shop' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {rewards.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
                        {r.kind === 'STREAK_SHIELD' ? (
                          <Shield className="h-5 w-5" />
                        ) : r.kind === 'DOUBLE_XP' ? (
                          <Sparkles className="h-5 w-5" />
                        ) : (
                          <Gift className="h-5 w-5" />
                        )}
                      </div>
                      <div>
                        <div className="text-sm font-bold">{r.title}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          Cost: <strong className="text-amber-500">{r.costGold} Gold</strong> ·
                          Redeemed {r.redeemedCount}×
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={gamification.goldBalance < r.costGold}
                      onClick={() =>
                        redeemReward.mutate({
                          rewardId: r.id,
                          currentGoldBalance: gamification.goldBalance,
                        })
                      }
                      className="min-h-[40px] shrink-0 rounded-full bg-teal-700 px-4 text-xs font-bold text-white hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Redeem
                    </button>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleAddReward}
                className="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-slate-300 p-3 dark:border-slate-700"
              >
                <input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Create custom real-life reward (e.g., 1 episode / dessert)..."
                  className="min-h-[40px] flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  min={10}
                  max={5000}
                  value={newCost}
                  onChange={(e) => setNewCost(Number(e.target.value))}
                  className="min-h-[40px] w-24 rounded-xl border border-slate-300 bg-slate-50 px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="submit"
                  className="min-h-[40px] flex items-center gap-1 rounded-full bg-amber-500 px-4 text-xs font-bold text-slate-950"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Reward
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
