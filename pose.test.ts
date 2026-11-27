import { describe, expect, it } from 'vitest';
import { AiError, applyFactor, learn, parseAiJson } from './aiFood';
import { LM, angle, bodyMetrics, detectReps, leanFromVertical, repNotes, type Frame, type Pt } from './pose';

describe('Geometrie', () => {
  it('Winkel und Neigung', () => {
    expect(angle({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 })).toBeCloseTo(90, 5);
    expect(angle({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: 2 })).toBeCloseTo(180, 5);
    expect(leanFromVertical({ x: 0, y: 10 }, { x: 0, y: 0 })).toBeCloseTo(0, 5);
    expect(leanFromVertical({ x: 0, y: 10 }, { x: 10, y: 0 })).toBeCloseTo(45, 5);
  });
  it('Körpermaße von vorne', () => {
    const lm: Pt[] = [];
    lm[LM.lShoulder] = { x: 260, y: 200, visibility: 0.9 };
    lm[LM.rShoulder] = { x: 100, y: 200, visibility: 0.9 };
    lm[LM.lHip] = { x: 230, y: 420, visibility: 0.9 };
    lm[LM.rHip] = { x: 130, y: 420, visibility: 0.9 };
    const m = bodyMetrics(lm);
    expect(m?.shoulderHip).toBeCloseTo(1.6, 5);
    expect(m?.shoulderTilt).toBeCloseTo(0, 5);
    lm[LM.lShoulder] = { x: 260, y: 210, visibility: 0.9 };
    expect(bodyMetrics(lm)?.shoulderTilt).toBeCloseTo(3.58, 1);
  });
});

/** Seitliche Kniebeuge simulieren: Knie beugt sich von 175° auf ca. 70° und zurück, `n` Mal. */
function squatFrames(n: number, deep: boolean): Frame[] {
  const frames: Frame[] = [];
  const perRep = 24;
  for (let i = 0; i < n * perRep + 6; i++) {
    const phase = i < 6 ? 0 : Math.sin((((i - 6) % perRep) / perRep) * Math.PI);
    const kneeBend = phase * (deep ? 1.9 : 1.0); // rad Beugung
    const ankle = { x: 200, y: 600, visibility: 1 };
    const knee = { x: 200 + 10, y: 450, visibility: 1 };
    const thighAngle = Math.PI / 2 + kneeBend; // Richtung Knie→Hüfte
    const hip = { x: knee.x - Math.cos(thighAngle) * 150 * -1, y: knee.y - Math.sin(thighAngle) * 150, visibility: 1 };
    const sh = { x: hip.x + 40 * phase, y: hip.y - 220, visibility: 1 };
    const lm: Pt[] = [];
    lm[LM.lAnkle] = ankle;
    lm[LM.lKnee] = knee;
    lm[LM.lHip] = hip;
    lm[LM.lShoulder] = sh;
    frames.push({ t: i / 12, lm });
  }
  return frames;
}

describe('Wiederholungen', () => {
  it('zählt Kniebeugen und erkennt die Tiefe', () => {
    const reps = detectReps(squatFrames(3, true), 'squat');
    expect(reps).toHaveLength(3);
    expect(reps[0]?.depthReached).toBe(true);
    expect(repNotes(reps[0]!, 'squat')[0]).toMatch(/Tiefe/);
  });
  it('flache Kniebeugen: Tiefe nicht erreicht', () => {
    const reps = detectReps(squatFrames(2, false), 'squat');
    expect(reps).toHaveLength(2);
    expect(reps[0]?.depthReached).toBe(false);
  });
  it('ohne Bewegung keine Wiederholung', () => {
    const still = squatFrames(0, true);
    expect(detectReps(still, 'squat')).toHaveLength(0);
  });
});

describe('KI-Foto', () => {
  it('liest die Antwort und verwirft Unplausibles', () => {
    const r = parseAiJson(
      JSON.stringify({
        items: [
          { name: 'Reis', grams: 180, kcal_100g: 130, protein_100g: 2.7, carbs_100g: 28, fat_100g: 0.3 },
          { name: '', grams: 10, kcal_100g: 100, protein_100g: 0, carbs_100g: 0, fat_100g: 0 },
          { name: 'Öl', grams: 10, kcal_100g: 'viel' },
        ],
        note: 'Ölmenge geschätzt',
      }),
    );
    expect(r.items).toHaveLength(1);
    expect(r.items[0]).toMatchObject({ name: 'Reis', grams: 180, per100: { kcal: 130 } });
    expect(r.note).toBe('Ölmenge geschätzt');
    expect(() => parseAiJson('kein json')).toThrow(AiError);
  });
  it('lernt aus Korrekturen, mit Grenzen', () => {
    let l = { factor: 1, samples: 0 };
    l = learn(l, 500, 650);
    expect(l.factor).toBeCloseTo(1.15, 3);
    for (let i = 0; i < 20; i++) l = learn(l, 500, 650);
    expect(l.factor).toBeCloseTo(1.3, 2);
    expect(learn({ factor: 1, samples: 0 }, 500, 5000).factor).toBeLessThan(1.81);
    expect(learn({ factor: 1, samples: 3 }, 20, 400)).toEqual({ factor: 1, samples: 3 });
  });
  it('wendet den Faktor auf Mengen an', () => {
    expect(applyFactor([{ name: 'A', grams: 100, per100: { kcal: 1, protein: 0, carbs: 0, fat: 0 } }], 1.25)[0]?.grams).toBe(125);
  });
});
