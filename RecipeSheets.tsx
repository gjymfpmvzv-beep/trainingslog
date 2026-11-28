import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from './db';
import { macrosFor, newId, recipeTotals } from './food';
import { FoodPicker, MacroLine } from './FoodSheets';
import { toast } from './toast';
import { fmt } from './components';
import type { Recipe, RecipeItem } from './types';
import { CATALOG } from './recipeCatalog';
import { RecipeArt } from './RecipeArt';

function Thumb({ r }: { r: Recipe }) {
  const c = r.from ? CATALOG.find((x) => x.id === r.from) : undefined;
  if (c) return <span className="recipe-ph art" aria-hidden="true"><RecipeArt recipe={c} /></span>;
  return <span className="recipe-ph" aria-hidden="true">{r.name.slice(0, 1).toUpperCase()}</span>;
}

/** Foto verkleinern (längste Seite max. 900 px, JPEG), damit es klein in der Datenbank liegt. */
export async function resizeImage(file: File, max = 900): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.75);
  } finally {
    URL.revokeObjectURL(url);
  }
}

type View = { kind: 'list' } | { kind: 'view'; id: string } | { kind: 'edit'; recipe: Recipe };

const emptyRecipe = (): Recipe => ({ id: newId('r'), name: '', items: [], servings: 1, updatedAt: Date.now() });

export function Recipes({ onLog }: { onLog: (recipe: Recipe, portions: number) => void | Promise<void> }) {
  const [view, setView] = useState<View>({ kind: 'list' });
  const recipes = useLiveQuery(() => db.recipes.orderBy('name').toArray(), [], [] as Recipe[]);

  if (view.kind === 'edit') return <RecipeEditor initial={view.recipe} onDone={(id) => setView(id ? { kind: 'view', id } : { kind: 'list' })} />;
  if (view.kind === 'view') {
    const r = recipes.find((x) => x.id === view.id);
    if (!r) return <p className="muted">Rezept nicht gefunden.</p>;
    return <RecipeView recipe={r} onBack={() => setView({ kind: 'list' })} onEdit={() => setView({ kind: 'edit', recipe: r })} onLog={onLog} />;
  }

  return (
    <>
      <button className="primary block" onClick={() => setView({ kind: 'edit', recipe: emptyRecipe() })}>
        + Neues Rezept
      </button>
      {recipes.length ? (
        <ul className="recipe-list">
          {recipes.map((r) => {
            const t = recipeTotals(r);
            return (
              <li key={r.id}>
                <button onClick={() => setView({ kind: 'view', id: r.id })}>
                  {r.photo ? <img src={r.photo} alt="" /> : <Thumb r={r} />}
                  <span className="food-text">
                    <strong>{r.name}</strong>
                    <span className="muted small">
                      Portion: {fmt(t.perServing.kcal)} kcal · {fmt(t.perServing.protein)} g Protein
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted">Noch keine Rezepte. Lege deine Standard-Gerichte einmal an, dann trägst du sie mit einem Tipp ein.</p>
      )}
    </>
  );
}

function RecipeView({
  recipe,
  onBack,
  onEdit,
  onLog,
}: {
  recipe: Recipe;
  onBack: () => void;
  onEdit: () => void;
  onLog: (recipe: Recipe, portions: number) => void | Promise<void>;
}) {
  const [portions, setPortions] = useState(1);
  const t = recipeTotals(recipe);
  const portion = { kcal: t.perServing.kcal * portions, protein: t.perServing.protein * portions, carbs: t.perServing.carbs * portions, fat: t.perServing.fat * portions };
  return (
    <div>
      <div className="row-between">
        <button className="link" onClick={onBack}>
          ← Alle Rezepte
        </button>
        <button className="link" onClick={onEdit}>
          Bearbeiten
        </button>
      </div>
      {recipe.photo && <img className="recipe-photo" src={recipe.photo} alt={recipe.name} />}
      <h3>{recipe.name}</h3>
      <p className="muted small">
        Ergibt {recipe.servings} {recipe.servings === 1 ? 'Portion' : 'Portionen'} · gesamt <MacroLine m={t} grams={Math.round(t.grams)} />
      </p>
      <ul className="ingredient-list">
        {recipe.items.map((it, i) => (
          <li key={i}>
            <span>{it.name}</span>
            <span className="muted">{fmt(it.grams)} g</span>
          </li>
        ))}
      </ul>
      {recipe.note && <p className="recipe-note">{recipe.note}</p>}
      <div className="chips" role="group" aria-label="Portionen">
        {[0.5, 1, 1.5, 2].map((p) => (
          <button key={p} className="chip" aria-pressed={portions === p} onClick={() => setPortions(p)}>
            {fmt(p, p % 1 ? 1 : 0)} {p === 1 ? 'Portion' : 'Portionen'}
          </button>
        ))}
      </div>
      <p className="macro-preview">
        <MacroLine m={portion} grams={Math.round(t.perServing.grams * portions)} />
      </p>
      <button className="primary block" disabled={!recipe.items.length} onClick={() => onLog(recipe, portions)}>
        Eintragen
      </button>
    </div>
  );
}

function RecipeEditor({ initial, onDone }: { initial: Recipe; onDone: (id?: string) => void }) {
  const [r, setR] = useState<Recipe>(initial);
  const [picking, setPicking] = useState(false);
  const isNew = !initial.name;
  const t = recipeTotals(r);
  const patchItem = (i: number, patch: Partial<RecipeItem>) => setR((x) => ({ ...x, items: x.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) }));

  if (picking)
    return (
      <>
        <button className="link" onClick={() => setPicking(false)}>
          ← Zurück zum Rezept
        </button>
        <FoodPicker
          confirmLabel="Als Zutat hinzufügen"
          onPick={(food, grams) => {
            setR((x) => ({ ...x, items: [...x.items, { code: food.code, name: food.name, grams, per100: food.per100 }] }));
            setPicking(false);
          }}
        />
      </>
    );

  const save = async () => {
    if (!r.name.trim()) return toast('Bitte einen Namen eingeben');
    await db.recipes.put({ ...r, name: r.name.trim(), updatedAt: Date.now() });
    toast('Rezept gespeichert');
    onDone(r.id);
  };
  const remove = async () => {
    if (!window.confirm(`„${r.name || 'Rezept'}“ wirklich löschen?`)) return;
    await db.recipes.delete(r.id);
    onDone();
  };
  const onPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      const photo = await resizeImage(file);
      setR((x) => ({ ...x, photo }));
    } catch {
      toast('Foto konnte nicht gelesen werden');
    }
  };

  return (
    <div className="recipe-editor">
      <button className="link" onClick={() => onDone(isNew ? undefined : r.id)}>
        ← Abbrechen
      </button>
      <label>
        Name
        <input value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} placeholder="z. B. Overnight Oats" />
      </label>
      <div className="photo-row">
        {r.photo ? <img className="recipe-photo small" src={r.photo} alt="" /> : <span className="recipe-ph" aria-hidden="true">Foto</span>}
        <label className="button">
          {r.photo ? 'Foto ändern' : 'Foto hinzufügen'}
          <input type="file" accept="image/*" hidden onChange={(e) => void onPhoto(e.target.files?.[0])} />
        </label>
        {r.photo && (
          <button
            className="link"
            onClick={() =>
              setR((x) => {
                const { photo: _p, ...rest } = x;
                return rest;
              })
            }
          >
            Entfernen
          </button>
        )}
      </div>
      <label>
        Ergibt Portionen
        <input
          inputMode="numeric"
          value={String(r.servings)}
          onChange={(e) => setR({ ...r, servings: Math.max(1, Math.min(50, Number.parseInt(e.target.value, 10) || 1)) })}
        />
      </label>

      <h3>Zutaten</h3>
      {r.items.length ? (
        <ul className="ingredient-edit">
          {r.items.map((it, i) => (
            <li key={i}>
              <span className="food-text">
                <span>{it.name}</span>
                <span className="muted small">{fmt(macrosFor(it.per100, it.grams).kcal)} kcal</span>
              </span>
              <input
                aria-label={`${it.name} Gramm`}
                inputMode="decimal"
                defaultValue={String(it.grams)}
                onBlur={(e) => {
                  const g = Number.parseFloat(e.target.value.replace(',', '.'));
                  if (Number.isFinite(g) && g > 0) patchItem(i, { grams: Math.round(g) });
                  else e.target.value = String(it.grams);
                }}
              />
              <span className="muted">g</span>
              <button className="icon" aria-label={`${it.name} entfernen`} onClick={() => setR((x) => ({ ...x, items: x.items.filter((_, j) => j !== i) }))}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Noch keine Zutaten.</p>
      )}
      <button className="block" onClick={() => setPicking(true)}>
        + Zutat (Suche oder Scan)
      </button>
      {r.items.length > 0 && (
        <p className="macro-preview">
          Pro Portion: <MacroLine m={t.perServing} grams={t.perServing.grams} />
        </p>
      )}
      <label>
        Notiz / Zubereitung (optional)
        <textarea rows={3} value={r.note ?? ''} onChange={(e) => setR({ ...r, note: e.target.value || undefined })} />
      </label>
      <button className="primary block" onClick={save}>
        Rezept speichern
      </button>
      {!isNew && (
        <button className="danger-outline block" onClick={remove}>
          Rezept löschen
        </button>
      )}
    </div>
  );
}
