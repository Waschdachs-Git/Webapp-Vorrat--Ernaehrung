import { describe, expect, it } from 'vitest';
import { type Exercise, filterExercises, imageUrl } from './exercises';

const ex = (o: Partial<Exercise>): Exercise => ({
  id: 'x',
  name: 'Übung',
  nameEn: 'Exercise',
  primary: [],
  secondary: [],
  equipment: 'barbell',
  level: 'beginner',
  steps: [],
  images: [],
  ...o,
});

const LIST = [
  ex({ id: 'a', name: 'Bankdrücken', nameEn: 'Barbell Bench Press', primary: ['chest'], secondary: ['triceps'] }),
  ex({ id: 'b', name: 'Klimmzüge', nameEn: 'Pullups', primary: ['lats'], equipment: 'body only' }),
  ex({ id: 'c', name: 'Kniebeugen', nameEn: 'Squat', primary: ['quadriceps'] }),
];

describe('filterExercises', () => {
  const none = { query: '', muscle: null, equipment: null } as const;

  it('sorts by German name', () => {
    expect(filterExercises(LIST, none).map((e) => e.id)).toEqual(['a', 'b', 'c']);
  });
  it('finds with and without umlauts, in German and English', () => {
    expect(filterExercises(LIST, { ...none, query: 'drucken' })).toHaveLength(1);
    expect(filterExercises(LIST, { ...none, query: 'KLIMMZÜGE' })).toHaveLength(1);
    expect(filterExercises(LIST, { ...none, query: 'bench press' })).toHaveLength(1);
  });
  it('filters by muscle (also secondary) and equipment', () => {
    expect(filterExercises(LIST, { ...none, muscle: 'triceps' }).map((e) => e.id)).toEqual(['a']);
    expect(filterExercises(LIST, { ...none, equipment: 'body only' }).map((e) => e.id)).toEqual(['b']);
  });
});

describe('imageUrl', () => {
  it('encodes the path and pins the revision', () => {
    const u = imageUrl('3_4_Sit-Up/0.jpg');
    expect(u).toContain('@583f22e9');
    expect(u.endsWith('/exercises/3_4_Sit-Up/0.jpg')).toBe(true);
    expect(imageUrl('A B/0.jpg')).toContain('A%20B/0.jpg');
  });
});
