/**
 * Sounds from GDD §8.3, synthesised with Web Audio (no audio files to ship):
 * xúc xắc trong bát, còi CSGT, chuông xe đạp, "ting ting", trống hội, pháo hoa.
 */
import { type GameEvent } from '@hanoi-monopoly/engine';
import { D } from '../lib/gameData';

export type SoundName = 'dice' | 'whistle' | 'bell' | 'ting' | 'drum' | 'flip' | 'fireworks' | 'turn' | 'ask' | 'trade' | 'chat' | 'fanfare' | 'coins' | 'boom' | 'pay' | 'stamp' | 'whoosh' | 'splash' | 'magic' | 'engine' | 'cheer';

const MUTE_KEY = 'hanoi-monopoly:muted';
let ctx: AudioContext | null = null;
let muted = readMuted();
const listeners = new Set<() => void>();

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(m: boolean): void {
  muted = m;
  try {
    localStorage.setItem(MUTE_KEY, m ? '1' : '0');
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

export function onMuteChange(l: () => void): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/**
 * Which sounds a batch of events deserves (pure — tested). `won`: whether the game's end is a
 * win for this player (fireworks only for the winners and the onlookers).
 */
export function soundsFor(events: GameEvent[], me: string | null, won?: (e: GameEvent) => boolean): SoundName[] {
  const out: SoundName[] = [];
  const add = (n: SoundName) => !out.includes(n) && out.push(n);
  for (const e of events) {
    switch (e.type) {
      case 'sicbo':
      case 'sicboRolled':
        add('dice');
        break;
      case 'diceRolled':
        if (['normal', 'jail', 'reroll', 'overtime', 'thirdDie'].includes(e.purpose as string)) add('dice');
        break;
      // 'jailed' → the whistle plays with the arrest banner, when the piece is caught.
      case 'salary':
        add('bell');
        break;
      // Rent, taxes and fees of my own: coins on the table (a big rent has a sound of its own).
      case 'payment':
        if (me && (e.from === me || (e.to as { id?: string } | undefined)?.id === me)) add('pay');
        break;
      case 'fundCollected':
        add('coins');
        break;
      case 'tradeAccepted':
      case 'mortgaged':
      case 'auctionStarted':
      case 'idleTaxed':
        add('stamp');
        break;
      case 'leftJail':
        add('whoosh');
        break;
      case 'purchased':
      case 'mortgageBought':
      case 'forceBought':
        add('ting');
        break;
      case 'skillUsed':
        if (e.skill === 'buyout') add('ting'); // Mua đứt: a purchase; the banner has a sound for the others
        break;
      case 'marketBought':
        add('ting');
        break;
      case 'marketOpened':
        add('bell');
        break;
      case 'vehicleUpgraded':
        add('drum');
        break;
      case 'auctionEnded':
        if (e.winner) add('ting');
        break;
      case 'cardDrawn':
        add(D.cards[e.cardId as string]?.deck === 'event' ? 'drum' : 'flip');
        break;
      case 'landRush':
        add('drum');
        break;
      case 'gameOver':
        if (!me || (won ? won(e) : e.winner === me)) add('fireworks');
        break;
      case 'turnStarted':
        if (e.player === me) add('turn');
        break;
    }
  }
  return out;
}

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Browsers only allow audio after a user gesture: unlock on the first click. */
export function unlockAudioOnGesture(): void {
  if (typeof window === 'undefined') return;
  const unlock = () => {
    audio();
    window.removeEventListener('pointerdown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
}

/** One second of noise, made once: a throw of the dice used to make seven of its own while the board was moving. */
let hiss: AudioBuffer | null = null;
function noiseBuffer(a: AudioContext): AudioBuffer {
  if (hiss?.sampleRate === a.sampleRate) return hiss;
  const buf = (hiss = a.createBuffer(1, a.sampleRate, a.sampleRate));
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function envelope(a: AudioContext, t0: number, attack: number, decay: number, peak: number): GainNode {
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
  g.connect(a.destination);
  return g;
}

function tone(a: AudioContext, t0: number, freq: number, type: OscillatorType, attack: number, decay: number, peak: number) {
  const o = a.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  o.connect(envelope(a, t0, attack, decay, peak));
  o.start(t0);
  o.stop(t0 + attack + decay + 0.05);
  return o;
}

function noise(a: AudioContext, t0: number, dur: number, peak: number, filter: BiquadFilterType, freq: number, q = 1) {
  const src = a.createBufferSource();
  src.buffer = noiseBuffer(a);
  src.loop = true;
  const f = a.createBiquadFilter();
  f.type = filter;
  f.frequency.value = freq;
  f.Q.value = q;
  src.connect(f).connect(envelope(a, t0, 0.003, dur, peak));
  src.start(t0, Math.random());
  src.stop(t0 + dur + 0.05);
}

const SYNTHS: Record<SoundName, (a: AudioContext, t: number) => void> = {
  // Dice rattling in a ceramic bowl.
  dice: (a, t) => {
    for (let i = 0; i < 7; i++) {
      const at = t + i * 0.045 + Math.random() * 0.03;
      noise(a, at, 0.04, 0.35, 'bandpass', 2200 + Math.random() * 1800, 6);
      tone(a, at, 1800 + Math.random() * 900, 'triangle', 0.002, 0.08, 0.06);
    }
  },
  // Police whistle: two trilled blasts.
  whistle: (a, t) => {
    for (const start of [0, 0.42]) {
      const o = a.createOscillator();
      o.frequency.setValueAtTime(2900, t + start);
      const lfo = a.createOscillator();
      lfo.frequency.value = 28;
      const depth = a.createGain();
      depth.gain.value = 140;
      lfo.connect(depth).connect(o.frequency);
      o.connect(envelope(a, t + start, 0.02, start ? 0.55 : 0.3, 0.18));
      o.start(t + start);
      lfo.start(t + start);
      o.stop(t + start + 0.7);
      lfo.stop(t + start + 0.7);
    }
  },
  // Bicycle bell: ring-ring.
  bell: (a, t) => {
    for (const start of [0, 0.16]) {
      for (const [f, p] of [
        [2093, 0.16],
        [3140, 0.08],
        [4186, 0.04],
      ] as const) {
        tone(a, t + start, f, 'sine', 0.003, 0.9, p);
      }
    }
  },
  // Bank transfer "ting ting".
  ting: (a, t) => {
    tone(a, t, 1318.5, 'triangle', 0.004, 0.45, 0.22);
    tone(a, t + 0.14, 1760, 'triangle', 0.004, 0.6, 0.22);
  },
  // Festival drum: three deep hits.
  drum: (a, t) => {
    [0, 0.22, 0.44].forEach((d, i) => {
      const o = a.createOscillator();
      o.frequency.setValueAtTime(150, t + d);
      o.frequency.exponentialRampToValueAtTime(48, t + d + 0.3);
      o.connect(envelope(a, t + d, 0.005, 0.45, i === 2 ? 0.7 : 0.5));
      o.start(t + d);
      o.stop(t + d + 0.5);
      noise(a, t + d, 0.06, 0.12, 'lowpass', 900);
    });
  },
  // Paper card flip.
  flip: (a, t) => noise(a, t, 0.09, 0.18, 'highpass', 2500),
  // Fireworks: rising whistle, then crackles.
  fireworks: (a, t) => {
    const o = a.createOscillator();
    o.frequency.setValueAtTime(600, t);
    o.frequency.exponentialRampToValueAtTime(2400, t + 0.6);
    o.connect(envelope(a, t, 0.05, 0.6, 0.05));
    o.start(t);
    o.stop(t + 0.7);
    noise(a, t + 0.65, 0.5, 0.5, 'lowpass', 1200);
    for (let i = 0; i < 14; i++) noise(a, t + 0.8 + Math.random() * 0.9, 0.03, 0.25, 'highpass', 3000);
  },
  // Wooden blocks, "cốc cốc": it's your turn.
  turn: (a, t) => {
    tone(a, t, 820, 'sine', 0.002, 0.14, 0.32);
    tone(a, t + 0.16, 1090, 'sine', 0.002, 0.2, 0.32);
  },
  // One block: the table waits for your answer in somebody else's turn.
  ask: (a, t) => tone(a, t, 960, 'sine', 0.002, 0.18, 0.3),
  // Three rising notes: somebody offers a trade.
  trade: (a, t) => [587, 740, 880].forEach((f, i) => tone(a, t + i * 0.11, f, 'triangle', 0.004, 0.22, 0.2)),
  // Đủ bộ: a short festive tune, about two seconds.
  fanfare: (a, t) => {
    const notes: [number, number, number][] = [
      [523.3, 0, 0.18],
      [659.3, 0.18, 0.18],
      [784, 0.36, 0.18],
      [1046.5, 0.54, 0.5],
      [784, 1.0, 0.16],
      [1046.5, 1.16, 0.7],
    ];
    for (const [f, d, len] of notes) {
      tone(a, t + d, f, 'triangle', 0.01, len, 0.2);
      tone(a, t + d, f * 2, 'sine', 0.01, len * 0.7, 0.05);
    }
    for (const d of [0, 0.54, 1.16]) noise(a, t + d, 0.08, 0.1, 'lowpass', 700);
  },
  // Big rent: a cascade of coins.
  coins: (a, t) => {
    for (let i = 0; i < 9; i++) tone(a, t + i * 0.06, 1500 + (i % 3) * 420, 'triangle', 0.002, 0.25, 0.12);
  },
  // Knocked out: a deep thud and a falling tone.
  boom: (a, t) => {
    const o = a.createOscillator();
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.9);
    o.connect(envelope(a, t, 0.005, 0.9, 0.6));
    o.start(t);
    o.stop(t + 1);
    noise(a, t, 0.25, 0.35, 'lowpass', 500);
  },
  // A few coins put down.
  pay: (a, t) => [2100, 2600, 2300].forEach((f, i) => tone(a, t + i * 0.07, f, 'triangle', 0.002, 0.14, 0.09)),
  // A seal on paper: thump.
  stamp: (a, t) => {
    tone(a, t, 130, 'sine', 0.003, 0.16, 0.5);
    noise(a, t, 0.05, 0.22, 'lowpass', 1400);
  },
  whoosh: (a, t) => {
    noise(a, t, 0.16, 0.14, 'bandpass', 900, 0.8);
    noise(a, t + 0.1, 0.22, 0.16, 'bandpass', 1900, 0.8);
  },
  // Water: low rush, then drops.
  splash: (a, t) => {
    noise(a, t, 0.55, 0.3, 'lowpass', 700);
    noise(a, t + 0.12, 0.4, 0.12, 'highpass', 2600);
    [700, 940, 820].forEach((f, i) => tone(a, t + 0.35 + i * 0.09, f, 'sine', 0.004, 0.08, 0.08));
  },
  // A run of glassy notes.
  magic: (a, t) => [659, 880, 1109, 1319, 1760].forEach((f, i) => tone(a, t + i * 0.075, f, 'sine', 0.006, 0.5, 0.1)),
  // Motorbikes revving past.
  engine: (a, t) => {
    for (const [start, low, high] of [[0, 70, 190], [0.28, 80, 240]] as const) {
      const o = a.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(low, t + start);
      o.frequency.exponentialRampToValueAtTime(high, t + start + 0.3);
      o.frequency.exponentialRampToValueAtTime(low, t + start + 0.55);
      o.connect(envelope(a, t + start, 0.04, 0.5, 0.09));
      o.start(t + start);
      o.stop(t + start + 0.6);
    }
  },
  // Clapping hands.
  cheer: (a, t) => {
    for (let i = 0; i < 12; i++) noise(a, t + i * 0.05 + Math.random() * 0.03, 0.03, 0.16, 'bandpass', 1300 + Math.random() * 900, 2);
  },
  // A soft pop: a message.
  chat: (a, t) => tone(a, t, 620, 'sine', 0.004, 0.09, 0.14),
};

export function play(name: SoundName): void {
  if (muted) return;
  const a = audio();
  if (!a || a.state !== 'running') return;
  SYNTHS[name](a, a.currentTime + 0.01);
}

export const SOUND_NAMES = Object.keys(SYNTHS) as SoundName[];
