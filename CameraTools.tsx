import { useEffect, useRef, useState } from 'react';
import { muscleFor } from './feedback';
import { BONES, LM, MOVEMENTS, betterSide, detectReps, loadPose, nextTimestamp, repNotes, toPx, type Frame, type Movement, type Pt, type Rep } from './pose';
import { Card, fmt } from './components';

const LOAD_HINT = 'Beim ersten Mal werden Programm und Modell geladen (ca. 10 MB), danach geht es schneller und offline.';

function drawSkeleton(ctx: CanvasRenderingContext2D, lm: Pt[], color: string) {
  ctx.lineWidth = Math.max(2, ctx.canvas.width / 180);
  ctx.strokeStyle = color;
  ctx.fillStyle = '#fff';
  ctx.lineCap = 'round';
  for (const [a, b] of BONES) {
    const p = lm[a];
    const q = lm[b];
    if (!p || !q || (p.visibility ?? 1) < 0.3 || (q.visibility ?? 1) < 0.3) continue;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.stroke();
  }
  for (const i of new Set(BONES.flat())) {
    const p = lm[i];
    if (!p || (p.visibility ?? 1) < 0.3) continue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, ctx.lineWidth * 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

export const movementFor = (exercise: string): Movement => {
  const m = muscleFor({ name: exercise });
  if (m === 'hamstrings' || m === 'glutes' || m === 'back') return 'hinge';
  if (m === 'quads' || m === 'calves') return 'squat';
  return 'press';
};

const STEP = 1 / 12;
const MAX_SECONDS = 40;

export function FormCheck({ initial = 'squat' }: { initial?: Movement }) {
  const [movement, setMovement] = useState<Movement>(initial);
  const [src, setSrc] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [frames, setFrames] = useState<Frame[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const reps: Rep[] = frames.length ? detectReps(frames, movement) : [];

  useEffect(() => () => void (src && URL.revokeObjectURL(src)), [src]);

  const load = (file: File | undefined) => {
    if (!file) return;
    setFrames([]);
    setError(null);
    setSrc(URL.createObjectURL(file));
  };

  const analyze = async () => {
    const v = videoRef.current;
    if (!v) return;
    setError(null);
    setProgress(0);
    try {
      const pose = await loadPose();
      await pose.setOptions({ runningMode: 'VIDEO' });
      if (v.readyState < 1 || !v.videoWidth) {
        await new Promise<void>((resolve, reject) => {
          v.addEventListener('loadedmetadata', () => resolve(), { once: true });
          setTimeout(() => reject(new Error('metadata')), 8000);
        });
      }
      // iOS zeigt Frames beim Springen erst nach einmaligem Abspielen.
      await v.play().catch(() => undefined);
      v.pause();
      const scale = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
      const w = Math.round(v.videoWidth * scale);
      const h = Math.round(v.videoHeight * scale);
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) throw new Error('canvas');
      const duration = Math.min(v.duration || 0, MAX_SECONDS);
      const out: Frame[] = [];
      for (let t = 0; t <= duration; t += STEP) {
        await new Promise<void>((resolve) => {
          const done = () => {
            v.removeEventListener('seeked', done);
            resolve();
          };
          v.addEventListener('seeked', done);
          v.currentTime = t;
          setTimeout(done, 1500);
        });
        ctx.drawImage(v, 0, 0, w, h);
        const res = pose.detectForVideo(c, nextTimestamp());
        const lm = res.landmarks[0];
        out.push({ t, lm: lm ? lm.map((p) => toPx(p, w, h)) : null });
        setProgress(Math.round((t / duration) * 100));
      }
      v.currentTime = 0;
      setSize({ w, h });
      setFrames(out);
      if (!out.some((f) => f.lm)) setError('Keine Person erkannt. Ganzen Körper filmen, Kamera ruhig halten.');
    } catch (e) {
      setError(
        e instanceof Error && e.message === 'metadata'
          ? 'Das Video lässt sich nicht lesen. Bitte als normales Video (nicht Zeitlupe/Live Photo) aufnehmen.'
          : 'Die Erkennung konnte nicht geladen werden. Internetverbindung prüfen und erneut versuchen.',
      );
    } finally {
      setProgress(null);
    }
  };

  // Overlay synchron zum Video zeichnen.
  useEffect(() => {
    const v = videoRef.current;
    const cv = overlayRef.current;
    if (!v || !cv || !frames.length) return;
    cv.width = size.w;
    cv.height = size.h;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const firstLm = frames.find((f) => f.lm)?.lm ?? null;
    const side = firstLm ? betterSide(firstLm) : 'l';
    const ankle = firstLm?.[side === 'l' ? LM.lAnkle : LM.rAnkle];
    let raf = 0;
    const draw = () => {
      const i = Math.min(frames.length - 1, Math.max(0, Math.round(v.currentTime / STEP)));
      ctx.clearRect(0, 0, cv.width, cv.height);
      // Ideallinie: senkrecht über dem Mittelfuß (Stange sollte darüber laufen).
      if (ankle && movement !== 'press') {
        ctx.setLineDash([8, 8]);
        ctx.strokeStyle = 'rgba(77,197,139,0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ankle.x, 0);
        ctx.lineTo(ankle.x, cv.height);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // Spur der Hand (Ersatz für die Stange) bis jetzt.
      const wristIdx = movement === 'press' ? LM.lWrist : side === 'l' ? LM.lWrist : LM.rWrist;
      ctx.strokeStyle = 'rgba(255,214,10,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      let started = false;
      for (let j = 0; j <= i; j++) {
        const p = frames[j]?.lm?.[wristIdx];
        if (!p) continue;
        if (started) ctx.lineTo(p.x, p.y);
        else ctx.moveTo(p.x, p.y);
        started = true;
      }
      ctx.stroke();
      const lm = frames[i]?.lm;
      if (lm) drawSkeleton(ctx, lm, '#ff5b44');
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [frames, size, movement]);

  const info = MOVEMENTS[movement];

  return (
    <Card title="Formanalyse" icon="camera">
      <div className="segmented" role="radiogroup" aria-label="Bewegung">
        {(Object.keys(MOVEMENTS) as Movement[]).map((m) => (
          <button key={m} role="radio" aria-checked={movement === m} onClick={() => setMovement(m)}>
            {MOVEMENTS[m].label.split(' ')[0]}
          </button>
        ))}
      </div>
      <p className="muted small">
        <strong>{info.label}:</strong> {info.view}. Ausgewertet: {info.tip}. Max. {MAX_SECONDS} Sekunden. Das Video bleibt auf deinem iPhone.
      </p>
      <label className="button block">
        Video aufnehmen oder wählen
        <input type="file" accept="video/*" hidden onChange={(e) => load(e.target.files?.[0])} />
      </label>
      {src && (
        <div className="pose-stage">
          <video ref={videoRef} src={src} playsInline muted controls={frames.length > 0} preload="auto" />
          <canvas ref={overlayRef} className="pose-overlay" aria-hidden="true" />
        </div>
      )}
      {src && !frames.length && (
        <button className="primary block" disabled={progress !== null} onClick={analyze}>
          {progress === null ? 'Analysieren' : `Analysiere … ${progress} %`}
        </button>
      )}
      {progress !== null && progress < 5 && <p className="muted small">{LOAD_HINT}</p>}
      {error && <p className="status error">{error}</p>}
      {frames.length > 0 && !error && (
        <>
          <div className="legend">
            <span>
              <i style={{ background: '#ff5b44' }} />
              Skelett
            </span>
            {movement !== 'press' && (
              <span>
                <i style={{ background: 'rgb(77,197,139)' }} />
                Ideallinie Mittelfuß
              </span>
            )}
            <span>
              <i style={{ background: 'rgb(255,214,10)' }} />
              Weg der Hand
            </span>
          </div>
          <h3>{reps.length ? `${reps.length} Wiederholung${reps.length === 1 ? '' : 'en'} erkannt` : 'Keine vollständige Wiederholung erkannt'}</h3>
          {reps.length > 0 ? (
            <ol className="rep-list">
              {reps.map((r, i) => (
                <li key={i}>
                  <button className="link" onClick={() => videoRef.current && (videoRef.current.currentTime = r.bottom)}>
                    Wdh. {i + 1} ({fmt(r.end - r.start, 1)} s)
                  </button>
                  <ul>
                    {repNotes(r, movement).map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          ) : (
            <p className="muted">Prüfe, ob die richtige Bewegung gewählt ist und der ganze Körper im Bild ist.</p>
          )}
          <p className="muted small">
            Die Erkennung schätzt Gelenkpunkte aus dem Video und kann sich um einige Grad irren – vor allem bei weiter Kleidung, schlechtem Licht oder
            schrägem Blickwinkel. Runder Rücken lässt sich so nicht zuverlässig erkennen. Bei Schmerzen bitte Training stoppen und abklären lassen.
          </p>
          <button
            className="block"
            onClick={() => {
              setFrames([]);
              setSrc(null);
            }}
          >
            Neues Video
          </button>
        </>
      )}
    </Card>
  );
}
