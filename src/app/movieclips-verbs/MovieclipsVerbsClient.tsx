'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Film, Lock, Clapperboard, LayoutGrid } from 'lucide-react';
import { VideoGrid } from '@/components/VideoGrid';
import { SectionHeading } from '@/components/motion/SectionHeading';
import type { Video } from '@/lib/types';

interface MovieclipRef {
  video_id: string;
  title: string;
  url: string;
  duration: string;
  duration_seconds: number;
  views: number;
  thumbnail: string;
  category: string;
  subCategory: string;
  verbs: string[];
  tags: string[];
  studyNotes: string;
  bunnyGuid?: string;
  videoUrl?: string;
  hlsUrl?: string;
  bunnyThumbnailUrl?: string;
  clipStart?: string;
  clipEnd?: string;
  clipStartSeconds?: number;
  clipDuration?: number;
  width?: number;
  height?: number;
  cleaned?: boolean;
}

const CATEGORY_ORDER = [
  'Locomotion',
  'Combat',
  'Body Mechanics',
  'Acting',
  'Lip Sync',
  'Creature',
  'FX / VFX',
];

function cleanDisplayTitle(raw: string): string {
  return raw
    .replace(/\s*\|\s*Movieclips\s*$/i, '')
    .replace(/\s*Movie CLIP\s*/i, ' — ')
    .replace(/\s*\(\d+\/\d+\)\s*/g, ' ')
    .replace(/\s+HD\s*$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function toHomeVideo(clip: MovieclipRef): Video {
  const thumb = clip.bunnyThumbnailUrl || clip.thumbnail;
  return {
    id: `mc_preview_${clip.video_id}`,
    type: 'video',
    title: cleanDisplayTitle(clip.title),
    description: clip.studyNotes
      ? `${clip.studyNotes} (${clip.category} · ${clip.subCategory}${clip.clipStart && clip.clipEnd ? ` · Cut ${clip.clipStart}–${clip.clipEnd}` : ''})`
      : `${clip.category} · ${clip.subCategory}`,
    thumbnailUrl: thumb,
    posterUrl: thumb,
    videoUrl: clip.videoUrl || '',
    previewUrl: clip.videoUrl || '',
    tags: Array.from(new Set([...(clip.verbs || []), clip.category.toLowerCase(), clip.subCategory.toLowerCase()])),
    status: 'published',
    fps: 24,
    duration: clip.clipDuration || 8,
    width: clip.width || 1280,
    height: clip.height || 720,
    mediaType: 'video',
  };
}

export function MovieclipsVerbsClient() {
  const [clips, setClips] = useState<MovieclipRef[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [activeVerb, setActiveVerb] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [columns, setColumns] = useState<number>(4);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    fetch('/data/movieclips-verbs.json?v=b5_162', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data)) {
          setClips(data.filter((c) => Boolean(c.videoUrl)));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of clips) {
      map.set(c.category, (map.get(c.category) || 0) + 1);
    }
    return CATEGORY_ORDER.filter((cat) => map.has(cat)).map((cat) => ({
      category: cat,
      count: map.get(cat) || 0,
    }));
  }, [clips]);

  const topVerbs = useMemo(() => {
    const map = new Map<string, number>();
    const pool = activeCategory === 'all' ? clips : clips.filter((c) => c.category === activeCategory);
    for (const c of pool) {
      for (const v of c.verbs || []) {
        map.set(v, (map.get(v) || 0) + 1);
      }
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 24)
      .map(([verb, count]) => ({ verb, count }));
  }, [clips, activeCategory]);

  const filteredClips = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clips.filter((c) => {
      if (activeCategory !== 'all' && c.category !== activeCategory) return false;
      if (activeVerb !== 'all' && !(c.verbs || []).includes(activeVerb)) return false;
      if (q) {
        const hay = `${c.title} ${c.category} ${c.subCategory} ${c.studyNotes} ${(c.verbs || []).join(' ')} ${(c.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [clips, activeCategory, activeVerb, query]);

  const homeVideos = useMemo(() => filteredClips.map(toHomeVideo), [filteredClips]);

  return (
    <div className="min-h-screen w-full max-w-[1800px] mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 text-foreground">
      {/* Home-matched Header */}
      <header className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#12101d] via-[#0c0d14] to-[#08090e] p-5 sm:p-7 shadow-2xl">
        <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-violet-600/15 blur-3xl" />

        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/35 bg-violet-500/15 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-violet-200">
                <Clapperboard className="h-3.5 w-3.5" />
                Action &amp; Verb Cuts · 8s Key Moments
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                <Lock className="h-3 w-3 text-violet-300" />
                Unlisted Preview (noindex)
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white">
              Action &amp; Verb Reference Preview
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Cropped, watermark-cleaned <strong>8-second peak-action loops</strong> rendered with the exact{' '}
              <strong>AnimationReference.org</strong> home card grid and fullscreen study player (hover scrub, frame
              stepping, onion skin, flip, loop range, and compare).
            </p>
          </div>

          {/* Search Input */}
          <div className="w-full sm:w-80 lg:w-96">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                ref={searchInputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search verbs, movies, mechanics… (/)"
                className="h-11 w-full rounded-full border border-white/10 bg-white/[0.04] pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-violet-400/60 focus:bg-white/[0.06] transition"
              />
            </div>
          </div>
        </div>

        {/* Home-style Filter Bar */}
        <div className="relative mt-5 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setActiveCategory('all');
                setActiveVerb('all');
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                activeCategory === 'all'
                  ? 'bg-violet-500 text-white shadow-sm shadow-violet-500/30'
                  : 'border border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.09] hover:text-white'
              }`}
            >
              All ({clips.length})
            </button>
            {categoryCounts.map((c) => (
              <button
                key={c.category}
                type="button"
                onClick={() => {
                  setActiveCategory(c.category);
                  setActiveVerb('all');
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  activeCategory === c.category
                    ? 'bg-violet-500 text-white shadow-sm shadow-violet-500/30'
                    : 'border border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.09] hover:text-white'
                }`}
              >
                {c.category} <span className="opacity-70">({c.count})</span>
              </button>
            ))}
          </div>

          {/* Column Density Switcher (matches Home FilterBar) */}
          <div className="hidden md:flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] p-1">
            <LayoutGrid className="h-3.5 w-3.5 text-zinc-400 ml-2 mr-1" />
            {[3, 4, 6].map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => setColumns(col)}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition cursor-pointer ${
                  columns === col ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {col}
              </button>
            ))}
          </div>
        </div>

        {/* Action Verb Pills */}
        {topVerbs.length > 0 && (
          <div className="relative mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mr-1">Verbs:</span>
            <button
              type="button"
              onClick={() => setActiveVerb('all')}
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition cursor-pointer ${
                activeVerb === 'all'
                  ? 'bg-white text-black'
                  : 'border border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/10'
              }`}
            >
              All
            </button>
            {topVerbs.map((v) => (
              <button
                key={v.verb}
                type="button"
                onClick={() => setActiveVerb(activeVerb === v.verb ? 'all' : v.verb)}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition cursor-pointer ${
                  activeVerb === v.verb
                    ? 'bg-violet-400 text-black font-semibold'
                    : 'border border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/10'
                }`}
              >
                #{v.verb} <span className="opacity-60">({v.count})</span>
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Home-style Library Section */}
      <section className="space-y-5">
        <SectionHeading
          eyebrow={query ? 'Search' : activeCategory === 'all' ? 'Unlisted preview' : activeCategory}
          title={query ? <>Results for “{query}”</> : 'Curated action & verb clips'}
          aside={
            <span className="timecode rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-violet-200">
              <Film className="mr-1.5 inline h-3 w-3 -translate-y-px" />
              {homeVideos.length.toLocaleString()}
            </span>
          }
        />

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 py-4">
            {Array.from({ length: 12 }).map((_, idx) => (
              <div
                key={idx}
                className="skeleton-shimmer aspect-video rounded-[15px] ring-1 ring-white/[0.04]"
                style={{ animationDelay: `${(idx % 4) * 120}ms` }}
              />
            ))}
          </div>
        ) : homeVideos.length === 0 ? (
          <div className="py-16 text-center rounded-2xl border border-white/10 bg-white/[0.02] space-y-3">
            <p className="text-sm font-medium text-muted-foreground">No clips match your current filters.</p>
            <button
              type="button"
              onClick={() => {
                setActiveCategory('all');
                setActiveVerb('all');
                setQuery('');
              }}
              className="rounded-full bg-violet-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-violet-400 transition cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <VideoGrid title="" videos={homeVideos} columns={columns} layout="grid" />
        )}
      </section>
    </div>
  );
}
