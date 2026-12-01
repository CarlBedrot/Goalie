// Calm background music: a short chiptune loop generated with Web Audio (no audio files).
// Notes are scheduled a little ahead of time so timers firing late never cause stutter.

import { audioContext } from './sfx';

const BPM = 76;
const STEP = 60 / BPM / 2; // eighth notes
const BAR = 8;

// Melody in C major pentatonic, one entry per eighth note (MIDI note, 0 = rest). 8 bars.
const MELODY = [
  76, 0, 79, 0, 81, 0, 79, 0,
  76, 0, 74, 0, 72, 0, 0, 0,
  69, 0, 72, 0, 74, 0, 72, 0,
  74, 0, 0, 0, 67, 0, 0, 0,
  76, 0, 79, 0, 84, 0, 81, 0,
  79, 0, 76, 0, 81, 0, 0, 0,
  81, 0, 79, 0, 76, 0, 74, 0,
  74, 0, 76, 0, 72, 0, 0, 0,
];
// Root note of each bar: C, Am, F, G, twice.
const ROOTS = [48, 45, 41, 43, 48, 45, 41, 43];
// Soft broken chord under the melody: root, fifth, octave, fifth.
const BASS_PATTERN: Record<number, number> = { 0: 0, 3: 7, 4: 12, 6: 7 };

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

let gain: GainNode | null = null;
let timer: number | null = null;
let nextTime = 0;
let step = 0;
let wanted = false;

function note(ac: AudioContext, out: AudioNode, midi: number, at: number, dur: number, type: OscillatorType, vol: number) {
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq(midi), at);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.02); // soft attack, no clicks
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(g).connect(out);
  osc.start(at);
  osc.stop(at + dur + 0.05);
}

function schedule() {
  const ac = audioContext();
  if (!ac || !gain) return;
  while (nextTime < ac.currentTime + 0.3) {
    const m = MELODY[step];
    if (m) note(ac, gain, m, nextTime, STEP * 1.9, 'triangle', 0.5);
    const bass = BASS_PATTERN[step % BAR];
    if (bass !== undefined) note(ac, gain, ROOTS[Math.floor(step / BAR)] + bass, nextTime, STEP * 1.6, 'square', 0.12);
    nextTime += STEP;
    step = (step + 1) % MELODY.length;
  }
}

/** Start the loop if it was asked for and audio is unlocked. Safe to call often. */
export function playMusic(): void {
  wanted = true;
  const ac = audioContext();
  if (!ac || timer !== null) return;
  if (!gain) {
    gain = ac.createGain();
    gain.connect(ac.destination);
  }
  gain.gain.cancelScheduledValues(ac.currentTime);
  gain.gain.setValueAtTime(0, ac.currentTime);
  gain.gain.linearRampToValueAtTime(0.06, ac.currentTime + 2); // fade in
  nextTime = ac.currentTime + 0.1;
  timer = window.setInterval(schedule, 100);
  schedule();
}

export function stopMusic(): void {
  wanted = false;
  const ac = audioContext();
  if (timer !== null) window.clearInterval(timer);
  timer = null;
  if (ac && gain) {
    gain.gain.cancelScheduledValues(ac.currentTime);
    gain.gain.setValueAtTime(gain.gain.value, ac.currentTime);
    gain.gain.linearRampToValueAtTime(0, ac.currentTime + 0.4);
  }
}

export function musicWanted(): boolean {
  return wanted;
}
