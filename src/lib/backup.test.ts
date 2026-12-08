import { describe, expect, it, vi } from 'vitest';

// No database in these tests: importData has to turn the file away before
// it gets that far.
vi.mock('@/db/database', () => ({ db: {}, ensureSeeded: vi.fn(), classifyWithHints: vi.fn() }));
vi.mock('@/db/transfer', () => ({ dumpUserData: vi.fn(), writeDump: vi.fn() }));

import { writeDump } from '@/db/transfer';
import { importData } from './backup';
import { SHOPPING_LIST_APP } from './shoppingListFile';

describe('importData', () => {
  it('refuses a shopping list file and replaces nothing', async () => {
    // What keeps an app that knows no shopping lists – an older version –
    // from replacing all data with one: another app value and no tables.
    const list = { app: SHOPPING_LIST_APP, version: 1, items: [{ name: 'Milch' }] };
    await expect(importData(JSON.stringify(list))).rejects.toThrow(
      'Die Datei ist keine Backup-Datei dieser App.',
    );
    // The app value alone is enough, even if a file brought tables along.
    await expect(importData(JSON.stringify({ ...list, tables: {} }))).rejects.toThrow(
      'Die Datei ist keine Backup-Datei dieser App.',
    );
    expect(writeDump).not.toHaveBeenCalled();
  });
});
