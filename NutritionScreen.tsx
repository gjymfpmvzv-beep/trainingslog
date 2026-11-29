import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db, saveSettings } from './db';
import { sumMacros } from './calc';
import { addDays, formatDay, todayISO } from './dates';
import { OFF_ATTRIBUTION, SLOT_LABELS, SLOT_SHARE, copyMeals, dayDetails, slotFromTime, slotOf, timeOf } from './food';
import { RecipeBrowser } from './RecipeBrowser';
import { EditMeal } from './FoodSheets';
import { AddFood } from './AddFood';
import { NutritionStats } from './NutritionStats';
import { Modal } from './Modal';
import { toast } from './toast';
import { Card, fmt } from './components';
import { Icon } from './icons';
import { formatDuration, useNow } from './SessionSummary';
import { MEAL_SLOTS, type Fast, type Meal, type MealSlot, type Settings, type WaterEntry } from './types';

type Sheet = null | { add: MealSlot } | { edit: Meal } | 'stats' | 'recipes';

export function NutritionScreen({ settings }: { settings: Settings }) {
  const today = todayISO();
  const [date, setDate] = useState(today);
  const [sheet, setSheet] = useState<Sheet>(null);
  const meals = useLiveQuery(() => db.meals.where('date').equals(date).sortBy('createdAt'), [date], [] as Meal[]);
  const yesterday = useLiveQuery(() => db.meals.where('date').equals(addDays(date, -1)).toArray(), [date], [] as Meal[]);
  const steps = useLiveQuery(() => db.steps.get(date), [date]);
  const body = useLiveQuery(() => db.body.orderBy('date').last(), []);
  const day = useLiveQuery(() => db.days.get(date), [date]);
  const t = sumMacros(meals);
  const left = settings.kcal - t.kcal;

  // Nur zur Info: grobe Schätzung aus Schritten und Trainingsdauer (wird NICHT zum Ziel addiert).
  const weight = body?.weight ?? 80;
  const trainMin = day?.startedAt && day.endedAt ? (day.endedAt - day.startedAt) / 60000 : 0;
  const burned = Math.round((steps?.steps ?? 0) * 0.0005 * weight + trainMin * 5);

  const copyYesterday = async () => {
    const base = date === today ? Date.now() : new Date(`${date}T12:00:00`).getTime();
    await db.meals.bulkAdd(copyMeals(yesterday, date, base).map((m, i) => ({ ...m, slot: slotOf(yesterday[i] ?? m) })));
    toast(`${yesterday.length} Einträge von gestern übernommen`);
  };

  return (
    <>
      <header className="page-head">
        <h1 className="page-title">Ernährung</h1>
        <div className="day-nav">
          <button className="icon" aria-label="Vorheriger Tag" onClick={() => setDate(addDays(date, -1))}>
            ‹
          </button>
          <button className="link plain" onClick={() => setDate(today)}>
            {date === today ? `Heute · ${formatDay(date)}` : formatDay(date)}
          </button>
          <button className="icon" aria-label="Nächster Tag" disabled={date >= today} onClick={() => setDate(addDays(date, 1))}>
            ›
          </button>
        </div>
      </header>

      <Card>
        <div className="ring-row">
          <div className="ring-side">
            <strong>{fmt(t.kcal)}</strong>
            <span className="muted small">gegessen</span>
          </div>
          <Ring value={t.kcal} goal={settings.kcal} label={left >= 0 ? 'übrig' : 'drüber'} center={fmt(Math.abs(left))} />
          <div className="ring-side">
            <strong>{burned ? `≈ ${fmt(burned)}` : '–'}</strong>
            <span className="muted small">verbrannt*</span>
          </div>
        </div>
        <div className="macro-row">
          <MacroBar label="Kohlenhydrate" value={t.carbs} goal={settings.carbs} />
          <MacroBar label="Eiweiß" value={t.protein} goal={settings.protein} />
          <MacroBar label="Fett" value={t.fat} goal={settings.fat} />
        </div>
        <p className="muted small">*Grobe Schätzung aus Schritten und Training, nur zur Info. Dein Kalorienziel kommt aus dem Wochen-Check-in, der den echten Verbrauch schon enthält.</p>
      </Card>

      {MEAL_SLOTS.map((s) => {
        const items = meals.filter((m) => slotOf(m) === s);
        const sum = items.reduce((a, m) => a + m.kcal, 0);
        const goal = Math.round(settings.kcal * SLOT_SHARE[s]);
        return (
          <section key={s} className="card slot">
            <div className="slot-head">
              <div>
                <h2>{SLOT_LABELS[s]}</h2>
                <span className="muted small">
                  {fmt(sum)} / {fmt(goal)} kcal
                </span>
              </div>
              <button className="slot-add" aria-label={`${SLOT_LABELS[s]} hinzufügen`} onClick={() => setSheet({ add: s })}>
                <Icon name="plus" size={22} />
              </button>
            </div>
            {items.length > 0 && (
              <ul className="timeline">
                {items.map((m) => (
                  <li key={m.id}>
                    <button onClick={() => setSheet({ edit: m })}>
                      <span className="muted time">{timeOf(m.createdAt)}</span>
                      <span className="food-text">
                        <span>{m.name}</span>
                        <span className="muted small">
                          {m.grams ? `${fmt(m.grams)} g · ` : ''}
                          {fmt(m.protein)} g P · {fmt(m.carbs)} g K · {fmt(m.fat)} g F
                        </span>
                      </span>
                      <strong className="num">{fmt(m.kcal)}</strong>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
      {yesterday.length > 0 && meals.length === 0 && (
        <button className="secondary block" onClick={copyYesterday}>
          Alles vom Vortag übernehmen ({yesterday.length})
        </button>
      )}

      <WaterCard date={date} settings={settings} />
      <FastCard settings={settings} />
      <DetailsCard meals={meals} />

      <nav className="card list-links" aria-label="Mehr zur Ernährung">
        <button onClick={() => setSheet('recipes')}>
          <Icon name="food" size={20} /> <span>Rezepte, Wochenplan und Einkauf</span> <Icon name="chevron" size={18} />
        </button>
        <button onClick={() => setSheet('stats')}>
          <Icon name="chart" size={20} /> <span>Auswertung: Woche und Monat</span> <Icon name="chevron" size={18} />
        </button>
      </nav>
      <p className="muted small attribution">{OFF_ATTRIBUTION}</p>

      {sheet && typeof sheet === 'object' && 'add' in sheet && (
        <Modal title={`${SLOT_LABELS[sheet.add]} hinzufügen`} onClose={() => setSheet(null)}>
          <AddFood
            slot={sheet.add}
            date={date}
            settings={settings}
            openKcal={Math.max(0, left)}
            openProtein={Math.max(0, settings.protein - t.protein)}
            onDone={() => setSheet(null)}
          />
        </Modal>
      )}
      {sheet && typeof sheet === 'object' && 'edit' in sheet && (
        <Modal title={sheet.edit.name} onClose={() => setSheet(null)}>
          <EditMeal meal={sheet.edit} onDone={() => setSheet(null)} />
        </Modal>
      )}
      {sheet === 'recipes' && (
        <Modal title="Rezepte" onClose={() => setSheet(null)}>
          <RecipeBrowser
            openKcal={Math.max(0, left)}
            openProtein={Math.max(0, settings.protein - t.protein)}
            onLog={async (m) => {
              const at = date === today ? Date.now() : new Date(`${date}T12:00:00`).getTime();
              await db.meals.add({ ...m, date, createdAt: at, slot: slotFromTime(at) });
              toast(`Eingetragen: ${m.name}`);
              setSheet(null);
            }}
          />
        </Modal>
      )}
      {sheet === 'stats' && (
        <Modal title="Auswertung" onClose={() => setSheet(null)}>
          <NutritionStats settings={settings} />
        </Modal>
      )}
    </>
  );
}

function Ring({ value, goal, center, label }: { value: number; goal: number; center: string; label: string }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const pct = goal > 0 ? Math.min(1, value / goal) : 0;
  const over = value > goal;
  return (
    <div className="ring" role="img" aria-label={`${center} kcal ${label}`}>
      <svg viewBox="0 0 120 120">
        <circle className="ring-bg" cx="60" cy="60" r={r} />
        {pct > 0 && <circle className={over ? 'ring-fg over' : 'ring-fg'} cx="60" cy="60" r={r} strokeDasharray={`${c * pct} ${c}`} transform="rotate(-90 60 60)" />}
      </svg>
      <div className="ring-center">
        <strong>{center}</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}

function MacroBar({ label, value, goal }: { label: string; value: number; goal: number }) {
  const pct = goal > 0 ? Math.min(100, (value / goal) * 100) : 0;
  return (
    <div className="macro-bar">
      <span className="muted small">{label}</span>
      <span className="macro-track">
        <i style={{ width: `${pct}%` }} />
      </span>
      <span className="small num">
        {fmt(value)} / {fmt(goal)} g
      </span>
    </div>
  );
}

/** Wasser: Gläser antippen, Tagesziel einstellbar. */
function WaterCard({ date, settings }: { date: string; settings: Settings }) {
  const row = useLiveQuery(() => db.water.get(date), [date]);
  const ml = row?.ml ?? 0;
  const goal = settings.waterGoal || 2500;
  const add = async (d: number) => {
    const next: WaterEntry = { date, ml: Math.max(0, ml + d) };
    await db.water.put(next);
  };
  const glasses = Math.ceil(goal / 250);
  const filled = Math.floor(ml / 250);
  return (
    <Card title="Wasser" icon="heart" action={<span className="muted small">{fmt(ml)} / {fmt(goal)} ml</span>}>
      <div className="glasses" role="group" aria-label="Gläser à 250 ml">
        {Array.from({ length: glasses }, (_, i) => (
          <button key={i} className={i < filled ? 'glass on' : 'glass'} aria-label={`${i + 1}. Glas`} onClick={() => add(i < filled ? -250 : 250)} />
        ))}
      </div>
      <div className="button-row">
        <button className="secondary" onClick={() => add(250)}>
          + 250 ml
        </button>
        <button className="secondary" onClick={() => add(500)}>
          + 500 ml
        </button>
        <button className="secondary" disabled={!ml} onClick={() => add(-250)}>
          − 250 ml
        </button>
      </div>
      <label className="inline-label">
        Tagesziel
        <select value={goal} onChange={(e) => saveSettings({ waterGoal: Number(e.target.value) })}>
          {[1500, 2000, 2500, 3000, 3500, 4000].map((g) => (
            <option key={g} value={g}>
              {fmt(g / 1000, 1)} l
            </option>
          ))}
        </select>
      </label>
      <p className="muted small">Richtwert für Männer: etwa 2,5 l Wasser am Tag aus Getränken und Essen (EFSA), bei Training und Hitze mehr.</p>
    </Card>
  );
}

const PLANS = [12, 14, 16, 18, 20];

/** Intervallfasten: Start/Ende, Fortschritt zum Ziel, letzte Fastenphasen. */
function FastCard({ settings }: { settings: Settings }) {
  const fasts = useLiveQuery(() => db.fasts.orderBy('start').reverse().limit(8).toArray(), [], [] as Fast[]);
  const running = fasts.find((f) => f.end === undefined);
  const now = useNow(Boolean(running));
  const goalH = running?.goalHours ?? settings.fastHours ?? 16;
  const elapsed = running ? now - running.start : 0;
  const pct = Math.min(100, (elapsed / (goalH * 3600000)) * 100);
  const start = async () => {
    await db.fasts.add({ start: Date.now(), goalHours: settings.fastHours || 16 });
    toast(`Fasten gestartet (${settings.fastHours || 16}:${24 - (settings.fastHours || 16)})`);
  };
  const stop = async () => {
    if (running?.id === undefined) return;
    if (elapsed < 60000) {
      await db.fasts.delete(running.id);
      return toast('Fasten abgebrochen');
    }
    await db.fasts.update(running.id, { end: Date.now() });
    toast(`Fasten beendet nach ${formatDuration(elapsed)}`);
  };
  const done = fasts.filter((f) => f.end !== undefined).slice(0, 5);
  return (
    <Card title="Intervallfasten" icon="clock">
      {running ? (
        <>
          <p className="fast-time">
            <strong>{formatDuration(elapsed)}</strong> <span className="muted">von {goalH} h</span>
          </p>
          <div className="meter-track" aria-hidden="true">
            <i className={pct >= 100 ? 'done' : ''} style={{ width: `${pct}%` }} />
          </div>
          <p className="muted small">
            Ende geplant: {new Date(running.start + goalH * 3600000).toLocaleString('de-DE', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}
          </p>
          <button className="primary block" onClick={stop}>
            Fasten beenden
          </button>
        </>
      ) : (
        <>
          <div className="chips wrap" role="group" aria-label="Fastenplan">
            {PLANS.map((h) => (
              <button key={h} className="chip" aria-pressed={(settings.fastHours || 16) === h} onClick={() => saveSettings({ fastHours: h })}>
                {h}:{24 - h}
              </button>
            ))}
          </div>
          <button className="secondary block" onClick={start}>
            <Icon name="play" size={18} /> Fasten jetzt starten
          </button>
        </>
      )}
      {done.length > 0 && (
        <ul className="fast-list">
          {done.map((f) => {
            const h = (f.end! - f.start) / 3600000;
            return (
              <li key={f.id}>
                <span className="muted small">{new Date(f.start).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                <span className={h >= f.goalHours ? 'ok' : ''}>
                  {fmt(h, 1)} h {h >= f.goalHours ? '✓' : `(Ziel ${f.goalHours} h)`}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <p className="muted small">Optional. Für Muskelaufbau zählen Kalorien und Protein über den Tag – Fasten ist dafür nicht nötig.</p>
    </Card>
  );
}

const DETAIL_LABELS = { fiber: 'Ballaststoffe', sugar: 'Zucker', satFat: 'Gesättigte Fette', salt: 'Salz' } as const;
const DETAIL_HINT = { fiber: 'Richtwert ≥ 30 g', sugar: 'Freier Zucker möglichst < 50 g', satFat: 'Möglichst < 10 % der kcal', salt: 'Richtwert < 6 g' } as const;

function DetailsCard({ meals }: { meals: Meal[] }) {
  const d = dayDetails(meals);
  const any = Object.values(d).some((x) => x.count > 0);
  return (
    <details className="card details-card">
      <summary>
        <Icon name="list" size={20} /> Nährwert-Details
      </summary>
      {any ? (
        <table>
          <tbody>
            {(Object.keys(DETAIL_LABELS) as (keyof typeof DETAIL_LABELS)[]).map((k) => (
              <tr key={k}>
                <td>
                  {DETAIL_LABELS[k]}
                  <br />
                  <span className="muted small">{DETAIL_HINT[k]}</span>
                </td>
                <td className="num">{d[k].count ? `${fmt(d[k].sum, d[k].sum < 1 ? 2 : 1)} g` : '–'}</td>
                <td className="num muted small">
                  {d[k].count}/{meals.length}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="muted small">Keine Detailwerte für diesen Tag. Sie kommen mit Lebensmitteln aus Barcode und Open Food Facts.</p>
      )}
      <p className="muted small">Rechte Spalte: Einträge mit Wert / alle Einträge. Fehlende Werte zählen nicht mit.</p>
    </details>
  );
}
