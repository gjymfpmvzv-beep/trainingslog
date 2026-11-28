import { useSyncExternalStore } from 'react';

/**
 * Pausen-Timer. Gespeichert wird nur der Endzeitpunkt, damit der Timer
 * auch weiterläuft, wenn die App im Hintergrund war oder neu geladen wurde.
 */
interface TimerState {
  endAt: number | null;
  total: number;
  label: string;
}

const KEY = 'trainingslog.restTimer';
let state: TimerState = load();
const listeners = new Set<() => void>();
let tick: number | undefined;
let audio: AudioContext | null = null;
let soundOn = true;

function load(): TimerState {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as TimerState | null;
    if (s && typeof s.endAt === 'number' && s.endAt > Date.now()) return s;
  } catch {
    /* kein gespeicherter Timer */
  }
  return { endAt: null, total: 0, label: '' };
}

function set(next: TimerState) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* Speicher nicht verfügbar */
  }
  listeners.forEach((l) => l());
  schedule();
}

function schedule() {
  window.clearInterval(tick);
  if (state.endAt === null) return;
  tick = window.setInterval(() => {
    if (state.endAt !== null && Date.now() >= state.endAt) {
      signal();
      set({ endAt: null, total: 0, label: '' });
    } else {
      // Neues Objekt, damit React die verbleibende Zeit neu zeichnet.
      state = { ...state };
      listeners.forEach((l) => l());
    }
  }, 250);
}

/** Ton + Vibration (Vibration gibt es auf dem iPhone im Browser nicht). */
function signal() {
  try {
    navigator.vibrate?.([200, 100, 200]);
  } catch {
    /* nicht unterstützt */
  }
  try {
    if (!audio || !soundOn) return;
    const now = audio.currentTime;
    [0, 0.25, 0.5].forEach((offset) => {
      const osc = audio!.createOscillator();
      const gain = audio!.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.25, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.2);
      osc.connect(gain).connect(audio!.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.2);
    });
  } catch {
    /* Ton nicht möglich */
  }
}

/** Muss aus einem Tipp heraus aufgerufen werden, damit iOS später Ton erlaubt. */
function unlockAudio() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!audio && Ctx) audio = new Ctx();
    void audio?.resume();
  } catch {
    /* kein Ton */
  }
}

export const restTimer = {
  start(seconds: number, label: string) {
    unlockAudio();
    if (seconds <= 0) return;
    set({ endAt: Date.now() + seconds * 1000, total: seconds, label });
  },
  add(seconds: number) {
    if (state.endAt === null) return;
    const endAt = Math.max(Date.now() + 1000, state.endAt + seconds * 1000);
    set({ ...state, endAt, total: Math.max(state.total + seconds, 1) });
  },
  stop() {
    set({ endAt: null, total: 0, label: '' });
  },
  /** Ton ein/aus (aus den Einstellungen). */
  setSound(on: boolean) {
    soundOn = on;
  },
  /** Ton sofort abspielen (zum Testen, aus einem Tipp heraus). */
  test() {
    unlockAudio();
    const was = soundOn;
    soundOn = true;
    window.setTimeout(() => {
      signal();
      soundOn = was;
    }, 50);
  },
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const snapshot = () => state;

/** Restsekunden und Gesamtdauer für die Anzeige. */
export function useRestTimer() {
  const s = useSyncExternalStore(subscribe, snapshot);
  const remaining = s.endAt === null ? 0 : Math.max(0, (s.endAt - Date.now()) / 1000);
  return { running: s.endAt !== null, remaining, total: s.total, label: s.label };
}

if (typeof window !== 'undefined') schedule();
