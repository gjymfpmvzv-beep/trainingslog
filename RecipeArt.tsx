/**
 * Eigene Rezept-Illustrationen: ein Teller (oder Schale/Glas) von oben, gezeichnet aus den echten Zutaten und Mengen.
 * Jedes Rezept sieht dadurch anders aus – ohne fremde Fotos und ohne Lizenzfragen.
 */
import type { ReactNode } from 'react';
import { dietOf, type CatalogRecipe, type Diet } from './recipeData';

type Kind =
  | 'grain' | 'pasta' | 'cube' | 'slice' | 'mince' | 'fillet' | 'flake' | 'shrimp' | 'egg' | 'floret' | 'strip'
  | 'round' | 'leaf' | 'berry' | 'bean' | 'pool' | 'bread' | 'wrap' | 'fan' | 'nut' | 'drizzle' | 'dust' | 'cap'
  | 'stick' | 'wedge' | 'shred' | 'none';

interface Vis {
  kind: Kind;
  c: string;
  c2?: string;
  /** Größe 0,6–1,4 */
  s?: number;
}

const VIS: Record<string, Vis> = {
  hafer: { kind: 'pool', c: '#e6d3a8', c2: '#cdb47f' },
  reis: { kind: 'grain', c: '#f7f3e8', c2: '#e2dac6' },
  vkNudeln: { kind: 'pasta', c: '#c99a5b', c2: '#a97c42' },
  nudeln: { kind: 'pasta', c: '#ebc66d', c2: '#c9a14a' },
  kartoffel: { kind: 'cube', c: '#f2cc6b', c2: '#d9a93f' },
  suesskartoffel: { kind: 'cube', c: '#ec8a3c', c2: '#c8692a' },
  quinoa: { kind: 'grain', c: '#eadbb7', c2: '#c9b07c', s: 0.7 },
  couscous: { kind: 'grain', c: '#f1d68c', c2: '#d8b862', s: 0.6 },
  bulgur: { kind: 'grain', c: '#d9b778', c2: '#b8944f', s: 0.75 },
  vkBrot: { kind: 'bread', c: '#a86f3c', c2: '#d9b27c' },
  tortilla: { kind: 'wrap', c: '#efdcaa', c2: '#d5b877' },
  reiswaffel: { kind: 'round', c: '#efe3c6', c2: '#e2d1a6', s: 1.6 },
  linsen: { kind: 'bean', c: '#e07a3f', c2: '#c25f28', s: 0.6 },
  kichererbsen: { kind: 'bean', c: '#e6c27a', c2: '#c9a25a' },
  edamame: { kind: 'bean', c: '#7cb342', c2: '#5d8f2c' },
  haehnchen: { kind: 'slice', c: '#ebcca3', c2: '#b9875d' },
  pute: { kind: 'slice', c: '#f0d6b5', c2: '#c09168' },
  rinderhack: { kind: 'mince', c: '#7b4a32', c2: '#5c3322' },
  lachs: { kind: 'fillet', c: '#f28c63', c2: '#ffd9c7' },
  kabeljau: { kind: 'fillet', c: '#f6f1e6', c2: '#ddd2bd' },
  thunfisch: { kind: 'flake', c: '#d79a8b', c2: '#b87b6d' },
  garnelen: { kind: 'shrimp', c: '#f4a07a', c2: '#e0714a' },
  tofu: { kind: 'cube', c: '#f6f0dc', c2: '#e3d6b2' },
  tempeh: { kind: 'cube', c: '#c79f63', c2: '#a17c42' },
  feta: { kind: 'cube', c: '#fbfaf2', c2: '#e8e4d3', s: 0.7 },
  ei: { kind: 'egg', c: '#ffffff', c2: '#f6b928' },
  eiklar: { kind: 'none', c: '' },
  whey: { kind: 'none', c: '' },
  veganProtein: { kind: 'none', c: '' },
  milch: { kind: 'none', c: '#f7f5ef' },
  sojadrink: { kind: 'none', c: '#efe6cf' },
  skyr: { kind: 'pool', c: '#fbfbf7', c2: '#e9e9e1' },
  quark: { kind: 'pool', c: '#fbfaf5', c2: '#ebe8dc' },
  joghurt: { kind: 'pool', c: '#fdfcf7', c2: '#ecebe2' },
  huettenkaese: { kind: 'pool', c: '#fbf8ee', c2: '#e7e0c9' },
  gouda: { kind: 'shred', c: '#f3cf55', c2: '#d9b23a' },
  oel: { kind: 'none', c: '' },
  erdnussbutter: { kind: 'drizzle', c: '#a8743d' },
  honig: { kind: 'drizzle', c: '#e7a924' },
  mandeln: { kind: 'nut', c: '#b07a4b', c2: '#8d5c33' },
  avocado: { kind: 'fan', c: '#a5c46e', c2: '#3d6b35' },
  banane: { kind: 'round', c: '#f8e9a0', c2: '#e6cf6a' },
  beeren: { kind: 'berry', c: '#3c4fa8', c2: '#26337a' },
  apfel: { kind: 'wedge', c: '#f5e9b0', c2: '#c0392b' },
  datteln: { kind: 'nut', c: '#6d3b1f', c2: '#4e2913' },
  kakao: { kind: 'dust', c: '#5b3a29' },
  sojasauce: { kind: 'none', c: '' },
  passata: { kind: 'pool', c: '#c8312b', c2: '#a8231f' },
  brokkoli: { kind: 'floret', c: '#4f8f2f', c2: '#3a6e21' },
  blumenkohl: { kind: 'floret', c: '#f1ead6', c2: '#d9cfb2' },
  paprika: { kind: 'strip', c: '#d63a2f', c2: '#a8261e' },
  zucchini: { kind: 'round', c: '#e9f2d0', c2: '#5e9a3c' },
  gurke: { kind: 'round', c: '#e8f3cf', c2: '#6aa83f' },
  spinat: { kind: 'leaf', c: '#2f6b3a', c2: '#1f4d28' },
  salat: { kind: 'leaf', c: '#8cc56b', c2: '#5f9a43' },
  tomate: { kind: 'round', c: '#f7a399', c2: '#e5383b' },
  zwiebel: { kind: 'strip', c: '#efe1ec', c2: '#cdb0c6', s: 0.6 },
  karotte: { kind: 'round', c: '#f7a54b', c2: '#ec8420', s: 0.7 },
  erbsen: { kind: 'berry', c: '#7dbb4c', c2: '#5d9634', s: 0.8 },
  pilze: { kind: 'cap', c: '#cbb9a2', c2: '#8f7a62' },
  bohnen: { kind: 'stick', c: '#4f9a3a', c2: '#3a7a2a' },
};

const BG: Record<Diet, [string, string]> = {
  vegan: ['#d9ecd0', '#a8d29a'],
  vegetarian: ['#efe6c8', '#d8c995'],
  fish: ['#d4e6f2', '#9cc3dd'],
  poultry: ['#f6dfc8', '#e7b98d'],
  beef: ['#f0d3cb', '#d69b8c'],
};

/** Deterministischer Zufall je Rezept. */
function rng(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rand = () => number;

function piece(v: Vis, x: number, y: number, r: Rand, key: string): ReactNode {
  const s = v.s ?? 1;
  const rot = Math.round(r() * 360);
  const t = `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot})`;
  switch (v.kind) {
    case 'grain':
      return <ellipse key={key} transform={t} rx={2.6 * s} ry={1.3 * s} fill={v.c} stroke={v.c2} strokeWidth={0.4} />;
    case 'pasta':
      return <path key={key} transform={t} d="M-7 0 q3.5 -4 7 0 t7 0" fill="none" stroke={v.c} strokeWidth={3.2} strokeLinecap="round" />;
    case 'cube':
      return <rect key={key} transform={t} x={-5 * s} y={-5 * s} width={10 * s} height={10 * s} rx={2.5} fill={v.c} stroke={v.c2} strokeWidth={0.8} />;
    case 'slice':
      return (
        <g key={key} transform={t}>
          <rect x={-11} y={-4.5} width={22} height={9} rx={4} fill={v.c} stroke={v.c2} strokeWidth={0.8} />
          <path d="M-6 -4 l-2 8 M0 -4 l-2 8 M6 -4 l-2 8" stroke={v.c2} strokeWidth={1.2} />
        </g>
      );
    case 'mince':
      return <path key={key} transform={t} d="M-3 -2 q2 -3 5 -1 q3 2 0 4 q-3 2 -5 0 q-2 -1 0 -3z" fill={v.c} stroke={v.c2} strokeWidth={0.5} />;
    case 'fillet':
      return (
        <g key={key} transform={t}>
          <path d="M-20 -9 q20 -6 40 0 q4 9 0 18 q-20 6 -40 0 q-4 -9 0 -18z" fill={v.c} />
          <path d="M-12 -9 q-3 9 0 18 M-3 -10 q-3 10 0 20 M6 -10 q-3 10 0 20 M14 -9 q-3 9 0 18" stroke={v.c2} strokeWidth={1.4} fill="none" />
        </g>
      );
    case 'flake':
      return <path key={key} transform={t} d="M-5 -3 l7 -1 l3 4 l-4 3 l-6 -1z" fill={v.c} stroke={v.c2} strokeWidth={0.6} />;
    case 'shrimp':
      return (
        <g key={key} transform={t}>
          <path d="M-6 4 a7 7 0 1 1 9 -9" fill="none" stroke={v.c} strokeWidth={5} strokeLinecap="round" />
          <path d="M-3 0 l3 2 M0 -4 l3 1" stroke={v.c2} strokeWidth={1} />
        </g>
      );
    case 'egg':
      return (
        <g key={key} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
          <path d="M-13 -2 q2 -12 13 -11 q13 1 12 12 q-1 11 -13 11 q-13 -1 -12 -12z" fill={v.c} stroke="#ece7da" strokeWidth={0.8} />
          <circle r={5.5} fill={v.c2} />
          <circle r={2} cx={-1.6} cy={-1.6} fill="#fde08a" />
        </g>
      );
    case 'floret':
      return (
        <g key={key} transform={t}>
          <rect x={-1.5} y={2} width={3} height={7} rx={1.5} fill={v.c2} />
          <circle cx={-3.5} cy={0} r={4} fill={v.c} />
          <circle cx={3.5} cy={0} r={4} fill={v.c} />
          <circle cx={0} cy={-3.5} r={4.3} fill={v.c} />
          <circle cx={-1} cy={-1} r={1.2} fill={v.c2} opacity={0.5} />
        </g>
      );
    case 'strip':
      return <rect key={key} transform={t} x={-9 * s} y={-1.8 * s} width={18 * s} height={3.6 * s} rx={1.8} fill={v.c} stroke={v.c2} strokeWidth={0.6} />;
    case 'round':
      return (
        <g key={key} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
          <circle r={6.5 * s} fill={v.c2} />
          <circle r={5 * s} fill={v.c} />
          {s < 1.5 && <circle r={1.6 * s} fill={v.c2} opacity={0.35} />}
        </g>
      );
    case 'leaf':
      return (
        <g key={key} transform={t}>
          <path d="M-11 0 q11 -9 22 0 q-11 9 -22 0z" fill={v.c} />
          <path d="M-9 0 h18" stroke={v.c2} strokeWidth={0.8} />
        </g>
      );
    case 'berry':
      return (
        <g key={key} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
          <circle r={3.4 * s} fill={v.c} />
          <circle r={1} cx={-1} cy={-1} fill="#fff" opacity={0.35} />
        </g>
      );
    case 'bean':
      return <ellipse key={key} transform={t} rx={4 * s} ry={3.2 * s} fill={v.c} stroke={v.c2} strokeWidth={0.6} />;
    case 'bread':
      return (
        <g key={key} transform={t}>
          <rect x={-16} y={-14} width={32} height={28} rx={7} fill={v.c} />
          <rect x={-13} y={-11} width={26} height={22} rx={5} fill={v.c2} />
          <circle cx={-4} cy={-2} r={1} fill={v.c} opacity={0.4} />
          <circle cx={5} cy={4} r={1} fill={v.c} opacity={0.4} />
        </g>
      );
    case 'wrap':
      return (
        <g key={key} transform={t}>
          <rect x={-22} y={-9} width={44} height={18} rx={9} fill={v.c} stroke={v.c2} strokeWidth={1} />
          <ellipse cx={22} cy={0} rx={5} ry={8} fill="#7cb342" />
          <circle cx={21} cy={-2} r={2} fill="#e5383b" />
        </g>
      );
    case 'fan':
      return (
        <g key={key} transform={t}>
          {[-14, 0, 14].map((a) => (
            <path key={a} transform={`rotate(${a})`} d="M0 0 q-5 -14 0 -24 q5 10 0 24z" fill={v.c} stroke={v.c2} strokeWidth={1.4} />
          ))}
        </g>
      );
    case 'nut':
      return <ellipse key={key} transform={t} rx={4.5} ry={2.6} fill={v.c} stroke={v.c2} strokeWidth={0.6} />;
    case 'drizzle':
      return <path key={key} transform={t} d="M-18 0 q4 -6 9 0 t9 0 t9 0 t9 0" fill="none" stroke={v.c} strokeWidth={2.4} strokeLinecap="round" opacity={0.95} />;
    case 'dust':
      return <circle key={key} cx={x} cy={y} r={0.9} fill={v.c} opacity={0.8} />;
    case 'cap':
      return (
        <g key={key} transform={t}>
          <path d="M-7 1 a7 6 0 0 1 14 0z" fill={v.c} stroke={v.c2} strokeWidth={0.7} />
          <rect x={-2} y={1} width={4} height={4} rx={1} fill={v.c} />
        </g>
      );
    case 'stick':
      return <rect key={key} transform={t} x={-11} y={-1.6} width={22} height={3.2} rx={1.6} fill={v.c} stroke={v.c2} strokeWidth={0.5} />;
    case 'wedge':
      return (
        <g key={key} transform={t}>
          <path d="M0 0 l12 -5 a13 13 0 0 1 0 10z" fill={v.c} />
          <path d="M12 -5 a13 13 0 0 1 0 10" stroke={v.c2} strokeWidth={1.6} fill="none" />
        </g>
      );
    case 'shred':
      return <path key={key} transform={t} d="M-4 0 q2 -2 4 0 t4 0" fill="none" stroke={v.c} strokeWidth={1.4} strokeLinecap="round" />;
    default:
      return null;
  }
}

/** Wie viele Teile pro Zutat gezeichnet werden (je nach Art). */
const DENSITY: Partial<Record<Kind, number>> = {
  grain: 170, pasta: 26, cube: 14, slice: 6, mince: 55, fillet: 1, flake: 22, shrimp: 8, egg: 1, floret: 9, strip: 12,
  round: 10, leaf: 10, berry: 26, bean: 26, bread: 1, wrap: 2, fan: 1, nut: 8, drizzle: 2, dust: 80, cap: 8, stick: 12, wedge: 6, shred: 30,
};

function Plate({ r, seed, bowl }: { r: CatalogRecipe; seed: string; bowl: boolean }) {
  const rand = rng(seed);
  const lines = r.items.map(([ing, g]) => ({ ing, g, v: VIS[ing] ?? { kind: 'none' as Kind, c: '' } }));
  const pools = lines.filter((l) => l.v.kind === 'pool').sort((a, b) => b.g - a.g);
  const solids = lines
    .filter((l) => !['pool', 'none', 'drizzle', 'dust', 'shred'].includes(l.v.kind))
    .sort((a, b) => b.g - a.g)
    .slice(0, 6);
  const toppings = lines.filter((l) => ['drizzle', 'dust', 'shred'].includes(l.v.kind));
  const R0 = 58;
  const out: ReactNode[] = [];

  // Grundlage: Soße, Quark, Porridge …
  pools.slice(0, 1).forEach((p) => {
    out.push(<circle key="pool" cx={100} cy={100} r={bowl ? 56 : 50} fill={p.v.c} />);
    for (let i = 0; i < 14; i++) {
      const a = rand() * Math.PI * 2;
      const d = rand() * 44;
      out.push(<circle key={`pt${i}`} cx={100 + Math.cos(a) * d} cy={100 + Math.sin(a) * d} r={1 + rand() * 2} fill={p.v.c2} opacity={0.45} />);
    }
  });

  // Sektoren je Zutat, Größe nach Wurzel der Menge
  const weights = solids.map((l) => Math.sqrt(l.g));
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  let angle = rand() * Math.PI * 2;
  solids.forEach((l, i) => {
    const span = ((weights[i] ?? 0) / sum) * Math.PI * 2;
    const n = Math.max(1, Math.round((DENSITY[l.v.kind] ?? 6) * Math.min(1.6, 0.6 + (weights[i] ?? 0) / sum * 2)));
    const single = l.v.kind === 'fillet' || l.v.kind === 'egg' || l.v.kind === 'bread' || l.v.kind === 'fan' || l.v.kind === 'wrap';
    const count = l.ing === 'ei' ? Math.max(1, Math.min(4, Math.round(l.g / 55))) : single ? Math.max(1, Math.min(3, Math.round(l.g / 150))) : n;
    for (let k = 0; k < count; k++) {
      const a = angle + span * (single ? (k + 0.5) / count : 0.08 + rand() * 0.84);
      const d = solids.length === 1 ? rand() * 46 : single ? 30 : 12 + rand() * (R0 - 20);
      const x = 100 + Math.cos(a) * d;
      const y = 100 + Math.sin(a) * d;
      const z = single ? 1.15 : 1.35;
      out.push(
        <g key={`${l.ing}${k}`} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${z}) translate(${(-x).toFixed(1)} ${(-y).toFixed(1)})`}>
          {piece(l.v, x, y, rand, 'p')}
        </g>,
      );
    }
    angle += span;
  });

  toppings.forEach((l) => {
    const n = DENSITY[l.v.kind] ?? 2;
    for (let k = 0; k < n; k++) {
      const a = rand() * Math.PI * 2;
      const d = rand() * 40;
      out.push(piece(l.v, 100 + Math.cos(a) * d, 100 + Math.sin(a) * d, rand, `${l.ing}t${k}`));
    }
  });

  return (
    <>
      <ellipse cx={104} cy={108} rx={84} ry={84} fill="rgba(0,0,0,0.18)" filter="url(#blur)" />
      {bowl ? (
        <>
          <circle cx={100} cy={100} r={78} fill="#f4f1ea" />
          <circle cx={100} cy={100} r={66} fill="#e6e0d3" />
          <circle cx={100} cy={100} r={62} fill="#efeae0" />
        </>
      ) : (
        <>
          <circle cx={100} cy={100} r={82} fill="#ffffff" />
          <circle cx={100} cy={100} r={66} fill="#f6f4ef" stroke="#ebe7de" strokeWidth={1.2} />
        </>
      )}
      {out}
    </>
  );
}

function Glass({ r, seed }: { r: CatalogRecipe; seed: string }) {
  const rand = rng(seed);
  // Farbe der Flüssigkeit: gewichtetes Mittel der farbigen Zutaten
  const tint: Record<string, [number, number, number]> = {
    milch: [247, 245, 239], sojadrink: [239, 230, 207], banane: [246, 230, 140], beeren: [120, 70, 150],
    kakao: [92, 58, 41], erdnussbutter: [196, 150, 98], datteln: [140, 90, 60], hafer: [225, 205, 160],
  };
  let w = 0;
  const c = [0, 0, 0];
  for (const [ing, g] of r.items) {
    const t = tint[ing];
    if (!t) continue;
    const k = ing === 'kakao' ? g * 25 : ing === 'beeren' ? g * 3 : g;
    w += k;
    t.forEach((v, i) => (c[i]! += v * k));
  }
  const col = w ? `rgb(${c.map((v) => Math.round(v / w)).join(',')})` : '#eee';
  const garnish = r.items.find(([ing]) => ing === 'banane' || ing === 'beeren');
  return (
    <>
      <ellipse cx={100} cy={176} rx={44} ry={8} fill="rgba(0,0,0,0.18)" filter="url(#blur)" />
      <path d="M62 40 L72 172 Q100 180 128 172 L138 40 Z" fill="rgba(255,255,255,0.55)" stroke="rgba(255,255,255,0.9)" strokeWidth={2} />
      <path d="M66 64 L74 168 Q100 175 126 168 L134 64 Z" fill={col} />
      <ellipse cx={100} cy={64} rx={34} ry={6} fill="#ffffff" opacity={0.55} />
      <rect x={110} y={14} width={7} height={80} rx={3} transform="rotate(14 113 54)" fill="#e5484d" />
      <path d="M70 70 L77 160" stroke="#fff" strokeWidth={3} opacity={0.35} strokeLinecap="round" />
      {garnish &&
        Array.from({ length: 4 }, (_, i) => (
          <g key={i}>{piece(VIS[garnish[0]]!, 150 + rand() * 22, 150 + i * 7 - rand() * 8, rand, `g${i}`)}</g>
        ))}
    </>
  );
}

/** Illustration eines Rezepts. */
export function RecipeArt({ recipe, large = false }: { recipe: CatalogRecipe; large?: boolean }) {
  const diet = dietOf(recipe.items);
  const [a, b] = BG[diet];
  const id = `bg-${recipe.id}`;
  const bowl = recipe.items.some(([ing]) => VIS[ing]?.kind === 'pool' && ing !== 'passata');
  return (
    <svg className={large ? 'recipe-art large' : 'recipe-art'} viewBox={large ? '-42 12 284 177' : '-12 14 224 168'} preserveAspectRatio="xMidYMid slice" role="img" aria-label={`Illustration: ${recipe.name}`}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
        <filter id="blur" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>
      <rect x={-60} y={-60} width={320} height={320} fill={`url(#${id})`} />
      {recipe.meal === 'shake' ? <Glass r={recipe} seed={recipe.id} /> : <Plate r={recipe} seed={recipe.id} bowl={bowl} />}
    </svg>
  );
}
