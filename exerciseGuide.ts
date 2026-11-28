/**
 * Deutsche Kurzanleitungen für die Übungen des Standardplans.
 * Eigene Texte nach gängigen Trainingsempfehlungen; Bilder kommen fest zugeordnet aus free-exercise-db (Public Domain),
 * damit nicht mehr eine ähnlich klingende, falsche Übung erscheint.
 */
export interface Guide {
  /** Exakte Id in free-exercise-db. */
  libId: string;
  setup: string;
  steps: string[];
  mistakes: [string, string, string];
  breathing: string;
  /** Hinweis, wenn das Bild nur ähnlich ist. */
  imageNote?: string;
  /** Suchbegriff für ein Erklärvideo. */
  video: string;
}

const G: Record<string, Guide> = {
  Bankdrücken: {
    libId: 'Barbell_Bench_Press_-_Medium_Grip',
    setup: 'Augen unter der Stange, Schulterblätter zusammen und nach unten, leichtes Hohlkreuz, Füße fest am Boden. Griff etwas breiter als schulterbreit.',
    steps: ['Stange ausheben und über die Schultern bringen.', 'Kontrolliert zur unteren Brust (Höhe Brustbein) senken, Ellbogen ca. 45–70° vom Körper.', 'Stange kurz berühren lassen, dann leicht schräg zurück über die Schultern drücken.'],
    mistakes: ['Ellbogen 90° seitlich abgespreizt (Schulter leidet)', 'Po hebt von der Bank ab', 'Stange auf der Brust abfedern lassen'],
    breathing: 'Oben einatmen und Spannung halten, beim Drücken ausatmen.',
    video: 'Bankdrücken richtige Ausführung',
  },
  'Klimmzüge oder Latzug': {
    libId: 'Pullups',
    setup: 'Griff etwas breiter als schulterbreit, Arme gestreckt, Schultern aktiv (nicht hängen lassen). Am Latzug: Oberschenkel unter dem Polster fixieren.',
    steps: ['Erst die Schulterblätter nach unten ziehen.', 'Ellbogen Richtung Hüfte ziehen, bis das Kinn über der Stange ist (Latzug: Stange zur oberen Brust).', 'Langsam ganz nach unten ablassen.'],
    mistakes: ['Schwung aus den Beinen oder dem Oberkörper', 'Nur halbe Bewegung unten', 'Schultern zu den Ohren hochziehen'],
    breathing: 'Beim Ziehen ausatmen, beim Ablassen einatmen.',
    video: 'Klimmzug Latzug richtige Ausführung',
  },
  'Schrägbank Kurzhantel': {
    libId: 'Incline_Dumbbell_Press',
    setup: 'Bank auf 30–45°. Hanteln auf den Oberschenkeln, beim Zurücklegen mit den Knien hochbringen. Schulterblätter zusammen.',
    steps: ['Hanteln über der oberen Brust, Handflächen nach vorne oder leicht zueinander.', 'Kontrolliert seitlich neben die obere Brust senken, bis eine Dehnung spürbar ist.', 'Nach oben und leicht zusammen drücken, ohne die Hanteln oben anzuschlagen.'],
    mistakes: ['Bank zu steil (dann vor allem Schulter)', 'Ellbogen ganz seitlich ausgestellt', 'Zu tiefes Absenken mit lockerer Schulter'],
    breathing: 'Beim Senken einatmen, beim Drücken ausatmen.',
    video: 'Schrägbankdrücken Kurzhantel Technik',
  },
  'Kabelrudern sitzend': {
    libId: 'Seated_Cable_Rows',
    setup: 'Aufrecht sitzen, Knie leicht gebeugt, neutraler Rücken. Griff mit gestreckten Armen.',
    steps: ['Schulterblätter nach hinten-unten ziehen.', 'Griff zum Bauchnabel ziehen, Ellbogen eng am Körper.', 'Langsam nach vorne lassen, bis die Arme gestreckt sind und der Rücken sich dehnt – ohne rund zu werden.'],
    mistakes: ['Mit dem ganzen Oberkörper nach hinten schwingen', 'Runder Rücken beim Vorlassen', 'Schultern hochziehen'],
    breathing: 'Beim Ziehen ausatmen.',
    video: 'Kabelrudern sitzend richtig',
  },
  'Seitheben Kurzhantel': {
    libId: 'Side_Lateral_Raise',
    setup: 'Aufrecht, leichte Vorneigung, Hanteln seitlich, Ellbogen minimal gebeugt.',
    steps: ['Arme seitlich anheben bis etwa Schulterhöhe, Ellbogen führen.', 'Oben kurz halten.', 'Langsam (2–3 Sek.) absenken.'],
    mistakes: ['Schwung aus dem Rücken', 'Hände höher als Ellbogen / Daumen nach oben drehen', 'Schultern zum Ohr hochziehen'],
    breathing: 'Beim Heben ausatmen.',
    video: 'Seitheben Kurzhantel richtige Ausführung',
  },
  'Bizeps-Curls': {
    libId: 'Dumbbell_Bicep_Curl',
    setup: 'Aufrecht, Hanteln neben dem Körper, Handflächen nach vorne, Ellbogen am Körper.',
    steps: ['Hanteln beugen, die Ellbogen bleiben an Ort und Stelle.', 'Oben kurz den Bizeps anspannen.', 'Langsam ganz ablassen, bis die Arme gestreckt sind.'],
    mistakes: ['Schwung aus dem Oberkörper', 'Ellbogen wandern nach vorne', 'Unten nicht ganz strecken'],
    breathing: 'Beim Beugen ausatmen.',
    video: 'Bizeps Curl Kurzhantel richtig',
  },
  'Trizeps am Kabel': {
    libId: 'Triceps_Pushdown',
    setup: 'Vor dem Kabelzug, leicht nach vorne geneigt, Ellbogen seitlich am Körper.',
    steps: ['Griff nach unten drücken, bis die Arme gestreckt sind.', 'Unten kurz anspannen.', 'Kontrolliert zurück bis etwa 90° im Ellbogen.'],
    mistakes: ['Ellbogen bewegen sich nach vorne/hinten', 'Mit dem Oberkörper nachdrücken', 'Zu schweres Gewicht, halbe Bewegung'],
    breathing: 'Beim Drücken ausatmen.',
    video: 'Trizepsdrücken Kabel Technik',
  },
  Kniebeuge: {
    libId: 'Barbell_Squat',
    setup: 'Stange auf dem oberen Rücken (nicht Nacken), Füße schulterbreit, Zehen leicht nach außen. Bauch fest, Blick geradeaus.',
    steps: ['Hüfte und Knie gleichzeitig beugen, Knie zeigen in Richtung Zehen.', 'So tief wie sauber möglich – Ziel: Hüfte mindestens auf Kniehöhe.', 'Über die ganze Fußsohle hochdrücken, Stange bleibt über dem Mittelfuß.'],
    mistakes: ['Knie fallen nach innen', 'Fersen heben ab', 'Rücken rundet sich unten'],
    breathing: 'Oben tief in den Bauch einatmen, Luft halten und spannen, oben ausatmen.',
    video: 'Kniebeuge Langhantel richtige Ausführung',
  },
  'Rumänisches Kreuzheben': {
    libId: 'Romanian_Deadlift',
    setup: 'Stehend mit Stange, Füße hüftbreit, Knie leicht gebeugt, Rücken gerade.',
    steps: ['Hüfte nach hinten schieben, Stange gleitet an den Oberschenkeln nach unten.', 'Bis zur deutlichen Dehnung hinten im Oberschenkel (meist knapp unter dem Knie).', 'Hüfte nach vorne bringen und aufrichten, Gesäß anspannen.'],
    mistakes: ['Runder Rücken', 'Knie zu stark beugen (wird zur Kniebeuge)', 'Stange weit vom Körper'],
    breathing: 'Oben einatmen und halten, beim Hochkommen ausatmen.',
    video: 'Rumänisches Kreuzheben Technik',
  },
  Beinpresse: {
    libId: 'Leg_Press',
    setup: 'Rücken und Po fest am Polster, Füße hüftbreit in der Plattformmitte.',
    steps: ['Sicherung lösen, Knie kontrolliert Richtung Brust beugen.', 'So tief, wie der Po am Polster bleibt.', 'Durch die ganze Fußsohle drücken, Knie oben nicht durchstrecken.'],
    mistakes: ['Po hebt unten ab (unterer Rücken rundet)', 'Knie fallen nach innen', 'Knie oben überstrecken'],
    breathing: 'Beim Senken einatmen, beim Drücken ausatmen.',
    video: 'Beinpresse richtige Ausführung',
  },
  'Beinbeuger liegend': {
    libId: 'Lying_Leg_Curls',
    setup: 'Bauchlage, Polster knapp über den Fersen, Knie knapp über der Polsterkante, Hüfte bleibt unten.',
    steps: ['Fersen Richtung Po beugen.', 'Oben kurz halten.', 'Langsam bis fast gestreckt ablassen.'],
    mistakes: ['Hüfte hebt ab', 'Mit Schwung arbeiten', 'Zu schnell ablassen'],
    breathing: 'Beim Beugen ausatmen.',
    video: 'Beinbeuger liegend Technik',
  },
  'Wadenheben stehend': {
    libId: 'Standing_Calf_Raises',
    setup: 'Fußballen auf der Kante, Fersen frei, Knie fast gestreckt.',
    steps: ['Fersen tief absenken, unten 1–2 Sek. Dehnung halten.', 'So hoch wie möglich auf die Zehen.', 'Oben kurz halten.'],
    mistakes: ['Wippen statt voller Bewegung', 'Knie beugen und mitschieben', 'Unten keine Pause'],
    breathing: 'Gleichmäßig atmen, beim Hochdrücken aus.',
    video: 'Wadenheben stehend richtig',
  },
  'Cable Crunch': {
    libId: 'Cable_Crunch',
    setup: 'Kniend vor dem Kabelzug, Seil seitlich am Kopf, Hüfte bleibt hoch.',
    steps: ['Oberkörper einrollen, Ellbogen Richtung Knie.', 'Unten den Bauch fest anspannen.', 'Langsam aufrollen, Hüfte bewegt sich kaum.'],
    mistakes: ['Mit der Hüfte nach hinten setzen', 'Mit den Armen ziehen', 'Rücken nicht einrollen, nur beugen'],
    breathing: 'Beim Einrollen kräftig ausatmen.',
    video: 'Cable Crunch richtige Ausführung',
  },
  'Schulterdrücken Kurzhantel': {
    libId: 'Dumbbell_Shoulder_Press',
    setup: 'Sitzend, Lehne fast senkrecht, Hanteln auf Schulterhöhe, Ellbogen leicht vor dem Körper.',
    steps: ['Hanteln nach oben drücken, bis die Arme fast gestreckt sind.', 'Nicht oben zusammenschlagen.', 'Kontrolliert bis Kinn-/Ohrhöhe senken.'],
    mistakes: ['Starkes Hohlkreuz', 'Ellbogen ganz seitlich nach hinten', 'Nur halbe Bewegung'],
    breathing: 'Beim Drücken ausatmen.',
    video: 'Schulterdrücken Kurzhantel Technik',
  },
  'Brustgestütztes Rudern': {
    libId: 'Dumbbell_Incline_Row',
    setup: 'Brust auf einer Schrägbank (ca. 30–45°), Hanteln hängen, Füße fest.',
    steps: ['Schulterblätter zurückziehen.', 'Ellbogen Richtung Hüfte ziehen.', 'Langsam ablassen, bis die Arme gestreckt sind.'],
    mistakes: ['Brust hebt vom Polster ab', 'Schultern hochziehen', 'Mit Schwung ziehen'],
    breathing: 'Beim Ziehen ausatmen.',
    video: 'Rudern Schrägbank brustgestützt',
  },
  'Schrägbankdrücken Maschine': {
    libId: 'Leverage_Incline_Chest_Press',
    setup: 'Sitz so einstellen, dass die Griffe auf Höhe der oberen Brust sind. Schulterblätter zusammen, Rücken an der Lehne.',
    steps: ['Griffe nach vorne-oben drücken, ohne die Ellbogen ganz durchzustrecken.', 'Kurz halten.', 'Langsam zurück, bis eine Dehnung in der Brust spürbar ist.'],
    mistakes: ['Sitz zu hoch/zu tief', 'Schultern lösen sich von der Lehne', 'Gewicht zurückknallen lassen'],
    breathing: 'Beim Drücken ausatmen.',
    video: 'Schrägbankdrücken Maschine Technik',
  },
  'Latzug eng': {
    libId: 'Close-Grip_Front_Lat_Pulldown',
    setup: 'Enger Griff (V-Griff oder eng an der Stange), Oberschenkel fixiert, leichte Rücklage.',
    steps: ['Schulterblätter nach unten ziehen.', 'Griff zur oberen Brust ziehen, Ellbogen nach unten-hinten.', 'Langsam nach oben, bis die Arme gestreckt sind.'],
    mistakes: ['Weit nach hinten lehnen und schwingen', 'Halbe Bewegung oben', 'Nacken nach vorne schieben'],
    breathing: 'Beim Ziehen ausatmen.',
    video: 'Latzug enger Griff Technik',
  },
  'Seitheben am Kabel': {
    libId: 'Cable_Seated_Lateral_Raise',
    setup: 'Seitlich zum Kabelzug, Griff unten auf Höhe der Hüfte, freie Hand stützt sich ab.',
    steps: ['Arm seitlich bis Schulterhöhe heben, Ellbogen leicht gebeugt.', 'Oben kurz halten.', 'Langsam absenken – das Kabel hält die Spannung auch unten.'],
    mistakes: ['Mit dem Oberkörper wegkippen', 'Zu schweres Gewicht', 'Schulter hochziehen'],
    breathing: 'Beim Heben ausatmen.',
    imageNote: 'Bild zeigt die sitzende Variante.',
    video: 'Seitheben Kabel einarmig Technik',
  },
  'Face Pulls': {
    libId: 'Face_Pull',
    setup: 'Seil auf Augenhöhe, Griff mit Daumen nach hinten, einen Schritt zurück.',
    steps: ['Seil Richtung Gesicht ziehen, Hände auseinander.', 'Ellbogen hoch, am Ende Arme nach außen drehen.', 'Langsam zurück.'],
    mistakes: ['Ellbogen sinken nach unten (wird zum Rudern)', 'Mit dem Körper nach hinten lehnen', 'Zu schweres Gewicht'],
    breathing: 'Beim Ziehen ausatmen.',
    video: 'Face Pulls richtige Ausführung',
  },
  'Hammer-Curls': {
    libId: 'Hammer_Curls',
    setup: 'Aufrecht, Hanteln neben dem Körper, Handflächen zueinander.',
    steps: ['Hanteln mit neutralem Griff hochbeugen.', 'Ellbogen bleiben am Körper.', 'Langsam ganz ablassen.'],
    mistakes: ['Schwung', 'Ellbogen wandern nach vorne', 'Handgelenk knickt ab'],
    breathing: 'Beim Beugen ausatmen.',
    video: 'Hammer Curls Technik',
  },
  'Trizeps über Kopf': {
    libId: 'Cable_Rope_Overhead_Triceps_Extension',
    setup: 'Rücken zum Kabelzug, Seil hinter dem Kopf, Ellbogen zeigen nach vorne-oben, Schrittstellung.',
    steps: ['Unterarme nach vorne-oben strecken, Oberarme bleiben ruhig.', 'Oben kurz anspannen.', 'Langsam zurück, bis eine Dehnung im Trizeps spürbar ist.'],
    mistakes: ['Ellbogen gehen weit auseinander', 'Oberarme bewegen sich mit', 'Hohlkreuz'],
    breathing: 'Beim Strecken ausatmen.',
    video: 'Trizeps Überkopf Kabel Technik',
  },
  Kreuzheben: {
    libId: 'Barbell_Deadlift',
    setup: 'Stange über dem Mittelfuß, Füße hüftbreit. Hüfte runter, Schienbeine an die Stange, Rücken gerade, Arme gestreckt.',
    steps: ['Spannung aufbauen: Brust raus, Schultern über oder knapp vor der Stange.', 'Stange am Körper entlang hochziehen, Hüfte und Schultern steigen gleich schnell.', 'Oben aufrecht stehen, Gesäß anspannen; kontrolliert auf dem gleichen Weg ablegen.'],
    mistakes: ['Runder Rücken', 'Stange weit vor dem Körper', 'Oben weit nach hinten lehnen'],
    breathing: 'Vor jeder Wiederholung tief einatmen und halten, oben ausatmen.',
    video: 'Kreuzheben richtige Ausführung Anfänger',
  },
  'Bulgarische Split-Kniebeuge': {
    libId: 'Split_Squat_with_Dumbbells',
    setup: 'Hinterer Fuß auf einer Bank, vorderer Fuß weit genug vorne, Hanteln seitlich.',
    steps: ['Gerade nach unten sinken, bis das hintere Knie fast den Boden berührt.', 'Vorderes Knie zeigt in Richtung Zehen.', 'Über die vordere Ferse hochdrücken.'],
    mistakes: ['Vorderer Fuß zu nah an der Bank', 'Knie fällt nach innen', 'Mit dem hinteren Bein abdrücken'],
    breathing: 'Beim Senken einatmen, beim Hochdrücken ausatmen.',
    imageNote: 'Bild zeigt den normalen Split-Squat (hinterer Fuß am Boden).',
    video: 'Bulgarian Split Squat richtige Ausführung',
  },
  Beinstrecker: {
    libId: 'Leg_Extensions',
    setup: 'Kniegelenk auf Höhe der Maschinenachse, Polster vorne am Schienbein über dem Knöchel.',
    steps: ['Beine strecken, bis sie fast gerade sind.', 'Oben kurz halten.', 'Langsam ablassen.'],
    mistakes: ['Po hebt vom Sitz ab', 'Schwung', 'Gewicht unten abknallen'],
    breathing: 'Beim Strecken ausatmen.',
    video: 'Beinstrecker Maschine richtig',
  },
  'Beinbeuger sitzend': {
    libId: 'Seated_Leg_Curl',
    setup: 'Knie auf Höhe der Achse, Oberschenkelpolster fest, Rücken an der Lehne.',
    steps: ['Fersen nach unten-hinten ziehen.', 'Unten kurz halten.', 'Langsam bis fast gestreckt zurück.'],
    mistakes: ['Oberschenkelpolster zu locker', 'Halbe Bewegung', 'Zu schnell zurück'],
    breathing: 'Beim Beugen ausatmen.',
    video: 'Beinbeuger sitzend Technik',
  },
  'Wadenheben sitzend': {
    libId: 'Seated_Calf_Raise',
    setup: 'Fußballen auf der Stufe, Polster auf den unteren Oberschenkeln, Knie 90°.',
    steps: ['Fersen tief absenken, kurz halten.', 'So hoch wie möglich drücken.', 'Oben kurz halten.'],
    mistakes: ['Wippen', 'Zu kleine Bewegung', 'Zu schnell'],
    breathing: 'Gleichmäßig atmen.',
    video: 'Wadenheben sitzend richtig',
  },
  'Beinheben hängend': {
    libId: 'Hanging_Leg_Raise',
    setup: 'An der Stange hängen, Schultern aktiv, Beine zusammen.',
    steps: ['Becken nach hinten kippen und Beine (gebeugt oder gestreckt) nach oben bringen.', 'Oben den Bauch fest anspannen.', 'Langsam ablassen, ohne zu schaukeln.'],
    mistakes: ['Schwung und Schaukeln', 'Nur die Beine heben, Becken bleibt gerade', 'Zu schnell ablassen'],
    breathing: 'Beim Heben ausatmen.',
    video: 'Beinheben hängend richtig',
  },
};

export const guideFor = (name: string): Guide | undefined => G[name];

export const videoSearchUrl = (query: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;

export const GUIDED_EXERCISES = Object.keys(G);
