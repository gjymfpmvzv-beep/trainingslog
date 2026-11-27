import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { bestSets, weightTrend } from '../domain/calc';
import { formatDay } from '../domain/dates';
import { MEASURE_KEYS, MEASURE_LABELS } from '../domain/types';
import { Card, Empty, Stat, Upcoming, fmt } from '../ui/components';
import { WeightChart } from '../ui/WeightChart';

export function ProgressScreen() {
  const body = useLiveQuery(() => db.body.orderBy('date').toArray(), [], []);
  const sets = useLiveQuery(() => db.sets.toArray(), [], []);

  const weights = body.flatMap((b) => (b.weight !== undefined ? [{ date: b.date, weight: b.weight }] : []));
  const trend = weightTrend(weights);
  const latest = trend[trend.length - 1];
  const latestMeasures = [...body].reverse().find((b) => Object.keys(b.measures).length);
  const prs = bestSets(sets);

  return (
    <>
      <Card tone="hero">
        <p className="eyebrow">Gewichtstrend</p>
        <h1>{latest ? `${fmt(latest.trend, 1)} kg` : '–'}</h1>
        <p className="hero-sub">
          {latest ? `Letzte Messung ${fmt(latest.weight, 1)} kg am ${formatDay(latest.date)}` : 'Noch keine Messung'}
        </p>
      </Card>
      <Card title="Verlauf">
        <WeightChart points={trend} />
      </Card>
      <Card title="Körpermaße">
        {latestMeasures ? (
          <div className="stats">
            {MEASURE_KEYS.map((k) => (
              <Stat key={k} label={MEASURE_LABELS[k]} value={latestMeasures.measures[k] ? `${fmt(latestMeasures.measures[k], 1)} cm` : '–'} />
            ))}
          </div>
        ) : (
          <Empty>Noch keine Maße eingetragen.</Empty>
        )}
      </Card>
      <Card title="Bestleistungen">
        {prs.length ? (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Übung</th>
                  <th className="num">Bester Satz</th>
                  <th className="num">ca. 1RM</th>
                </tr>
              </thead>
              <tbody>
                {prs.map((p) => (
                  <tr key={p.exercise}>
                    <td>{p.exercise}</td>
                    <td className="num">
                      {fmt(p.set.weight, 1)}×{p.set.reps}
                    </td>
                    <td className="num">{fmt(p.e1rm, 1)} kg</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>Erscheint nach dem ersten Training.</Empty>
        )}
      </Card>
      <Upcoming>Eintragen, Fortschrittsfotos und Kraftverlauf pro Übung kommen in Phase 4.</Upcoming>
    </>
  );
}
