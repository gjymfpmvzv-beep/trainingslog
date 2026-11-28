import { REGION_LABELS, type Region, type RegionCounts, type Targets } from './anatomy';

/**
 * Eigene, vereinfachte Anatomie-Figur (vorne und hinten), keine fremden Grafiken.
 * Punkte beschreiben die rechte Körperhälfte (Mitte x = 100); die linke wird gespiegelt.
 * Die Umrisse werden mit Catmull-Rom-Kurven geglättet.
 */
type Pt = [number, number];

function smooth(pts: Pt[], closed = true): string {
  const n = pts.length;
  const at = (i: number) => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))]!;
  let d = `M${at(0)[0]},${at(0)[1]}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0]},${p2[1]}`;
  }
  return closed ? `${d} Z` : d;
}

const OUTLINE: Pt[] = [
  [100, 58], [112, 60], [126, 70], [144, 76], [160, 82], [170, 98], [172, 124], [175, 150], [176, 172], [182, 204],
  [186, 232], [190, 252], [184, 268], [174, 262], [170, 240], [162, 208], [154, 178], [148, 150], [142, 128], [140, 154],
  [134, 186], [138, 214], [146, 246], [148, 286], [140, 322], [142, 352], [134, 386], [138, 402], [114, 406], [112, 388],
  [110, 352], [108, 322], [106, 282], [102, 248], [100, 246],
];

type Shape = { r: Region; pts: Pt[] };

const FRONT: Shape[] = [
  { r: 'chest', pts: [[103, 86], [124, 80], [142, 88], [146, 104], [136, 120], [116, 124], [103, 120]] },
  { r: 'frontDelt', pts: [[140, 82], [154, 84], [160, 100], [156, 118], [146, 106]] },
  { r: 'sideDelt', pts: [[155, 81], [166, 89], [170, 106], [166, 122], [160, 102]] },
  { r: 'biceps', pts: [[148, 122], [160, 122], [166, 142], [164, 164], [154, 168], [148, 146]] },
  { r: 'forearms', pts: [[156, 178], [170, 176], [180, 204], [182, 232], [172, 236], [164, 208]] },
  { r: 'abs', pts: [[102, 128], [119, 128], [122, 164], [119, 198], [110, 218], [102, 220]] },
  { r: 'abs', pts: [[124, 132], [138, 142], [136, 178], [127, 204], [123, 170]] },
  { r: 'quads', pts: [[112, 240], [130, 226], [144, 246], [146, 282], [136, 318], [122, 322], [114, 300], [110, 268]] },
  { r: 'adductors', pts: [[102, 248], [110, 244], [110, 274], [106, 302], [102, 290]] },
  { r: 'calves', pts: [[122, 336], [136, 334], [140, 356], [130, 382], [120, 376], [116, 352]] },
];

const BACK: Shape[] = [
  { r: 'upperBack', pts: [[100, 62], [112, 64], [138, 76], [134, 92], [118, 116], [104, 130], [100, 130]] },
  { r: 'rearDelt', pts: [[140, 80], [160, 84], [170, 102], [160, 112], [146, 98]] },
  { r: 'lats', pts: [[112, 120], [138, 100], [146, 120], [142, 150], [132, 180], [118, 198], [110, 168]] },
  { r: 'lowerBack', pts: [[102, 152], [107, 152], [113, 186], [112, 204], [102, 206]] },
  { r: 'triceps', pts: [[148, 112], [164, 112], [170, 136], [166, 164], [154, 166], [148, 142]] },
  { r: 'forearms', pts: [[156, 178], [170, 176], [180, 204], [182, 232], [172, 236], [164, 208]] },
  { r: 'glutes', pts: [[102, 216], [126, 210], [144, 230], [146, 258], [128, 270], [102, 264]] },
  { r: 'hamstrings', pts: [[106, 274], [128, 272], [144, 268], [144, 296], [134, 322], [118, 322], [108, 300]] },
  { r: 'calves', pts: [[114, 332], [136, 328], [142, 352], [132, 384], [118, 384], [112, 356]] },
];

const OUTLINE_D = smooth(OUTLINE);
const HEAD = <ellipse cx={100} cy={32} rx={19} ry={24} />;

/** Werte 0–1 je Region (Deckkraft der Akzentfarbe). */
export type Levels = Partial<Record<Region, number>>;

function Figure({ shapes, levels, x, label }: { shapes: Shape[]; levels: Levels; x: number; label: string }) {
  const body = (mirror: boolean) => (
    <g transform={mirror ? 'matrix(-1 0 0 1 200 0)' : undefined}>
      {shapes.map((s, i) => {
        const v = levels[s.r] ?? 0;
        return (
          <path key={i} d={smooth(s.pts)} className={v > 0 ? 'an-m on' : 'an-m'} style={v > 0 ? { fillOpacity: v } : undefined}>
            <title>{REGION_LABELS[s.r]}</title>
          </path>
        );
      })}
    </g>
  );
  return (
    <g transform={`translate(${x} 0)`}>
      <g className="an-base">
        {HEAD}
        <path d={OUTLINE_D} />
        <path d={OUTLINE_D} transform="matrix(-1 0 0 1 200 0)" />
      </g>
      {body(false)}
      {body(true)}
      <text x={100} y={426} textAnchor="middle" className="axis">
        {label}
      </text>
    </g>
  );
}

export function Anatomy({ levels, compact = false, label }: { levels: Levels; compact?: boolean; label: string }) {
  return (
    <svg className={compact ? 'anatomy compact' : 'anatomy'} viewBox="-2 0 424 432" role="img" aria-label={label}>
      <Figure shapes={FRONT} levels={levels} x={0} label="vorne" />
      <Figure shapes={BACK} levels={levels} x={220} label="hinten" />
    </svg>
  );
}

/** Zielmuskeln einer Übung: Hauptmuskeln kräftig, Hilfsmuskeln hell. */
export function TargetFigure({ targets }: { targets: Targets }) {
  const levels: Levels = {};
  for (const r of targets.secondary) levels[r] = 0.35;
  for (const r of targets.primary) levels[r] = 1;
  const names = (rs: Region[]) => rs.map((r) => REGION_LABELS[r]).join(', ');
  return (
    <Anatomy
      levels={levels}
      compact
      label={`Hauptmuskeln: ${names(targets.primary) || 'unbekannt'}${targets.secondary.length ? `. Hilfsmuskeln: ${names(targets.secondary)}` : ''}`}
    />
  );
}

/** Trainierte Sätze als Farbstärke (Statistik). */
export function BodyMap({ counts, max = 12 }: { counts: RegionCounts; max?: number }) {
  const levels: Levels = {};
  const parts: string[] = [];
  for (const [r, n] of Object.entries(counts) as [Region, number][]) {
    if (n <= 0) continue;
    levels[r] = 0.25 + 0.75 * Math.min(1, n / Math.max(1, max));
    parts.push(`${REGION_LABELS[r]} ${String(n).replace('.', ',')} Sätze`);
  }
  return <Anatomy levels={levels} label={parts.length ? `Trainierte Muskeln: ${parts.join(', ')}` : 'Keine Sätze im Zeitraum'} />;
}
