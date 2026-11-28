import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from './db';
import { sumMacros } from './calc';
import { addDays, formatDay, todayISO } from './dates';
import { OFF_ATTRIBUTION, copyMeals, frequentMeals, macrosFor, recipeTotals, timeOf } from './food';
import { EditMeal, FoodPicker, QuickAdd } from './FoodSheets';
import { Recipes } from './RecipeSheets';
import { FoodPhoto } from './FoodPhoto';
import { Modal } from './Modal';
import { toast } from './toast';
import { Card, Empty, Meter, fmt } from './components';
import type { Food, Meal, Settings } from './types';

type Sheet = null | 'search' | 'scan' | 'quick' | 'recipes' | 'photo' | { edit: Meal };

export function NutritionScreen({ settings }: { settings: Settings }) {
  const today = todayISO();
  const [date, setDate] = useState(today);
  const [sheet, setSheet] = useState<Sheet>(null);
  const meals = useLiveQuery(() => db.meals.where('date').equals(date).sortBy('createdAt'), [date], [] as Meal[]);
  const yesterday = useLiveQuery(() => db.meals.where('date').equals(addDays(date, -1)).toArray(), [date], [] as Meal[]);
  const recent = useLiveQuery(() => db.meals.where('date').between(addDays(today, -30), today, true, true).toArray(), [today], [] as Meal[]);
  const t = sumMacros(meals);
  const open = Math.max(0, settings.kcal - t.kcal);
  const frequent = frequentMeals(recent.filter((m) => m.source !== 'quick' && (m.source !== 'import' || m.foodCode)));

  /** Uhrzeit: heute = jetzt, an anderen Tagen 12 Uhr (+ Reihenfolge). */
  const stamp = () => (date === today ? Date.now() : new Date(`${date}T12:00:00`).getTime() + meals.length);

  const add = async (meal: Omit<Meal, 'id' | 'date' | 'createdAt'>) => {
    await db.meals.add({ ...meal, date, createdAt: stamp() });
    toast(`${meal.name}: ${fmt(meal.kcal)} kcal eingetragen`);
  };

  const addFood = async (food: Food, grams: number) => {
    await add({ name: food.name, ...macrosFor(food.per100, grams), grams, source: 'food-db', foodCode: food.code, per100: food.per100 });
    setSheet(null);
  };

  const repeat = async (m: Meal) => {
    const { id: _id, date: _d, createdAt: _c, ...rest } = m;
    await add(rest.per100 && rest.grams ? { ...rest, ...macrosFor(rest.per100, rest.grams) } : rest);
  };

  const copyYesterday = async () => {
    await db.meals.bulkAdd(copyMeals(yesterday, date, stamp()));
    toast(`${yesterday.length} Einträge von gestern übernommen`);
  };

  return (
    <>
      <header className="screen-head row-between">
        <button className="icon" aria-label="Vorheriger Tag" onClick={() => setDate(addDays(date, -1))}>
          ‹
        </button>
        <button className="link plain" onClick={() => setDate(today)}>
          {date === today ? `Heute · ${formatDay(date)}` : formatDay(date)}
        </button>
        <button className="icon" aria-label="Nächster Tag" disabled={date >= today} onClick={() => setDate(addDays(date, 1))}>
          ›
        </button>
      </header>

      <Card tone="hero">
        <p className="eyebrow">Noch offen</p>
        <h1>{fmt(open)} kcal</h1>
        <p className="hero-sub">Protein noch {fmt(Math.max(0, settings.protein - t.protein))} g</p>
      </Card>

      <div className="action-grid">
        <button className="primary" onClick={() => setSheet('search')}>
          Suchen
        </button>
        <button onClick={() => setSheet('scan')}>Scannen</button>
        <button onClick={() => setSheet('quick')}>Schnell</button>
        <button onClick={() => setSheet('recipes')}>Rezepte</button>
        <button onClick={() => setSheet('photo')}>Foto</button>
      </div>

      {frequent.length > 0 && (
        <section className="card">
          <h2>Häufig</h2>
          <div className="chips wrap">
            {frequent.map((f) => (
              <button key={f.key} className="chip" onClick={() => repeat(f.meal)}>
                + {f.name}
                {f.lastGrams ? ` · ${fmt(f.lastGrams)} g` : ''}
              </button>
            ))}
          </div>
        </section>
      )}

      <Card>
        <Meter label="Kalorien" value={t.kcal} target={settings.kcal} unit="kcal" />
        <Meter label="Protein" value={t.protein} target={settings.protein} unit="g" />
        <Meter label="Kohlenhydrate" value={t.carbs} target={settings.carbs} unit="g" />
        <Meter label="Fett" value={t.fat} target={settings.fat} unit="g" />
      </Card>

      <Card title={date === today ? 'Heute gegessen' : 'Gegessen'}>
        {meals.length ? (
          <ul className="timeline">
            {meals.map((m) => (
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
        ) : (
          <Empty>Noch nichts eingetragen.</Empty>
        )}
        {yesterday.length > 0 && meals.length === 0 && (
          <button className="link" onClick={copyYesterday}>
            Alles vom Vortag übernehmen ({yesterday.length})
          </button>
        )}
      </Card>
      <p className="muted small attribution">{OFF_ATTRIBUTION}</p>

      {(sheet === 'search' || sheet === 'scan') && (
        <Modal title="Lebensmittel eintragen" onClose={() => setSheet(null)}>
          <FoodPicker start={sheet} confirmLabel="Eintragen" onPick={addFood} />
        </Modal>
      )}
      {sheet === 'quick' && (
        <Modal title="Schnelleintrag" onClose={() => setSheet(null)}>
          <QuickAdd
            onAdd={async (m) => {
              await add({ ...m, source: 'quick' });
              setSheet(null);
            }}
          />
        </Modal>
      )}
      {sheet === 'recipes' && (
        <Modal title="Rezepte" onClose={() => setSheet(null)}>
          <Recipes
            onLog={async (r, portions) => {
              const totals = recipeTotals(r);
              const grams = Math.round(totals.perServing.grams * portions);
              await add({
                name: portions === 1 ? r.name : `${r.name} (${fmt(portions, portions % 1 ? 1 : 0)} Portionen)`,
                ...macrosFor(totals.per100, grams),
                grams,
                source: 'recipe',
                foodCode: `recipe:${r.id}`,
                per100: totals.per100,
              });
              setSheet(null);
            }}
          />
        </Modal>
      )}
      {sheet === 'photo' && (
        <Modal title="Essen per Foto (KI)" onClose={() => setSheet(null)}>
          <FoodPhoto
            settings={settings}
            onAdd={async (items) => {
              const base = stamp();
              await db.meals.bulkAdd(items.map((m, i) => ({ ...m, date, createdAt: base + i })));
              toast(`${items.length} ${items.length === 1 ? 'Eintrag' : 'Einträge'} aus dem Foto`);
              setSheet(null);
            }}
          />
        </Modal>
      )}
      {sheet && typeof sheet === 'object' && (
        <Modal title={sheet.edit.name} onClose={() => setSheet(null)}>
          <EditMeal meal={sheet.edit} onDone={() => setSheet(null)} />
        </Modal>
      )}
    </>
  );
}
