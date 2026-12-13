/**
 * Exercise catalogue. The data comes from the public-domain free-exercise-db
 * (https://github.com/yuhonas/free-exercise-db); names and steps are German.
 * The catalogue is bundled reference data (never synced); a lazy chunk, so it
 * costs nothing until the Training tab is opened.
 */

export type MuscleId =
  | 'chest'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abdominals'
  | 'lats'
  | 'middle back'
  | 'lower back'
  | 'traps'
  | 'quadriceps'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'adductors'
  | 'abductors'
  | 'neck';

export type EquipmentId =
  | 'barbell'
  | 'dumbbell'
  | 'machine'
  | 'cable'
  | 'body only'
  | 'kettlebells'
  | 'bands'
  | 'e-z curl bar'
  | 'other';

export type SplitId = 'push' | 'pull' | 'legs' | 'upper';

export const SPLIT_LABELS: Record<SplitId, string> = {
  push: 'Push',
  pull: 'Pull',
  legs: 'Beine',
  upper: 'Oberkörper',
};

export type LevelId = 'beginner' | 'intermediate' | 'expert';

export interface Exercise {
  /** free-exercise-db id, also the image folder. */
  id: string;
  /** German name. */
  name: string;
  nameEn: string;
  primary: MuscleId[];
  secondary: MuscleId[];
  equipment: EquipmentId;
  level: LevelId;
  /** German step-by-step instructions. */
  steps: string[];
  /** Image paths relative to the exercises folder, e.g. "Pullups/0.jpg". */
  images: string[];
  /** Training day this exercise belongs to. */
  split?: SplitId;
  /** Gym machine, e.g. "Matrix MG-PL71". */
  machine?: string;
  /** Own movement animation (see exerciseScenes.tsx); replaces the photos. */
  scene?: string;
}

export const MUSCLE_LABELS: Record<MuscleId, string> = {
  chest: 'Brust',
  shoulders: 'Schultern',
  biceps: 'Bizeps',
  triceps: 'Trizeps',
  forearms: 'Unterarme',
  abdominals: 'Bauch',
  lats: 'Latissimus',
  'middle back': 'Mittlerer Rücken',
  'lower back': 'Unterer Rücken',
  traps: 'Trapez',
  quadriceps: 'Quadrizeps',
  hamstrings: 'Beinbeuger',
  glutes: 'Gesäß',
  calves: 'Waden',
  adductors: 'Adduktoren',
  abductors: 'Abduktoren',
  neck: 'Nacken',
};

/** Order in which the muscles are listed (upper body first). */
export const MUSCLE_ORDER: MuscleId[] = [
  'chest',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'lats',
  'middle back',
  'lower back',
  'traps',
  'abdominals',
  'quadriceps',
  'hamstrings',
  'glutes',
  'calves',
  'adductors',
  'abductors',
  'neck',
];

export const EQUIPMENT_LABELS: Record<EquipmentId, string> = {
  barbell: 'Langhantel',
  dumbbell: 'Kurzhantel',
  machine: 'Maschine',
  cable: 'Kabelzug',
  'body only': 'Eigengewicht',
  kettlebells: 'Kettlebell',
  bands: 'Bänder',
  'e-z curl bar': 'SZ-Stange',
  other: 'Sonstiges',
};

export const LEVEL_LABELS: Record<LevelId, string> = {
  beginner: 'Einsteiger',
  intermediate: 'Fortgeschritten',
  expert: 'Profi',
};

/** Pinned, so a change upstream never swaps or removes the pictures. */
const IMAGE_BASE =
  'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@583f22e9361376e76762d4bb95129254717a6cb5/exercises/';

export function imageUrl(path: string): string {
  return IMAGE_BASE + path.split('/').map(encodeURIComponent).join('/');
}

export async function loadCatalog(): Promise<Exercise[]> {
  const mod = await import('@/data/exercises.de.json');
  return mod.default as Exercise[];
}

export interface CatalogFilter {
  query: string;
  muscle: MuscleId | null;
  equipment: EquipmentId | null;
  split?: SplitId | null;
}

/** Lower-case and umlaut-free: "Drücken", "drucken" and "druecken" are one word. */
function fold(s: string): string {
  return s
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/[äöü]/g, (c) => ({ ä: 'a', ö: 'o', ü: 'u' })[c as 'ä'])
    .replace(/ae|oe|ue/g, (c) => c.charAt(0));
}

/** Name search (German and English, umlaut-tolerant) plus muscle/equipment. */
export function filterExercises(list: Exercise[], f: CatalogFilter): Exercise[] {
  const words = fold(f.query.trim()).split(/\s+/).filter(Boolean);
  return list
    .filter((e) => {
      if (f.muscle && !e.primary.includes(f.muscle) && !e.secondary.includes(f.muscle)) {
        return false;
      }
      if (f.equipment && e.equipment !== f.equipment) return false;
      if (f.split && e.split !== f.split) return false;
      const hay = fold(`${e.name} ${e.nameEn} ${e.machine ?? ''}`);
      return words.every((w) => hay.includes(w));
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
}
