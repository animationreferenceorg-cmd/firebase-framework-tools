'use client';

import { useEffect, useRef, useState } from 'react';
import { Film, Play } from 'lucide-react';
import type { PortfolioItem } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { UniversalVideoPlayer } from './UniversalVideoPlayer';

export function PortfolioRecruiterReel({
  item,
  portfolioHref,
  onViewDetails,
}: {
  item?: PortfolioItem;
  portfolioHref: string;
  onViewDetails: (item: PortfolioItem) => void;
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const playerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (isPlaying) playerRef.current?.focus();
  }, [isPlaying]);

  if (!item) {
    return (
      <section aria-label="Recruiter reel" className="rounded-2xl border border-white/10 bg-zinc-900/80 p-6">
        <h2 className="text-xl font-bold">No video reel yet</h2>
        <p className="mt-2 text-sm text-zinc-300">Any public finished pieces are shown below.</p>
        <a href={portfolioHref} className="mt-3 inline-block text-sm font-semibold text-purple-300 underline underline-offset-4">
          Browse the full portfolio
        </a>
      </section>
    );
  }

  return (
    <section aria-labelledby="recruiter-reel-title" className="overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/80">
      <div className="overflow-hidden bg-black">
        {isPlaying ? (
          <div ref={playerRef} tabIndex={-1} role="group" aria-label={`Reel controls for ${item.title}`}>
            <UniversalVideoPlayer url={item.mediaUrl} poster={item.thumbnailUrl} autoPlay controls />
          </div>
        ) : (
          <button type="button" onClick={() => setIsPlaying(true)}
            className="relative isolate flex min-h-48 w-full aspect-video items-center justify-center overflow-hidden bg-gradient-to-br from-zinc-950 to-purple-950 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-purple-300"
            aria-label={`Play ${item.title}`}>
            {item.thumbnailUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.thumbnailUrl} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-70" />
            )}
            <span className="flex items-center gap-2 rounded-full border border-white/30 bg-black/75 px-5 py-3 text-sm font-bold">
              <Play className="h-4 w-4 fill-current" aria-hidden="true" /> Play Reel
            </span>
          </button>
        )}
      </div>
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-purple-300">
            <Film className="h-4 w-4" aria-hidden="true" /> Featured video
          </p>
          <h2 id="recruiter-reel-title" className="break-words text-2xl font-bold text-white">{item.title}</h2>
          {item.software.length > 0 && <p className="mt-1 text-sm text-zinc-300">{item.software.join(' · ')}</p>}
        </div>
        <Button variant="secondary" type="button" onClick={() => onViewDetails(item)}>View Shot Details</Button>
      </div>
    </section>
  );
}
