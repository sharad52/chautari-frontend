import type { Difficulty } from '@/content/home';
import { cn } from '@/lib/cn';

const levels: Difficulty[] = ['easy', 'moderate', 'challenging', 'strenuous'];

export type DifficultyMeterProps = {
  level: Difficulty;
  /** The visible word, for example "Moderate". The bars only repeat it. */
  label: string;
  className?: string;
};

/** Four small bars plus the difficulty in words, so meaning never rests on the bars alone. */
export function DifficultyMeter({ level, label, className }: DifficultyMeterProps) {
  const filled = levels.indexOf(level) + 1;
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <span className="inline-flex items-end gap-0.5" aria-hidden="true">
        {levels.map((l, i) => (
          <span
            key={l}
            className={cn(
              'w-1.5 rounded-sm',
              ['h-2', 'h-2.5', 'h-3', 'h-3.5'][i],
              i < filled ? 'bg-pipal-600' : 'bg-stone-200',
            )}
          />
        ))}
      </span>
      {label}
    </span>
  );
}
