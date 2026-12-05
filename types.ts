/** Datum im Format YYYY-MM-DD, immer in lokaler Zeit. */
export type ISODate = string;

/** Id einer Trainingseinheit. Die vier Standard-Einheiten heißen upper-a, lower-a, upper-b, lower-b. */
export type TemplateId = string;

/** Eine Übung in einer Einheit. Alles davon ist im Plan-Editor änderbar. */
/** kraft = Gewicht × Wdh., zeit = Sekunden halten (Wdh.-Feld zählt Sekunden), cardio = Minuten und km. */
export type ExerciseKind = 'kraft' | 'zeit' | 'cardio';

export interface TemplateExercise {
  /** Stabile Id innerhalb der Einheit (für Tausch und Reihenfolge). */
  id: string;
  name: string;
  sets: number;
  repMin: number;
  repMax: number;
  /** Pause in Sekunden. */
  restSec: number;
  note?: string;
  /** Suchbegriff für die Übungsbibliothek (englisch). */
  search?: string;
  /** Muskelgruppe für das Feedback. Leer = aus dem Namen erraten. */
  muscle?: Muscle;
  /** Übung mit eigenem Körpergewicht: leeres Gewichtsfeld zählt als 0 kg. */
  bodyweight?: boolean;
  /** Art der Übung; leer = aus dem Namen erkannt (Kraft, Zeit halten oder Cardio). */
  kind?: ExerciseKind;
  /** Gleiche Kennung = Supersatz (Übungen direkt hintereinander, Pause erst danach). */
  superset?: string;
}

export const MUSCLES = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads', 'hamstrings', 'glutes', 'calves', 'abs'] as const;
export type Muscle = (typeof MUSCLES)[number];

/** 0 = niedrig, 1 = mittel, 2 = hoch. */
export type Level = 0 | 1 | 2;

/** Feedback nach dem Training einer Muskelgruppe (nach RP). */
export interface MuscleFeedback {
  date: ISODate;
  muscle: Muscle;
  pump: Level;
  /** Muskelkater seit der letzten Einheit: 0 keiner, 1 rechtzeitig weg, 2 noch da. */
  soreness: Level;
  /** Belastung: 0 leicht, 1 passend, 2 zu viel. */
  workload: Level;
  /** Demodaten (Simulation), lassen sich gesammelt entfernen. */
  demo?: boolean;
}

/** Progression: erst Wiederholungen bis zum oberen Ende, oder gleich Gewicht steigern. */
export type ProgressionMode = 'reps' | 'weight';

export interface WorkoutTemplate {
  id: TemplateId;
  name: string;
  order: number;
  exercises: TemplateExercise[];
}

/** Wochentag als Text '0' (Sonntag) bis '6' (Samstag) → Einheit oder null (Ruhetag). */
export type WeekSchedule = Record<string, TemplateId | null>;

export const MEASURE_KEYS = ['waist', 'chest', 'shoulders', 'arm', 'thigh'] as const;
export type MeasureKey = (typeof MEASURE_KEYS)[number];
export const MEASURE_LABELS: Record<MeasureKey, string> = {
  waist: 'Taille (Nabel)',
  chest: 'Brust',
  shoulders: 'Schultern',
  arm: 'Oberarm',
  thigh: 'Oberschenkel',
};

/** Ein geloggter Satz. */
export interface WorkoutSet {
  id?: number;
  date: ISODate;
  exercise: string;
  weight: number;
  reps: number;
  /** Wiederholungen im Tank (Reps in Reserve). */
  rir?: number;
  done: boolean;
  note?: string;
  /** Cardio: Dauer in Sekunden (Gewicht und Wdh. sind dann 0). */
  seconds?: number;
  /** Cardio: Strecke in km. */
  km?: number;
  /** Zeitstempel für die Reihenfolge innerhalb eines Tages. */
  createdAt: number;
  /** Demodaten (Simulation), lassen sich gesammelt entfernen. */
  demo?: boolean;
}

export type MealSource = 'manual' | 'preset' | 'food-db' | 'recipe' | 'quick' | 'ai' | 'import';

/** Nährwerte pro 100 g (bzw. 100 ml). */
export interface Per100 {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** Optionale Details (nur wenn die Quelle sie liefert). */
  fiber?: number;
  sugar?: number;
  satFat?: number;
  salt?: number;
}

export const MEAL_SLOTS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

/** Getrunkenes Wasser eines Tages. */
export interface WaterEntry {
  date: ISODate;
  ml: number;
  demo?: boolean;
}

/** Eine Fastenphase (Intervallfasten). */
export interface Fast {
  id?: number;
  start: number;
  end?: number;
  goalHours: number;
}

export interface Meal {
  id?: number;
  date: ISODate;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  grams?: number;
  source: MealSource;
  createdAt: number;
  /** Lebensmittel oder Rezept, aus dem der Eintrag stammt (für „Häufig“ und Nachbearbeiten). */
  foodCode?: string;
  /** Nährwerte pro 100 g zum Zeitpunkt des Eintrags, damit die Menge später änderbar ist. */
  per100?: Per100;
  /** Mahlzeit (Frühstück …). Fehlt: aus der Uhrzeit abgeleitet. */
  slot?: MealSlot;
  fiber?: number;
  sugar?: number;
  satFat?: number;
  salt?: number;
  /** Demodaten (Simulation), lassen sich gesammelt entfernen. */
  demo?: boolean;
}

/** Ein Lebensmittel: aus Open Food Facts (Code = Barcode) oder selbst angelegt (Code beginnt mit „own-“). */
export interface Food {
  code: string;
  name: string;
  brand?: string;
  per100: Per100;
  /** Typische Portion in Gramm, falls bekannt. */
  serving?: number;
  image?: string;
  source: 'off' | 'own';
  favorite?: boolean;
  updatedAt: number;
}

export interface RecipeItem {
  code: string;
  name: string;
  grams: number;
  per100: Per100;
}

export interface Recipe {
  id: string;
  name: string;
  items: RecipeItem[];
  /** Anzahl Portionen, die das Rezept ergibt. */
  servings: number;
  /** Foto als verkleinertes JPEG (Data-URL), bleibt auf dem Gerät. */
  photo?: string;
  /** Herkunft aus dem Rezeptkatalog (für die Illustration). */
  from?: string;
  note?: string;
  updatedAt: number;
}

export interface BodyEntry {
  date: ISODate;
  weight?: number;
  measures: Partial<Record<MeasureKey, number>>;
  /** Demodaten (Simulation), lassen sich gesammelt entfernen. */
  demo?: boolean;
}

export type PhotoPose = 'front' | 'side' | 'back';

/** Fortschrittsfoto. Bleibt nur auf diesem Gerät (nicht im Export). */
export interface ProgressPhoto {
  id?: number;
  date: ISODate;
  pose: PhotoPose;
  /** Verkleinertes JPEG als Data-URL. */
  dataUrl: string;
  createdAt: number;
}

/** Welche Einheit an einem Tag trainiert wurde (oder Ruhetag = null). */
export interface DayInfo {
  date: ISODate;
  templateId: TemplateId | null;
  note?: string;
  /** Übung nur heute getauscht: TemplateExercise.id → neuer Name. */
  swaps?: Record<string, string>;
  /** Notizen pro Übung an diesem Tag: Übungsname → Text. */
  exerciseNotes?: Record<string, string>;
  /** Nur an diesem Tag hinzugefügte Übungen (z. B. freies Training). */
  extra?: TemplateExercise[];
  /** Trainingsbeginn und -ende (Zeitstempel ms). */
  startedAt?: number;
  endedAt?: number;
  /** Demodaten (Simulation), lassen sich gesammelt entfernen. */
  demo?: boolean;
}

/** Schritte eines Tages (aus Health über Kurzbefehl oder von Hand). */
export interface StepEntry {
  date: ISODate;
  steps: number;
  source: 'health' | 'manual';
  updatedAt: number;
  /** Demodaten (Simulation), lassen sich gesammelt entfernen. */
  demo?: boolean;
}

/** Gerät im eigenen Studio zu einer Übung (Nummer und/oder Foto). */
export interface Gear {
  exercise: string;
  number?: string;
  photo?: string;
  updatedAt: number;
}

export type Theme = 'system' | 'light' | 'dark';

export interface Settings {
  id: 'main';
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  blockStart: ISODate;
  theme: Theme;
  schedule: WeekSchedule;
  /** Gewicht der Langhantelstange in kg. */
  barWeight: number;
  /** Verfügbare Scheiben in kg (je eine Größe, beliebig oft vorhanden). */
  plates: number[];
  progression: ProgressionMode;
  /** Profil für die Startschätzung des Verbrauchs. */
  sex: 'm' | 'f';
  birthYear: number;
  heightCm: number;
  /** Aktivitätsfaktor (1,2 kaum aktiv … 1,9 sehr aktiv). */
  activity: number;
  goal: Goal;
  /** Gewünschtes Tempo in kg pro Woche (positiv, Richtung kommt aus dem Ziel). */
  rate: number;
  /** Wochentag des Check-ins: '0' Sonntag … '6' Samstag. */
  checkinDay: number;
  /** Uhrzeiten für Kalender-Erinnerungen (HH:MM). */
  remindWeigh: string;
  remindTraining: string;
  /** Ersteinrichtung abgeschlossen oder übersprungen. */
  onboarded: boolean;
  /** Datum des letzten Exports ('' = noch nie). */
  lastExport: ISODate | '';
  /** Eigener Gemini-Schlüssel für das KI-Essensfoto ('' = aus). Bleibt auf dem Gerät, nicht im Export. */
  aiKey: string;
  aiModel: string;
  /** Persönlicher Korrekturfaktor der KI-Schätzung und Anzahl Lernschritte. */
  aiFactor: number;
  aiSamples: number;
  /** Tagesziel Schritte. */
  stepGoal: number;
  /** Aufwärmsätze vorschlagen. */
  warmup: boolean;
  /** Ton am Ende der Pause. */
  timerSound: boolean;
  /** Bildschirm während des Trainings anlassen. */
  keepAwake: boolean;
  /** Zuletzt gesehene Einführung (Version). */
  introSeen: string;
  /** RIR-Spalte (Wiederholungen im Tank) beim Eintragen zeigen. */
  showRir: boolean;
  /** Wasser-Tagesziel in ml. */
  waterGoal: number;
  /** Fastenplan in Stunden (z. B. 16 für 16:8). */
  fastHours: number;
  /** Textgröße der ganzen App (1 = normal). */
  textScale: number;
  /** Ernährungsform: steuert Rezeptfilter und Vorschläge. */
  diet: 'alles' | 'vegetarisch';
  /** Welche Bereiche die App zeigt. */
  focus: 'beides' | 'training' | 'ernaehrung';
  /** Ab dieser Stunde beginnt ein neuer Tag (0–5). */
  dayStart: number;
}

/** Eigenes Foto zu einem Rezept aus der Sammlung. */
export interface RecipePhoto {
  id: string;
  dataUrl: string;
}

/** Eintrag der Einkaufsliste. */
export interface ShoppingItem {
  id?: number;
  name: string;
  grams: number;
  aisle: string;
  done: boolean;
  /** Menge ohne Gramm (z. B. „1 Bund“). */
  note?: string;
}

/** Ergebnis eines Körper-Checks (nur Zahlen, das Foto wird nicht gespeichert). */
export interface BodyCheckEntry {
  id?: number;
  date: ISODate;
  /** 0 = nicht gemessen (kein geeignetes Foto). */
  shoulderHip: number;
  shoulderTilt: number;
  hipTilt: number;
  /** Ergebnis der Körperanalyse (ohne Fotos). */
  deficits?: { muscle: Muscle; sources: ('training' | 'ki' | 'haltung')[]; reasons: string[] }[];
  /** KI-Bildanalyse war beteiligt. */
  ai?: boolean;
}

export type Goal = 'gain' | 'maintain' | 'cut';

/** Ergebnis eines Wochen-Check-ins. */
export interface CheckIn {
  date: ISODate;
  /** Geschätzter Tagesverbrauch in kcal. */
  tdee: number;
  /** Neues Kalorienziel. */
  kcal: number;
  trend?: number;
  intakeAvg?: number;
  /** Demodaten (Simulation), lassen sich gesammelt entfernen. */
  demo?: boolean;
}

export const DEFAULT_SCHEDULE: WeekSchedule = {
  '0': null,
  '1': 'upper-a',
  '2': 'lower-a',
  '3': null,
  '4': 'upper-b',
  '5': 'lower-b',
  '6': null,
};

export const DEFAULT_SETTINGS: Settings = {
  id: 'main',
  kcal: 3200,
  protein: 160,
  carbs: 450,
  fat: 85,
  blockStart: '2026-11-30',
  theme: 'system',
  schedule: DEFAULT_SCHEDULE,
  barWeight: 20,
  plates: [25, 20, 15, 10, 5, 2.5, 1.25],
  progression: 'reps',
  sex: 'm',
  birthYear: 1994,
  heightCm: 190,
  activity: 1.55,
  goal: 'gain',
  rate: 0.25,
  checkinDay: 0,
  remindWeigh: '07:00',
  remindTraining: '17:30',
  onboarded: false,
  lastExport: '',
  aiKey: '',
  aiModel: '',
  aiFactor: 1,
  aiSamples: 0,
  stepGoal: 8000,
  warmup: true,
  timerSound: true,
  keepAwake: true,
  introSeen: '',
  showRir: false,
  waterGoal: 2500,
  fastHours: 16,
  textScale: 1,
  diet: 'alles',
  focus: 'beides',
  dayStart: 0,
};

/** Ergebnis eines Imports, bevor es in die Datenbank geschrieben wird. */
export interface ImportBundle {
  settings?: Partial<Omit<Settings, 'id'>>;
  /** Alle Tage im Import. Sätze und Mahlzeiten dieser Tage werden ersetzt. */
  dates: ISODate[];
  sets: Omit<WorkoutSet, 'id'>[];
  meals: Omit<Meal, 'id'>[];
  body: BodyEntry[];
  days: DayInfo[];
  templates?: WorkoutTemplate[];
  feedback?: MuscleFeedback[];
  foods?: Food[];
  recipes?: Recipe[];
  checkins?: CheckIn[];
  gear?: Gear[];
  steps?: StepEntry[];
  water?: WaterEntry[];
  warnings: string[];
}
