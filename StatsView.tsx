import { useMemo, useState } from 'react';
import { BodyMap } from './BodyMap';
import { RADAR_GROUPS, REGIONS, REGION_LABELS, radarValues, regionSets, targetsFor, type RegionCounts, type Targets } from './anatomy';
import { addDays, fromISO } from './dates';
import {
  WEEKLY_RANGE,
  e1rmHistory,
  monthOf,
  muscleLookup,
  recordEvents,
  recordsTable,
  shiftMonth,
  trainingDates,
  weekStart,
  weekStreak,
} from './stats';
import type { Settings, WorkoutSet, WorkoutTemplate } from './types';
import { Card, Empty, EmptyState, Stat, fmt } from './components';
import { TechniqueSheet } from './ExerciseSheets';
import { insights } from './insights';

const monthName = (m: string) => fromISO(`${m}-01`).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
const shortDate = (d: string) => fromISO(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
const kg = (n: number) => `${fmt(n, n % 1 ? 1 : 0)} kg`;
const num = (n: number) => fmt(n, n % 1 ? 1 : 0);

export function StatsView({ sets, templates, today, settings }: { sets: WorkoutSet[]; templates: WorkoutTemplate[]; today: string; settings: Settings }) {
  const muscleOf = useMemo(() => muscleLookup(templates), [templates]);
  const targetsOf = useMemo(() => {
    const cache = new Map<string, Targets>();
    return (e: string) => {
      let t = cache.get(e);
      if (!t) cache.set(e, (t = targetsFor(e, undefined, muscleOf(e) ?? undefined)));
      return t;
    };
  }, [muscleOf]);
  const [day, setDay] = useState<string | null>(null);
  const [exercise, setExercise] = useState<string | null>(null);
  const [period, setPeriod] = useState<7 | 30>(7);
  const [month, setMonth] = useState(monthOf(today));
  const [showAll, setShowAll] = useState(false);

  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const hints = useMemo(() => insights(sets, templates, today), [sets, templates, today]);
  const trained = trainingDates(sets);
  const planned = Object.values(settings.schedule).filter(Boolean).length || 4;
  const streak = weekStreak(trained, today, planned);
  const ws = weekStart(today);
  const inRange = (from: string, to: string) => sets.filter((s) => s.done && s.date >= from && s.date <= to);
  const thisWeekSets = inRange(ws, today);
  const lastWeekSets = inRange(addDays(ws, -7), addDays(ws, -1));
  const vol = (xs: WorkoutSet[]) => xs.reduce((t, s) => t + s.weight * s.reps, 0);
  const events = recordEvents(sets);
  const prs30 = events.filter((e) => e.date > addDays(today, -30)).length;

  const mapCounts = day ? regionSets(sets, day, day, targetsOf) : regionSets(sets, days[0]!, today, targetsOf);
  const week = regionSets(sets, ws, today, targetsOf);
  const lastWeek = regionSets(sets, addDays(ws, -7), addDays(ws, -1), targetsOf);
  const cur = regionSets(sets, addDays(today, -(period - 1)), today, targetsOf);
  const prev = regionSets(sets, addDays(today, -(2 * period - 1)), addDays(today, -period), targetsOf);
  const regionsShown = showAll ? REGIONS : REGIONS.filter((r) => week[r] > 0 || lastWeek[r] > 0);
  const scaleMax = Math.max(WEEKLY_RANGE.high + 4, ...REGIONS.map((r) => Math.max(week[r], lastWeek[r])));

  if (!sets.some((s) => s.done))
    return (
      <Card>
        <EmptyState
          icon="chart"
          title="Noch keine Statistik"
          text="Nach deinem ersten Training siehst du hier Muskelverteilung, Wochen-Serie und Monatsbericht."
          action={
            <button className="primary" onClick={() => (location.hash = '#training')}>
              Zum Training
            </button>
          }
        />
      </Card>
    );

  return (
    <>
      <div className="stats top-stats">
        <Stat label="Wochen-Serie" value={`${streak} ${streak === 1 ? 'Woche' : 'Wochen'}`} />
        <Stat label="Trainings diese Woche" value={`${trainingDates(thisWeekSets).size} / ${planned}`} />
        <Stat label="Volumen diese Woche" value={`${fmt(vol(thisWeekSets) / 1000, 1)} t`} />
        <Stat label="Bestleistungen 30 Tage" value={String(prs30)} />
      </div>
      {lastWeekSets.length > 0 && (
        <p className="muted small">
          Letzte Woche: {trainingDates(lastWeekSets).size} Trainings, {fmt(vol(lastWeekSets) / 1000, 1)} t Volumen.
        </p>
      )}

      {(hints.imbalances.length > 0 || hints.stalls.length > 0) && (
        <Card title="Hinweise" icon="bell">
          <ul className="hint-list">
            {hints.imbalances.map((h) => (
              <li key={h.group}>
                <strong>
                  {h.group}: nur {fmt(h.share)} % deiner Sätze
                </strong>
                <span className="muted small">Letzte 4 Wochen. Vorschlag: {h.suggestion}</span>
              </li>
            ))}
            {hints.stalls.slice(0, 3).map((h) => (
              <li key={h.exercise}>
                <button className="hint-btn" onClick={() => setExercise(h.exercise)}>
                  <strong>
                    {h.exercise}: seit {h.weeks} Wochen kein neuer Bestwert
                  </strong>
                  <span className="muted small">
                    Vorschläge: Gewicht ca. 10 % runter und in 2–3 Wochen neu aufbauen · Wiederholungsbereich wechseln · Schlaf, Essen und Pausen prüfen.
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="muted small">Faustregeln aus der Trainingspraxis, kein Muss. Bei Schmerzen ärztlich abklären lassen.</p>
        </Card>
      )}

      <Card title={day ? `Körpergrafik ${fromISO(day).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'short' })}` : 'Körpergrafik der letzten 7 Tage'} icon="user">
        <div className="day-strip" role="group" aria-label="Tag wählen">
          {days.map((d) => (
            <button key={d} className={trained.has(d) ? 'trained' : ''} aria-pressed={day === d} onClick={() => setDay(day === d ? null : d)}>
              <span>{fromISO(d).toLocaleDateString('de-DE', { weekday: 'short' })}</span>
              <strong>{fromISO(d).getDate()}</strong>
            </button>
          ))}
        </div>
        <BodyMap counts={mapCounts} max={day ? 6 : 14} />
        <p className="muted small">Je kräftiger die Farbe, desto mehr Sätze (Hilfsmuskeln zählen halb). Tippe einen Tag an, um nur diesen zu sehen.</p>
      </Card>

      <Card title="Muskelverteilung" icon="chart">
        <div className="segmented" role="radiogroup" aria-label="Zeitraum">
          <button role="radio" aria-checked={period === 7} onClick={() => setPeriod(7)}>
            7 Tage
          </button>
          <button role="radio" aria-checked={period === 30} onClick={() => setPeriod(30)}>
            30 Tage
          </button>
        </div>
        <Radar current={radarValues(cur)} previous={radarValues(prev)} />
        <div className="legend">
          <span>
            <i style={{ background: 'var(--accent)' }} />
            letzte {period} Tage
          </span>
          <span>
            <i style={{ background: 'var(--muted)', opacity: 0.6 }} />
            {period} Tage davor
          </span>
        </div>
        <p className="muted small">Ein ausgewogener Plan sieht eher rund aus. Eine Delle zeigt eine Muskelgruppe, die zu kurz kommt.</p>
      </Card>

      <Card title="Sätze pro Muskel – diese Woche" icon="list">
        {regionsShown.length === 0 ? (
          <Empty>Diese Woche noch keine Sätze.</Empty>
        ) : (
          <ul className="bars wide">
            {regionsShown.map((r) => (
              <li key={r}>
                <span>{REGION_LABELS[r]}</span>
                <span className="bar-track">
                  <span
                    className="bar-band"
                    style={{ left: `${(WEEKLY_RANGE.low / scaleMax) * 100}%`, width: `${((WEEKLY_RANGE.high - WEEKLY_RANGE.low) / scaleMax) * 100}%` }}
                  />
                  <span className="bar-fill" style={{ width: `${(week[r] / scaleMax) * 100}%` }} />
                  <span className="bar-fill prev" style={{ width: `${(lastWeek[r] / scaleMax) * 100}%` }} />
                </span>
                <strong className="num">{num(week[r])}</strong>
              </li>
            ))}
          </ul>
        )}
        <button className="link" onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Nur trainierte zeigen' : 'Alle 16 Muskeln zeigen'}
        </button>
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
            Orientierung {WEEKLY_RANGE.low}–{WEEKLY_RANGE.high}
          </span>
        </div>
        <p className="muted small">Hauptmuskel = 1 Satz, Hilfsmuskel = ½ Satz. Der Bereich ist eine grobe Richtschnur für Muskelaufbau, kein Muss.</p>
      </Card>

      <MonthReport sets={sets} month={month} today={today} targetsOf={targetsOf} onMonth={setMonth} onExercise={setExercise} />


      {exercise && <TechniqueSheet name={exercise} search={exercise} onClose={() => setExercise(null)} />}
    </>
  );
}

function MonthReport({
  sets,
  month,
  today,
  targetsOf,
  onMonth,
  onExercise,
}: {
  sets: WorkoutSet[];
  month: string;
  today: string;
  targetsOf: (e: string) => Targets;
  onMonth: (m: string) => void;
  onExercise: (e: string) => void;
}) {
  const stats = (m: string) => {
    const xs = sets.filter((s) => s.done && s.date.startsWith(m));
    return { trainings: new Set(xs.map((s) => s.date)).size, sets: xs.length, volume: xs.reduce((t, s) => t + s.weight * s.reps, 0) };
  };
  const a = stats(month);
  const b = stats(shiftMonth(month, -1));
  const prs = recordEvents(sets).filter((e) => e.date.startsWith(month));
  const [allPrs, setAllPrs] = useState(false);
  const counts: RegionCounts = regionSets(sets, `${month}-01`, `${month}-31`, targetsOf);
  const radar = radarValues(counts);
  const total = radar.reduce((t, v) => t + v, 0);
  const diff = (x: number, y: number) => (y ? ` (${x >= y ? '+' : '−'}${fmt(Math.abs(x - y))})` : '');
  const isCurrent = month >= monthOf(today);

  return (
    <Card title="Monatsbericht" icon="calendar">
      <div className="month-nav">
        <button className="icon" aria-label="Vorheriger Monat" onClick={() => onMonth(shiftMonth(month, -1))}>
          ‹
        </button>
        <strong>{monthName(month)}</strong>
        <button className="icon" aria-label="Nächster Monat" disabled={isCurrent} onClick={() => onMonth(shiftMonth(month, 1))}>
          ›
        </button>
      </div>
      {a.sets === 0 ? (
        <Empty>In diesem Monat wurde nicht trainiert.</Empty>
      ) : (
        <>
          <div className="stats">
            <Stat label="Trainings" value={`${a.trainings}${diff(a.trainings, b.trainings)}`} />
            <Stat label="Sätze" value={`${a.sets}${diff(a.sets, b.sets)}`} />
            <Stat label="Volumen" value={`${fmt(a.volume / 1000, 1)} t`} />
            <Stat label="Bestleistungen" value={String(prs.length)} />
          </div>
          <h3>Verteilung</h3>
          <ul className="share-list">
            {RADAR_GROUPS.map(([label], i) => (
              <li key={label}>
                <span>{label}</span>
                <span className="bar-track">
                  <span className="bar-fill" style={{ width: `${total ? (radar[i]! / total) * 100 : 0}%` }} />
                </span>
                <span className="num muted">{total ? fmt((radar[i]! / total) * 100) : 0} %</span>
              </li>
            ))}
          </ul>
          {prs.length > 0 && (
            <>
              <h3>Neue Bestleistungen</h3>
              <ul className="pick-list stacked">
                {latestPerExercise(prs)
                  .slice(0, allPrs ? undefined : 5)
                  .map((e) => (
                  <li key={e.exercise}>
                    <button onClick={() => onExercise(e.exercise)}>
                      <span>🏆 {e.exercise}</span>
                      <span className="muted small">
                        {kg(e.weight)} × {e.reps} · ca. 1RM {kg(e.e1rm)} · {shortDate(e.date)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {latestPerExercise(prs).length > 5 && (
                <button className="link" onClick={() => setAllPrs((v) => !v)}>
                  {allPrs ? 'Weniger zeigen' : `Alle ${latestPerExercise(prs).length} zeigen`}
                </button>
              )}
            </>
          )}
          <p className="muted small">In Klammern: Unterschied zum Vormonat.</p>
        </>
      )}
    </Card>
  );
}

const latestPerExercise = <T extends { exercise: string; date: string }>(xs: T[]): T[] => {
  const m = new Map<string, T>();
  for (const x of xs) m.set(x.exercise, x);
  return [...m.values()].sort((a, b) => b.date.localeCompare(a.date));
};

export function RecordsList({ sets, onOpen }: { sets: WorkoutSet[]; onOpen: (e: string) => void }) {
  const [q, setQ] = useState('');
  const rows = recordsTable(sets).filter((r) => !q.trim() || r.exercise.toLowerCase().includes(q.trim().toLowerCase()));
  if (!sets.some((s) => s.done)) return <EmptyState icon="trophy" title="Noch keine Rekorde" text="Jeder Satz, den du abhakst, zählt hier mit." />;
  return (
    <>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Übung suchen" aria-label="Rekorde durchsuchen" />
      <ul className="pick-list stacked records-list">
        {rows.map((r) => (
          <li key={r.exercise}>
            <button onClick={() => onOpen(r.exercise)}>
              <span>{r.exercise}</span>
              <span className="muted small">
                {r.heaviest && r.heaviest.weight > 0
                  ? `${kg(r.heaviest.weight)} × ${r.heaviest.reps} · ca. 1RM ${kg(r.bestE1rm?.value ?? 0)}`
                  : `${r.mostReps?.reps ?? 0} Wdh.`}{' '}
                · {r.sessions} {r.sessions === 1 ? 'Training' : 'Trainings'} · zuletzt {shortDate(r.lastDate)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="muted small">Tippe eine Übung an für Verlauf, Diagramm und alle Rekorde.</p>
    </>
  );
}

/** Netzdiagramm mit sechs Achsen; Werte werden auf das Maximum beider Zeiträume skaliert. */
function Radar({ current, previous }: { current: number[]; previous: number[] }) {
  const n = RADAR_GROUPS.length;
  const C = 130;
  const R = 92;
  const max = Math.max(1, ...current, ...previous);
  const pt = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    const r = (v / max) * R;
    return [C + Math.cos(a) * r, C + Math.sin(a) * r] as const;
  };
  const poly = (vals: number[]) => vals.map((v, i) => pt(i, v).join(',')).join(' ');
  const label = RADAR_GROUPS.map(([l], i) => `${l} ${num(current[i]!)}`).join(', ');
  return (
    <svg className="radar" viewBox="0 0 260 260" role="img" aria-label={`Sätze: ${label}`}>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <polygon key={f} className="grid" points={poly(Array(n).fill(max * f))} />
      ))}
      {RADAR_GROUPS.map(([l], i) => {
        const [x, y] = pt(i, max);
        const [lx, ly] = pt(i, max * 1.2);
        return (
          <g key={l}>
            <line className="grid" x1={C} y1={C} x2={x} y2={y} />
            <text x={lx} y={ly + 4} textAnchor="middle" className="axis">
              {l}
            </text>
          </g>
        );
      })}
      <polygon className="radar-prev" points={poly(previous)} />
      <polygon className="radar-cur" points={poly(current)} />
      {current.map((v, i) => {
        const [x, y] = pt(i, v);
        return <circle key={i} className="pt" cx={x} cy={y} r={3} />;
      })}
    </svg>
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
          {shortDate(first.date)}
        </text>
        <text x={W - pad.r} y={H - 4} textAnchor="end" className="axis">
          {shortDate(last.date)}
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
