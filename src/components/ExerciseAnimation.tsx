import { type ReactNode, useEffect, useState } from 'react';
import { Dumbbell, Pause, Play } from 'lucide-react';
import { imageUrl } from '@/lib/exercises';

const FRAME_MS = 1000;

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/**
 * Start and end position of an exercise, blended back and forth. People who
 * asked their device for less motion get a still picture they can start.
 */
export function ExerciseAnimation({
  images,
  title,
}: {
  images: string[];
  title: string;
}): ReactNode {
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [failed, setFailed] = useState(false);
  const moving = images.length > 1;

  useEffect(() => {
    if (!moving || !playing) return;
    const t = window.setInterval(() => setFrame((f) => (f === 0 ? 1 : 0)), FRAME_MS);
    return () => window.clearInterval(t);
  }, [moving, playing]);

  if (images.length === 0 || failed) {
    return (
      <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-2xl bg-surface-2 text-faint">
        <Dumbbell size={28} />
        <p className="text-[13px]">{failed ? 'Bild nicht verfügbar (offline?)' : 'Kein Bild vorhanden'}</p>
      </div>
    );
  }

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-white">
      {images.slice(0, 2).map((path, i) => (
        <img
          key={path}
          src={imageUrl(path)}
          alt={i === 0 ? `${title}: Startposition` : `${title}: Endposition`}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-contain transition-opacity duration-500"
          style={{ opacity: i === frame ? 1 : 0 }}
        />
      ))}
      {moving && (
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? 'Animation anhalten' : 'Animation abspielen'}
          className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white active:opacity-70"
        >
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
      )}
    </div>
  );
}
