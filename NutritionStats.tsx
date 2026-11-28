import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from './db';
import { addDays, fromISO, todayISO } from './dates';
import { weeklyTrend, weightTrend } from './calc';
import { Stat, fmt } from './components';
import type { Meal, Settings, WaterEntry } from './types';

type Period = 7 | 30;

/** Auswertung Woche/Monat: Kalorien, Protein, Makro-Verteilung, Gewicht, Wasser. */
export function NutritionStats({ settings }: { settings: Settings }) {
  const today = todayISO();
  const [period, setPeriod] = useState<Period>(7);
  const from = addDays(today, -(period - 1));
  const meals = useLiveQuery(() => db.meals.where('date').between(from, today, true, true).toArray(), [from, today], [] as Meal[]);
  const body = useLiveQuery(() => db.body.toArray(), [], []);
  const water = useLiveQuery(() => db.water.where('date').between(from, today, true, true).toArray(), [from, today], [] as WaterEntry[]);

  const days = Array.from({ length: period }, (_, i) => addDays(from, i));
  const by = new Map<string, { kcal: number; protein: number; carbs: number; fat: number }>();
  for (const m of meals) {
    const d = by.get(m.date) ?? { kcal: 0, protein: 0, carbs: 0, fat: 0 };
    by.set(m.date, { kcal: d.kcal + m.kcal, protein: d.protein + m.protein, carbs: d.carbs + m.carbs, fat: d.fat + m.fat });
  }
  const logged = days.filter((d) => (by.get(d)?.kcal ?? 0) >= 800);
  const avg = (k: 'kcal' | 'protein' | 'carbs' | 'fat') => (logged.length ? logged.reduce((t, d) => t + by.get(d)![k], 0) / logged.length : null);
  const a = { kcal: avg('kcal'), protein: avg('protein'), carbs: avg('carbs'), fat: avg('fat') };
  const macroKcal = a.protein !== null ? a.protein * 4 + a.carbs! * 4 + a.fat! * 9 : 0;
  const share = (g: number | null, f: number) => (g !== null && macroKcal ? Math.round(((g * f) / macroKcal) * 100) : 0);
  const weights = body.flatMap((b) => (b.weight !== undefined ? [{ date: b.date, weight: b.weight }] : []));
  const trendPts = weightTrend(weights).filter((p) => p.date >= from);
  const weekly = weeklyTrend(weights, today);
  const wAvg = water.length ? water.reduce((t, w) => t + w.ml, 0) / water.length : null;

  return (
    <div className="nstats">
      <div className="segmented two" role="radiogroup" aria-label="Zeitraum">
        <button role="radio" aria-checked={period === 7} onClick={() => setPeriod(7)}>
          Woche
        </button>
        <button role="radio" aria-checked={period === 30} onClick={() => setPeriod(30)}>
          Monat
        </button>
      </div>
      <div className="stats">
        <Stat label="Ø kcal" value={a.kcal === null ? '–' : fmt(a.kcal)} />
        <Stat label="Ø Protein" value={a.protein === null ? '–' : `${fmt(a.protein)} g`} />
        <Stat label="Tage erfasst" value={`${logged.length} / ${period}`} />
        <Stat label="Gewicht" value={weekly === null ? '–' : `${weekly >= 0 ? '+' : '−'}${fmt(Math.abs(weekly), 2)} kg/W.`} />
      </div>

      <h3>Kalorien pro Tag</h3>
      <Bars days={days} values={days.map((d) => by.get(d)?.kcal ?? 0)} goal={settings.kcal} unit="kcal" />
      <h3>Protein pro Tag</h3>
      <Bars days={days} values={days.map((d) => by.get(d)?.protein ?? 0)} goal={settings.protein} unit="g" atLeast />

      <h3>Makro-Verteilung (Ø)</h3>
      {macroKcal ? (
        <>
          <div className="split" aria-label="Anteil der Kalorien">
            <i className="p" style={{ width: `${share(a.protein, 4)}%` }} />
            <i className="c" style={{ width: `${share(a.carbs, 4)}%` }} />
            <i className="f" style={{ width: `${share(a.fat, 9)}%` }} />
          </div>
          <div className="legend">
            <span>
              <i className="p" /> Eiweiß {share(a.protein, 4)} % · {fmt(a.protein)} g
            </span>
            <span>
              <i className="c" /> Kohlenhydrate {share(a.carbs, 4)} % · {fmt(a.carbs)} g
            </span>
            <span>
              <i className="f" /> Fett {share(a.fat, 9)} % · {fmt(a.fat)} g
            </span>
          </div>
        </>
      ) : (
        <p className="muted">Noch keine vollständigen Tage im Zeitraum.</p>
      )}

      <h3>Gewicht (Trend)</h3>
      {trendPts.length > 1 ? <Line points={trendPts.map((p) => ({ date: p.date, v: p.trend }))} /> : <p className="muted">Zu wenige Messungen im Zeitraum.</p>}

      {wAvg !== null && <p className="muted">Wasser: Ø {fmt(wAvg / 1000, 1)} l an {water.length} Tagen.</p>}
      <p className="muted small">Tage unter 800 kcal zählen als unvollständig und fließen nicht in die Durchschnitte ein.</p>
    </div>
  );
}

function Bars({ days, values, goal, unit, atLeast = false }: { days: string[]; values: number[]; goal: number; unit: string; atLeast?: boolean }) {
  const W = 320;
  const H = 130;
  const max = Math.max(goal * 1.25, ...values, 1);
  const bw = W / days.length;
  const y = (v: number) => H - 18 - (v / max) * (H - 26);
  const label = (d: string, i: number) => (days.length <= 7 ? fromISO(d).toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2) : i % 7 === 0 ? String(fromISO(d).getDate()) : '');
  return (
    <svg className="bars-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Werte pro Tag, Ziel ${fmt(goal)} ${unit}`}>
      <line className="goal" x1={0} x2={W} y1={y(goal)} y2={y(goal)} />
      {values.map((v, i) => (
        <g key={i}>
          {v > 0 && (
            <rect
              className={v >= goal * 0.9 && (atLeast || v <= goal * 1.1) ? 'bar ok' : v > goal * 1.1 ? 'bar over' : 'bar'}
              x={i * bw + bw * 0.18}
              y={y(v)}
              width={bw * 0.64}
              height={Math.max(2, H - 18 - y(v))}
              rx={Math.min(4, bw * 0.2)}
            />
          )}
          <text x={i * bw + bw / 2} y={H - 4} textAnchor="middle" className="axis">
            {label(days[i]!, i)}
          </text>
        </g>
      ))}
      <text x={W - 2} y={y(goal) - 4} textAnchor="end" className="axis">
        Ziel {fmt(goal)}
      </text>
    </svg>
  );
}

function Line({ points }: { points: { date: string; v: number }[] }) {
  const W = 320;
  const H = 110;
  const lo = Math.min(...points.map((p) => p.v)) - 0.3;
  const hi = Math.max(...points.map((p) => p.v)) + 0.3;
  const X = (i: number) => 30 + (i / Math.max(1, points.length - 1)) * (W - 38);
  const Y = (v: number) => 8 + ((hi - v) / (hi - lo || 1)) * (H - 26);
  return (
    <svg className="mini-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Gewichtstrend von ${fmt(points[0]!.v, 1)} auf ${fmt(points[points.length - 1]!.v, 1)} kg`}>
      {[lo, hi].map((v) => (
        <text key={v} x={26} y={Y(v) + 4} textAnchor="end" className="axis">
          {fmt(v, 1)}
        </text>
      ))}
      <polyline className="line" points={points.map((p, i) => `${X(i)},${Y(p.v)}`).join(' ')} />
    </svg>
  );
}
