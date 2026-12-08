import { type ReactNode, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  Download,
  Upload,
  KeyRound,
  Palette,
  Check,
} from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import { SyncCard } from '@/components/SyncCard';
import { useUndo } from '@/components/UndoToast';
import { cloudEnabled, db } from '@/db/database';
import { Button, Card, Field, Input, SegmentedControl, cx } from '@/components/ui';
import { useSettings, updateSettings } from '@/hooks/useSettings';
import { exportData, importData, importShoppingList } from '@/lib/backup';
import {
  type ShoppingListEntry,
  type ShoppingListFile,
  parseShoppingList,
} from '@/lib/shoppingListFile';
import {
  type UpdateCheck,
  appVersionLabel,
  checkForUpdate,
  reloadNow,
  useUpdateReady,
} from '@/lib/appUpdate';
import type { ThemeMode } from '@/db/types';

const ACCENT_PRESETS = [
  '#247a4e', // herb green (default)
  '#2f6db5', // cobalt
  '#b4532f', // terracotta
  '#7b52ab', // plum
  '#0f7c80', // teal
  '#3d3d3a', // graphite
];

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Hell' },
  { value: 'dark', label: 'Dunkel' },
];

/**
 * A chosen file, already read and recognised, waiting to be confirmed: a
 * backup replaces everything, a shopping list only adds to the list.
 */
type PendingImport =
  | { kind: 'backup'; fileName: string; text: string }
  | { kind: 'shoppingList'; fileName: string; list: ShoppingListFile };

export function Settings(): ReactNode {
  const settings = useSettings();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const storedKey = settings.spoonacularApiKey ?? '';
  // null = untouched: the field follows the stored key, which arrives late
  // (the settings load asynchronously, or sync in from another device). An
  // initial value taken once would show an empty field although a key is
  // stored – and saving that would delete it.
  const [keyDraft, setKeyDraft] = useState<string | null>(null);
  const keyValue = keyDraft ?? storedKey;
  const keyChanged = keyValue.trim() !== storedKey;
  const removingKey = keyChanged && keyValue.trim() === '';
  const [keySaved, setKeySaved] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  // Every import goes through an explicit confirmation: a backup replaces
  // everything, and even a shopping list should not land unseen.
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [importing, setImporting] = useState(false);
  const showUndo = useUndo();

  const saveKey = async () => {
    await updateSettings({ spoonacularApiKey: keyValue.trim() || undefined });
    setKeyDraft(null);
    setKeySaved(true);
    window.setTimeout(() => setKeySaved(false), 1500);
  };

  /** Read the file right away: what it is decides what to ask. */
  const chooseFile = async (file: File) => {
    setImportMsg(null);
    setPendingImport(null);
    let text: string;
    try {
      text = await file.text();
    } catch {
      setImportMsg('Die Datei konnte nicht gelesen werden.');
      return;
    }
    try {
      const list = parseShoppingList(text);
      if (!list) {
        // Everything else goes the backup way, as before: importData checks
        // whether it really is a backup.
        setPendingImport({ kind: 'backup', fileName: file.name, text });
      } else if (list.entries.length === 0) {
        setImportMsg(
          list.skipped === 0
            ? 'Die Einkaufsliste in der Datei ist leer.'
            : `Die Einkaufsliste in der Datei enthält keinen brauchbaren Eintrag (${list.skipped} fehlerhaft).`,
        );
      } else {
        setPendingImport({ kind: 'shoppingList', fileName: file.name, list });
      }
    } catch (err) {
      setImportMsg(err instanceof Error ? err.message : 'Import fehlgeschlagen.');
    }
  };

  const runImport = async () => {
    if (pendingImport?.kind !== 'backup') return;
    setImporting(true);
    try {
      const { skipped } = await importData(pendingImport.text);
      setImportMsg(
        skipped === 0
          ? 'Daten erfolgreich importiert.'
          : `Daten importiert. ${skipped} ${
              skipped === 1 ? 'fehlerhafter Eintrag wurde' : 'fehlerhafte Einträge wurden'
            } übersprungen.`,
      );
    } catch (err) {
      setImportMsg(
        err instanceof Error ? err.message : 'Import fehlgeschlagen.',
      );
    } finally {
      setImporting(false);
      setPendingImport(null);
    }
  };

  const runShoppingImport = async () => {
    if (pendingImport?.kind !== 'shoppingList') return;
    const { list } = pendingImport;
    setImporting(true);
    try {
      const { added, alreadyListed } = await importShoppingList(list.entries);
      setImportMsg(shoppingImportMessage(added.length, alreadyListed, list.skipped));
      if (added.length > 0) {
        showUndo(`${countEntries(added.length)} hinzugefügt`, async () => {
          await db.shoppingList.bulkDelete(added);
          setImportMsg('Import rückgängig gemacht.');
        });
      }
    } catch (err) {
      console.error('Einkaufsliste importieren fehlgeschlagen:', err);
      setImportMsg('Die Einträge konnten nicht gespeichert werden. Bitte noch einmal versuchen.');
    } finally {
      setImporting(false);
      setPendingImport(null);
    }
  };

  return (
    <div className="pb-24">
      <PageHeader
        title="Einstellungen"
        action={
          <button
            onClick={() => navigate(-1)}
            aria-label="Zurück"
            className="flex h-10 items-center gap-1 rounded-full pl-1 pr-2 text-muted active:bg-surface-2"
          >
            <ChevronLeft size={22} /> Zurück
          </button>
        }
      />

      <div className="flex flex-col gap-5 px-5">
        {cloudEnabled && <SyncCard />}

        {/* Spoonacular */}
        <Card>
          <div className="mb-3 flex items-center gap-2">
            <KeyRound size={18} className="text-muted" />
            <h2 className="font-serif text-[21px] font-semibold tracking-[-0.01em] text-text">Online-Rezeptsuche</h2>
          </div>
          <Field
            label="Schlüssel (API-Key)"
            hint={`Kostenloser Schlüssel von spoonacular.com/food-api. Er gehört zu deinen Einstellungen${
              cloudEnabled ? ' (mit Anmeldung auch auf deinen anderen Geräten)' : ''
            } und steht nicht in Backup-Dateien.`}
          >
            <Input
              type="password"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={keyValue}
              onChange={(e) => setKeyDraft(e.target.value)}
              placeholder="z. B. a1b2c3…"
            />
          </Field>
          <p className="mt-2 text-[13px] text-muted">
            {storedKey ? 'Ein Schlüssel ist gespeichert.' : 'Noch kein Schlüssel gespeichert.'}
          </p>
          <Button
            onClick={saveKey}
            variant={removingKey ? 'danger' : 'secondary'}
            className="mt-3 w-full"
            disabled={!keyChanged && !keySaved}
          >
            {keySaved ? (
              <>
                <Check size={16} /> Gespeichert
              </>
            ) : removingKey ? (
              'Schlüssel entfernen'
            ) : (
              'Schlüssel speichern'
            )}
          </Button>
        </Card>

        {/* Appearance */}
        <Card>
          <div className="mb-3 flex items-center gap-2">
            <Palette size={18} className="text-muted" />
            <h2 className="font-serif text-[21px] font-semibold tracking-[-0.01em] text-text">Darstellung</h2>
          </div>

          <Field label="Modus">
            <SegmentedControl
              value={settings.theme}
              onChange={(theme) => updateSettings({ theme })}
              options={THEME_OPTIONS}
            />
          </Field>

          <p className="mb-2 mt-4 text-[13px] font-medium text-muted">
            Akzentfarbe
          </p>
          <div className="flex flex-wrap gap-3">
            {ACCENT_PRESETS.map((color) => (
              <button
                key={color}
                onClick={() => updateSettings({ accentColor: color })}
                aria-label={`Akzentfarbe ${color}`}
                className={cx(
                  'h-9 w-9 rounded-full transition-transform active:scale-95',
                  settings.accentColor === color
                    ? 'ring-2 ring-text ring-offset-2 ring-offset-surface'
                    : '',
                )}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
        </Card>

        {/* Backup */}
        <Card>
          <h2 className="mb-1 font-serif text-[21px] font-semibold tracking-[-0.01em] text-text">Backup</h2>
          <p className="mb-3 text-[13px] text-muted">
            Ohne Anmeldung liegen alle Daten nur in diesem Browser. Exportiere
            regelmäßig – das schützt vor Datenverlust, falls Safari-Daten
            gelöscht werden. Import nimmt auch vorbereitete Einkaufslisten an;
            die ergänzen nur die Einkaufsliste.
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" block onClick={() => exportData()}>
              <Download size={16} /> Export
            </Button>
            <Button
              variant="secondary"
              block
              onClick={() => fileRef.current?.click()}
              disabled={importing}
            >
              <Upload size={16} /> Import
            </Button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void chooseFile(file);
              e.target.value = '';
            }}
          />

          {pendingImport?.kind === 'shoppingList' && (
            <ShoppingListConfirm
              fileName={pendingImport.fileName}
              entries={pendingImport.list.entries}
              importing={importing}
              onCancel={() => setPendingImport(null)}
              onConfirm={runShoppingImport}
            />
          )}

          {pendingImport?.kind === 'backup' && (
            <div className="mt-3 rounded-xl border border-danger/30 bg-danger/5 p-3">
              <p className="text-[14px] font-medium text-text">
                Import überschreibt alle Daten
              </p>
              <p className="mt-1 text-[13px] text-muted">
                „{pendingImport.fileName}“ ersetzt Vorrat, Tagebuch, Rezepte,
                Einkaufsliste und Profil vollständig – bei aktiver
                Synchronisierung auf allen Geräten. Das lässt sich nicht
                rückgängig machen, am besten vorher exportieren.
              </p>
              <div className="mt-3 flex gap-2">
                <Button
                  variant="secondary"
                  block
                  onClick={() => exportData()}
                  disabled={importing}
                >
                  <Download size={16} /> Erst sichern
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setPendingImport(null)}
                  disabled={importing}
                >
                  Abbrechen
                </Button>
              </div>
              <Button
                block
                className="mt-2 bg-danger"
                onClick={runImport}
                disabled={importing}
              >
                {importing ? 'Importiere…' : 'Jetzt ersetzen'}
              </Button>
            </div>
          )}

          {importMsg && (
            <p role="status" className="mt-3 text-[13px] text-muted">
              {importMsg}
            </p>
          )}
        </Card>

        <AppInfo />
      </div>
    </div>
  );
}

/** Asked instead of the backup warning: a shopping list only adds entries. */
function ShoppingListConfirm({
  fileName,
  entries,
  importing,
  onCancel,
  onConfirm,
}: {
  fileName: string;
  entries: ShoppingListEntry[];
  importing: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}): ReactNode {
  return (
    <div className="mt-3 rounded-xl border border-accent/30 bg-accent/5 p-3">
      <p className="text-[14px] font-medium text-text">
        {countEntries(entries.length)} zur Einkaufsliste hinzufügen?
      </p>
      <p className="mt-1 text-[13px] text-muted">
        „{fileName}“ enthält {nameList(entries.map((e) => e.name))}. Was schon
        offen auf der Liste steht, wird übersprungen. Vorrat, Tagebuch, Rezepte
        und Profil bleiben, wie sie sind.
      </p>
      <div className="mt-3 flex gap-2">
        <Button variant="secondary" onClick={onCancel} disabled={importing}>
          Abbrechen
        </Button>
        <Button block onClick={onConfirm} disabled={importing}>
          {importing ? 'Füge hinzu…' : 'Hinzufügen'}
        </Button>
      </div>
    </div>
  );
}

/** "1 Eintrag", "3 Einträge". */
function countEntries(n: number): string {
  return n === 1 ? '1 Eintrag' : `${n} Einträge`;
}

/** "Milch, Eier und Butter" – a few names, then "und 4 weitere". */
function nameList(names: readonly string[], max = 3): string {
  if (names.length > max + 1) {
    return `${names.slice(0, max).join(', ')} und ${names.length - max} weitere`;
  }
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} und ${names.slice(-1).join('')}`;
}

/** What a shopping list import did, for the line under the buttons. */
function shoppingImportMessage(
  added: number,
  alreadyListed: ShoppingListEntry[],
  invalid: number,
): string {
  const parts = [
    added === 0
      ? 'Keine Einträge hinzugefügt.'
      : `${countEntries(added)} zur Einkaufsliste hinzugefügt.`,
  ];
  const listed = alreadyListed.length;
  if (listed > 0) {
    parts.push(
      `${listed} ${listed === 1 ? 'stand' : 'standen'} schon auf der Liste und ${
        listed === 1 ? 'wurde' : 'wurden'
      } übersprungen: ${nameList(alreadyListed.map((e) => e.name))}.`,
    );
  }
  if (invalid > 0) {
    parts.push(
      `${invalid} ${
        invalid === 1 ? 'fehlerhafter Eintrag wurde' : 'fehlerhafte Einträge wurden'
      } übersprungen.`,
    );
  }
  return parts.join(' ');
}

/** Which build runs here, and a manual way to fetch a newer one. */
function AppInfo(): ReactNode {
  const ready = useUpdateReady();
  const [state, setState] = useState<'idle' | 'checking' | UpdateCheck>('idle');

  const check = async () => {
    setState('checking');
    setState(await checkForUpdate());
  };

  const message =
    ready || state === 'ready'
      ? 'Eine neue Version ist geladen.'
      : state === 'current'
        ? 'Du hast die aktuelle Version.'
        : state === 'unavailable'
          ? 'Gerade nicht möglich – besteht eine Internetverbindung?'
          : null;

  return (
    <section className="px-1 pb-2">
      <p className="tnum text-[13px] text-faint">{appVersionLabel()}</p>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
        {ready || state === 'ready' ? (
          <button
            type="button"
            onClick={reloadNow}
            className="min-h-[40px] text-[14px] font-semibold text-accent active:opacity-60"
          >
            Jetzt neu laden
          </button>
        ) : (
          <button
            type="button"
            onClick={check}
            disabled={state === 'checking'}
            className="min-h-[40px] text-[14px] font-medium text-accent active:opacity-60 disabled:opacity-50"
          >
            {state === 'checking' ? 'Suche …' : 'Nach Update suchen'}
          </button>
        )}
        {message && (
          <p role="status" className="text-[13px] text-muted">
            {message}
          </p>
        )}
      </div>
    </section>
  );
}
