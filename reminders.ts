import { addDays, fromISO } from './dates';
import type { ISODate, Settings, WorkoutTemplate } from './types';

/**
 * Erinnerungen als Kalenderdatei (.ics). Eine Web-App kann auf dem iPhone ohne Server
 * keine zuverlässigen Benachrichtigungen planen – der iPhone-Kalender schon.
 */
const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** Nächstes Datum ab `from` (inklusive) mit Wochentag `dow`. */
export function nextWeekday(from: ISODate, dow: number): ISODate {
  const diff = (dow - fromISO(from).getDay() + 7) % 7;
  return addDays(from, diff);
}

const local = (date: ISODate, time: string) => `${date.replace(/-/g, '')}T${time.replace(':', '')}00`;

function event(uid: string, start: ISODate, time: string, minutes: number, title: string, desc: string, rrule: string, now: Date): string[] {
  const [h, m] = time.split(':').map(Number) as [number, number];
  const endMin = h * 60 + m + minutes;
  const endTime = `${String(Math.floor(endMin / 60) % 24).padStart(2, '0')}:${String(endMin % 60).padStart(2, '0')}`;
  return [
    'BEGIN:VEVENT',
    `UID:${uid}@trainingslog`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${local(start, time)}`,
    `DTEND:${local(start, endTime)}`,
    `RRULE:${rrule}`,
    `SUMMARY:${esc(title)}`,
    `DESCRIPTION:${esc(desc)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(title)}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
  ];
}

export interface ReminderOptions {
  weigh: boolean;
  training: boolean;
  checkin: boolean;
}

/** Kalenderdatei mit wiederkehrenden Terminen (Gerätezeitzone, „floating time“). */
export function buildIcs(
  settings: Pick<Settings, 'schedule' | 'checkinDay' | 'remindWeigh' | 'remindTraining'>,
  templates: WorkoutTemplate[],
  today: ISODate,
  opts: ReminderOptions,
  now = new Date(),
): string {
  const url = 'https://gjymfpmvzv-beep.github.io/trainingslog/';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Trainingslog//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  if (opts.weigh)
    lines.push(...event('weigh', today, settings.remindWeigh, 5, 'Wiegen', `Morgens nüchtern wiegen und eintragen: ${url}#fortschritt`, 'FREQ=DAILY', now));
  if (opts.training) {
    for (const [day, id] of Object.entries(settings.schedule)) {
      if (!id) continue;
      const name = templates.find((t) => t.id === id)?.name ?? 'Training';
      const dow = Number(day);
      lines.push(
        ...event(`train-${day}`, nextWeekday(today, dow), settings.remindTraining, 75, `Training: ${name}`, `Heute steht ${name} an: ${url}#training`, `FREQ=WEEKLY;BYDAY=${DAY_CODES[dow]}`, now),
      );
    }
  }
  if (opts.checkin)
    lines.push(
      ...event('checkin', nextWeekday(today, settings.checkinDay), '09:00', 10, 'Wochen-Check-in', `Verbrauch und Kalorienziel prüfen: ${url}#woche`, `FREQ=WEEKLY;BYDAY=${DAY_CODES[settings.checkinDay]}`, now),
    );
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export const WEEKDAY_NAMES = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
