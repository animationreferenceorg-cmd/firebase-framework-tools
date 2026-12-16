'use client';

import React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Download, LayoutGrid, Paintbrush, Play, Plug, Search, Sparkles, Upload, UserPlus, Users } from 'lucide-react';
import type { Video } from '@/lib/types';
import { useElementActivity } from '@/hooks/use-element-activity';
import { useIntroOffer } from '@/hooks/use-intro-offer';
import { LiveSearchDropdown } from './LiveSearchDropdown';
import { VideoFullscreenViewer } from '@/components/VideoFullscreenViewer';
import { ArtworkDetailModal } from '@/components/reference/ArtworkDetailModal';
import { searchResultToVideo } from '@/lib/reference-hub';
import type { SourceOption } from '@/lib/reference-filters';

type ImmersiveHomeHeaderProps = {
  videos: Video[];
  allVideos?: Video[];
  totalVideos: number;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  searchInputRef: React.MutableRefObject<HTMLInputElement | null>;
  onOpenPricing: () => void;
  onSelectSource?: (source: SourceOption) => void;
};

const announcements = [
  { label: 'Maya & Blender Studio Plugins are live', href: '/tools', icon: Plug },
  { label: 'Free portfolio submissions are open', href: '/profile?tab=portfolio', icon: UserPlus },
  { label: 'Visual Moodboards sync to 3D', href: '/moodboard', icon: LayoutGrid },
  { label: 'Paint & 2D Animation Studio', href: '/paint', icon: Paintbrush },
];

type HeroSpotlightSlide = {
  id: string;
  tag: string;
  tagTone: string;
  title: string;
  desc: string;
  image: string;
  ctaLabel: string;
  href: string;
  secondaryLabel?: string;
  secondaryHref?: string;
};

const HERO_ANNOUNCEMENT_SLIDES: HeroSpotlightSlide[] = [
  {
    id: 'maya',
    tag: 'NEW · FREE MAYA PLUGIN',
    tagTone: 'border-cyan-400/40 bg-cyan-500/20 text-cyan-200',
    title: 'AnimRef Studio for Maya',
    desc: 'Auto-docks on the right side of Maya, opens Saved References first, and drops 60fps planes to (0,0,0).',
    image: '/images/plugins/maya-studio-preview.jpg?v=3',
    ctaLabel: 'Download for Maya',
    href: '/maya-animation-reference-plugin',
    secondaryLabel: 'All Plugins',
    secondaryHref: '/tools',
  },
  {
    id: 'blender',
    tag: 'NEW · FREE BLENDER ADD-ON',
    tagTone: 'border-orange-400/40 bg-orange-500/20 text-orange-200',
    title: 'AnimRef Studio for Blender',
    desc: 'Frameless dark Companion Studio + live View3D N-panel controller for 3D planes & Camera PiP.',
    image: '/images/plugins/blender-studio-preview.jpg?v=3',
    ctaLabel: 'Download for Blender',
    href: '/blender-animation-reference-addon',
    secondaryLabel: 'All Plugins',
    secondaryHref: '/tools',
  },
  {
    id: 'community',
    tag: 'COMMUNITY SPOTLIGHT',
    tagTone: 'border-violet-400/40 bg-violet-500/20 text-violet-200',
    title: 'Featured Animator Portfolios',
    desc: 'Upload your playblasts, share shot breakdowns, and get discovered by studios & peers.',
    image: '/images/plugins/maya-studio-preview.jpg?v=3',
    ctaLabel: 'Explore Portfolios',
    href: '/feed',
    secondaryLabel: 'Share Your Shot',
    secondaryHref: '/profile?tab=studio&upload=true',
  },
];

function playbackUrl(video?: Video) {
  let url = video?.videoUrl || '';
  if (url.includes('playlist.m3u8')) url = url.replace('playlist.m3u8', 'play_480p.mp4');
  if (url.includes('.mp4') && !url.includes('#t=')) url = `${url}#t=0.1`;
  return url;
}

function VideoPane({ video, className = '', active = false }: { video?: Video; className?: string; active?: boolean }) {
  const [failed, setFailed] = React.useState(false);
  const reduceMotion = useReducedMotion();
  const src = playbackUrl(video);
  const poster = video?.thumbnailUrl || video?.posterUrl;
  const videoRef = React.useRef<HTMLVideoElement>(null);

  React.useEffect(() => {
    const element = videoRef.current;
    if (!element) return;
    if (active && !reduceMotion) element.play().catch(() => { });
    else element.pause();
    return () => element.pause();
  }, [active, reduceMotion, src, failed]);

  React.useEffect(() => setFailed(false), [src]);

  return (
    <div className={`relative overflow-hidden bg-[#0a0810] ${className}`}>
      {poster && (
        <div
          className="absolute inset-0 bg-cover bg-center opacity-80"
          style={{ backgroundImage: `url(${poster})` }}
        />
      )}
      {src && !failed && !reduceMotion && (
        <video
          ref={videoRef}
          src={src}
          poster={poster}
          loop
          muted
          playsInline
          preload="none"
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
    </div>
  );
}

export function ImmersiveHomeHeader({
  videos,
  allVideos = [],
  totalVideos,
  searchQuery,
  onSearchChange,
  searchInputRef,
  onOpenPricing,
  onSelectSource,
}: ImmersiveHomeHeaderProps) {
  const reduceMotion = useReducedMotion();
  const { ref: sectionRef, isActive } = useElementActivity<HTMLElement>();
  const [activeVideoIndex, setActiveVideoIndex] = React.useState(0);
  const [activeSlideIdx, setActiveSlideIdx] = React.useState(0);
  const [isDropdownOpen, setIsDropdownOpen] = React.useState(false);
  const [selectedVideo, setSelectedVideo] = React.useState<Video | null>(null);
  const [selectedArtwork, setSelectedArtwork] = React.useState<any | null>(null);
  const featured = videos[activeVideoIndex] || videos[0];
  const { intro, shortPrice, summary, savingsPct } = useIntroOffer();
  const slides: HeroSpotlightSlide[] = intro ? [{
    id: 'pro',
    tag: `${intro.label.toUpperCase()} · SAVE ${savingsPct}%`,
    tagTone: 'border-amber-400/60 bg-amber-500/25 text-amber-200',
    title: `Pro: ${shortPrice}`,
    desc: `${summary} Unlimited references, 24 FPS MP4 downloads & Maya/Blender sync.`,
    image: '/images/plugins/maya-studio-preview.jpg?v=3',
    ctaLabel: 'Claim $1/mo Deal',
    href: '/pricing',
  }, ...HERO_ANNOUNCEMENT_SLIDES] : HERO_ANNOUNCEMENT_SLIDES;
  const currentAnnouncements = intro
    ? [{ label: `${intro.label}: ${summary}`, href: '/pricing', icon: Sparkles }, ...announcements]
    : announcements;

  // Auto-rotate announcement slides gently when active
  React.useEffect(() => {
    if (!isActive || reduceMotion) return;
    const t = window.setInterval(() => {
      setActiveSlideIdx((i) => (i + 1) % slides.length);
    }, 7000);
    return () => window.clearInterval(t);
  }, [isActive, reduceMotion, slides.length]);

  // Live community shots for the Community slide
  const communityAvatars = React.useMemo(() => {
    return allVideos
      .filter((v) => (v.isPortfolio || v.uploader || v.author_name) && (v.thumbnailUrl || v.posterUrl))
      .slice(0, 3);
  }, [allVideos]);

  const activeSlide = slides[activeSlideIdx] || slides[0];

  React.useEffect(() => {
    if (!isActive || reduceMotion || videos.length < 2) return;
    const interval = window.setInterval(() => {
      setActiveVideoIndex((current) => (current + 1) % videos.length);
    }, 8000);
    return () => window.clearInterval(interval);
  }, [isActive, reduceMotion, videos.length]);

  React.useEffect(() => {
    if (activeVideoIndex >= videos.length) setActiveVideoIndex(0);
  }, [activeVideoIndex, videos.length]);

  const scrollToLibrary = () => {
    document.getElementById('reference-library')?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  return (
    <section ref={sectionRef} className="relative -mx-4 -mt-2 min-h-[100svh] overflow-hidden bg-[#08060d] md:-mx-8">
      <div className="absolute inset-0">
        <AnimatePresence initial={false} mode="sync">
          <motion.div
            key={featured?.id || activeVideoIndex}
            className="absolute inset-0"
            initial={reduceMotion ? false : { opacity: 0, scale: 1.025 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 1.2, ease: 'easeOut' }}
          >
            <VideoPane video={featured} active={isActive} className="h-full w-full" />
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(7,5,12,0.96)_0%,rgba(7,5,12,0.78)_35%,rgba(7,5,12,0.2)_70%,rgba(7,5,12,0.45)_100%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(7,5,12,0.62)_0%,transparent_30%,rgba(7,5,12,0.12)_55%,rgba(7,5,12,0.96)_100%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_24%_46%,rgba(124,58,237,0.2),transparent_42%)]" />

      <div className="relative z-10 mx-auto flex min-h-[100svh] w-full max-w-[1640px] flex-col justify-center px-6 pb-32 pt-32 sm:px-10 md:px-14 lg:px-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <motion.div
            className="lg:col-span-7 max-w-3xl"
            initial={reduceMotion ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="mb-5 flex flex-wrap items-center gap-3 text-xs font-bold uppercase tracking-[0.2em] text-violet-200/80">
              <span className="flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                Global Reference Hub • Live Search across Web Sources
              </span>
              {totalVideos > 0 && <span className="text-white/45">Millions of cuts & models</span>}
            </div>

            <h1 className="max-w-3xl font-display text-5xl font-black leading-[0.9] tracking-[-0.055em] text-white sm:text-6xl md:text-7xl lg:text-[5.6rem]">
              Find the motion.
              <span className="block bg-gradient-to-r from-violet-300 via-fuchsia-200 to-amber-200 bg-clip-text text-transparent">
                Build the shot.
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-base font-medium leading-relaxed text-white/70 sm:text-lg">
              The central animation hub drawing in live turnarounds from ArtStation, pins from Pinterest, interactive 3D models from Sketchfab, and hand-drawn 2D animation cuts.
            </p>

            <div className="mt-8 max-w-2xl relative z-40">
              <div className="relative overflow-hidden rounded-2xl bg-black/45 shadow-[0_24px_80px_-28px_rgba(0,0,0,0.9)] backdrop-blur-2xl focus-within:bg-black/60 border border-white/10 focus-within:border-violet-500/50 transition-all">
                <Search className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-violet-200" />
                <input
                  ref={(node) => {
                    searchInputRef.current = node;
                  }}
                  value={searchQuery}
                  onFocus={() => {
                    if (searchQuery.trim().length >= 2) setIsDropdownOpen(true);
                  }}
                  onChange={(event) => {
                    onSearchChange(event.target.value);
                    if (event.target.value.trim().length >= 2) {
                      setIsDropdownOpen(true);
                    } else {
                      setIsDropdownOpen(false);
                    }
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      setIsDropdownOpen(false);
                      scrollToLibrary();
                    } else if (event.key === 'Escape') {
                      setIsDropdownOpen(false);
                    }
                  }}
                  placeholder="Search across Pinterest, ArtStation, Sketchfab, 2D Animation & Free CC0…"
                  className="h-16 w-full bg-transparent pl-14 pr-24 text-base font-medium text-white outline-none placeholder:text-white/40"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      onSearchChange('');
                      setIsDropdownOpen(false);
                    }}
                    className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
                  >
                    Clear
                  </button>
                ) : (
                  <span className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 text-xs font-bold text-white/35">Press /</span>
                )}
              </div>

              {/* As-You-Type Live Search Dropdown */}
              <LiveSearchDropdown
                query={searchQuery}
                isOpen={isDropdownOpen}
                onClose={() => setIsDropdownOpen(false)}
                allVideos={allVideos}
                onSelectVideo={(video) => setSelectedVideo(video)}
                onSelectExternal={(item) => {
                  if (item.mediaType === 'video' || (item.mediaUrl && (item.mediaUrl.endsWith('.mp4') || item.mediaUrl.endsWith('.webm')))) {
                    setSelectedVideo(searchResultToVideo(item));
                  } else {
                    setSelectedArtwork(item);
                  }
                }}
                onViewAllInLibrary={(source) => {
                  setIsDropdownOpen(false);
                  if (source && onSelectSource) {
                    onSelectSource(source as SourceOption);
                  }
                  scrollToLibrary();
                }}
              />

              {/* Quick Hub Query Chips */}
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-zinc-400 mr-1">Quick Hub Queries:</span>
                {[
                  'Character Turnaround',
                  'Sakuga Smears',
                  'Animated 3D Models',
                  'Combat Mechanics',
                  'Animal Locomotion',
                  'Visual Development'
                ].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      onSearchChange(chip);
                      scrollToLibrary();
                    }}
                    className="rounded-full bg-white/5 border border-white/10 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 hover:bg-violet-600/30 hover:border-violet-500/50 hover:text-white transition-all"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={scrollToLibrary}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-5 text-sm font-black text-[#0b0911] transition-transform hover:scale-[1.03]"
              >
                <Play className="h-4 w-4 fill-current" />
                Browse references
              </button>
              <Link
                href="/profile?tab=studio&upload=true"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-white/10 px-5 text-sm font-bold text-white backdrop-blur-xl transition-colors hover:bg-white/15"
              >
                <Upload className="h-4 w-4" />
                Share your work
              </Link>
              <button
                type="button"
                onClick={onOpenPricing}
                className="inline-flex h-12 items-center gap-2 rounded-full px-4 text-sm font-bold text-amber-200 transition-colors hover:bg-white/10 hover:text-amber-100"
              >
                <Sparkles className="h-4 w-4" />
                Explore Pro
              </button>
            </div>

            {featured?.id && (
              <Link href={`/video/${featured.id}`} className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-white/55 hover:text-white">
                Open the featured reference
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </motion.div>

          {/* Right Column: Clean Studio Announcements & Community Card */}
          <div className="lg:col-span-5 hidden lg:block">
            <div className="relative rounded-3xl border border-white/15 bg-[#120e22]/85 p-5 shadow-[0_28px_80px_-24px_rgba(124,58,237,0.45)] backdrop-blur-2xl">
              {/* Subtle top border rim */}
              <div className="pointer-events-none absolute -inset-px rounded-3xl bg-gradient-to-br from-violet-400/20 via-transparent to-cyan-400/15 opacity-70" />

              {/* Deck Header: Live Community Pulse + Slide Switcher */}
              <div className="relative z-10 flex items-center justify-between gap-2 pb-3.5">
                <div className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.16em] text-violet-200">
                  <Users className="h-3.5 w-3.5 text-violet-400" />
                  <span>Studio Announcements</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {slides.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      aria-label={`Show ${s.title}`}
                      onClick={() => setActiveSlideIdx(idx)}
                      className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${idx === activeSlideIdx ? 'w-7 bg-violet-400' : 'w-2 bg-white/25 hover:bg-white/50'
                        }`}
                    />
                  ))}
                </div>
              </div>

              {/* Interactive 3D Floating Preview Stage */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeSlide.id}
                  initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -10 }}
                  transition={{ duration: 0.28 }}
                  className="relative z-10 space-y-4"
                >
                  <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-[#1b1230] via-[#100b1d] to-black aspect-[16/10] shadow-xl">
                    <img
                      src={
                        activeSlide.id === 'community' && communityAvatars[0]
                          ? communityAvatars[0].thumbnailUrl || communityAvatars[0].posterUrl || activeSlide.image
                          : activeSlide.image
                      }
                      alt={activeSlide.title}
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (!img.dataset.fallbackApplied) {
                          img.dataset.fallbackApplied = '1';
                          img.src = '/images/plugins/maya-studio-preview.jpg';
                        } else {
                          img.style.display = 'none';
                        }
                      }}
                      className="h-full w-full object-cover"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b0816] via-transparent to-transparent" />
                    <span
                      className={`absolute left-3 top-3 rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider backdrop-blur-md ${activeSlide.tagTone}`}
                    >
                      {activeSlide.tag}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <h2 className="text-xl font-black tracking-tight text-white">
                      {activeSlide.title}
                    </h2>
                    <p className="text-xs text-zinc-300 leading-relaxed">
                      {activeSlide.desc}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    {activeSlide.id === 'pro' ? (
                      <button
                        type="button"
                        onClick={onOpenPricing}
                        className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 text-xs font-extrabold text-white shadow-lg shadow-violet-950/50 hover:from-violet-500 hover:to-fuchsia-500 transition cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                        <span>{activeSlide.ctaLabel}</span>
                      </button>
                    ) : (
                      <Link
                        href={activeSlide.href}
                        className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 text-xs font-extrabold text-white shadow-lg shadow-violet-950/50 hover:from-violet-500 hover:to-indigo-500 transition"
                      >
                        {(activeSlide.id === 'maya' || activeSlide.id === 'blender') ? <Download className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
                        <span>{activeSlide.ctaLabel}</span>
                      </Link>
                    )}

                    {activeSlide.secondaryHref && activeSlide.secondaryLabel && (
                      <Link
                        href={activeSlide.secondaryHref}
                        className="inline-flex h-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] px-3.5 text-xs font-bold text-zinc-200 hover:bg-white/12 hover:text-white transition"
                      >
                        {activeSlide.secondaryLabel}
                      </Link>
                    )}
                  </div>
                </motion.div>
              </AnimatePresence>

              {/* Mini Live Community Avatars Footer */}
              {communityAvatars.length > 0 && (
                <div className="relative z-10 mt-4 flex items-center justify-between border-t border-white/10 pt-3.5">
                  <div className="flex items-center gap-2">
                    <div className="flex -space-x-2">
                      {communityAvatars.map((shot) => (
                        <img
                          key={shot.id}
                          src={shot.thumbnailUrl || shot.posterUrl}
                          alt={shot.uploader || shot.title || 'Animator'}
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                          className="h-7 w-7 rounded-full border-2 border-[#120e22] object-cover"
                        />
                      ))}
                    </div>
                    <span className="text-[11px] font-semibold text-zinc-300">
                      Active community reels &amp; breakdowns
                    </span>
                  </div>
                  <Link href="/feed" className="text-[11px] font-bold text-violet-300 hover:text-violet-200">
                    View all →
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {videos.length > 1 && (
        <div className="absolute bottom-24 right-6 z-20 flex items-center gap-2 sm:right-10 md:right-14 lg:right-20">
          <span className="mr-2 hidden text-[10px] font-black uppercase tracking-[0.2em] text-white/45 sm:inline">
            Playing {String(activeVideoIndex + 1).padStart(2, '0')}
          </span>
          {videos.map((video, index) => (
            <button
              key={video.id || index}
              type="button"
              aria-label={`Play hero reference ${index + 1}`}
              aria-current={index === activeVideoIndex ? 'true' : undefined}
              onClick={() => setActiveVideoIndex(index)}
              className={`h-1.5 rounded-full transition-all duration-500 ${index === activeVideoIndex ? 'w-10 bg-white' : 'w-4 bg-white/35 hover:bg-white/65'
                }`}
            />
          ))}
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-[#08060d] via-[#08060d]/95 to-transparent px-6 pb-6 pt-14 sm:px-10 md:px-14 lg:px-20">
        <div className="mx-auto flex max-w-[1460px] items-center gap-5 overflow-x-auto scrollbar-none">
          <span className="flex shrink-0 items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-fuchsia-200">
            <Sparkles className="h-3.5 w-3.5" />
            What&apos;s new
          </span>
          <span className="h-4 w-px shrink-0 bg-white/15" />
          {currentAnnouncements.map(({ label, href, icon: Icon }) => (
            <Link
              key={label}
              href={href}
              className="group flex shrink-0 items-center gap-2 text-sm font-semibold text-white/65 transition-colors hover:text-white"
            >
              <Icon className="h-4 w-4 text-violet-300" />
              {label}
              <ArrowRight className="h-3.5 w-3.5 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
            </Link>
          ))}
        </div>
      </div>

      {/* Direct Interactive Modals for Live Search Preview Click */}
      {selectedVideo && (
        <VideoFullscreenViewer
          video={selectedVideo}
          title={selectedVideo.title}
          description={selectedVideo.description}
          onClose={() => setSelectedVideo(null)}
        />
      )}

      {selectedArtwork && (
        <ArtworkDetailModal
          item={selectedArtwork}
          isOpen={Boolean(selectedArtwork)}
          onClose={() => setSelectedArtwork(null)}
        />
      )}
    </section>
  );
}
