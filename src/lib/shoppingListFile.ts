import { isRow, shoppingItem } from '@/db/sanitize';
import type { ShoppingItem } from '@/db/types';
import { namesMatch } from './match';

/**
 * Shopping list files: a prepared list – the week's shopping, say – whose
 * entries are *added* to the shopping list. A backup, in contrast, replaces
 * all data.
 *
 *   {
 *     "app": "vorrat-ernaehrung-einkaufsliste",
 *     "version": 1,
 *     "items": [{ "name": "Magerquark", "category": "dairy", "amount": 1500, "unit": "g" }]
 *   }
 *
 * The format is deliberately unlike a backup: another `app` value and no
 * `tables` key. Every version of importData requires both, so an older app
 * rejects the file as no backup instead of replacing everything with it.
 *
 * Nothing in here touches the database (that is importShoppingList in
 * backup.ts), so it can be tested on its own.
 */

export const SHOPPING_LIST_APP = 'vorrat-ernaehrung-einkaufsliste';
export const SHOPPING_LIST_VERSION = 1;

/**
 * What a file says about an entry. Whether it is ticked, where it came from
 * and when it was added is decided on import.
 */
export type ShoppingListEntry = Pick<ShoppingItem, 'name' | 'category' | 'amount' | 'unit'>;

export interface ShoppingListFile {
  entries: ShoppingListEntry[];
  /** Rows of the file that were unusable and left out. */
  skipped: number;
}

/**
 * Read a shopping list file. Returns null when the text is not one – it may
 * still be a backup, which importData judges. Throws when it is a shopping
 * list that cannot be used.
 */
export function parseShoppingList(text: string): ShoppingListFile | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRow(parsed) || parsed.app !== SHOPPING_LIST_APP) return null;
  if (typeof parsed.version === 'number' && parsed.version > SHOPPING_LIST_VERSION) {
    throw new Error(
      'Diese Einkaufsliste stammt aus einer neueren App-Version. Bitte zuerst die App aktualisieren.',
    );
  }
  const items = parsed.items;
  if (!Array.isArray(items)) {
    throw new Error('In der Einkaufsliste fehlen die Einträge („items“).');
  }

  const now = new Date().toISOString();
  const entries: ShoppingListEntry[] = [];
  let skipped = 0;
  for (const raw of items) {
    // The same rules as for the shopping list in a backup. shoppingItem has
    // checked every field it returns, hence the cast.
    const row = isRow(raw) ? shoppingItem(raw, now) : null;
    if (row) entries.push(entryOf(row as unknown as ShoppingItem));
    else skipped++;
  }
  return { entries, skipped };
}

/**
 * Only what describes the food is taken over: no id, no tick, no link to a
 * stock item – that would point into someone else's database.
 */
function entryOf(item: ShoppingItem): ShoppingListEntry {
  const entry: ShoppingListEntry = { name: item.name };
  if (item.category) entry.category = item.category;
  if (item.amount !== undefined) entry.amount = item.amount;
  if (item.unit) entry.unit = item.unit;
  return entry;
}

/**
 * Split the entries into those to add and those already open on the list.
 * Names are compared as everywhere in the app (namesMatch): "Eier" finds
 * "Ei", "Milch" finds "Vollmilch 3,5 %". A food the file names twice is
 * added once.
 */
export function withoutListed(
  entries: readonly ShoppingListEntry[],
  open: readonly { name: string }[],
): { fresh: ShoppingListEntry[]; listed: ShoppingListEntry[] } {
  const names = open.map((item) => item.name);
  const fresh: ShoppingListEntry[] = [];
  const listed: ShoppingListEntry[] = [];
  for (const entry of entries) {
    if (names.some((name) => namesMatch(name, entry.name))) {
      listed.push(entry);
    } else {
      fresh.push(entry);
      names.push(entry.name);
    }
  }
  return { fresh, listed };
}
