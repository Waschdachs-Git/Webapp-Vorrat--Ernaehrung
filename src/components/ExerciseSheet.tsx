import { type ReactNode } from 'react';
import { BottomSheet } from './BottomSheet';
import { Badge } from './ui';
import { ExerciseAnimation } from './ExerciseAnimation';
import { ExerciseFigure } from './ExerciseFigure';
import { SCENES } from './exerciseScenes';
import {
  EQUIPMENT_LABELS,
  LEVEL_LABELS,
  MUSCLE_LABELS,
  type Exercise,
} from '@/lib/exercises';

/** One exercise: animation, muscles and the steps. */
export function ExerciseSheet({
  exercise,
  onClose,
}: {
  exercise: Exercise | null;
  onClose: () => void;
}): ReactNode {
  return (
    <BottomSheet open={!!exercise} onClose={onClose} title={exercise?.name ?? ''}>
      {exercise && (
        <div className="flex flex-col gap-5">
          {exercise.scene && SCENES[exercise.scene] ? (
            <ExerciseFigure scene={SCENES[exercise.scene]!} title={exercise.name} />
          ) : (
            <ExerciseAnimation images={exercise.images} title={exercise.name} />
          )}

          <div className="flex flex-wrap gap-1.5">
            {exercise.machine && <Badge tone="accent">{exercise.machine}</Badge>}
            <Badge tone="neutral">{EQUIPMENT_LABELS[exercise.equipment]}</Badge>
            <Badge tone="neutral">{LEVEL_LABELS[exercise.level]}</Badge>
          </div>

          <div>
            <p className="mb-1.5 text-[13px] font-semibold text-muted">Trainierte Muskeln</p>
            <div className="flex flex-wrap gap-1.5">
              {exercise.primary.map((m) => (
                <Badge key={m} tone="accent">
                  {MUSCLE_LABELS[m]}
                </Badge>
              ))}
              {exercise.secondary
                .filter((m) => !exercise.primary.includes(m))
                .map((m) => (
                  <Badge key={m} tone="neutral">
                    {MUSCLE_LABELS[m]}
                  </Badge>
                ))}
            </div>
            <p className="mt-1.5 text-[12px] text-faint">
              Grün = Hauptmuskel, grau = Helfer.
            </p>
          </div>

          {exercise.steps.length > 0 && (
            <div>
              <p className="mb-2 text-[13px] font-semibold text-muted">Ausführung</p>
              <ol className="flex flex-col gap-3">
                {exercise.steps.map((step, i) => (
                  <li key={i} className="flex gap-3 text-[15px] leading-relaxed text-text">
                    <span className="tnum w-5 shrink-0 font-serif text-[17px] font-semibold leading-[1.55] text-accent">
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
