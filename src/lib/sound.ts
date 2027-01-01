import { loadMuted } from './storage';

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (loadMuted()) return null;
  if (!ctx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => undefined);
  }
  return ctx;
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  delay = 0
) {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const soundFX = {
  tap() {
    tone(520, 0.06, 'triangle', 0.045);
  },
  tick() {
    tone(880, 0.045, 'square', 0.03);
  },
  whistle() {
    tone(1180, 0.16, 'triangle', 0.08);
    tone(1420, 0.28, 'triangle', 0.09, 0.18);
  },
  score() {
    tone(660, 0.1, 'triangle', 0.07);
    tone(990, 0.16, 'triangle', 0.08, 0.09);
  },
  buzz() {
    tone(185, 0.26, 'sawtooth', 0.06);
  },
  caught() {
    tone(420, 0.11, 'triangle', 0.07);
    tone(310, 0.18, 'triangle', 0.07, 0.09);
  },
  victory() {
    tone(523.25, 0.14, 'triangle', 0.08, 0);
    tone(659.25, 0.14, 'triangle', 0.08, 0.11);
    tone(783.99, 0.16, 'triangle', 0.08, 0.22);
    tone(1046.5, 0.32, 'triangle', 0.09, 0.34);
  },
};
