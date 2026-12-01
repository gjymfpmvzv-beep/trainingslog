import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from './db';
import { formatDay, todayISO } from './dates';
import { resizeImage } from './RecipeSheets';
import { toast } from './toast';
import { MEASURE_KEYS, MEASURE_LABELS, type BodyEntry, type MeasureKey, type PhotoPose, type ProgressPhoto } from './types';
import { Card, Empty, fmt } from './components';
import { BodyAnalysisCard } from './BodyAnalysisCard';

const POSES: Record<PhotoPose, string> = { front: 'Vorne', side: 'Seite', back: 'Hinten' };
const parse = (v: string) => Number.parseFloat(v.replace(',', '.'));

/** Gewicht, Maße und Fortschrittsfotos eintragen und vergleichen. */
export function BodyView() {
  const today = todayISO();
  const body = useLiveQuery(() => db.body.orderBy('date').reverse().toArray(), [], [] as BodyEntry[]);
  const photos = useLiveQuery(() => db.photos.orderBy('date').toArray(), [], [] as ProgressPhoto[]);
  const todayEntry = body.find((b) => b.date === today);

  return (
    <>
      <MeasureForm key={todayEntry ? 'has' : 'new'} today={today} entry={todayEntry} />
      <PhotoCard photos={photos} today={today} />
      <BodyAnalysisCard photos={photos} />
      <Card title="Messverlauf" icon="list">
        {body.length ? (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Datum</th>
                  <th className="num">kg</th>
                  {MEASURE_KEYS.map((k) => (
                    <th key={k} className="num">
                      {MEASURE_LABELS[k].split(' ')[0]}
                    </th>
                  ))}
                  <th aria-label="Löschen" />
                </tr>
              </thead>
              <tbody>
                {body.slice(0, 60).map((b) => (
                  <tr key={b.date}>
                    <td>{formatDay(b.date)}</td>
                    <td className="num">{fmt(b.weight, 1)}</td>
                    {MEASURE_KEYS.map((k) => (
                      <td key={k} className="num">
                        {fmt(b.measures[k], 1)}
                      </td>
                    ))}
                    <td>
                      <button
                        className="icon"
                        aria-label={`Messung vom ${formatDay(b.date)} löschen`}
                        onClick={async () => {
                          if (window.confirm(`Messung vom ${formatDay(b.date)} löschen?`)) await db.body.delete(b.date);
                        }}
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>Noch keine Messungen.</Empty>
        )}
      </Card>
    </>
  );
}

function MeasureForm({ today, entry }: { today: string; entry: BodyEntry | undefined }) {
  const [date, setDate] = useState(today);
  const [weight, setWeight] = useState(entry?.weight !== undefined ? String(entry.weight) : '');
  const [m, setM] = useState<Record<MeasureKey, string>>(
    Object.fromEntries(MEASURE_KEYS.map((k) => [k, entry?.measures[k] !== undefined ? String(entry.measures[k]) : ''])) as Record<MeasureKey, string>,
  );

  const save = async () => {
    const w = parse(weight);
    const measures: BodyEntry['measures'] = {};
    for (const k of MEASURE_KEYS) {
      const v = parse(m[k]);
      if (Number.isFinite(v) && v > 0 && v < 300) measures[k] = v;
    }
    const hasWeight = Number.isFinite(w) && w > 20 && w < 400;
    if (!hasWeight && !Object.keys(measures).length) return toast('Gewicht oder ein Maß eintragen');
    const cur = await db.body.get(date);
    await db.body.put({
      date,
      ...(hasWeight ? { weight: w } : cur?.weight !== undefined ? { weight: cur.weight } : {}),
      measures: { ...cur?.measures, ...measures },
    });
    toast('Messung gespeichert');
  };

  return (
    <Card title="Messen" icon="scale">
      <label>
        Datum
        <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value || today)} />
      </label>
      <label>
        Gewicht (kg) – morgens, nüchtern, nach der Toilette
        <input inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="z. B. 88,4" />
      </label>
      <details>
        <summary>Maße in cm (alle 2–4 Wochen reicht)</summary>
        <div className="macro-grid">
          {MEASURE_KEYS.map((k) => (
            <label key={k}>
              {MEASURE_LABELS[k]}
              <input inputMode="decimal" value={m[k]} onChange={(e) => setM((x) => ({ ...x, [k]: e.target.value }))} />
            </label>
          ))}
        </div>
      </details>
      <button className="primary block" onClick={save}>
        Speichern
      </button>
    </Card>
  );
}

function PhotoCard({ photos, today }: { photos: ProgressPhoto[]; today: string }) {
  const [pose, setPose] = useState<PhotoPose>('front');
  const ofPose = photos.filter((p) => p.pose === pose);
  const [aId, setAId] = useState<number | null>(null);
  const [bId, setBId] = useState<number | null>(null);
  const a = ofPose.find((p) => p.id === aId) ?? ofPose[0];
  const b = ofPose.find((p) => p.id === bId) ?? ofPose[ofPose.length - 1];

  const add = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await resizeImage(file, 1000);
      const id = await db.photos.add({ date: today, pose, dataUrl, createdAt: Date.now() });
      setBId(id as number);
      toast('Foto gespeichert – nur auf diesem Gerät');
    } catch {
      toast('Foto konnte nicht gelesen werden');
    }
  };

  const remove = async (p: ProgressPhoto) => {
    if (p.id !== undefined && window.confirm(`Foto vom ${formatDay(p.date)} löschen?`)) await db.photos.delete(p.id);
  };

  const select = (value: string, set: (id: number) => void) => set(Number(value));

  return (
    <Card title="Fortschrittsfotos" icon="user">
      <div className="segmented" role="radiogroup" aria-label="Ansicht">
        {(Object.keys(POSES) as PhotoPose[]).map((p) => (
          <button key={p} role="radio" aria-checked={pose === p} onClick={() => setPose(p)}>
            {POSES[p]}
          </button>
        ))}
      </div>
      {ofPose.length ? (
        <div className="photo-compare">
          {[
            { p: a, set: setAId, label: 'Vorher' },
            { p: b, set: setBId, label: 'Nachher' },
          ].map(({ p, set, label }) =>
            p ? (
              <figure key={label}>
                <img src={p.dataUrl} alt={`${POSES[pose]} am ${formatDay(p.date)}`} />
                <figcaption>
                  <select aria-label={label} value={p.id} onChange={(e) => select(e.target.value, set)}>
                    {ofPose.map((o) => (
                      <option key={o.id} value={o.id}>
                        {formatDay(o.date)}
                      </option>
                    ))}
                  </select>
                  <button className="link" onClick={() => remove(p)}>
                    Löschen
                  </button>
                </figcaption>
              </figure>
            ) : null,
          )}
        </div>
      ) : (
        <Empty>Noch keine Fotos in dieser Ansicht.</Empty>
      )}
      <label className="button block">
        Foto aufnehmen oder wählen
        <input type="file" accept="image/*" hidden onChange={(e) => void add(e.target.files?.[0])} />
      </label>
      <p className="muted small">
        Tipp: gleiches Licht, gleiche Stelle, morgens. Fotos bleiben nur auf diesem Gerät und sind nicht im Export enthalten.
      </p>
    </Card>
  );
}
