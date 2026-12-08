import { describe, expect, it } from 'vitest';
import { sanitizeDump } from '@/db/sanitize';
import {
  SHOPPING_LIST_APP,
  SHOPPING_LIST_VERSION,
  parseShoppingList,
  withoutListed,
} from './shoppingListFile';

/** A shopping list file as the import reads it. */
function listFile(items: unknown, extra: Record<string, unknown> = {}): string {
  return JSON.stringify({ app: SHOPPING_LIST_APP, version: SHOPPING_LIST_VERSION, items, ...extra });
}

describe('parseShoppingList', () => {
  it('reads a well-formed list as it is', () => {
    const items = [
      { name: 'Magerquark', category: 'dairy', amount: 1500, unit: 'g' },
      { name: 'Bananen', category: 'fruit', amount: 6, unit: 'pcs' },
      { name: 'Haferflocken' },
    ];
    expect(parseShoppingList(listFile(items))).toEqual({ entries: items, skipped: 0 });
  });

  it('leaves every other file to the backup import', () => {
    const backup = { app: 'vorrat-ernaehrung', version: 2, tables: { shoppingList: [] } };
    expect(parseShoppingList(JSON.stringify(backup))).toBeNull();
    expect(parseShoppingList('keine JSON-Datei')).toBeNull();
    expect(parseShoppingList('')).toBeNull();
    expect(parseShoppingList('null')).toBeNull();
    expect(parseShoppingList('[{"name": "Milch"}]')).toBeNull();
    expect(parseShoppingList(JSON.stringify({ items: [{ name: 'Milch' }] }))).toBeNull();
  });

  it('takes over only what describes the food', () => {
    const { entries } = parseShoppingList(
      listFile([
        {
          id: 'shp-1',
          name: 'Milch',
          category: 'dairy',
          amount: 1000,
          unit: 'ml',
          checked: true,
          source: 'auto-restock',
          linkedInventoryId: 'inv-9',
          addedAt: '2026-11-04T17:00:27.156Z',
          owner: 'a@b.de',
          realmId: 'a@b.de',
          $ts: 1,
          hacked: true,
        },
      ]),
    )!;
    expect(entries).toEqual([{ name: 'Milch', category: 'dairy', amount: 1000, unit: 'ml' }]);
  });

  it('skips rows that miss a name and counts them', () => {
    const list = parseShoppingList(
      listFile([{ amount: 3 }, { name: '   ' }, 'Milch', null, [], { name: 'Reis' }]),
    );
    expect(list).toEqual({ entries: [{ name: 'Reis' }], skipped: 5 });
  });

  it('drops what does not fit instead of the whole row', () => {
    const { entries, skipped } = parseShoppingList(
      listFile([
        { name: ' Milch ', amount: '1,5', unit: 'l' }, // no such unit
        { name: 'Eier', amount: 0, unit: 'pcs' }, // no amount
        { name: 'Salz', unit: 'g' }, // a unit without an amount
        { name: 'Brot', category: 'bakery' }, // no such category
      ]),
    )!;
    expect(skipped).toBe(0);
    expect(entries).toEqual([
      { name: 'Milch', amount: 1.5 },
      { name: 'Eier' },
      { name: 'Salz' },
      { name: 'Brot' },
    ]);
  });

  it('follows the rules of the shopping list in a backup', () => {
    const rows = [
      { name: 'Magerquark', category: 'dairy', amount: 1500, unit: 'g' },
      { name: 'Tomaten', amount: '6', unit: 'pcs' },
      { name: 'Hafermilch', amount: -1, unit: 'ml' },
      { name: '' },
      { category: 'fruit' },
      42,
    ];
    const list = parseShoppingList(listFile(rows))!;
    const { dump, skipped } = sanitizeDump({ shoppingList: rows });
    expect(list.skipped).toBe(skipped);
    expect(list.entries).toEqual(
      (dump.shoppingList ?? []).map((row) => {
        const { name, category, amount, unit } = row as Record<string, unknown>;
        return JSON.parse(JSON.stringify({ name, category, amount, unit }));
      }),
    );
  });

  it('reads an empty list', () => {
    expect(parseShoppingList(listFile([]))).toEqual({ entries: [], skipped: 0 });
  });

  it('refuses a list from a newer app version', () => {
    expect(() => parseShoppingList(listFile([], { version: SHOPPING_LIST_VERSION + 1 }))).toThrow(
      /neueren App-Version/,
    );
    // Without a version number it is read like version 1, as backups are.
    expect(parseShoppingList(listFile([{ name: 'Milch' }], { version: undefined }))).not.toBeNull();
  });

  it('refuses a list without its entries', () => {
    expect(() => parseShoppingList(JSON.stringify({ app: SHOPPING_LIST_APP, version: 1 }))).toThrow(
      /items/,
    );
    expect(() => parseShoppingList(listFile({ name: 'Milch' }))).toThrow(/items/);
  });
});

describe('withoutListed', () => {
  it('leaves out what is already open on the list', () => {
    const { fresh, listed } = withoutListed(
      [{ name: 'Eier' }, { name: 'Magerquark', amount: 500, unit: 'g' }, { name: 'Milch' }],
      [{ name: 'Ei' }, { name: 'Vollmilch 3,5 %' }],
    );
    expect(fresh).toEqual([{ name: 'Magerquark', amount: 500, unit: 'g' }]);
    expect(listed).toEqual([{ name: 'Eier' }, { name: 'Milch' }]);
  });

  it('adds a food the file names twice only once', () => {
    const { fresh, listed } = withoutListed(
      [{ name: 'Bananen' }, { name: 'Banane', amount: 3, unit: 'pcs' }],
      [],
    );
    expect(fresh).toEqual([{ name: 'Bananen' }]);
    expect(listed).toEqual([{ name: 'Banane', amount: 3, unit: 'pcs' }]);
  });

  it('keeps foods that only look alike', () => {
    const entries = [{ name: 'Kokosmilch' }, { name: 'Milchreis' }, { name: 'Erdnussbutter' }];
    const { fresh, listed } = withoutListed(entries, [{ name: 'Milch' }, { name: 'Butter' }]);
    expect(fresh).toEqual(entries);
    expect(listed).toEqual([]);
  });
});
