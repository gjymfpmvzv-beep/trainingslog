import type { MuscleCounts } from './stats';
import { MUSCLE_LABELS } from './feedback';
import type { Muscle } from './types';

type Shape =
  | { k: 'e'; cx: number; cy: number; rx: number; ry: number; m?: Muscle }
  | { k: 'r'; x: number; y: number; w: number; h: number; r: number; m?: Muscle }
  | { k: 'p'; d: string; m?: Muscle };

/** Vereinfachte Figur (eigene Zeichnung): Vorder- und Rückseite, Muskelgruppen als Flächen. */
const half = (cx: number, back: boolean): Shape[] => {
  const L = (dx: number) => cx - dx;
  const R = (dx: number) => cx + dx;
  const pair = (dx: number, cy: number, rx: number, ry: number, m?: Muscle): Shape[] => [
    { k: 'e', cx: L(dx), cy, rx, ry, ...(m ? { m } : {}) },
    { k: 'e', cx: R(dx), cy, rx, ry, ...(m ? { m } : {}) },
  ];
  const base: Shape[] = [
    { k: 'e', cx, cy: 18, rx: 12, ry: 14 },
    { k: 'r', x: cx - 6, y: 30, w: 12, h: 10, r: 3 },
    { k: 'r', x: cx - 26, y: 38, w: 52, h: 82, r: 16 },
    ...pair(34, 96, 7, 30),
    ...pair(12, 168, 12, 50),
  ];
  const front: Shape[] = [
    ...pair(28, 48, 11, 10, 'shoulders'),
    ...pair(12, 58, 13, 11, 'chest'),
    { k: 'r', x: cx - 11, y: 72, w: 22, h: 40, r: 8, m: 'abs' },
    ...pair(34, 76, 6.5, 13, 'biceps'),
    ...pair(11, 146, 9.5, 26, 'quads'),
    ...pair(12, 196, 6, 15, 'calves'),
  ];
  const rear: Shape[] = [
    ...pair(28, 48, 11, 10, 'shoulders'),
    { k: 'p', d: `M${L(20)},46 Q${cx},40 ${R(20)},46 L${R(14)},96 Q${cx},104 ${L(14)},96 Z`, m: 'back' },
    ...pair(34, 76, 6.5, 13, 'triceps'),
    ...pair(11, 126, 11, 11, 'glutes'),
    ...pair(11, 158, 9.5, 20, 'hamstrings'),
    ...pair(12, 196, 7, 16, 'calves'),
  ];
  return [...base, ...(back ? rear : front)];
};

const SHAPES = [...half(70, false), ...half(210, true)];

function level(n: number, max: number): number {
  if (n <= 0) return 0;
  return 0.25 + 0.75 * Math.min(1, n / Math.max(1, max));
}

export function BodyMap({ counts, max = 12 }: { counts: MuscleCounts; max?: number }) {
  const label = (Object.entries(counts) as [Muscle, number][])
    .filter(([, n]) => n > 0)
    .map(([m, n]) => `${MUSCLE_LABELS[m]} ${n} Sätze`)
    .join(', ');
  return (
    <svg className="bodymap" viewBox="0 0 280 222" role="img" aria-label={label ? `Trainierte Muskeln: ${label}` : 'Keine Sätze im Zeitraum'}>
      {SHAPES.map((s, i) => {
        const op = s.m ? level(counts[s.m], max) : 0;
        const cls = s.m ? 'bm-muscle' : 'bm-base';
        const style = s.m ? { fillOpacity: op ? op : 1 } : undefined;
        const fillCls = s.m && op ? `${cls} on` : cls;
        const title = s.m ? <title>{`${MUSCLE_LABELS[s.m]}: ${counts[s.m]} Sätze`}</title> : null;
        if (s.k === 'e') return <ellipse key={i} className={fillCls} style={style} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry}>{title}</ellipse>;
        if (s.k === 'r') return <rect key={i} className={fillCls} style={style} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r}>{title}</rect>;
        return <path key={i} className={fillCls} style={style} d={s.d}>{title}</path>;
      })}
      <text x={70} y={220} textAnchor="middle" className="axis">vorne</text>
      <text x={210} y={220} textAnchor="middle" className="axis">hinten</text>
    </svg>
  );
}
