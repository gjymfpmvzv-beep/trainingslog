import { useLiveQuery } from 'dexie-react-hooks';
import { db, saveSettings } from './db';
import { carbsForTarget, weekReview, weeklyTrend, weightTrend } from './calc';
import { addDays, formatDay, todayISO } from './dates';
import { checkinDue, confidenceLabel, estimateTdee, formulaTdee, goalOffset, targetKcal } from './energy';
import { WEEKDAY_NAMES } from './reminders';
import type { CheckIn, Settings } from './types';
import { Card, Stat, fmt } from './components';
import { toast } from './toast';

const GOAL_TEXT = { gain: 'Aufbau', maintain: 'Halten', cut: 'Definition' } as const;

export function WeekScreen({ settings }: { settings: Settings }) {
  const today = todayISO();
  const data = useLiveQuery(
    async () => ({
      sets: await db.sets.where('date').between(addDays(today, -6), today, true, true).toArray(),
      meals: await db.meals.where('date').between(addDays(today, -30), today, true, true).toArray(),
      body: await db.body.where('date').between(addDays(today, -60), today, true, true).toArray(),
      checkins: await db.checkins.orderBy('date').toArray(),
    }),
    [today],
  );

  if (!data) return null;
  const weights = data.body.flatMap((b) => (b.weight !== undefined ? [{ date: b.date, weight: b.weight }] : []));
  const planned = Object.values(settings.schedule).filter(Boolean).length || 4;
  const weekMeals = data.meals.filter((m) => m.date >= addDays(today, -6));
  const r = weekReview({ today, sets: data.sets, meals: weekMeals, weights, settings, plannedTrainings: planned });
  // Kalorien-Anpassung übernimmt jetzt der Check-in; hier nur die übrigen Hinweise.
  const recs = r.recommendations.filter((t) => !/^(Gewicht stagniert|Zunahme zu schnell|Tempo passt)/.test(t));

  const trend = weightTrend(weights);
  const weekly = weeklyTrend(weights, today);
  const currentWeight = trend[trend.length - 1]?.trend ?? 88;
  const last = data.checkins[data.checkins.length - 1];
  // Grundlage ist immer der Check-in VOR heute – so ergibt mehrfaches Tippen am selben Tag dasselbe Ergebnis.
  const before = [...data.checkins].reverse().find((c) => c.date < today);
  const doneToday = last?.date === today;
  const prior = before?.tdee ?? formulaTdee(settings, currentWeight, today);
  const est = estimateTdee({ today, meals: data.meals, weights, prior });
  const newKcal = targetKcal(est.tdee, settings.goal, settings.rate);
  const due = checkinDue(last, today, settings.checkinDay);
  const unchanged = newKcal === settings.kcal;

  const apply = async () => {
    const entry: CheckIn = {
      date: today,
      tdee: est.tdee,
      kcal: newKcal,
      trend: Math.round(currentWeight * 10) / 10,
      ...(est.intakeAvg !== null ? { intakeAvg: Math.round(est.intakeAvg) } : {}),
    };
    await db.checkins.put(entry);
    await saveSettings({ kcal: newKcal, carbs: carbsForTarget(newKcal, settings.protein, settings.fat) });
    toast(`Neues Ziel: ${fmt(newKcal)} kcal`);
  };

  const offset = goalOffset(settings.goal, settings.rate);

  return (
    <>
      <Card title="Letzte 7 Tage" icon="calendar">
        <div className="stats">
          <Stat label="Trainings" value={`${r.trainings} / ${planned}`} />
          <Stat label="Essen eingetragen" value={`${r.loggedFoodDays} von 7 Tagen`} />
        </div>
      </Card>

      <Card title={due ? 'Wochen-Check-in fällig' : 'Wochen-Check-in'} icon="flag">
        <div className="stats">
          <Stat label="Geschätzter Verbrauch" value={`${fmt(est.tdee)} kcal`} />
          <Stat label="Neues Ziel" value={`${fmt(newKcal)} kcal`} />
          <Stat label="Aktuelles Ziel" value={`${fmt(settings.kcal)} kcal`} />
          <Stat label="Sicherheit" value={confidenceLabel(est.confidence)} />
        </div>
        <p className="muted small">
          Ziel {GOAL_TEXT[settings.goal]}
          {settings.goal !== 'maintain' && `, ${fmt(settings.rate, 2)} kg pro Woche (${offset > 0 ? '+' : ''}${fmt(offset)} kcal/Tag)`}. Grundlage: letzte{' '}
          {est.windowDays} Tage, {est.loggedDays} Tage mit Essen, {est.weighIns} Wiegungen
          {weekly !== null && `, Trend ${weekly >= 0 ? '+' : ''}${fmt(weekly, 2)} kg/Woche`}
          {est.intakeAvg !== null && `, Ø ${fmt(est.intakeAvg)} kcal gegessen`}.
        </p>
        {est.confidence < 0.35 && (
          <p className="muted small">
            Noch wenig Daten: Die Schätzung stützt sich vor allem auf {last ? 'den letzten Check-in' : 'die Formel aus deinem Profil (Profil → Ziele)'}. Je mehr Tage
            du Essen einträgst und dich wiegst (ideal täglich), desto genauer wird sie. Tage unter 800 kcal zählen als unvollständig und werden ignoriert.
          </p>
        )}
        <button className={due ? 'primary block' : 'block'} disabled={(unchanged && !due) || (doneToday && unchanged)} onClick={apply}>
          {doneToday && unchanged ? 'Heute erledigt ✓' : unchanged ? 'Check-in speichern (Ziel bleibt)' : `Übernehmen: ${fmt(newKcal)} kcal`}
        </button>
        <p className="muted small">
          Check-in-Tag: {WEEKDAY_NAMES[settings.checkinDay]}
          {before ? ` · letzter am ${formatDay(before.date)}` : ''}. Pro Check-in ändert sich der Verbrauch um höchstens 350 kcal.
        </p>
      </Card>

      <Card>
        <div className="stats">
          <Stat label="Ø kcal" value={fmt(r.avgKcal)} />
          <Stat label="Ø Protein" value={r.avgProtein === null ? '–' : `${fmt(r.avgProtein)} g`} />
          <Stat label="Trend pro Woche" value={r.trendChange === null ? '–' : `${r.trendChange >= 0 ? '+' : ''}${fmt(r.trendChange, 2)} kg`} />
          <Stat label="Ziel" value={`${fmt(settings.kcal)} kcal`} />
        </div>
      </Card>
      {recs.length > 0 && (
        <Card title="Hinweise" icon="bell">
          <ul className="recs">
            {recs.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </Card>
      )}
      {data.checkins.length > 1 && (
        <Card title="Bisherige Check-ins" icon="list">
          <table>
            <tbody>
              {[...data.checkins]
                .reverse()
                .slice(0, 8)
                .map((c) => (
                  <tr key={c.date}>
                    <td>{formatDay(c.date)}</td>
                    <td className="num">{fmt(c.tdee)} kcal Verbrauch</td>
                    <td className="num">Ziel {fmt(c.kcal)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
