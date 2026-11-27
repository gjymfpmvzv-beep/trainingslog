import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { sumMacros } from '../domain/calc';
import { formatDay, todayISO } from '../domain/dates';
import type { Settings } from '../domain/types';
import { Card, Empty, Meter, Upcoming, fmt } from '../ui/components';

export function NutritionScreen({ settings }: { settings: Settings }) {
  const today = todayISO();
  const meals = useLiveQuery(() => db.meals.where('date').equals(today).sortBy('createdAt'), [today], []);
  const t = sumMacros(meals);
  const open = Math.max(0, settings.kcal - t.kcal);

  return (
    <>
      <header className="screen-head">
        <span className="muted">{formatDay(today)}</span>
      </header>
      <Card tone="hero">
        <p className="eyebrow">Noch offen</p>
        <h1>{fmt(open)} kcal</h1>
        <p className="hero-sub">Protein noch {fmt(Math.max(0, settings.protein - t.protein))} g</p>
      </Card>
      <Card>
        <Meter label="Kalorien" value={t.kcal} target={settings.kcal} unit="kcal" />
        <Meter label="Protein" value={t.protein} target={settings.protein} unit="g" />
        <Meter label="Kohlenhydrate" value={t.carbs} target={settings.carbs} unit="g" />
        <Meter label="Fett" value={t.fat} target={settings.fat} unit="g" />
      </Card>
      <Upcoming>Eintragen mit Suche, Barcode-Scan und eigenen Rezepten kommt in Phase 3.</Upcoming>
      <Card title="Heute gegessen">
        {meals.length ? (
          <table>
            <tbody>
              {meals.map((m) => (
                <tr key={m.id}>
                  <td>{m.name}</td>
                  <td className="num">{fmt(m.kcal)} kcal</td>
                  <td className="num">{fmt(m.protein)} g P</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty>Für heute noch nichts eingetragen.</Empty>
        )}
      </Card>
    </>
  );
}
