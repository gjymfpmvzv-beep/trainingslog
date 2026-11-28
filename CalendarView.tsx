import { useState } from 'react';
import { fromISO } from './dates';
import { monthGrid, monthOf, shiftMonth, trainingDates, weekStreak } from './stats';
import type { DayInfo, Settings, WorkoutSet, WorkoutTemplate } from './types';
import { Card, Stat, fmt } from './components';
import { volume } from './workout';

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export function CalendarView({
  sets,
  days,
  templates,
  settings,
  today,
}: {
  sets: WorkoutSet[];
  days: DayInfo[];
  templates: WorkoutTemplate[];
  settings: Settings;
  today: string;
}) {
  const [month, setMonth] = useState(monthOf(today));
  const [picked, setPicked] = useState<string | null>(null);
  const trained = trainingDates(sets);
  const planned = Object.values(settings.schedule).filter(Boolean).length || 4;
  const streak = weekStreak(trained, today, planned);
  const inMonth = [...trained].filter((d) => d.startsWith(month)).length;
  // Ruhetage erst ab dem ersten Training zählen und nur bis heute.
  const firstTraining = [...trained].sort()[0];
  const restDays = firstTraining
    ? monthGrid(month)
        .flat()
        .filter((d): d is string => d !== null && d >= firstTraining && d <= today && !trained.has(d)).length
    : 0;

  const pickedSets = picked ? sets.filter((s) => s.date === picked && s.done) : [];
  const pickedDay = picked ? days.find((d) => d.date === picked) : undefined;
  const pickedTemplate = pickedDay?.templateId ? templates.find((t) => t.id === pickedDay.templateId)?.name : undefined;
  const exercises = [...new Set(pickedSets.map((s) => s.exercise))];

  return (
    <>
      <Card>
        <div className="stats">
          <Stat label="Wochen-Serie" value={`${streak} ${streak === 1 ? 'Woche' : 'Wochen'}`} />
          <Stat label="Trainings im Monat" value={String(inMonth)} />
          <Stat label="Ruhetage" value={String(restDays)} />
        </div>
        <p className="muted small">Die Serie zählt Wochen mit {planned} Trainings. Eine verpasste Woche ist kein Drama – einfach weitermachen.</p>
      </Card>
      <Card>
        <div className="row-between cal-head">
          <button className="icon" aria-label="Vorheriger Monat" onClick={() => setMonth(shiftMonth(month, -1))}>
            ‹
          </button>
          <strong>{fromISO(`${month}-01`).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</strong>
          <button className="icon" aria-label="Nächster Monat" disabled={month >= monthOf(today)} onClick={() => setMonth(shiftMonth(month, 1))}>
            ›
          </button>
        </div>
        <table className="cal">
          <thead>
            <tr>
              {WEEKDAYS.map((w) => (
                <th key={w} scope="col">
                  {w}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {monthGrid(month).map((week, i) => (
              <tr key={i}>
                {week.map((d, j) => (
                  <td key={j}>
                    {d && (
                      <button
                        className={[trained.has(d) ? 'trained' : '', d === today ? 'today' : ''].join(' ').trim()}
                        aria-pressed={picked === d}
                        aria-label={`${fromISO(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}${trained.has(d) ? ', Training' : ''}`}
                        onClick={() => setPicked(picked === d ? null : d)}
                      >
                        {fromISO(d).getDate()}
                      </button>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {picked && (
        <Card title={fromISO(picked).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}>
          {pickedSets.length ? (
            <>
              <p>
                <strong>{pickedTemplate ?? 'Training'}</strong> · {pickedSets.length} Sätze · {fmt(volume(pickedSets))} kg Volumen
              </p>
              <p className="muted">{exercises.join(', ')}</p>
            </>
          ) : (
            <p className="muted">{picked > today ? 'Noch nicht erreicht.' : 'Ruhetag – kein Training eingetragen.'}</p>
          )}
        </Card>
      )}
    </>
  );
}
