'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { FileVideo, LockKeyhole, SkipBack, SkipForward } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { track } from '@/lib/analytics';

// Device-only playback, adapted from the local Shot Editor (#15).
const FPS = [24, 25, 30, 60] as const;
const SOURCE = 'frame_by_frame_player';

export function LocalVideoStudy() {
  const input = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const loaded = useRef(false);
  const stepped = useRef(false);
  const stepFrom = useRef<number | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [fps, setFps] = useState<number>(24);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  function choose(next: File | undefined) {
    if (!next) return;
    if (!next.size) {
      setError('That file is empty. Choose a different video.');
      return;
    }
    video.current?.pause();
    loaded.current = stepped.current = false;
    stepFrom.current = null;
    setDuration(0);
    setTime(0);
    setError('');
    setUrl('');
    setFile(next);
  }

  function clear() {
    video.current?.pause();
    loaded.current = stepped.current = false;
    stepFrom.current = null;
    setFile(null);
    setUrl('');
    setDuration(0);
    setTime(0);
    setError('');
  }

  function ready(element: HTMLVideoElement) {
    if (!Number.isFinite(element.duration) || element.duration <= 0) {
      setError('This video has no readable duration. Try an MP4 or WebM.');
      return;
    }
    setDuration(element.duration);
    setError('');
    if (!loaded.current) {
      loaded.current = true;
      track('local_video_loaded', { source: SOURCE });
    }
  }

  function step(direction: -1 | 1) {
    const element = video.current;
    if (!element || !duration || element.seeking) return;
    element.pause();
    const target = Math.max(0, Math.min(duration, element.currentTime + direction / fps));
    if (Math.abs(target - element.currentTime) < 0.00001) return;
    stepFrom.current = element.currentTime;
    element.currentTime = target;
  }

  function onSeeked(element: HTMLVideoElement) {
    setTime(element.currentTime);
    if (stepFrom.current !== null && Math.abs(element.currentTime - stepFrom.current) > 0.00001 && !stepped.current) {
      stepped.current = true;
      track('local_first_frame_step', { source: SOURCE, fps });
    }
    stepFrom.current = null;
  }

  return (
    <section id="local-video-study" aria-labelledby="local-study-title" className="relative z-10 mx-auto mb-8 max-w-6xl scroll-mt-20 px-4 md:px-8">
      <div className="rounded-3xl border border-white/15 bg-zinc-950/90 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="local-study-title" className="text-2xl font-bold text-white">Study your own video</h2>
            <p className="mt-1 text-sm text-zinc-300">Open a motion reference or playblast directly from your device, free.</p>
          </div>
          <span className="inline-flex items-center gap-2 text-sm text-emerald-300"><LockKeyhole className="size-4" aria-hidden /> No upload or sign-in</span>
        </div>
        <input ref={input} type="file" accept="video/*,.mp4,.webm,.mov,.m4v" aria-label="Select a local video" tabIndex={-1} className="sr-only" onChange={event => {
          choose(event.currentTarget.files?.[0]);
          event.currentTarget.value = '';
        }} />
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button type="button" onClick={() => input.current?.click()} className="bg-purple-600 text-white hover:bg-purple-500"><FileVideo className="mr-1 size-4" aria-hidden /> {file ? 'Open another video' : 'Open a video'}</Button>
          {file && <Button type="button" variant="outline" onClick={clear}>Close local video</Button>}
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-amber-300">{error}</p>}
        {url && (
          <div className="mt-4 min-w-0 space-y-3">
            <video key={url} ref={video} src={url} controls playsInline preload="auto" aria-label="Local video preview"
              className="aspect-video max-h-[60vh] w-full rounded-xl bg-black object-contain"
              onLoadedData={event => ready(event.currentTarget)}
              onTimeUpdate={event => setTime(event.currentTarget.currentTime)}
              onSeeked={event => onSeeked(event.currentTarget)}
              onError={() => { setDuration(0); setError('This browser cannot play this file. Try a browser-compatible MP4 or WebM.'); }} />
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="secondary" disabled={!duration} onClick={() => step(-1)}><SkipBack className="size-4" aria-hidden /> Previous frame</Button>
              <Button type="button" variant="secondary" disabled={!duration} onClick={() => step(1)}><SkipForward className="size-4" aria-hidden /> Next frame</Button>
              <label className="flex items-center gap-2 text-sm text-zinc-300">Study rate
                <select aria-label="Study rate" value={fps} onChange={event => setFps(Number(event.currentTarget.value))} className="rounded border border-white/20 bg-zinc-900 px-2 py-2 text-white">
                  {FPS.map(rate => <option key={rate} value={rate}>{rate} fps</option>)}
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm text-zinc-300">Speed
                <select key={url} aria-label="Playback speed" defaultValue="1" onChange={event => { if (video.current) video.current.playbackRate = Number(event.currentTarget.value); }} className="rounded border border-white/20 bg-zinc-900 px-2 py-2 text-white">
                  {[0.25, 0.5, 0.75, 1].map(rate => <option key={rate} value={rate}>{rate}×</option>)}
                </select>
              </label>
              <output data-testid="local-study-time" className="font-mono text-sm text-zinc-300">{time.toFixed(3)} s · frame {Math.floor(time * fps + 0.00001) + 1}</output>
            </div>
            <p className="text-xs text-zinc-400">Set the study rate to match your clip. Steps are time-based; variable-frame-rate clips may not land on every encoded frame.</p>
          </div>
        )}
        <p className="mt-4 text-xs text-zinc-400">Your video stays in this browser session. To publish a reference instead, start separately at <Link href="/contribute" className="text-purple-300 underline">Contribute</Link>. <Link href="/pricing" className="text-purple-300 underline">Pro plans</Link> include private hosted boards.</p>
      </div>
    </section>
  );
}
