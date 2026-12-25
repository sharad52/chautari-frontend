'use client';

import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { useState, type MouseEvent } from 'react';
import { getDictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import type { PageVideo } from '@/lib/site-settings';
import { youtubeEmbedUrl, youtubeWatchUrl } from '@/lib/youtube';
import { Icon } from './Icon';

export type VideoButtonProps = { video: PageVideo; className?: string };

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600';

/**
 * A Watch button that plays a YouTube video in a pop-up, so the visitor stays
 * on the page. It is a real link to the video: with JavaScript off, or with
 * Ctrl or Cmd held, it opens YouTube in a new tab. Nothing loads from YouTube
 * until the button is pressed, and closing the pop-up stops the video.
 */
export function VideoButton({ video, className }: VideoButtonProps) {
  const t = getDictionary('en').video;
  const [isOpen, setOpen] = useState(false);
  const watchUrl = youtubeWatchUrl(video.id);

  const open = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setOpen(true);
  };

  return (
    <>
      <a
        href={watchUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-haspopup="dialog"
        onClick={open}
        className={cn(
          'group inline-flex min-h-11 max-w-full items-center gap-3 rounded-full border border-stone-300 bg-stone-25 py-2 pr-5 pl-2 text-left shadow-soft transition-shadow hover:shadow-lift',
          focusRing,
          className,
        )}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-pipal-700 text-stone-50 transition-colors group-hover:bg-pipal-800">
          <Icon name="play" className="size-5" />
        </span>
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="font-semibold text-pipal-700">{t.watch}</span>
          <span className="truncate text-sm text-stone-700">{video.title}</span>
        </span>
      </a>

      <Dialog isOpen={isOpen} onOpenChange={setOpen} width="56rem" maxHeight="94dvh" padding={4}>
        <DialogHeader title={video.title} onOpenChange={setOpen} />
        {isOpen ? (
          <div className="mt-4 aspect-video w-full overflow-hidden rounded-card bg-stone-900">
            {/* YouTube refuses embeds sent without a referrer, whatever the page's policy. */}
            <iframe
              src={youtubeEmbedUrl(video.id)}
              title={video.title}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              className="size-full"
            />
          </div>
        ) : null}
        <a
          href={watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-pipal-700 underline underline-offset-4 ${focusRing}`}
        >
          {t.onYoutube}
          <Icon name="external" className="size-4" />
        </a>
      </Dialog>
    </>
  );
}
