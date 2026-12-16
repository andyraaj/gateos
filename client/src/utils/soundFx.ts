import { db } from '../db/dexieDb.js';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

async function isSfxEnabled(): Promise<boolean> {
  try {
    const settings = await db.settings.get('active');
    return settings?.gamificationProfile?.sfxEnabled ?? true;
  } catch {
    return true;
  }
}

export async function playChime(kind: 'quest' | 'chest' | 'levelup' = 'quest'): Promise<void> {
  try {
    if (!(await isSfxEnabled())) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    const notes =
      kind === 'levelup'
        ? [523.25, 659.25, 783.99, 1046.5]
        : kind === 'chest'
          ? [587.33, 783.99, 987.77]
          : [523.25, 659.25, 783.99];

    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.001, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.24);
    });
  } catch {
    // Ignore audio context autoplay blocks gracefully
  }
}
