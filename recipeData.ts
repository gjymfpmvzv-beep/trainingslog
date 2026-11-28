/**
 * Rezeptsammlung für Fitness: eigene, einfache Rezepte.
 * Nährwerte der Zutaten pro 100 g sind Richtwerte nach USDA FoodData Central (SR Legacy, roh, sofern nicht anders angegeben),
 * gerundet. Die Makros der Rezepte werden daraus berechnet, nicht geschätzt. Packungsangaben können abweichen.
 */
import type { Per100 } from './types';

export type IngGroup = 'carb' | 'protein' | 'fat' | 'veg' | 'fruit' | 'dairy' | 'other';
export type Aisle = 'Obst & Gemüse' | 'Fleisch & Fisch' | 'Kühlregal' | 'Vorrat' | 'Tiefkühl';

export interface Ingredient {
  name: string;
  per100: Per100;
  group: IngGroup;
  aisle: Aisle;
  /** Enthält Fleisch oder Fisch. */
  meat?: boolean;
}

const I = (name: string, kcal: number, protein: number, carbs: number, fat: number, group: IngGroup, aisle: Aisle, meat = false): Ingredient => ({
  name,
  per100: { kcal, protein, carbs, fat },
  group,
  aisle,
  ...(meat ? { meat } : {}),
});

export const INGREDIENTS = {
  hafer: I('Haferflocken', 379, 13.2, 67.7, 6.5, 'carb', 'Vorrat'),
  reis: I('Reis (roh)', 365, 7.1, 80, 0.7, 'carb', 'Vorrat'),
  vkNudeln: I('Vollkornnudeln (roh)', 348, 14.6, 75, 1.4, 'carb', 'Vorrat'),
  nudeln: I('Nudeln (roh)', 371, 13, 74.7, 1.5, 'carb', 'Vorrat'),
  kartoffel: I('Kartoffeln (roh)', 77, 2.1, 17.5, 0.1, 'carb', 'Obst & Gemüse'),
  suesskartoffel: I('Süßkartoffel (roh)', 86, 1.6, 20.1, 0.1, 'carb', 'Obst & Gemüse'),
  quinoa: I('Quinoa (roh)', 368, 14.1, 64.2, 6.1, 'carb', 'Vorrat'),
  couscous: I('Couscous (roh)', 376, 12.8, 77.4, 0.6, 'carb', 'Vorrat'),
  bulgur: I('Bulgur (roh)', 342, 12.3, 75.9, 1.3, 'carb', 'Vorrat'),
  vkBrot: I('Vollkornbrot', 252, 12.5, 42.7, 3.5, 'carb', 'Vorrat'),
  tortilla: I('Weizen-Tortilla', 304, 8.2, 50, 7.9, 'carb', 'Vorrat'),
  reiswaffel: I('Reiswaffeln', 387, 8.2, 81.5, 2.8, 'carb', 'Vorrat'),
  linsen: I('Rote Linsen (roh)', 352, 24.6, 63.4, 1.1, 'protein', 'Vorrat'),
  kichererbsen: I('Kichererbsen (Dose, abgetropft)', 139, 7, 22.5, 2.8, 'carb', 'Vorrat'),

  haehnchen: I('Hähnchenbrust (roh)', 120, 22.5, 0, 2.6, 'protein', 'Fleisch & Fisch', true),
  pute: I('Putenbrust (roh)', 114, 23.7, 0.1, 1.5, 'protein', 'Fleisch & Fisch', true),
  rinderhack: I('Rinderhack 5 % Fett (roh)', 137, 21.4, 0, 5, 'protein', 'Fleisch & Fisch', true),
  lachs: I('Lachs (roh)', 208, 20.4, 0, 13.4, 'protein', 'Fleisch & Fisch', true),
  thunfisch: I('Thunfisch in Wasser (abgetropft)', 116, 25.5, 0, 0.8, 'protein', 'Vorrat', true),
  garnelen: I('Garnelen (roh)', 85, 20.1, 0, 0.5, 'protein', 'Tiefkühl', true),
  tofu: I('Tofu natur (fest)', 144, 17.3, 2.8, 8.7, 'protein', 'Kühlregal'),
  ei: I('Eier', 143, 12.6, 0.7, 9.5, 'protein', 'Kühlregal'),
  eiklar: I('Eiklar', 52, 10.9, 0.7, 0.2, 'protein', 'Kühlregal'),
  whey: I('Whey-Protein (Pulver)', 380, 78, 8, 5, 'protein', 'Vorrat'),

  milch: I('Milch 1,5 %', 47, 3.4, 4.9, 1.5, 'dairy', 'Kühlregal'),
  skyr: I('Skyr natur', 63, 11, 4, 0.2, 'dairy', 'Kühlregal'),
  quark: I('Magerquark', 67, 12, 4, 0.2, 'dairy', 'Kühlregal'),
  joghurt: I('Griechischer Joghurt 2 %', 73, 10, 3.9, 2, 'dairy', 'Kühlregal'),
  huettenkaese: I('Hüttenkäse', 84, 11, 4.3, 2.3, 'dairy', 'Kühlregal'),
  feta: I('Feta', 264, 14.2, 4.1, 21.3, 'dairy', 'Kühlregal'),
  gouda: I('Gouda (gerieben)', 356, 24.9, 2.2, 27.4, 'dairy', 'Kühlregal'),

  oel: I('Olivenöl', 884, 0, 0, 100, 'fat', 'Vorrat'),
  erdnussbutter: I('Erdnussbutter', 588, 25.1, 19.6, 50.4, 'fat', 'Vorrat'),
  mandeln: I('Mandeln', 579, 21.2, 21.6, 49.9, 'fat', 'Vorrat'),
  avocado: I('Avocado', 160, 2, 8.5, 14.7, 'fat', 'Obst & Gemüse'),

  banane: I('Banane', 89, 1.1, 22.8, 0.3, 'fruit', 'Obst & Gemüse'),
  beeren: I('Heidelbeeren (TK)', 57, 0.7, 14.5, 0.3, 'fruit', 'Tiefkühl'),
  apfel: I('Apfel', 52, 0.3, 13.8, 0.2, 'fruit', 'Obst & Gemüse'),
  datteln: I('Datteln', 282, 2.5, 75, 0.4, 'fruit', 'Vorrat'),
  honig: I('Honig', 304, 0.3, 82.4, 0, 'other', 'Vorrat'),
  kakao: I('Backkakao', 228, 19.6, 57.9, 13.7, 'other', 'Vorrat'),
  sojasauce: I('Sojasauce', 53, 8.1, 4.9, 0.6, 'other', 'Vorrat'),

  brokkoli: I('Brokkoli', 34, 2.8, 6.6, 0.4, 'veg', 'Obst & Gemüse'),
  paprika: I('Paprika rot', 31, 1, 6, 0.3, 'veg', 'Obst & Gemüse'),
  zucchini: I('Zucchini', 17, 1.2, 3.1, 0.3, 'veg', 'Obst & Gemüse'),
  spinat: I('Blattspinat', 23, 2.9, 3.6, 0.4, 'veg', 'Tiefkühl'),
  tomate: I('Tomaten', 18, 0.9, 3.9, 0.2, 'veg', 'Obst & Gemüse'),
  passata: I('Passierte Tomaten', 38, 1.7, 9, 0.2, 'veg', 'Vorrat'),
  zwiebel: I('Zwiebel', 40, 1.1, 9.3, 0.1, 'veg', 'Obst & Gemüse'),
  karotte: I('Karotte', 41, 0.9, 9.6, 0.2, 'veg', 'Obst & Gemüse'),
  gurke: I('Gurke', 15, 0.7, 3.6, 0.1, 'veg', 'Obst & Gemüse'),
  salat: I('Römersalat', 17, 1.2, 3.3, 0.3, 'veg', 'Obst & Gemüse'),
  erbsen: I('Erbsen (TK)', 77, 5.2, 13.6, 0.4, 'veg', 'Tiefkühl'),
} satisfies Record<string, Ingredient>;

export type IngId = keyof typeof INGREDIENTS;
export const ingredient = (id: string): Ingredient | undefined => (INGREDIENTS as Record<string, Ingredient>)[id];

export type RecipeCat = 'breakfast' | 'main' | 'mealprep' | 'snack' | 'shake' | 'veggie' | 'budget' | 'quick' | 'protein' | 'bulk' | 'cut';

export const CAT_LABELS: Record<RecipeCat, string> = {
  protein: 'High Protein',
  quick: 'Schnell (≤ 15 Min.)',
  mealprep: 'Meal Prep',
  breakfast: 'Frühstück',
  main: 'Hauptgericht',
  snack: 'Snacks',
  shake: 'Shakes',
  bulk: 'Aufbau',
  cut: 'Definition',
  veggie: 'Vegetarisch',
  budget: 'Günstig',
};

export interface CatalogRecipe {
  id: string;
  name: string;
  minutes: number;
  servings: number;
  /** Feste Kategorien; High Protein, Schnell, Aufbau, Definition und Vegetarisch werden berechnet. */
  cats: ('breakfast' | 'main' | 'mealprep' | 'snack' | 'shake' | 'budget')[];
  items: [IngId, number][];
  steps: string[];
}

export const CATALOG: CatalogRecipe[] = [
  {
    id: 'overnight-oats',
    name: 'Protein Overnight Oats',
    minutes: 5,
    servings: 1,
    cats: ['breakfast', 'mealprep', 'budget'],
    items: [['hafer', 70], ['milch', 200], ['skyr', 150], ['beeren', 100], ['honig', 10]],
    steps: ['Haferflocken, Milch und Skyr in einem Glas verrühren.', 'Beeren und Honig darauf geben.', 'Über Nacht in den Kühlschrank stellen.'],
  },
  {
    id: 'ruehrei-brot',
    name: 'Rührei mit Spinat und Vollkornbrot',
    minutes: 10,
    servings: 1,
    cats: ['breakfast', 'budget'],
    items: [['ei', 180], ['eiklar', 100], ['spinat', 50], ['vkBrot', 80], ['oel', 5]],
    steps: ['Eier und Eiklar verquirlen, salzen.', 'Spinat im Öl kurz anbraten, Eier dazu und bei mittlerer Hitze stocken lassen.', 'Mit dem Brot servieren.'],
  },
  {
    id: 'protein-pancakes',
    name: 'Protein-Pancakes mit Beeren',
    minutes: 15,
    servings: 1,
    cats: ['breakfast'],
    items: [['hafer', 60], ['ei', 110], ['quark', 150], ['banane', 100], ['beeren', 80], ['oel', 5]],
    steps: ['Haferflocken, Eier, Quark und Banane fein pürieren.', 'In wenig Öl kleine Pancakes von beiden Seiten backen.', 'Mit Beeren servieren.'],
  },
  {
    id: 'skyr-bowl',
    name: 'Skyr-Bowl mit Beeren und Mandeln',
    minutes: 5,
    servings: 1,
    cats: ['breakfast', 'snack'],
    items: [['skyr', 250], ['beeren', 120], ['hafer', 40], ['mandeln', 15], ['honig', 10]],
    steps: ['Skyr in eine Schüssel geben.', 'Beeren, Haferflocken und gehackte Mandeln darauf.', 'Mit Honig beträufeln.'],
  },
  {
    id: 'huettenkaese-brot',
    name: 'Vollkornbrot mit Hüttenkäse und Gemüse',
    minutes: 5,
    servings: 1,
    cats: ['breakfast', 'budget'],
    items: [['vkBrot', 100], ['huettenkaese', 150], ['tomate', 100], ['gurke', 100]],
    steps: ['Brot mit Hüttenkäse bestreichen.', 'Mit Tomaten- und Gurkenscheiben belegen, salzen und pfeffern.'],
  },
  {
    id: 'shake-banane-erdnuss',
    name: 'Bananen-Erdnuss-Shake',
    minutes: 3,
    servings: 1,
    cats: ['shake'],
    items: [['milch', 400], ['whey', 30], ['banane', 120], ['erdnussbutter', 20], ['hafer', 40]],
    steps: ['Alles in den Mixer geben.', '30 Sekunden mixen, sofort trinken.'],
  },
  {
    id: 'shake-beeren',
    name: 'Beeren-Proteinshake',
    minutes: 3,
    servings: 1,
    cats: ['shake', 'snack'],
    items: [['milch', 300], ['whey', 30], ['beeren', 150]],
    steps: ['Alles in den Mixer geben und cremig mixen.'],
  },
  {
    id: 'shake-schoko-hafer',
    name: 'Schoko-Hafer-Shake',
    minutes: 3,
    servings: 1,
    cats: ['shake'],
    items: [['milch', 350], ['whey', 30], ['hafer', 50], ['kakao', 10], ['datteln', 30]],
    steps: ['Datteln entkernen.', 'Alles fein mixen.'],
  },
  {
    id: 'haehnchen-reis-brokkoli',
    name: 'Hähnchen, Reis und Brokkoli',
    minutes: 30,
    servings: 3,
    cats: ['main', 'mealprep', 'budget'],
    items: [['haehnchen', 600], ['reis', 240], ['brokkoli', 600], ['oel', 15], ['sojasauce', 30]],
    steps: ['Reis nach Packung kochen.', 'Hähnchen in Stücke schneiden und im Öl rundum braten.', 'Brokkoli 5 Minuten dämpfen.', 'Alles mit Sojasauce mischen und auf 3 Boxen verteilen.'],
  },
  {
    id: 'bolognese',
    name: 'Rinderhack-Bolognese mit Vollkornnudeln',
    minutes: 35,
    servings: 4,
    cats: ['main', 'mealprep', 'budget'],
    items: [['rinderhack', 500], ['vkNudeln', 400], ['passata', 700], ['zwiebel', 150], ['karotte', 150], ['oel', 10], ['gouda', 40]],
    steps: ['Zwiebel und Karotte fein würfeln und im Öl anschwitzen.', 'Hack dazu und krümelig braten.', 'Passierte Tomaten dazu, 20 Minuten köcheln, würzen.', 'Nudeln kochen, mit Soße und Käse servieren.'],
  },
  {
    id: 'putengeschnetzeltes',
    name: 'Putengeschnetzeltes mit Kartoffeln',
    minutes: 30,
    servings: 2,
    cats: ['main'],
    items: [['pute', 400], ['kartoffel', 600], ['paprika', 200], ['zwiebel', 100], ['milch', 150], ['oel', 10]],
    steps: ['Kartoffeln kochen.', 'Pute in Streifen schneiden und im Öl anbraten, herausnehmen.', 'Zwiebel und Paprika anbraten, Milch dazu, kurz einkochen.', 'Pute zurück in die Pfanne, würzen, mit Kartoffeln servieren.'],
  },
  {
    id: 'lachs-suesskartoffel',
    name: 'Lachs mit Süßkartoffel und Brokkoli',
    minutes: 30,
    servings: 2,
    cats: ['main'],
    items: [['lachs', 300], ['suesskartoffel', 500], ['brokkoli', 400], ['oel', 10]],
    steps: ['Süßkartoffel würfeln, mit Öl mischen, 25 Min. bei 200 °C backen.', 'Lachs die letzten 12 Minuten mit auf das Blech legen.', 'Brokkoli dämpfen und dazu servieren.'],
  },
  {
    id: 'thunfisch-pasta',
    name: 'Thunfisch-Tomaten-Pasta',
    minutes: 20,
    servings: 2,
    cats: ['main', 'budget'],
    items: [['vkNudeln', 180], ['thunfisch', 260], ['passata', 400], ['zwiebel', 80], ['oel', 10]],
    steps: ['Nudeln kochen.', 'Zwiebel im Öl anschwitzen, Tomaten dazu, 10 Minuten köcheln.', 'Thunfisch unterrühren, würzen, mit den Nudeln mischen.'],
  },
  {
    id: 'haehnchen-wraps',
    name: 'Hähnchen-Wraps mit Salat',
    minutes: 20,
    servings: 2,
    cats: ['main'],
    items: [['tortilla', 240], ['haehnchen', 300], ['salat', 80], ['tomate', 150], ['gurke', 100], ['huettenkaese', 100], ['oel', 5]],
    steps: ['Hähnchen in Streifen schneiden, würzen, im Öl braten.', 'Tortillas kurz erwärmen.', 'Mit Hüttenkäse bestreichen, mit Salat, Gemüse und Hähnchen füllen und einrollen.'],
  },
  {
    id: 'linsen-bolognese',
    name: 'Linsen-Bolognese',
    minutes: 30,
    servings: 3,
    cats: ['main', 'mealprep', 'budget'],
    items: [['linsen', 200], ['vkNudeln', 270], ['passata', 600], ['zwiebel', 150], ['karotte', 150], ['oel', 15]],
    steps: ['Zwiebel und Karotte im Öl anschwitzen.', 'Linsen, Tomaten und 300 ml Wasser dazu, 15 Minuten köcheln.', 'Nudeln kochen und mit der Soße servieren.'],
  },
  {
    id: 'tofu-pfanne',
    name: 'Tofu-Gemüse-Pfanne mit Reis',
    minutes: 25,
    servings: 2,
    cats: ['main'],
    items: [['tofu', 400], ['reis', 150], ['paprika', 200], ['brokkoli', 300], ['sojasauce', 30], ['oel', 15]],
    steps: ['Reis kochen.', 'Tofu würfeln, gut ausdrücken und im Öl knusprig braten.', 'Gemüse dazu, 5 Minuten mitbraten, mit Sojasauce ablöschen.'],
  },
  {
    id: 'garnelen-reis',
    name: 'Gebratener Reis mit Garnelen',
    minutes: 20,
    servings: 2,
    cats: ['main'],
    items: [['garnelen', 400], ['reis', 150], ['erbsen', 200], ['paprika', 150], ['ei', 110], ['sojasauce', 20], ['oel', 15]],
    steps: ['Reis kochen (am besten vom Vortag).', 'Garnelen im Öl braten, herausnehmen.', 'Paprika und Erbsen anbraten, Reis dazu, Eier darüber verrühren.', 'Garnelen und Sojasauce untermischen.'],
  },
  {
    id: 'ofen-haehnchen',
    name: 'Ofen-Hähnchen mit Kartoffeln und Gemüse',
    minutes: 40,
    servings: 2,
    cats: ['main', 'mealprep'],
    items: [['haehnchen', 400], ['kartoffel', 500], ['zucchini', 300], ['paprika', 200], ['oel', 15]],
    steps: ['Kartoffeln und Gemüse würfeln, mit Öl und Gewürzen mischen.', '20 Min. bei 200 °C backen.', 'Hähnchen dazulegen und weitere 20 Min. backen.'],
  },
  {
    id: 'hack-quinoa-bowl',
    name: 'Rinderhack-Quinoa-Bowl',
    minutes: 25,
    servings: 2,
    cats: ['main'],
    items: [['rinderhack', 300], ['quinoa', 140], ['avocado', 100], ['tomate', 200], ['gurke', 150], ['feta', 40]],
    steps: ['Quinoa nach Packung kochen.', 'Hack würzen und krümelig braten.', 'Mit Quinoa, Gemüse, Avocado und Feta in Schalen anrichten.'],
  },
  {
    id: 'kichererbsen-curry',
    name: 'Kichererbsen-Spinat-Curry',
    minutes: 30,
    servings: 3,
    cats: ['main', 'mealprep', 'budget'],
    items: [['kichererbsen', 500], ['passata', 400], ['spinat', 200], ['zwiebel', 150], ['reis', 210], ['oel', 15], ['joghurt', 150]],
    steps: ['Reis kochen.', 'Zwiebel im Öl anschwitzen, Currypulver kurz mitrösten.', 'Tomaten und Kichererbsen dazu, 15 Minuten köcheln, Spinat unterheben.', 'Mit Reis und einem Klecks Joghurt servieren.'],
  },
  {
    id: 'couscous-salat',
    name: 'Couscous-Salat mit Feta und Kichererbsen',
    minutes: 15,
    servings: 2,
    cats: ['main', 'mealprep'],
    items: [['couscous', 120], ['feta', 100], ['gurke', 200], ['tomate', 200], ['paprika', 150], ['oel', 15], ['kichererbsen', 240]],
    steps: ['Couscous mit gleicher Menge kochendem Wasser übergießen, 5 Min. ziehen lassen.', 'Gemüse würfeln, Feta zerbröseln.', 'Alles mit Öl, Zitrone, Salz und Pfeffer mischen.'],
  },
  {
    id: 'pute-bulgur',
    name: 'Putenpfanne mit Bulgur und Zucchini',
    minutes: 25,
    servings: 2,
    cats: ['main'],
    items: [['pute', 350], ['bulgur', 140], ['zucchini', 250], ['passata', 200], ['zwiebel', 100], ['oel', 10]],
    steps: ['Bulgur nach Packung garen.', 'Pute würfeln und im Öl anbraten.', 'Zwiebel und Zucchini dazu, mit Tomaten ablöschen, 5 Min. köcheln.', 'Mit Bulgur servieren.'],
  },
  {
    id: 'eier-muffins',
    name: 'Eier-Muffins mit Gemüse (6 Stück)',
    minutes: 30,
    servings: 3,
    cats: ['breakfast', 'snack', 'mealprep', 'budget'],
    items: [['ei', 330], ['eiklar', 200], ['paprika', 150], ['spinat', 100], ['gouda', 40]],
    steps: ['Ofen auf 180 °C vorheizen.', 'Eier und Eiklar verquirlen, Gemüse klein schneiden und unterheben.', 'In ein Muffinblech füllen, Käse darüber, 20 Minuten backen.'],
  },
  {
    id: 'lachs-bowl',
    name: 'Lachs-Reis-Bowl',
    minutes: 20,
    servings: 1,
    cats: ['main'],
    items: [['lachs', 150], ['reis', 75], ['avocado', 50], ['gurke', 100], ['sojasauce', 15]],
    steps: ['Reis kochen.', 'Lachs in der Pfanne oder im Ofen garen.', 'Mit Gurke und Avocado anrichten, mit Sojasauce beträufeln.'],
  },
  {
    id: 'quark-beeren',
    name: 'Magerquark mit Beeren',
    minutes: 3,
    servings: 1,
    cats: ['snack', 'budget'],
    items: [['quark', 250], ['beeren', 100], ['honig', 10]],
    steps: ['Quark mit etwas Wasser oder Milch cremig rühren.', 'Beeren und Honig dazu.'],
  },
  {
    id: 'reiswaffel-erdnuss',
    name: 'Reiswaffeln mit Erdnussbutter und Banane',
    minutes: 3,
    servings: 1,
    cats: ['snack'],
    items: [['reiswaffel', 30], ['erdnussbutter', 20], ['banane', 100]],
    steps: ['Reiswaffeln mit Erdnussbutter bestreichen.', 'Mit Bananenscheiben belegen.'],
  },
  {
    id: 'huettenkaese-gemuese',
    name: 'Hüttenkäse mit Gemüsesticks',
    minutes: 3,
    servings: 1,
    cats: ['snack', 'budget'],
    items: [['huettenkaese', 200], ['gurke', 150], ['paprika', 100]],
    steps: ['Gemüse in Sticks schneiden.', 'Mit Hüttenkäse zum Dippen servieren.'],
  },
  {
    id: 'energy-balls',
    name: 'Protein-Energy-Balls (10 Stück)',
    minutes: 15,
    servings: 5,
    cats: ['snack', 'mealprep'],
    items: [['datteln', 150], ['hafer', 100], ['erdnussbutter', 60], ['kakao', 15], ['whey', 30]],
    steps: ['Datteln entkernen und mit allen Zutaten im Mixer zu einer klebrigen Masse verarbeiten.', '10 Kugeln formen.', 'Im Kühlschrank bis zu 5 Tage haltbar.'],
  },
  {
    id: 'thunfisch-salat',
    name: 'Thunfisch-Salat mit Ei',
    minutes: 10,
    servings: 1,
    cats: ['main', 'budget'],
    items: [['thunfisch', 130], ['salat', 100], ['tomate', 150], ['gurke', 150], ['ei', 55], ['oel', 10]],
    steps: ['Ei 9 Minuten hart kochen.', 'Salat und Gemüse schneiden.', 'Mit Thunfisch und Ei anrichten, mit Öl, Essig, Salz und Pfeffer anmachen.'],
  },
  {
    id: 'joghurt-apfel',
    name: 'Griechischer Joghurt mit Apfel und Mandeln',
    minutes: 5,
    servings: 1,
    cats: ['snack', 'breakfast'],
    items: [['joghurt', 250], ['apfel', 150], ['mandeln', 15]],
    steps: ['Apfel würfeln.', 'Mit Joghurt, gehackten Mandeln und Zimt mischen.'],
  },
];

/* ---------- Rechnen ---------- */

export interface Line {
  ing: string;
  grams: number;
}

export interface Macros extends Per100 {
  grams: number;
}

export function totals(lines: Line[]): Macros {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0, grams: 0 };
  for (const l of lines) {
    const i = ingredient(l.ing);
    if (!i) continue;
    const f = l.grams / 100;
    t.kcal += i.per100.kcal * f;
    t.protein += i.per100.protein * f;
    t.carbs += i.per100.carbs * f;
    t.fat += i.per100.fat * f;
    t.grams += l.grams;
  }
  return t;
}

export const perPortion = (lines: Line[], servings: number): Macros => {
  const t = totals(lines);
  const s = Math.max(0.5, servings);
  return { kcal: t.kcal / s, protein: t.protein / s, carbs: t.carbs / s, fat: t.fat / s, grams: t.grams / s };
};

/** Berechnete Kategorien aus den Nährwerten pro Portion. */
export function computedCats(r: { minutes: number; items: [string, number][] | Line[]; servings: number }): RecipeCat[] {
  const lines: Line[] = (r.items as (Line | [string, number])[]).map((x) => (Array.isArray(x) ? { ing: x[0], grams: x[1] } : x));
  const p = perPortion(lines, r.servings);
  const out: RecipeCat[] = [];
  if (p.protein >= 30 || (p.kcal > 0 && (p.protein * 4) / p.kcal >= 0.3)) out.push('protein');
  if (r.minutes <= 15) out.push('quick');
  if (p.kcal >= 650) out.push('bulk');
  if (p.kcal <= 500 && p.protein >= 25) out.push('cut');
  if (lines.every((l) => !ingredient(l.ing)?.meat)) out.push('veggie');
  return out;
}

export const catsOf = (r: CatalogRecipe): RecipeCat[] => [...r.cats, ...computedCats(r)];

/**
 * Zutat tauschen und die Menge so anpassen, dass der Hauptnährstoff gleich bleibt:
 * Kohlenhydratquelle → gleiche Kohlenhydrate, Proteinquelle → gleiches Protein, Fett → gleiches Fett, sonst gleiche Grammzahl.
 */
export function swapGrams(fromId: string, toId: string, grams: number): number {
  const a = ingredient(fromId);
  const b = ingredient(toId);
  if (!a || !b) return grams;
  const key: keyof Per100 | null = a.group === 'carb' ? 'carbs' : a.group === 'protein' ? 'protein' : a.group === 'fat' ? 'fat' : null;
  if (!key || a.per100[key] <= 0 || b.per100[key] <= 0) return grams;
  return Math.max(5, Math.round(((grams * a.per100[key]) / b.per100[key]) / 5) * 5);
}

/** Mögliche Tausch-Zutaten: gleiche Gruppe. */
export const alternatives = (id: string): IngId[] => {
  const g = ingredient(id)?.group;
  return (Object.keys(INGREDIENTS) as IngId[]).filter((k) => k !== id && INGREDIENTS[k].group === g);
};

/**
 * Passt das Rezept heute noch rein? Höherer Wert = besser.
 * Muss in die offenen Kalorien passen (+5 %); dann zählt, wie viel offenes Protein es deckt.
 */
export function fitScore(p: Macros, openKcal: number, openProtein: number): number | null {
  if (openKcal <= 50 || p.kcal > openKcal * 1.05) return null;
  const proteinShare = openProtein > 0 ? Math.min(1, p.protein / openProtein) : 0;
  const kcalUse = p.kcal / openKcal;
  return proteinShare * 2 + kcalUse;
}
