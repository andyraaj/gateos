import { db } from '../db/dexieDb.js';
import { apiFetch, getAccessToken } from './apiClient.js';
import { useUiStore } from '../stores/uiStore.js';

let drainPromise: Promise<void> | null = null;
let intervalHandle: number | null = null;

export const syncManager = {
  async refreshPendingCount(): Promise<number> {
    const count = await db.outbox.where('status').anyOf(['PENDING', 'IN_FLIGHT']).count();
    useUiStore.getState().setPendingOutboxCount(count);
    return count;
  },

  async drain(): Promise<void> {
    if (drainPromise) return drainPromise;
    drainPromise = (async () => {
      const ui = useUiStore.getState();
      await this.refreshPendingCount();

      if (!navigator.onLine || !getAccessToken()) {
        return;
      }

      const pending = await db.outbox
        .where('status')
        .equals('PENDING')
        .sortBy('seq');

      if (pending.length === 0) return;

      ui.setIsSyncing(true);
      try {
        const res = await apiFetch<{
          results: {
            clientMutationId: string;
            status: 'APPLIED' | 'DUPLICATE' | 'CONFLICT' | 'ERROR';
            serverDoc?: Record<string, unknown>;
            error?: string;
          }[];
        }>('/sync/batch', {
          method: 'POST',
          body: JSON.stringify({
            operations: pending.map((p) => ({
              clientMutationId: p.clientMutationId,
              entityType: p.entityType,
              entityId: p.entityId,
              method: p.method,
              endpoint: p.endpoint,
              payload: p.payload,
              baseVersion: p.baseVersion,
              createdAt: p.createdAt,
            })),
          }),
        });

        for (const r of res.results) {
          const item = pending.find((p) => p.clientMutationId === r.clientMutationId);
          if (!item || item.seq === undefined) continue;

          if (r.status === 'APPLIED' || r.status === 'DUPLICATE') {
            await db.outbox.delete(item.seq);
            if (item.entityType === 'target') {
              await db.targets.update(item.entityId, { syncState: 'synced' });
            } else if (item.entityType === 'topic') {
              await db.topics.update(item.entityId, { syncState: 'synced' });
            } else if (item.entityType === 'pyq') {
              await db.pyqs.update(item.entityId, { syncState: 'synced' });
            } else if (item.entityType === 'mock') {
              await db.mocks.update(item.entityId, { syncState: 'synced' });
            }
          } else if (r.status === 'CONFLICT') {
            await db.outbox.update(item.seq, {
              status: 'CONFLICT',
              lastError: 'Version conflict with server',
            });
            ui.setConflictNotice({
              clientMutationId: item.clientMutationId,
              entityType: item.entityType,
              entityId: item.entityId,
              localPayload: item.payload,
              serverDoc: r.serverDoc || {},
            });
          } else {
            await db.outbox.update(item.seq, {
              retryCount: item.retryCount + 1,
              lastError: r.error || 'Sync failed',
            });
          }
        }
      } catch {
        // Keep items pending in Dexie outbox for next retry window
      } finally {
        ui.setIsSyncing(false);
        await this.refreshPendingCount();
      }
    })();

    try {
      await drainPromise;
    } finally {
      drainPromise = null;
    }
  },

  startListeners(): () => void {
    const onOnline = () => {
      useUiStore.getState().setIsOnline(true);
      void this.drain();
    };
    const onOffline = () => {
      useUiStore.getState().setIsOnline(false);
    };
    const onFocus = () => {
      void this.drain();
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('focus', onFocus);

    if (intervalHandle === null) {
      intervalHandle = window.setInterval(() => {
        void this.drain();
      }, 45000);
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('focus', onFocus);
      if (intervalHandle !== null) {
        clearInterval(intervalHandle);
        intervalHandle = null;
      }
    };
  },
};
