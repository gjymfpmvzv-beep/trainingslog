import { useState } from 'react';
import { BodyMap } from './BodyMap';
import { regionSets, targetsFor, type Targets } from './anatomy';
import { addDays, fromISO } from './dates';
import { MUSCLE_LABELS } from './feedback';
import {
  WEEKLY_RANGE,
  e1rmHistory,
  monthOf,
  monthReport,
  muscleLookup,
  rangeLabel,
  setsPerMuscle,
  shiftMonth,
  topExercises,
  trainingDates,
  weekStart,
} from './stats';
import { MUSCLES, type WorkoutSet, type WorkoutTemplate } from './types';
import { Card, Empty, Stat, fmt } from './components';
import { Modal } from './Modal';

const monthName = (m: string) => fromISO(`${m}-01`).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });

export function StatsView({ sets, templates, today }: { sets: WorkoutSet[]; templates: WorkoutTemplate[]; today: string }) {
  const muscleOf = muscleLookup(templates);
  const [day, setDay] = useState<string | null>(null);
  const [exercise, setExercise] = useState<string | null>(null);
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const trained = trainingDates(sets);
  const tcache = new Map<string, Targets>();
  const targetsOf = (e: string) => {
    let t = tcache.get(e);
    if (!t) tcache.set(e, (t = targetsFor(e, undefined, muscleOf(e) ?? undefined)));
    return t;
  };
  const mapCounts = day ? regionSets(sets, day, day, targetsOf) : regionSets(sets, days[0]!, today, targetsOf);

  const thisWeek = setsPerMuscle(sets, weekStart(today), today, muscleOf);
  const lastWeekStart = addDays(weekStart(today), -7);
  const lastWeek = setsPerMuscle(sets, lastWeekStart, addDays(lastWeekStart, 6), muscleOf);
  const scaleMax = Math.max(WEEKLY_RANGE.high + 4, ...MUSCLES.map((m) => Math.max(thisWeek[m], lastWeek[m])));

  const recent4 = setsPerMuscle(sets, addDays(today, -27), today, muscleOf);
  const prev4 = setsPerMuscle(sets, addDays(today, -55), addDays(today, -28), muscleOf);
  const share = (c: typeof recent4, m: (typeof MUSCLES)[number]) => {
    const total = MUSCLES.reduce((t, k) => t + c[k], 0);
    return total ? (c[m] / total) * 100 : 0;
  };
  const shareMax = Math.max(10, ...MUSCLES.map((m) => Math.max(share(recent4, m), share(prev4, m))));

  const top = topExercises(sets);
  const month = monthOf(today);
  const rep = monthReport(sets, month, muscleOf);
  const prevRep = monthReport(sets, shiftMonth(month, -1), muscleOf);
  const diff = (a: number, b: number) => (b ? ` (${a >= b ? '+' : '−'}${fmt(Math.abs(a - b))})` : '');

  return (
    <>
      <Card title={day ? `Körpergrafik ${fromISO(day).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'short' })}` : 'Körpergrafik der letzten 7 Tage'}>
        <div className="day-strip" role="group" aria-label="Tag wählen">
          {days.map((d) => (
            <button key={d} className={trained.has(d) ? 'trained' : ''} aria-pressed={day === d} onClick={() => setDay(day === d ? null : d)}>
              <span>{fromISO(d).toLocaleDateString('de-DE', { weekday: 'short' })}</span>
              <strong>{fromISO(d).getDate()}</strong>
            </button>
          ))}
        </div>
        <BodyMap counts={mapCounts} max={day ? 6 : 14} />
        <p className="muted small">Je kräftiger die Farbe, desto mehr Sätze. Tippe einen Tag an, um nur diesen zu sehen.</p>
      </Card>

      <Card title="Sätze pro Muskelgruppe – diese Woche">
        <ul className="bars">
          {MUSCLES.map((m) => (
            <li key={m}>
              <span>{MUSCLE_LABELS[m].replace(' (Quads)', '')}</span>
              <span className="bar-track" title={rangeLabel(thisWeek[m])}>
                <span
                  className="bar-band"
                  style={{ left: `${(WEEKLY_RANGE.low / scaleMax) * 100}%`, width: `${((WEEKLY_RANGE.high - WEEKLY_RANGE.low) / scaleMax) * 100}%` }}
                />
                <span className="bar-fill" style={{ width: `${(thisWeek[m] / scaleMax) * 100}%` }} />
                <span className="bar-fill prev" style={{ width: `${(lastWeek[m] / scaleMax) * 100}%` }} />
              </span>
              <strong className="num">{thisWeek[m]}</strong>
            </li>
          ))}
        </ul>
        <div className="legend">
          <span>
            <i style={{ background: 'var(--ink)' }} />
            diese Woche
          </span>
          <span>
            <i style={{ background: 'var(--muted)', opacity: 0.5 }} />
            letzte Woche
          </span>
          <span>
            <i style={{ background: 'color-mix(in srgb, var(--ok) 22%, transparent)' }} />
            Orientierung {WEEKLY_RANGE.low}–{WEEKLY_RANGE.high} Sätze
          </span>
        </div>
        <p className="muted small">Der Bereich ist eine grobe Richtschnur für Muskelaufbau, kein Muss. Dein Feedback nach dem Training passt die Sätze genauer an.</p>
      </Card>

      <Card title="Muskelverteilung – letzte 4 Wochen">
        <ul className="bars">
          {MUSCLES.map((m) => (
            <li key={m}>
              <span>{MUSCLE_LABELS[m].replace(' (Quads)', '')}</span>
              <span className="bar-track">
                <span className="bar-fill" style={{ width: `${(share(recent4, m) / shareMax) * 100}%` }} />
                <span className="bar-fill prev" style={{ width: `${(share(prev4, m) / shareMax) * 100}%` }} />
              </span>
              <span className="num muted">{fmt(share(recent4, m))} %</span>
            </li>
          ))}
        </ul>
        <div className="legend">
          <span>
            <i style={{ background: 'var(--ink)' }} />
            letzte 4 Wochen
          </span>
          <span>
            <i style={{ background: 'var(--muted)', opacity: 0.5 }} />
            4 Wochen davor
          </span>
        </div>
      </Card>

      <Card title="Hauptübungen">
        {top.length ? (
          <ul className="pick-list">
            {top.map((t) => (
              <li key={t.exercise}>
                <button onClick={() => setExercise(t.exercise)}>
                  <span>{t.exercise}</span>
                  <span className="muted small">
                    {t.sets} Sätze · bestes ca. 1RM {fmt(t.bestE1rm, 1)} kg
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Erscheint nach dem ersten Training.</Empty>
        )}
      </Card>

      <Card title={`Monatsbericht ${monthName(month)}`}>
        <div className="stats">
          <Stat label="Trainings" value={`${rep.trainings}${diff(rep.trainings, prevRep.trainings)}`} />
          <Stat label="Sätze" value={`${rep.sets}${diff(rep.sets, prevRep.sets)}`} />
          <Stat label="Volumen" value={`${fmt(rep.volume / 1000, 1)} t`} />
          <Stat label="Bestleistungen" value={String(rep.records)} />
        </div>
        <p className="muted small">
          {rep.topMuscle ? `Am meisten trainiert: ${MUSCLE_LABELS[rep.topMuscle]}. ` : ''}
          In Klammern: Unterschied zu {monthName(shiftMonth(month, -1))}.
        </p>
      </Card>

      {exercise && (
        <Modal title={exercise} onClose={() => setExercise(null)}>
          <StrengthHistory sets={sets} exercise={exercise} />
        </Modal>
      )}
    </>
  );
}

/** Kraftverlauf einer Übung: bestes geschätztes 1RM pro Trainingstag. */
export function StrengthHistory({ sets, exercise }: { sets: WorkoutSet[]; exercise: string }) {
  const h = e1rmHistory(sets, exercise);
  if (!h.length) return <Empty>Noch keine Sätze.</Empty>;
  const W = 320;
  const H = 140;
  const pad = { l: 34, r: 8, t: 10, b: 20 };
  const lo = Math.min(...h.map((p) => p.e1rm)) * 0.97;
  const hi = Math.max(...h.map((p) => p.e1rm)) * 1.03;
  const X = (i: number) => pad.l + (h.length === 1 ? (W - pad.l - pad.r) / 2 : (i / (h.length - 1)) * (W - pad.l - pad.r));
  const Y = (v: number) => pad.t + ((hi - v) / (hi - lo || 1)) * (H - pad.t - pad.b);
  const first = h[0]!;
  const last = h[h.length - 1]!;
  const date = (d: string) => fromISO(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
  return (
    <>
      <svg className="mini-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Geschätztes 1RM von ${fmt(first.e1rm, 1)} auf ${fmt(last.e1rm, 1)} kg`}>
        {[lo, (lo + hi) / 2, hi].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={Y(v)} y2={Y(v)} className="grid" />
            <text x={pad.l - 4} y={Y(v) + 4} textAnchor="end" className="axis">
              {fmt(v)}
            </text>
          </g>
        ))}
        <polyline className="line" points={h.map((p, i) => `${X(i)},${Y(p.e1rm)}`).join(' ')} />
        {h.map((p, i) => (
          <circle key={p.date} className="pt" cx={X(i)} cy={Y(p.e1rm)} r={3} />
        ))}
        <text x={pad.l} y={H - 4} className="axis">
          {date(first.date)}
        </text>
        <text x={W - pad.r} y={H - 4} textAnchor="end" className="axis">
          {date(last.date)}
        </text>
      </svg>
      <div className="stats">
        <Stat label="Erstes ca. 1RM" value={`${fmt(first.e1rm, 1)} kg`} />
        <Stat label="Aktuell" value={`${fmt(last.e1rm, 1)} kg`} />
        <Stat label="Trainingstage" value={String(h.length)} />
      </div>
    </>
  );
}
