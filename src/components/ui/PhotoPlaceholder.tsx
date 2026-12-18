import { cn } from '@/lib/cn';
import { ChautariMotif } from './ChautariMotif';

export type PhotoPlaceholderProps = {
  /** Place name shown on the placeholder. */
  label: string;
  /** card = 4:3, header = 16:9. A fixed ratio means nothing shifts when photos arrive. */
  ratio?: 'card' | 'header';
  className?: string;
};

/** Stands in for a photo until real, self-hosted images exist. Decorative: the label repeats nearby text. */
export function PhotoPlaceholder({ label, ratio = 'card', className }: PhotoPlaceholderProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex flex-col items-center justify-center gap-3 overflow-hidden rounded-card border border-stone-200 bg-stone-100 p-4 text-stone-500',
        ratio === 'card' ? 'aspect-4/3' : 'aspect-video',
        className,
      )}
    >
      <ChautariMotif className={ratio === 'card' ? 'size-16' : 'size-24'} />
      <span className="text-center font-display text-lg text-stone-700">{label}</span>
    </div>
  );
}
