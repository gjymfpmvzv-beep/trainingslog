/**
 * Übungsbibliothek aus free-exercise-db (Public Domain, über 800 Übungen mit Bildern).
 * https://github.com/yuhonas/free-exercise-db
 * Die Daten werden beim ersten Öffnen geladen und vom Service Worker zwischengespeichert,
 * danach funktionieren sie auch offline. Namen und Anleitungen sind englisch.
 */
const BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main';

export interface LibraryExercise {
  id: string;
  name: string;
  level?: string;
  equipment?: string | null;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  instructions: string[];
  category?: string;
  images: string[];
}

let cache: Promise<LibraryExercise[]> | null = null;

export function loadLibrary(): Promise<LibraryExercise[]> {
  cache ??= fetch(`${BASE}/dist/exercises.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<unknown>;
    })
    .then((data) => (Array.isArray(data) ? data.filter(isExercise) : []))
    .catch((err: unknown) => {
      cache = null; // beim nächsten Versuch erneut laden
      throw err;
    });
  return cache;
}

function isExercise(x: unknown): x is LibraryExercise {
  const e = x as LibraryExercise;
  return (
    typeof e === 'object' &&
    e !== null &&
    typeof e.id === 'string' &&
    typeof e.name === 'string' &&
    Array.isArray(e.images) &&
    Array.isArray(e.primaryMuscles) &&
    Array.isArray(e.instructions)
  );
}

export const imageUrl = (path: string) => `${BASE}/exercises/${path}`;

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9äöüß]+/g, ' ').trim();

/** Alle Wörter der Suche müssen im Namen vorkommen; kürzere Namen zuerst. */
export function searchLibrary(all: LibraryExercise[], query: string, limit = 20): LibraryExercise[] {
  const words = norm(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  const singular = (w: string) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);
  return all
    .filter((e) => {
      const name = norm(e.name);
      return words.every((w) => name.includes(singular(w)));
    })
    .sort((a, b) => a.name.length - b.name.length)
    .slice(0, limit);
}

const MUSCLES_DE: Record<string, string> = {
  abdominals: 'Bauch',
  abductors: 'Abduktoren',
  adductors: 'Adduktoren',
  biceps: 'Bizeps',
  calves: 'Waden',
  chest: 'Brust',
  forearms: 'Unterarme',
  glutes: 'Gesäß',
  hamstrings: 'Beinbeuger',
  lats: 'Latissimus',
  'lower back': 'Unterer Rücken',
  'middle back': 'Mittlerer Rücken',
  neck: 'Nacken',
  quadriceps: 'Oberschenkel vorne',
  shoulders: 'Schultern',
  traps: 'Trapez',
  triceps: 'Trizeps',
};

export const muscleDe = (m: string) => MUSCLES_DE[m] ?? m;
