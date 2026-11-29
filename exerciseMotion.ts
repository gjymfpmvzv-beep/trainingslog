/**
 * Bewegungsschleifen aus freien Videos (Pexels-Lizenz: kommerziell frei, Bearbeitung erlaubt).
 * Freigestellt auf GitHub (rembg, MIT), Stil einheitlich: heller Grund, gleicher Ausschnitt.
 */
export interface MotionAsset {
  /** Dateiname ohne Endung in public/uebungen. */
  file: string;
  author: string;
  source: string;
}

/** Schlüssel = ID der Übungsbibliothek (free-exercise-db). */
export const MOTION: Record<string, MotionAsset> = {
  Pushups: { file: 'Pushups', author: 'Ketut Subiyanto', source: 'https://www.pexels.com/video/man-doing-push-ups-4804794/' },
};

export type MotionStyle = 'farbe' | 'silhouette' | 'foto';
export const MOTION_STYLES: MotionStyle[] = ['farbe', 'silhouette', 'foto'];
export const MOTION_LABELS: Record<MotionStyle, string> = { farbe: 'Farbe', silhouette: 'Silhouette', foto: 'Foto' };

const KEY = 'motionStyle';
export function loadMotionStyle(): MotionStyle {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'silhouette' || v === 'foto' ? v : 'farbe';
  } catch {
    return 'farbe';
  }
}
export function saveMotionStyle(s: MotionStyle) {
  try {
    localStorage.setItem(KEY, s);
  } catch {
    /* privat/gesperrt: dann eben nicht merken */
  }
}

export const motionSrc = (base: string, m: MotionAsset, style: Exclude<MotionStyle, 'foto'>, still = false) =>
  `${base}uebungen/${m.file}-${style}${still ? '-0.jpg' : '.webp'}`;
