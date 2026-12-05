// Background music: one chiptune loop per world plus battle music, generated with Web Audio (no audio files).
// Notes are scheduled a little ahead of time so timers firing late never cause stutter.
// Switching songs fades the old one out and the new one in.

import { audioContext } from './sfx';

export type SongId = 'garden' | 'desert' | 'frost' | 'forest' | 'battle';

type Song = {
  bpm: number;
  /** One entry per eighth note (MIDI note, 0 = rest). */
  melody: number[];
  /** Root note of each bar (8 eighths). */
  roots: number[];
  /** Eighth within the bar -> interval above the root. */
  bass: Record<number, number>;
  lead: OscillatorType;
  leadVol: number;
  /** How long a melody note rings, in steps. */
  leadLen: number;
  bassType: OscillatorType;
  bassVol: number;
  /** Eighth within the bar -> drum hit. */
  drums?: Record<number, 'kick' | 'snare' | 'tek'>;
  volume: number;
};

const SONGS: Record<SongId, Song> = {
  // Calm C major pentatonic: C, Am, F, G.
  garden: {
    bpm: 76,
    melody: [
      76, 0, 79, 0, 81, 0, 79, 0,
      76, 0, 74, 0, 72, 0, 0, 0,
      69, 0, 72, 0, 74, 0, 72, 0,
      74, 0, 0, 0, 67, 0, 0, 0,
      76, 0, 79, 0, 84, 0, 81, 0,
      79, 0, 76, 0, 81, 0, 0, 0,
      81, 0, 79, 0, 76, 0, 74, 0,
      74, 0, 76, 0, 72, 0, 0, 0,
    ],
    roots: [48, 45, 41, 43, 48, 45, 41, 43],
    bass: { 0: 0, 3: 7, 4: 12, 6: 7 },
    lead: 'triangle',
    leadVol: 0.5,
    leadLen: 1.9,
    bassType: 'square',
    bassVol: 0.12,
    volume: 0.06,
  },
  // Desert: A with a flat second and raised third (a Middle Eastern colour), a drone and a hand-drum pulse.
  desert: {
    bpm: 92,
    melody: [
      76, 0, 77, 76, 73, 0, 74, 0,
      76, 0, 0, 0, 69, 0, 0, 0,
      81, 0, 79, 77, 76, 0, 77, 79,
      76, 0, 0, 0, 0, 0, 0, 0,
      74, 0, 76, 77, 76, 74, 73, 0,
      70, 0, 73, 0, 69, 0, 0, 0,
      76, 77, 79, 0, 81, 0, 79, 77,
      76, 0, 73, 70, 69, 0, 0, 0,
    ],
    roots: [45, 45, 45, 45, 43, 46, 43, 45],
    bass: { 0: 0, 4: 7 },
    lead: 'sawtooth',
    leadVol: 0.18,
    leadLen: 1.5,
    bassType: 'triangle',
    bassVol: 0.45,
    drums: { 0: 'kick', 3: 'tek', 5: 'tek', 6: 'kick' },
    volume: 0.06,
  },
  // Frost cave: a slow E minor music box with ringing bells over soft bass.
  frost: {
    bpm: 72,
    melody: [
      83, 0, 79, 0, 76, 0, 79, 0,
      84, 0, 79, 0, 76, 0, 72, 0,
      79, 0, 83, 0, 86, 0, 83, 0,
      81, 0, 78, 0, 74, 0, 0, 0,
      83, 0, 79, 0, 76, 0, 79, 83,
      84, 0, 0, 0, 79, 0, 76, 0,
      81, 0, 84, 0, 88, 0, 84, 81,
      83, 0, 0, 0, 78, 0, 0, 0,
    ],
    roots: [52, 48, 43, 50, 52, 48, 45, 47],
    bass: { 0: 0, 4: 7 },
    lead: 'sine',
    leadVol: 0.55,
    leadLen: 3.2,
    bassType: 'triangle',
    bassVol: 0.35,
    drums: { 4: 'tek' },
    volume: 0.06,
  },
  // Cloud forest: a light, bouncy G mixolydian tune with birdsong-like high notes and soft hats.
  forest: {
    bpm: 104,
    melody: [
      79, 0, 81, 83, 86, 0, 83, 0,
      84, 0, 83, 81, 79, 0, 0, 0,
      77, 0, 79, 81, 84, 0, 81, 0,
      79, 0, 77, 74, 76, 0, 0, 0,
      79, 0, 83, 86, 91, 0, 88, 86,
      84, 0, 81, 0, 77, 0, 79, 0,
      81, 83, 84, 0, 86, 0, 84, 81,
      79, 0, 0, 0, 0, 0, 0, 0,
    ],
    roots: [43, 41, 41, 43, 43, 48, 41, 43],
    bass: { 0: 0, 2: 7, 4: 12, 6: 7 },
    lead: 'square',
    leadVol: 0.16,
    leadLen: 1.3,
    bassType: 'triangle',
    bassVol: 0.4,
    drums: { 1: 'tek', 3: 'tek', 5: 'tek', 7: 'tek' },
    volume: 0.06,
  },
  // Battle: driving A minor, octave bass on every eighth, kick and snare.
  battle: {
    bpm: 144,
    melody: [
      69, 0, 72, 76, 81, 0, 79, 76,
      77, 0, 76, 72, 74, 0, 72, 0,
      74, 0, 76, 79, 83, 0, 81, 79,
      76, 0, 0, 0, 80, 0, 76, 0,
      81, 0, 84, 81, 76, 0, 72, 76,
      77, 0, 81, 77, 72, 0, 69, 72,
      74, 0, 79, 74, 71, 0, 74, 79,
      76, 0, 80, 83, 81, 0, 0, 0,
    ],
    roots: [45, 41, 43, 40, 45, 41, 43, 40],
    bass: { 0: 0, 1: 12, 2: 0, 3: 12, 4: 0, 5: 12, 6: 0, 7: 12 },
    lead: 'square',
    leadVol: 0.22,
    leadLen: 0.9,
    bassType: 'triangle',
    bassVol: 0.4,
    drums: { 0: 'kick', 2: 'snare', 4: 'kick', 5: 'kick', 6: 'snare' },
    volume: 0.07,
  },
};

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

let gain: GainNode | null = null;
let timer: number | null = null;
let nextTime = 0;
let step = 0;
let wanted = false;
let current: SongId = 'garden';
let noise: AudioBuffer | null = null;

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

function drum(ac: AudioContext, out: AudioNode, kind: 'kick' | 'snare' | 'tek', at: number) {
  if (kind === 'kick') {
    // A sine that drops in pitch: a soft thump.
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.frequency.setValueAtTime(150, at);
    osc.frequency.exponentialRampToValueAtTime(45, at + 0.12);
    g.gain.setValueAtTime(0.9, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
    osc.connect(g).connect(out);
    osc.start(at);
    osc.stop(at + 0.2);
    return;
  }
  if (!noise) {
    noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.3), ac.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = ac.createBufferSource();
  src.buffer = noise;
  const filter = ac.createBiquadFilter();
  filter.type = kind === 'snare' ? 'bandpass' : 'highpass';
  filter.frequency.value = kind === 'snare' ? 1800 : 4000;
  const g = ac.createGain();
  const len = kind === 'snare' ? 0.14 : 0.05;
  g.gain.setValueAtTime(kind === 'snare' ? 0.5 : 0.35, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  src.connect(filter).connect(g).connect(out);
  src.start(at);
  src.stop(at + len + 0.02);
}

function schedule() {
  const ac = audioContext();
  if (!ac || !gain) return;
  const song = SONGS[current];
  const stepLen = 60 / song.bpm / 2;
  while (nextTime < ac.currentTime + 0.3) {
    const m = song.melody[step];
    if (m) note(ac, gain, m, nextTime, stepLen * song.leadLen, song.lead, song.leadVol);
    const bass = song.bass[step % 8];
    if (bass !== undefined) note(ac, gain, song.roots[Math.floor(step / 8)] + bass, nextTime, stepLen * 0.9, song.bassType, song.bassVol);
    const hit = song.drums?.[step % 8];
    if (hit) drum(ac, gain, hit, nextTime);
    nextTime += stepLen;
    step = (step + 1) % song.melody.length;
  }
}

function fadeTo(volume: number, seconds: number) {
  const ac = audioContext();
  if (!ac || !gain) return;
  gain.gain.cancelScheduledValues(ac.currentTime);
  gain.gain.setValueAtTime(gain.gain.value, ac.currentTime);
  gain.gain.linearRampToValueAtTime(volume, ac.currentTime + seconds);
}

/** Start the loop if it was asked for and audio is unlocked. Safe to call often. */
export function playMusic(fadeIn = 2): void {
  wanted = true;
  const ac = audioContext();
  if (!ac || timer !== null) return;
  if (!gain) {
    gain = ac.createGain();
    gain.gain.value = 0;
    gain.connect(ac.destination);
  }
  fadeTo(SONGS[current].volume, fadeIn);
  nextTime = ac.currentTime + 0.1;
  timer = window.setInterval(schedule, 100);
  schedule();
}

export function stopMusic(): void {
  wanted = false;
  if (timer !== null) window.clearInterval(timer);
  timer = null;
  fadeTo(0, 0.4);
}

/** Switch song with a short fade. Remembered even while music is off or audio is still locked. */
export function setSong(id: SongId): void {
  if (id === current) return;
  current = id;
  const ac = audioContext();
  if (!ac || timer === null || !gain) {
    step = 0;
    return;
  }
  // Fade out, then restart the new song from its first bar.
  fadeTo(0, 0.35);
  window.clearInterval(timer);
  timer = null;
  window.setTimeout(() => {
    if (!wanted || timer !== null || current !== id) return;
    step = 0;
    playMusic(0.6);
  }, 380);
}

export function currentSong(): SongId {
  return current;
}

export function musicWanted(): boolean {
  return wanted;
}
