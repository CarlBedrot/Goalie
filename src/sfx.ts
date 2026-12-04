// Chiptune-style sound effects made with the Web Audio API (no audio files).

import type { SfxName } from './state';

let ac: AudioContext | null = null;
let enabled = true;

export function setSound(on: boolean): void {
  enabled = on;
}

/** Browsers only allow audio after a user gesture; call this from one. */
export function unlockAudio(): void {
  if (!ac) {
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ac = new Ctor();
    } catch {
      return;
    }
  }
  if (ac.state === 'suspended') void ac.resume();
}

/** The shared audio context, once a user gesture has created it. */
export function audioContext(): AudioContext | null {
  return ac;
}

/** Pause all audio while the app is hidden (saves battery), resume when it's back. */
export function suspendAudio(): void {
  if (ac && ac.state === 'running') void ac.suspend();
}
export function resumeAudio(): void {
  if (ac && ac.state === 'suspended') void ac.resume();
}

function tone(freq: number, at: number, dur: number, type: OscillatorType = 'square', vol = 0.035): void {
  if (!ac || !enabled) return;
  const t = ac.currentTime + at;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

const seq = (notes: number[], step: number, dur: number, type: OscillatorType = 'square') =>
  notes.forEach((f, i) => tone(f, i * step, dur, type));

export const sfx: Record<SfxName | 'bump' | 'text' | 'pet' | 'open' | 'close' | 'hit' | 'faint' | 'victory', () => void> = {
  hit: () => (seq([180, 120], 0.04, 0.08, 'square'), tone(90, 0.05, 0.12, 'sawtooth', 0.05)),
  victory: () => (seq([523, 659, 784, 1047], 0.1, 0.12), tone(784, 0.45, 0.2), tone(1047, 0.65, 0.6, 'square', 0.04)),
  faint: () => seq([660, 520, 400, 300, 220, 160], 0.08, 0.1, 'triangle'),
  blip: () => tone(1200, 0, 0.04),
  text: () => tone(1500, 0, 0.012, 'square', 0.012),
  bump: () => tone(90, 0, 0.08, 'square', 0.05),
  open: () => seq([660, 880], 0.05, 0.06),
  close: () => seq([880, 660], 0.05, 0.06),
  pet: () => seq([880, 1320], 0.06, 0.08, 'triangle'),
  goal: () => seq([523, 659, 784, 1047], 0.07, 0.12),
  level: () => seq([392, 523, 659, 784, 659, 784, 1047], 0.07, 0.1),
  eat: () => seq([300, 240, 300, 240], 0.09, 0.06, 'triangle'),
  evolve: () => seq([262, 330, 392, 523, 392, 523, 659, 784, 1047], 0.09, 0.14),
};
