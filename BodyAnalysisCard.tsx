import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db, getSettings } from './db';
import { formatDay, todayISO } from './dates';
import { MUSCLE_LABELS } from './feedback';
import { AiError, analyzeBodyPhotos } from './aiFood';
import {
  BODY_PROMPT,
  BODY_SCHEMA,
  applyPlanChanges,
  daysToNextCheck,
  mergeDeficits,
  parseBodyAi,
  planChanges,
  postureNote,
  trainingDeficits,
  type Deficit,
  type DeficitSource,
} from './bodyAnalysis';
import { bodyMetrics, loadPose, toPx, type BodyMetrics } from './pose';
import { Modal } from './Modal';
import { toast } from './toast';
import { Card, fmt } from './components';
import type { BodyCheckEntry, PhotoPose, ProgressPhoto, WorkoutSet, WorkoutTemplate } from './types';

/** Nur die deutlichsten Lücken zeigen und in den Plan übernehmen. */
const TOP = 4;

const SOURCE_LABEL: Record<DeficitSource, string> = { training: 'Training', ki: 'KI-Foto', haltung: 'Haltung' };
const POSE_LABEL: Record<PhotoPose, string> = { front: 'von vorne', side: 'von der Seite', back: 'von hinten' };

async function metricsFromPhoto(dataUrl: string): Promise<BodyMetrics | null> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  c.getContext('2d')?.drawImage(img, 0, 0);
  const pose = await loadPose();
  await pose.setOptions({ runningMode: 'IMAGE' });
  const lm = pose.detect(c).landmarks[0]?.map((p) => toPx(p, c.width, c.height));
  const m = lm ? bodyMetrics(lm) : null;
  return m && m.quality >= 0.5 ? m : null;
}

type Result = { deficits: Deficit[]; metrics: BodyMetrics | null; note?: string; ai: boolean };

/**
 * Körperanalyse: Defizite aus Training und Foto-Haltung (auf dem Gerät), auf Wunsch genauer per KI.
 * Speichert nur Zahlen und Ergebnis, nie die Fotos.
 */
export function BodyAnalysisCard({ photos }: { photos: ProgressPhoto[] }) {
  const today = todayISO();
  const history = useLiveQuery(() => db.bodychecks.orderBy('date').toArray(), [], [] as BodyCheckEntry[]);
  const settings = useLiveQuery(getSettings, []);
  const [state, setState] = useState<{ busy?: string; error?: string; result?: Result }>({});
  const [consent, setConsent] = useState(false);
  const last = history[history.length - 1];
  const first = history.find((h) => h.shoulderHip > 0);
  const toNext = daysToNextCheck(last?.date, today);
  const latest = (pose: PhotoPose) => [...photos].reverse().find((p) => p.pose === pose);
  const front = latest('front');
  const forAi = (['front', 'side', 'back'] as PhotoPose[]).flatMap((p) => {
    const ph = latest(p);
    return ph ? [{ label: POSE_LABEL[p], dataUrl: ph.dataUrl }] : [];
  });

  const save = async (r: Result) => {
    const entry: BodyCheckEntry = {
      date: today,
      shoulderHip: r.metrics?.shoulderHip ?? 0,
      shoulderTilt: r.metrics?.shoulderTilt ?? 0,
      hipTilt: r.metrics?.hipTilt ?? 0,
      deficits: r.deficits.map((d) => ({ muscle: d.muscle, sources: d.sources, reasons: d.reasons })),
      ai: r.ai,
    };
    const todays = history.find((h) => h.date === today);
    if (todays?.id !== undefined) await db.bodychecks.put({ ...entry, id: todays.id });
    else await db.bodychecks.add(entry);
  };

  const run = async () => {
    setState({ busy: 'Trainingsdaten werden ausgewertet …' });
    const [sets, templates] = await Promise.all([db.sets.toArray(), db.templates.orderBy('order').toArray()]);
    const fromTraining = trainingDeficits(sets as WorkoutSet[], templates as WorkoutTemplate[], today);
    let metrics: BodyMetrics | null = null;
    let note: string | undefined;
    if (front) {
      setState({ busy: 'Haltung wird im Foto erkannt (auf deinem iPhone) …' });
      try {
        metrics = await metricsFromPhoto(front.dataUrl);
        if (!metrics) note = 'Im Foto von vorne waren Schultern oder Hüfte nicht gut zu erkennen.';
      } catch {
        note = 'Die Bilderkennung konnte nicht geladen werden (beim ersten Mal braucht sie Internet).';
      }
    }
    const posture = metrics ? postureNote(metrics.shoulderTilt, metrics.hipTilt) : null;
    if (posture) note = `${posture} Oft liegt das an der Pose beim Foto; zeigt es sich öfter, helfen einseitige Übungen. Bei Beschwerden ärztlich abklären.`;
    const result: Result = { deficits: mergeDeficits(fromTraining), metrics, ai: false, ...(note ? { note } : {}) };
    await save(result);
    setState({ result });
  };

  const runAi = async () => {
    setConsent(false);
    if (!settings?.aiKey || !forAi.length) return;
    setState((s) => ({ ...s, busy: 'Fotos werden an Gemini gesendet …', error: undefined }));
    try {
      const text = await analyzeBodyPhotos(forAi, BODY_PROMPT, BODY_SCHEMA, settings.aiKey, settings.aiModel);
      const ai = parseBodyAi(text);
      const base = state.result ?? { deficits: [], metrics: null, ai: false };
      const result: Result = { ...base, deficits: mergeDeficits(ai.deficits, base.deficits), ai: true, ...(ai.note ? { note: ai.note } : {}) };
      await save(result);
      setState({ result });
    } catch (e) {
      setState((s) => ({ ...s, busy: undefined, error: e instanceof AiError ? e.message : 'Die KI-Analyse hat nicht geklappt.' }));
    }
  };

  const changes = useLiveQuery(
    async () => (state.result ? planChanges(state.result.deficits.slice(0, TOP), await db.templates.orderBy('order').toArray()) : []),
    [state.result],
    [],
  );
  const applyPlan = async () => {
    const templates = await db.templates.orderBy('order').toArray();
    await db.templates.bulkPut(applyPlanChanges(templates, changes));
    toast(`Plan angepasst: ${changes.length} Änderung${changes.length === 1 ? '' : 'en'}`);
    setState((s) => ({ ...s, result: s.result ? { ...s.result, deficits: [] } : undefined }));
  };

  const r = state.result;
  const change = r?.metrics && first ? ((r.metrics.shoulderHip - first.shoulderHip) / first.shoulderHip) * 100 : null;

  return (
    <Card title="Körperanalyse" icon="user">
      <p className="muted">
        {last
          ? `Letzte Analyse: ${formatDay(last.date)} · ${toNext !== null && toNext > 0 ? `Nächster Vergleich in ${toNext} Tagen.` : 'Neuer Vergleich ist fällig.'}`
          : 'Findet deine Lücken aus Trainingsdaten und Fotos. Alle 4 Wochen wiederholen, mit Fotos im gleichen Licht.'}
      </p>
      {!front && <p className="muted small">Für die Haltung: oben ein Foto von vorne anlegen (am besten auch seitlich und hinten).</p>}
      <button className="secondary block" disabled={Boolean(state.busy)} onClick={run}>
        Analyse starten
      </button>
      {state.busy && (
        <p className="muted" role="status">
          {state.busy}
        </p>
      )}
      {state.error && <p className="status error">{state.error}</p>}

      {r && !state.busy && (
        <>
          {r.deficits.length ? (
            <ul className="deficit-list">
              {r.deficits.slice(0, TOP).map((d) => (
                <li key={d.muscle}>
                  <strong>{MUSCLE_LABELS[d.muscle]}</strong>
                  {d.reasons.map((reason, i) => (
                    <span key={i} className="muted small">
                      <b className="src-tag">{SOURCE_LABEL[d.sources[i]!]}</b> {reason}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          ) : null}
          {r.deficits.length > TOP && (
            <p className="muted small">
              Kleinere Lücken: {r.deficits.slice(TOP).map((d) => MUSCLE_LABELS[d.muscle]).join(', ')}.
            </p>
          )}
          {r.deficits.length === 0 && (
            <p className="muted">Keine deutlichen Lücken gefunden{r.ai ? '' : ' – nach etwa zwei Wochen Training wird die Auswertung genauer'}.</p>
          )}
          {r.metrics && (
            <p className="muted small">
              Schulter : Hüfte {fmt(r.metrics.shoulderHip, 2)}
              {change !== null && history.length > 1 ? ` (seit erster Analyse ${change >= 0 ? '+' : ''}${fmt(change, 1)} %)` : ''}. Gemessen an Gelenkpunkten, sinnvoll nur im Vergleich mit dir selbst.
            </p>
          )}
          {r.note && <p className="muted small">{r.note}</p>}

          {!r.ai &&
            (settings?.aiKey ? (
              forAi.length > 0 && (
                <button className="secondary block" onClick={() => setConsent(true)}>
                  Genauer mit KI (Fotos gehen an Google)
                </button>
              )
            ) : (
              <p className="muted small">Genauer mit KI-Bildanalyse: Gemini-Schlüssel unter Profil → KI-Foto hinterlegen.</p>
            ))}

          {changes.length > 0 && (
            <div className="plan-preview">
              <h3>Vorschlag für deinen Plan</h3>
              <ul>
                {changes.map((c, i) => (
                  <li key={i}>
                    {c.kind === 'satz' ? `${c.exercise}: ${c.from} → ${c.to} Sätze` : `Neu: ${c.exercise}`}
                    <span className="muted small"> · {c.templateName}</span>
                  </li>
                ))}
              </ul>
              <button className="primary block" onClick={applyPlan}>
                Vorschlag übernehmen
              </button>
            </div>
          )}
          <p className="muted small">Eine grobe Einschätzung, keine Messung von Muskeln oder Körperfett. Gespeichert werden nur Ergebnis und Zahlen, keine Fotos.</p>
        </>
      )}

      {consent && (
        <Modal title="Fotos an Google senden?" onClose={() => setConsent(false)}>
          <p>
            Für die KI-Analyse gehen deine neuesten Fotos ({forAi.map((p) => p.label).join(', ')}) an Google Gemini. Im kostenlosen Tarif darf Google sie zur
            Verbesserung seiner Dienste nutzen. Die App speichert danach nur das Ergebnis.
          </p>
          <div className="button-col">
            <button className="primary" onClick={runAi}>
              Fotos senden
            </button>
            <button onClick={() => setConsent(false)}>Abbrechen</button>
          </div>
        </Modal>
      )}
    </Card>
  );
}
