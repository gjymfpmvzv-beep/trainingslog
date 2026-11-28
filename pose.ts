/**
 * Körperpunkte-Erkennung mit MediaPipe Pose Landmarker (Apache-2.0), läuft komplett im Browser.
 * Bilder und Videos verlassen das Gerät nicht; nur Programm und Modell werden einmalig geladen.
 */

export interface Pt {
  x: number;
  y: number;
  visibility?: number;
}

const LIB = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task';

export const LM = {
  nose: 0,
  lShoulder: 11,
  rShoulder: 12,
  lElbow: 13,
  rElbow: 14,
  lWrist: 15,
  rWrist: 16,
  lHip: 23,
  rHip: 24,
  lKnee: 25,
  rKnee: 26,
  lAnkle: 27,
  rAnkle: 28,
  lFoot: 31,
  rFoot: 32,
} as const;

/** Linien des Skeletts für die Überlagerung. */
export const BONES: [number, number][] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [27, 31], [24, 26], [26, 28], [28, 32],
];

interface Landmarker {
  detect(img: HTMLImageElement | HTMLCanvasElement): { landmarks: Pt[][] };
  detectForVideo(v: HTMLVideoElement | HTMLCanvasElement, ts: number): { landmarks: Pt[][] };
  setOptions(o: { runningMode: 'IMAGE' | 'VIDEO' }): Promise<void>;
}

let cached: Promise<Landmarker> | null = null;

/** Zeitstempel für detectForVideo müssen über alle Videos hinweg steigen, sonst bricht MediaPipe ab. */
let lastTs = 0;
export const nextTimestamp = (stepMs = 84): number => (lastTs = Math.max(lastTs + stepMs, Math.round(performance.now())));

/** Lädt Programm (~1 MB) und Modell (~9 MB) beim ersten Aufruf; danach aus dem Cache. */
export function loadPose(): Promise<Landmarker> {
  cached ??= (async () => {
    const mod = (await import(/* @vite-ignore */ `${LIB}/vision_bundle.mjs`)) as {
      FilesetResolver: { forVisionTasks(path: string): Promise<unknown> };
      PoseLandmarker: { createFromOptions(f: unknown, o: unknown): Promise<Landmarker> };
    };
    const fileset = await mod.FilesetResolver.forVisionTasks(`${LIB}/wasm`);
    const opts = (delegate: 'GPU' | 'CPU') => ({
      baseOptions: { modelAssetPath: MODEL, delegate },
      runningMode: 'IMAGE',
      numPoses: 1,
    });
    try {
      return await mod.PoseLandmarker.createFromOptions(fileset, opts('GPU'));
    } catch {
      return await mod.PoseLandmarker.createFromOptions(fileset, opts('CPU'));
    }
  })().catch((e: unknown) => {
    cached = null;
    throw e;
  });
  return cached;
}

/* ---------- Geometrie (reine Funktionen, getestet) ---------- */

/** Punkte in Pixel umrechnen, damit Winkel bei Hoch- und Querformat stimmen. */
export const toPx = (p: Pt, w: number, h: number): Pt => ({ x: p.x * w, y: p.y * h, ...(p.visibility !== undefined ? { visibility: p.visibility } : {}) });

export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** Winkel ABC in Grad (Scheitel B). */
export function angle(a: Pt, b: Pt, c: Pt): number {
  const v1 = { x: a.x - b.x, y: a.y - b.y };
  const v2 = { x: c.x - b.x, y: c.y - b.y };
  const cos = (v1.x * v2.x + v1.y * v2.y) / (Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y) || 1);
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}

/** Neigung der Linie A→B gegen die Waagerechte in Grad (positiv = rechter Punkt tiefer im Bild). */
export const tilt = (a: Pt, b: Pt) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

/** Winkel der Linie (unten→oben) gegen die Senkrechte, 0 = aufrecht. */
export function leanFromVertical(lower: Pt, upper: Pt): number {
  return (Math.atan2(Math.abs(upper.x - lower.x), Math.abs(lower.y - upper.y)) * 180) / Math.PI;
}

const vis = (p?: Pt) => p?.visibility ?? 1;

/** Seite (links/rechts) mit besser sichtbaren Punkten – bei Seitenansicht ist eine Seite verdeckt. */
export function betterSide(lm: Pt[]): 'l' | 'r' {
  const l = [LM.lShoulder, LM.lHip, LM.lKnee, LM.lAnkle].reduce((s, i) => s + vis(lm[i]), 0);
  const r = [LM.rShoulder, LM.rHip, LM.rKnee, LM.rAnkle].reduce((s, i) => s + vis(lm[i]), 0);
  return l >= r ? 'l' : 'r';
}

export interface BodyMetrics {
  /** Schulterbreite / Hüftbreite (Gelenkpunkte, nicht Hautkontur). */
  shoulderHip: number;
  /** Schulterschiefstand in Grad. */
  shoulderTilt: number;
  /** Beckenschiefstand in Grad. */
  hipTilt: number;
  /** Mindest-Sichtbarkeit der verwendeten Punkte (0–1). */
  quality: number;
}

/** Proportionen aus einem Foto von vorne (Pixelkoordinaten). */
export function bodyMetrics(lm: Pt[]): BodyMetrics | null {
  const ls = lm[LM.lShoulder], rs = lm[LM.rShoulder], lh = lm[LM.lHip], rh = lm[LM.rHip];
  if (!ls || !rs || !lh || !rh) return null;
  const hip = dist(lh, rh);
  if (hip < 1) return null;
  // Im Bild liegt die linke Körperseite rechts; die Richtung spielt für den Betrag keine Rolle.
  const st = tilt(rs, ls);
  const ht = tilt(rh, lh);
  return {
    shoulderHip: dist(ls, rs) / hip,
    shoulderTilt: Math.abs(st) > 90 ? 180 - Math.abs(st) : Math.abs(st),
    hipTilt: Math.abs(ht) > 90 ? 180 - Math.abs(ht) : Math.abs(ht),
    quality: Math.min(vis(ls), vis(rs), vis(lh), vis(rh)),
  };
}

/* ---------- Formanalyse ---------- */

export type Movement = 'squat' | 'hinge' | 'press';

export const MOVEMENTS: Record<Movement, { label: string; view: string; tip: string }> = {
  squat: { label: 'Kniebeuge / Beinpresse', view: 'Von der Seite, ganzer Körper im Bild, Kamera auf Hüfthöhe', tip: 'Tiefe, Rumpfneigung, Wiederholungen' },
  hinge: { label: 'Kreuzheben / RDL', view: 'Von der Seite, ganzer Körper im Bild', tip: 'Hüftstreckung oben, Kniewinkel, Rumpfwinkel' },
  press: { label: 'Drücken (Bank, Schulter)', view: 'Von vorne oder hinten, beide Arme im Bild', tip: 'Bewegungsumfang und Seitengleichheit' },
};

export interface Frame {
  t: number;
  /** Pixelkoordinaten oder null, wenn keine Person erkannt. */
  lm: Pt[] | null;
}

export interface Rep {
  start: number;
  bottom: number;
  end: number;
  /** Kleinster Hauptwinkel der Wiederholung (Knie, Hüfte oder Ellbogen). */
  minAngle: number;
  /** Größter Hauptwinkel am Ende (Streckung). */
  topAngle: number;
  /** Bewegungsspezifische Werte. */
  depthReached?: boolean;
  lean?: number;
  kneeAtBottom?: number;
  asymmetry?: number;
}

/** Hauptwinkel pro Frame für die gewählte Bewegung. */
export function mainAngle(lm: Pt[], m: Movement): number | null {
  if (m === 'press') {
    const l = [lm[LM.lShoulder], lm[LM.lElbow], lm[LM.lWrist]];
    const r = [lm[LM.rShoulder], lm[LM.rElbow], lm[LM.rWrist]];
    const angles = [l, r].filter((s): s is Pt[] => s.every(Boolean)).map(([a, b, c]) => angle(a!, b!, c!));
    return angles.length ? angles.reduce((a, b) => a + b, 0) / angles.length : null;
  }
  const s = betterSide(lm);
  const sh = lm[s === 'l' ? LM.lShoulder : LM.rShoulder];
  const hip = lm[s === 'l' ? LM.lHip : LM.rHip];
  const knee = lm[s === 'l' ? LM.lKnee : LM.rKnee];
  const ankle = lm[s === 'l' ? LM.lAnkle : LM.rAnkle];
  if (!sh || !hip || !knee || !ankle) return null;
  return m === 'squat' ? angle(hip, knee, ankle) : angle(sh, hip, knee);
}

/** Werte geglättet (gleitender Mittelwert über 3), Lücken bleiben null. */
function smooth(values: (number | null)[]): (number | null)[] {
  return values.map((v, i) => {
    if (v === null) return null;
    const win = [values[i - 1], v, values[i + 1]].filter((x): x is number => typeof x === 'number');
    return win.reduce((a, b) => a + b, 0) / win.length;
  });
}

/**
 * Wiederholungen erkennen: Winkel fällt deutlich unter die Streckung und kommt wieder hoch.
 * Schwellen relativ zum Bewegungsumfang im Video, damit Teilbewegungen nicht zählen.
 */
export function detectReps(frames: Frame[], m: Movement): Rep[] {
  const raw = frames.map((f) => (f.lm ? mainAngle(f.lm, m) : null));
  const a = smooth(raw);
  const valid = a.filter((x): x is number => x !== null);
  if (valid.length < 5) return [];
  const hi = Math.max(...valid);
  const lo = Math.min(...valid);
  if (hi - lo < 25) return [];
  const down = hi - (hi - lo) * 0.35;
  const up = hi - (hi - lo) * 0.2;

  const reps: Rep[] = [];
  let state: 'top' | 'down' = 'top';
  let start = 0;
  let minI = 0;
  for (let i = 0; i < a.length; i++) {
    const v = a[i];
    if (v === null || v === undefined) continue;
    if (state === 'top' && v < down) {
      state = 'down';
      // Start = letzter Frame davor oberhalb der Aufwärts-Schwelle
      start = i;
      for (let j = i; j >= 0; j--) {
        const w = a[j];
        if (w !== null && w !== undefined && w >= up) {
          start = j;
          break;
        }
      }
      minI = i;
    } else if (state === 'down') {
      if (v < (a[minI] ?? Infinity)) minI = i;
      if (v >= up) {
        reps.push(describeRep(frames, a, m, start, minI, i));
        state = 'top';
      }
    }
  }
  return reps;
}

function describeRep(frames: Frame[], a: (number | null)[], m: Movement, start: number, bottom: number, end: number): Rep {
  const lm = frames[bottom]?.lm ?? [];
  const rep: Rep = {
    start: frames[start]?.t ?? 0,
    bottom: frames[bottom]?.t ?? 0,
    end: frames[end]?.t ?? 0,
    minAngle: a[bottom] ?? 0,
    topAngle: Math.max(...a.slice(bottom, end + 1).filter((x): x is number => x !== null)),
  };
  if (m === 'press') {
    const l = lm[LM.lWrist], r = lm[LM.rWrist], ls = lm[LM.lShoulder], rs = lm[LM.rShoulder];
    if (l && r && ls && rs) rep.asymmetry = (Math.abs(l.y - r.y) / (dist(ls, rs) || 1)) * 100;
    return rep;
  }
  const s = betterSide(lm);
  const sh = lm[s === 'l' ? LM.lShoulder : LM.rShoulder];
  const hip = lm[s === 'l' ? LM.lHip : LM.rHip];
  const knee = lm[s === 'l' ? LM.lKnee : LM.rKnee];
  const ankle = lm[s === 'l' ? LM.lAnkle : LM.rAnkle];
  if (sh && hip) rep.lean = leanFromVertical(hip, sh);
  if (m === 'squat' && hip && knee) rep.depthReached = hip.y >= knee.y - 2;
  if (m === 'hinge' && hip && knee && ankle) rep.kneeAtBottom = angle(hip, knee, ankle);
  return rep;
}

/** Verständliche Hinweise zu einer Wiederholung. Bewusst vorsichtig formuliert. */
export function repNotes(r: Rep, m: Movement): string[] {
  const n: string[] = [];
  if (m === 'squat') {
    n.push(r.depthReached ? 'Tiefe: Hüfte mindestens auf Kniehöhe ✓' : `Tiefe: Kniewinkel ${Math.round(r.minAngle)}° – Hüfte blieb über Kniehöhe`);
    if (r.lean !== undefined) n.push(r.lean > 55 ? `Rumpf stark nach vorne (${Math.round(r.lean)}°) – Brust etwas aufrechter, Gewicht mittig auf dem Fuß` : `Rumpfneigung ${Math.round(r.lean)}°`);
  } else if (m === 'hinge') {
    n.push(r.topAngle >= 165 ? 'Oben ganz gestreckt ✓' : `Oben nicht ganz gestreckt (Hüftwinkel ${Math.round(r.topAngle)}°) – Gesäß am Ende anspannen`);
    if (r.kneeAtBottom !== undefined) n.push(`Kniewinkel unten ${Math.round(r.kneeAtBottom)}° (RDL: leicht gebeugt, ca. 150–170°)`);
  } else {
    n.push(`Bewegungsumfang Ellbogen ${Math.round(r.minAngle)}°–${Math.round(r.topAngle)}°`);
    if (r.asymmetry !== undefined) n.push(r.asymmetry > 12 ? `Hände ungleich hoch (${Math.round(r.asymmetry)} %) – auf gleichmäßiges Drücken achten` : 'Beide Seiten gleichmäßig ✓');
  }
  return n;
}
