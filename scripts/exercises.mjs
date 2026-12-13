#!/usr/bin/env node
/**
 * Helper for the exercise catalogue (src/data/exercises.de.json).
 *
 *   node scripts/exercises.mjs search "bench press"
 *   node scripts/exercises.mjs add Pullups "Klimmzüge"
 *
 * `add` copies the entry from free-exercise-db (pinned revision, same as the
 * images) with the given German name. The steps are still English afterwards:
 * translate them in the JSON file before committing.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const REV = '583f22e9361376e76762d4bb95129254717a6cb5';
const SRC = `https://raw.githubusercontent.com/yuhonas/free-exercise-db/${REV}/dist/exercises.json`;
const FILE = new URL('../src/data/exercises.de.json', import.meta.url);
const EQUIPMENT = ['barbell', 'dumbbell', 'machine', 'cable', 'body only', 'kettlebells', 'bands', 'e-z curl bar'];

const [cmd, ...args] = process.argv.slice(2);
const all = await (await fetch(SRC)).json();

if (cmd === 'search') {
  const q = args.join(' ').toLowerCase();
  for (const e of all.filter((x) => x.name.toLowerCase().includes(q))) {
    console.log(`${e.id}  |  ${e.name}  |  ${e.equipment}  |  ${e.primaryMuscles.join(', ')}`);
  }
} else if (cmd === 'add') {
  const [id, name] = args;
  const e = all.find((x) => x.id === id);
  if (!e || !name) {
    console.error('Usage: add <id> "<deutscher Name>" (id from `search`)');
    process.exit(1);
  }
  const list = JSON.parse(readFileSync(FILE, 'utf8'));
  if (list.some((x) => x.id === id)) {
    console.error('Schon im Katalog.');
    process.exit(1);
  }
  list.push({
    id,
    name,
    nameEn: e.name,
    primary: e.primaryMuscles,
    secondary: e.secondaryMuscles,
    equipment: EQUIPMENT.includes(e.equipment) ? e.equipment : 'other',
    level: e.level,
    steps: e.instructions,
    images: e.images,
  });
  writeFileSync(FILE, JSON.stringify(list, null, 1) + '\n');
  console.log(`Hinzugefügt: ${name} – Schritte noch ins Deutsche übersetzen.`);
} else {
  console.error('Usage: search <text> | add <id> "<Name>"');
  process.exit(1);
}
