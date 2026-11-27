import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { AI_KEY_URL, AiError, analyzeFoodPhoto, applyFactor, learn, matchKnown, type AiItem } from './aiFood';
import { db, saveSettings } from './db';
import { macrosFor } from './food';
import { MacroLine } from './FoodSheets';
import { resizeImage } from './RecipeSheets';
import type { Food, Meal, Settings } from './types';
import { fmt } from './components';

type Row = AiItem & { keep: boolean; known?: Food; aiPer100: AiItem['per100'] };

/** Datenschutz-Hinweis und Schlüssel einrichten. */
export function AiSetup({ settings, compact = false }: { settings: Settings; compact?: boolean }) {
  const [key, setKey] = useState('');
  if (settings.aiKey)
    return (
      <div>
        <p className="muted small">
          KI-Foto ist eingerichtet. Persönliche Korrektur: ×{fmt(settings.aiFactor, 2)} aus {settings.aiSamples} bestätigten Fotos.
        </p>
        <div className="button-row">
          <button onClick={() => saveSettings({ aiFactor: 1, aiSamples: 0 })}>Lernen zurücksetzen</button>
          <button className="danger-outline" onClick={() => saveSettings({ aiKey: '' })}>
            Schlüssel entfernen
          </button>
        </div>
      </div>
    );
  return (
    <div>
      {!compact && <p>Fotografiere dein Essen, die KI schätzt Lebensmittel und Mengen. Du prüfst und korrigierst – daraus lernt die App deinen persönlichen Korrekturfaktor.</p>}
      <ul className="recs">
        <li>
          <strong>Datenschutz:</strong> Das Foto geht an Google (Gemini). Im kostenlosen Tarif darf Google die Daten zur Verbesserung seiner Produkte nutzen.
          Alles andere in der App bleibt auf deinem Gerät.
        </li>
        <li>KI-Schätzungen liegen oft deutlich daneben, meist zu niedrig. Mengen immer kurz prüfen.</li>
        <li>Kostenlos mit eigenem Schlüssel; das Tageslimit ist begrenzt.</li>
      </ul>
      <ol className="steps">
        <li>
          <a href={AI_KEY_URL} target="_blank" rel="noreferrer">
            Google AI Studio öffnen
          </a>{' '}
          und mit deinem Google-Konto anmelden.
        </li>
        <li>„API-Schlüssel erstellen“ tippen und kopieren.</li>
        <li>Hier einfügen:</li>
      </ol>
      <div className="search-row">
        <input value={key} onChange={(e) => setKey(e.target.value)} placeholder="AIza…" aria-label="Gemini-Schlüssel" autoComplete="off" />
        <button className="primary" disabled={key.trim().length < 20} onClick={() => saveSettings({ aiKey: key.trim() })}>
          Speichern
        </button>
      </div>
      <p className="muted small">Der Schlüssel bleibt nur auf diesem Gerät und ist nicht im Export enthalten.</p>
    </div>
  );
}

/** Essensfoto → Vorschlag → prüfen → eintragen. */
export function FoodPhoto({ settings, onAdd }: { settings: Settings; onAdd: (meals: Omit<Meal, 'id' | 'date' | 'createdAt'>[]) => Promise<void> }) {
  const foods = useLiveQuery(() => db.foods.toArray(), [], [] as Food[]);
  const [state, setState] = useState<{ kind: 'idle' | 'loading' | 'review' | 'error'; text?: string }>({ kind: 'idle' });
  const [photo, setPhoto] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [raw, setRaw] = useState(0);
  const [note, setNote] = useState<string | undefined>(undefined);

  if (!settings.aiKey) return <AiSetup settings={settings} />;

  const run = async (file: File | undefined) => {
    if (!file) return;
    setState({ kind: 'loading' });
    try {
      const dataUrl = await resizeImage(file, 768);
      setPhoto(dataUrl);
      const res = await analyzeFoodPhoto(dataUrl, settings.aiKey, settings.aiModel);
      if (!res.items.length) return setState({ kind: 'error', text: 'Kein Essen erkannt. Näher ran und von schräg oben fotografieren.' });
      setRaw(res.rawKcal);
      setNote(res.note);
      if (res.model !== settings.aiModel) void saveSettings({ aiModel: res.model });
      const scaled = applyFactor(res.items, settings.aiFactor);
      setRows(matchKnown(scaled, foods).map((i, j) => ({ ...i, keep: true, aiPer100: scaled[j]?.per100 ?? i.per100 })));
      setState({ kind: 'review' });
    } catch (e) {
      setState({ kind: 'error', text: e instanceof AiError ? e.message : 'Das Foto konnte nicht ausgewertet werden.' });
    }
  };

  const kept = rows.filter((r) => r.keep);
  const total = kept.reduce(
    (t, r) => {
      const m = macrosFor(r.per100, r.grams);
      return { kcal: t.kcal + m.kcal, protein: t.protein + m.protein, carbs: t.carbs + m.carbs, fat: t.fat + m.fat };
    },
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );

  const confirm = async () => {
    await onAdd(
      kept.map((r) => ({
        name: r.known ? r.known.name : r.name,
        ...macrosFor(r.per100, r.grams),
        grams: r.grams,
        per100: r.per100,
        source: 'ai' as const,
        ...(r.known ? { foodCode: r.known.code } : {}),
      })),
    );
    // Lernen nur, wenn alle Komponenten behalten wurden (sonst wäre das Verhältnis verzerrt).
    if (kept.length === rows.length) {
      // Nur Mengenkorrekturen zählen: mit den Nährwerten der KI rechnen, nicht mit gespeicherten.
      const confirmed = rows.reduce((t, r) => t + macrosFor(r.aiPer100, r.grams).kcal, 0);
      const next = learn({ factor: settings.aiFactor, samples: settings.aiSamples }, raw, confirmed);
      await saveSettings({ aiFactor: next.factor, aiSamples: next.samples });
    }
  };

  return (
    <div>
      {state.kind !== 'review' && (
        <label className="button block primary-label">
          {state.kind === 'loading' ? 'Wird geschätzt …' : 'Essen fotografieren'}
          <input type="file" accept="image/*" hidden disabled={state.kind === 'loading'} onChange={(e) => void run(e.target.files?.[0])} />
        </label>
      )}
      {state.kind === 'error' && <p className="status error">{state.text}</p>}
      {photo && state.kind !== 'idle' && <img className="recipe-photo" src={photo} alt="Dein Essensfoto" />}
      {state.kind === 'review' && (
        <>
          <p className="muted small">
            Mengen prüfen und anpassen. {settings.aiSamples > 0 && `Deine Korrektur ×${fmt(settings.aiFactor, 2)} ist schon eingerechnet.`}
          </p>
          <ul className="ingredient-edit">
            {rows.map((r, i) => (
              <li key={i}>
                <span className="food-text">
                  <span>
                    {r.known ? `${r.known.name} (gespeichert)` : r.name}
                  </span>
                  <span className="muted small">{fmt(macrosFor(r.per100, r.grams).kcal)} kcal</span>
                </span>
                <input
                  aria-label={`${r.name} Gramm`}
                  inputMode="decimal"
                  defaultValue={String(r.grams)}
                  disabled={!r.keep}
                  onBlur={(e) => {
                    const g = Number.parseFloat(e.target.value.replace(',', '.'));
                    if (Number.isFinite(g) && g > 0) setRows((x) => x.map((y, j) => (j === i ? { ...y, grams: Math.round(g) } : y)));
                    else e.target.value = String(r.grams);
                  }}
                />
                <span className="muted">g</span>
                <button
                  className="icon"
                  aria-label={r.keep ? `${r.name} entfernen` : `${r.name} wieder aufnehmen`}
                  onClick={() => setRows((x) => x.map((y, j) => (j === i ? { ...y, keep: !y.keep } : y)))}
                >
                  {r.keep ? '✕' : '↺'}
                </button>
              </li>
            ))}
          </ul>
          <p className="macro-preview">
            Summe: <MacroLine m={total} />
          </p>
          {note && <p className="muted small">KI-Hinweis: {note}</p>}
          <button className="primary block" disabled={!kept.length} onClick={confirm}>
            {kept.length === 1 ? 'Eintragen' : `${kept.length} Einträge eintragen`}
          </button>
          <button
            className="block"
            onClick={() => {
              setRows([]);
              setPhoto(null);
              setState({ kind: 'idle' });
            }}
          >
            Neues Foto
          </button>
        </>
      )}
    </div>
  );
}
