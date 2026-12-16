import React, { useEffect, useState } from 'react';
import { Inbox, Plus, Trash2, CheckCircle2, X } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/dexieDb.js';
import { useUiStore } from '../stores/uiStore.js';

export const ParkingLotModal: React.FC = () => {
  const { parkingLotOpen, setParkingLotOpen, showToast } = useUiStore();
  const [text, setText] = useState('');
  const today = new Date().toISOString().slice(0, 10);
  const wb = useLiveQuery(() => db.wellbeing.get(today), [today]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setParkingLotOpen(!parkingLotOpen);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [parkingLotOpen, setParkingLotOpen]);

  if (!parkingLotOpen) return null;

  const items = wb?.parkingLotItems || [];

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const item = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      text: text.trim(),
      cleared: false,
      createdAt: new Date().toISOString(),
    };
    if (wb) {
      await db.wellbeing.update(today, {
        parkingLotItems: [item, ...items],
        syncState: 'pending',
      });
    } else {
      await db.wellbeing.put({
        date: today,
        sighCount: 0,
        focusSessions: [],
        doubts: [],
        parkingLotItems: [item],
        microWins: [],
        syncState: 'pending',
      });
    }
    setText('');
    showToast('Thought parked! Return to deep block.', 'info');
  };

  const toggleItem = async (id: string) => {
    if (!wb) return;
    await db.wellbeing.update(today, {
      parkingLotItems: items.map((p) => (p.id === id ? { ...p, cleared: !p.cleared } : p)),
    });
  };

  const removeItem = async (id: string) => {
    if (!wb) return;
    await db.wellbeing.update(today, {
      parkingLotItems: items.filter((p) => p.id !== id),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/75 p-4 pt-16 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-white p-5 shadow-2xl dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Inbox className="h-5 w-5 text-amber-500" />
            <div>
              <h2 className="text-base font-bold">Zeigarnik Distraction Parking Lot</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Dump intrusive tasks/thoughts here (Ctrl+K) — clear them only after your break.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setParkingLotOpen(false)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleAdd} className="mt-4 flex gap-2">
          <input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="e.g., Reply to hostel group / check admit card later..."
            className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
          />
          <button
            type="submit"
            className="min-h-[44px] flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-sm font-semibold text-slate-950 hover:bg-amber-400"
          >
            <Plus className="h-4 w-4" /> Park
          </button>
        </form>

        <div className="mt-4 max-h-64 space-y-2 overflow-y-auto">
          {items.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500">
              No parked distractions today. Mind is clear!
            </p>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800"
              >
                <button
                  type="button"
                  onClick={() => toggleItem(item.id)}
                  className="flex min-h-[36px] flex-1 items-center gap-2 text-left text-sm"
                >
                  <CheckCircle2
                    className={`h-4 w-4 shrink-0 ${
                      item.cleared ? 'text-emerald-500' : 'text-slate-400'
                    }`}
                  />
                  <span className={item.cleared ? 'line-through text-slate-400' : ''}>
                    {item.text}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  className="p-2 text-slate-400 hover:text-rose-500"
                  aria-label="Delete item"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
