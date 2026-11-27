import { useEffect, useRef, useState } from 'react';
import type { TrendPoint } from '../domain/calc';
import { fromISO } from '../domain/dates';
import { fmt } from './components';

/** Punkte = Messungen, Linie = geglätteter Trend. Zeichnet in echten Pixeln. */
export function WeightChart({ points }: { points: TrendPoint[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([e]) => {
      if (e) setSize({ w: e.contentRect.width, h: e.contentRect.height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Ein einziger Container, den React beibehält, damit der ResizeObserver ihn weiter misst.
  if (points.length < 2) {
    return (
      <div ref={ref}>
        <p className="muted empty">Ab zwei Messungen siehst du hier deinen Trend.</p>
      </div>
    );
  }

  const { w, h } = size;
  const pad = { l: 40, r: 12, t: 12, b: 24 };
  const t = (d: string) => fromISO(d).getTime();
  const x0 = t(points[0]!.date);
  const x1 = t(points[points.length - 1]!.date);
  const vals = points.flatMap((p) => [p.weight, p.trend]);
  const lo = Math.min(...vals) - 0.3;
  const hi = Math.max(...vals) + 0.3;
  const X = (d: string) => pad.l + ((t(d) - x0) / (x1 - x0 || 1)) * (w - pad.l - pad.r);
  const Y = (v: number) => pad.t + ((hi - v) / (hi - lo)) * (h - pad.t - pad.b);
  const ticks = [lo + 0.3, (lo + hi) / 2, hi - 0.3];
  const label = (d: string) => fromISO(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });

  return (
    <div className="chart" ref={ref}>
      {w > 0 && (
        <svg width={w} height={h} role="img" aria-label="Gewichtsverlauf mit Trendlinie">
          {ticks.map((v) => (
            <g key={v}>
              <line x1={pad.l} x2={w - pad.r} y1={Y(v)} y2={Y(v)} className="grid" />
              <text x={pad.l - 6} y={Y(v) + 4} textAnchor="end" className="axis">
                {fmt(v, 1)}
              </text>
            </g>
          ))}
          {points.map((p) => (
            <circle key={p.date} cx={X(p.date)} cy={Y(p.weight)} r={3} className="dot" />
          ))}
          <polyline className="trend" points={points.map((p) => `${X(p.date)},${Y(p.trend)}`).join(' ')} />
          {w > 360 && (
            <>
              <text x={pad.l} y={h - 6} className="axis">
                {label(points[0]!.date)}
              </text>
              <text x={w - pad.r} y={h - 6} textAnchor="end" className="axis">
                {label(points[points.length - 1]!.date)}
              </text>
            </>
          )}
        </svg>
      )}
    </div>
  );
}
