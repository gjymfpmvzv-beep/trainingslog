import { useState } from 'react';
import { Modal } from './Modal';
import { Icon, type IconName } from './icons';
import { saveSettings } from './db';

export const INTRO_VERSION = '0.17';

const SLIDES: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'home',
    title: 'Heute',
    text: 'Alles für den Tag auf einen Blick: Training starten, Gewicht eintragen, Schritte und Wochen-Check-in.',
  },
  {
    icon: 'dumbbell',
    title: 'Training',
    text: '„Heute versuchen“ zeigt dein Ziel pro Übung. Darüber stehen Aufwärmsätze. Supersätze legst du unter Plan an. Am Ende bekommst du eine Zusammenfassung.',
  },
  {
    icon: 'chart',
    title: 'Fortschritt & Profil',
    text: 'Statistik mit Muskelverteilung, Monatsbericht und Rekorden. Im Profil: Apple Health, Ton am Ende der Pause und „Bildschirm anlassen“.',
  },
];

/** Kurze Einführung in neue Funktionen (einmal pro Version). */
export function Intro() {
  const [i, setI] = useState(0);
  const done = () => saveSettings({ introSeen: INTRO_VERSION });
  const s = SLIDES[i]!;
  const last = i === SLIDES.length - 1;
  return (
    <Modal title="Neu in Trainingslog" onClose={done}>
      <div className="intro-slide">
        <span className="intro-icon">
          <Icon name={s.icon} size={40} />
        </span>
        <h2>{s.title}</h2>
        <p>{s.text}</p>
      </div>
      <div className="intro-dots" aria-hidden="true">
        {SLIDES.map((_, k) => (
          <i key={k} className={k === i ? 'on' : ''} />
        ))}
      </div>
      <div className="intro-actions">
        <button className="secondary" onClick={done}>
          Überspringen
        </button>
        <button className="primary" onClick={() => (last ? done() : setI(i + 1))}>
          {last ? 'Los geht’s' : 'Weiter'}
        </button>
      </div>
      <p className="muted small intro-step">
        {i + 1} von {SLIDES.length}
      </p>
    </Modal>
  );
}
