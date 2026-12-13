import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { ChevronRight, Dumbbell, Search } from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import { ExerciseSheet } from '@/components/ExerciseSheet';
import { EmptyState, Input, Select, cx } from '@/components/ui';
import {
  EQUIPMENT_LABELS,
  MUSCLE_LABELS,
  MUSCLE_ORDER,
  SPLIT_LABELS,
  filterExercises,
  loadCatalog,
  type EquipmentId,
  type Exercise,
  type MuscleId,
  type SplitId,
} from '@/lib/exercises';

/** Training tab. For now: the exercise library. */
export function Training(): ReactNode {
  const [catalog, setCatalog] = useState<Exercise[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<MuscleId | null>(null);
  const [equipment, setEquipment] = useState<EquipmentId | null>(null);
  const [split, setSplit] = useState<SplitId | null>(null);
  const [open, setOpen] = useState<Exercise | null>(null);

  useEffect(() => {
    loadCatalog().then(setCatalog, () => setLoadError(true));
  }, []);

  const shown = useMemo(
    () => (catalog ? filterExercises(catalog, { query, muscle, equipment, split }) : []),
    [catalog, query, muscle, equipment, split],
  );
  const equipmentInUse = useMemo(
    () => [...new Set((catalog ?? []).map((e) => e.equipment))],
    [catalog],
  );
  const splitsInUse = useMemo(
    () =>
      (Object.keys(SPLIT_LABELS) as SplitId[]).filter((sp) => (catalog ?? []).some((e) => e.split === sp)),
    [catalog],
  );
  const filtered = query.trim() !== '' || muscle !== null || equipment !== null || split !== null;

  return (
    <div className="pb-24">
      <PageHeader title="Training" subtitle="Übungen" />

      {loadError ? (
        <EmptyState title="Übungen konnten nicht geladen werden" hint="Bitte die App neu laden." />
      ) : catalog === null ? null : catalog.length === 0 ? (
        <EmptyState
          icon={<Dumbbell size={30} />}
          title="Noch keine Übungen"
          hint="Die Übungsbibliothek wird mit deinen Übungen gefüllt."
        />
      ) : (
        <div className="px-5">
          <div className="relative">
            <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Übung suchen"
              aria-label="Übung suchen"
              className="pl-10"
            />
          </div>

          {splitsInUse.length > 1 && (
            <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="Trainingstag">
              {splitsInUse.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  aria-pressed={split === sp}
                  onClick={() => setSplit(split === sp ? null : sp)}
                  className={cx(
                    'min-h-[36px] shrink-0 rounded-full px-3.5 text-[14px] font-medium transition-colors',
                    split === sp ? 'bg-text text-bg' : 'bg-surface-2 text-muted active:opacity-70',
                  )}
                >
                  {SPLIT_LABELS[sp]}
                </button>
              ))}
            </div>
          )}

          <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="Muskelgruppe">
            {MUSCLE_ORDER.filter((m) =>
              catalog.some((e) => e.primary.includes(m) || e.secondary.includes(m)),
            ).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={muscle === m}
                onClick={() => setMuscle(muscle === m ? null : m)}
                className={cx(
                  'min-h-[36px] shrink-0 rounded-full px-3.5 text-[14px] font-medium transition-colors',
                  muscle === m ? 'bg-accent text-white dark:text-bg' : 'bg-surface-2 text-muted active:opacity-70',
                )}
              >
                {MUSCLE_LABELS[m]}
              </button>
            ))}
          </div>

          {equipmentInUse.length > 1 && (
            <Select
              value={equipment ?? ''}
              onChange={(e) => setEquipment((e.target.value || null) as EquipmentId | null)}
              aria-label="Equipment"
              className="mt-3"
            >
              <option value="">Alles Equipment</option>
              {equipmentInUse.map((q) => (
                <option key={q} value={q}>
                  {EQUIPMENT_LABELS[q]}
                </option>
              ))}
            </Select>
          )}

          {shown.length === 0 ? (
            <EmptyState title="Nichts gefunden" hint={filtered ? 'Such- oder Filterbegriff ändern.' : undefined} />
          ) : (
            <ul className="mt-2">
              {shown.map((e) => (
                <li key={e.id} className="border-b border-border last:border-b-0">
                  <button
                    type="button"
                    onClick={() => setOpen(e)}
                    className="flex min-h-[56px] w-full items-center gap-3 py-2 text-left active:bg-surface-2"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px] text-text">{e.name}</span>
                      <span className="block truncate text-[12.5px] text-faint">
                        {e.primary.map((m) => MUSCLE_LABELS[m]).join(', ')} · {e.machine ?? EQUIPMENT_LABELS[e.equipment]}
                      </span>
                    </span>
                    <ChevronRight size={18} className="shrink-0 text-faint" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <ExerciseSheet exercise={open} onClose={() => setOpen(null)} />
    </div>
  );
}
