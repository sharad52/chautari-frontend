import { Icon, type IconName } from '@/components/ui/Icon';

export type RowControlProps = {
  icon: IconName;
  label: string;
  kind: 'up' | 'down' | 'remove';
  isDisabled?: boolean;
  onClick: () => void;
};

/**
 * Move up, Move down or Remove for one row of an ordered list (gallery
 * photos, route days, FAQ order). `data-control` lets the list put focus back
 * on the same control after the row moves.
 */
export function RowControl({ icon, label, kind, isDisabled = false, onClick }: RowControlProps) {
  return (
    <button
      type="button"
      data-control={kind}
      aria-label={label}
      disabled={isDisabled}
      onClick={onClick}
      className="inline-flex size-11 items-center justify-center rounded-control text-stone-900 hover:bg-stone-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 disabled:cursor-not-allowed disabled:text-stone-300 disabled:hover:bg-transparent"
    >
      <Icon name={icon} className="size-5" />
    </button>
  );
}

/** After a move, focus the same kind of control on the moved row, or any enabled one. */
export function focusRowControl(
  list: HTMLElement | null,
  rowKey: number | string,
  control: 'up' | 'down',
) {
  requestAnimationFrame(() => {
    const row = list?.querySelector<HTMLElement>(`[data-key="${rowKey}"]`);
    const wanted = row?.querySelector<HTMLButtonElement>(
      `[data-control="${control}"]:not(:disabled)`,
    );
    (wanted ?? row?.querySelector<HTMLButtonElement>('[data-control]:not(:disabled)'))?.focus();
  });
}
