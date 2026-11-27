import { useLiveQuery } from 'dexie-react-hooks';
import { db, saveSettings } from './db';
import { carbsForTarget, weekReview } from './calc';
import { addDays, todayISO } from './dates';
import type { Settings } from './types';
import { Card, Stat, fmt } from './components';

export function WeekScreen({ settings }: { settings: Settings }) {
  const today = todayISO();
  const from = addDays(today, -20);
  const data = useLiveQuery(
    async () => ({
      sets: await db.sets.where('date').between(addDays(today, -6), today, true, true).toArray(),
      meals: await db.meals.where('date').between(addDays(today, -6), today, true, true).toArray(),
      body: await db.body.where('date').between(from, today, true, true).toArray(),
    }),
    [today, from],
  );

  if (!data) return null;
  const weights = data.body.flatMap((b) => (b.weight !== undefined ? [{ date: b.date, weight: b.weight }] : []));
  const planned = Object.values(settings.schedule).filter(Boolean).length || 4;
  const r = weekReview({ today, sets: data.sets, meals: data.meals, weights, settings, plannedTrainings: planned });

  const apply = async () => {
    const kcal = settings.kcal + r.kcalAdjustment;
    await saveSettings({ kcal, carbs: carbsForTarget(kcal, settings.protein, settings.fat) });
  };

  return (
    <>
      <Card tone="hero">
        <p className="eyebrow">Letzte 7 Tage</p>
        <h1>
          {r.trainings} / {planned} Trainings
        </h1>
        <p className="hero-sub">Essen an {r.loggedFoodDays} von 7 Tagen eingetragen</p>
      </Card>
      <Card>
        <div className="stats">
          <Stat label="Ø kcal" value={fmt(r.avgKcal)} />
          <Stat label="Ø Protein" value={r.avgProtein === null ? '–' : `${fmt(r.avgProtein)} g`} />
          <Stat
            label="Trend pro Woche"
            value={r.trendChange === null ? '–' : `${r.trendChange >= 0 ? '+' : ''}${fmt(r.trendChange, 2)} kg`}
          />
          <Stat label="Ziel" value={`${fmt(settings.kcal)} kcal`} />
        </div>
      </Card>
      <Card title="Empfehlung">
        <ul className="recs">
          {r.recommendations.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        {r.kcalAdjustment !== 0 && (
          <button className="primary" onClick={apply}>
            Übernehmen: {r.kcalAdjustment > 0 ? '+' : ''}
            {r.kcalAdjustment} kcal
          </button>
        )}
      </Card>
    </>
  );
}
