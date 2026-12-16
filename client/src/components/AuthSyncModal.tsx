import React, { useState } from 'react';
import { Cloud, RefreshCw, X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/dexieDb.js';
import { apiFetch, getAccessToken, setAccessToken } from '../sync/apiClient.js';
import { syncManager } from '../sync/outboxWorker.js';
import { useUiStore } from '../stores/uiStore.js';

export const AuthSyncModal: React.FC = () => {
  const { authModalOpen, setAuthModalOpen, conflictNotice, setConflictNotice, showToast } =
    useUiStore();
  const settings = useLiveQuery(() => db.settings.get('active'), []);
  const outboxItems = useLiveQuery(() => db.outbox.toArray(), []) || [];

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('aspirant@gate2027.dev');
  const [password, setPassword] = useState('GateSprint2027!');
  const [name, setName] = useState('GATE 2027 Dual Aspirant');
  const [loading, setLoading] = useState(false);

  const authed = Boolean(getAccessToken());

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const body = mode === 'login' ? { email, password } : { email, password, name };
      const res = await apiFetch<{ accessToken: string; user: { email: string; name: string } }>(
        endpoint,
        {
          method: 'POST',
          body: JSON.stringify(body),
        }
      );
      setAccessToken(res.accessToken);
      await db.settings.update('active', {
        email: res.user.email,
        name: res.user.name,
        syncMode: 'ONLINE_AUTH',
      });
      await syncManager.drain();
      showToast('Connected to MongoDB Cloud Sync & drained local outbox!', 'success');
      setAuthModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Authentication failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // ignore offline logout
    }
    setAccessToken(null);
    await db.settings.update('active', { syncMode: 'LOCAL_FIRST' });
    showToast('Switched to Offline-Only Local Mode', 'info');
  };

  const resolveConflictKeepServer = async () => {
    if (!conflictNotice) return;
    await db.outbox.where('clientMutationId').equals(conflictNotice.clientMutationId).delete();
    if (conflictNotice.entityType === 'topic' && conflictNotice.serverDoc.clientUuid) {
      await db.topics.update(String(conflictNotice.serverDoc.clientUuid), {
        ...(conflictNotice.serverDoc as Record<string, unknown>),
        syncState: 'synced',
      });
    }
    setConflictNotice(null);
    await syncManager.refreshPendingCount();
    showToast('Merged with server version cleanly', 'success');
  };

  return (
    <>
      {conflictNotice && (
        <div className="fixed bottom-20 left-4 z-50 max-w-md rounded-2xl border border-amber-500 bg-slate-900 p-4 text-slate-100 shadow-2xl md:bottom-6">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
            <div className="text-xs">
              <div className="font-bold text-amber-300">
                409 OCC Conflict Detected ({conflictNotice.entityType})
              </div>
              <p className="mt-1 text-slate-300">
                Another device updated this record while you were offline. Accept server state
                non-destructively or dismiss to keep reviewing.
              </p>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={resolveConflictKeepServer}
                  className="rounded-lg bg-amber-500 px-3 py-1.5 font-semibold text-slate-950"
                >
                  Accept Server Version
                </button>
                <button
                  type="button"
                  onClick={() => setConflictNotice(null)}
                  className="rounded-lg border border-slate-700 px-3 py-1.5"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {authModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-white p-5 shadow-2xl dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cloud className="h-5 w-5 text-sky-500" />
                <h2 className="text-base font-bold">Cloud Sync & Outbox Status</h2>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
              <div className="flex items-center justify-between">
                <span>
                  Mode:{' '}
                  <strong>{authed ? 'Authenticated Cloud + Dexie' : 'Offline-First Local'}</strong>
                </span>
                <span className="font-mono">Outbox: {outboxItems.length} pending</span>
              </div>
              <p className="mt-1 text-slate-500">
                All ticks, PYQs, and mocks save instantaneously to IndexedDB first. Sign in to sync
                across devices with MongoDB Atlas.
              </p>
            </div>

            {authed ? (
              <div className="mt-4 space-y-3">
                <div className="flex items-center gap-2 rounded-xl bg-emerald-500/10 p-3 text-xs text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Signed in as {settings?.email}</span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void syncManager.drain()}
                    className="min-h-[44px] flex-1 flex items-center justify-center gap-2 rounded-xl bg-sky-600 text-sm font-semibold text-white"
                  >
                    <RefreshCw className="h-4 w-4" /> Sync Now
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="min-h-[44px] rounded-xl border border-slate-300 px-4 text-sm dark:border-slate-700"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleAuth} className="mt-4 space-y-3">
                <div className="flex gap-2 rounded-xl bg-slate-100 p-1 text-xs dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className={`flex-1 rounded-lg py-2 font-semibold ${
                      mode === 'login' ? 'bg-white shadow dark:bg-slate-900' : ''
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('register')}
                    className={`flex-1 rounded-lg py-2 font-semibold ${
                      mode === 'register' ? 'bg-white shadow dark:bg-slate-900' : ''
                    }`}
                  >
                    Create Account
                  </button>
                </div>

                {mode === 'register' && (
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full Name"
                    required
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                )}
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email"
                  required
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (8+ chars)"
                  required
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="min-h-[44px] w-full rounded-xl bg-sky-600 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-60"
                >
                  {loading
                    ? 'Connecting...'
                    : mode === 'login'
                      ? 'Sign In & Sync'
                      : 'Register & Seed Cloud'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
};
