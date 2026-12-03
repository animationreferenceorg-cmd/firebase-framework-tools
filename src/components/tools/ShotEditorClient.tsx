'use client';

import { useEffect, useRef, useState } from 'react';
import { Clapperboard, Download, FileVideo, LockKeyhole, Pause, Play, RotateCcw, Scissors, SkipBack, SkipForward } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatShotTime, MAX_EXPORT_SECONDS, SHOT_EDITOR_FPS, shotExportName, updateShotTrim, type ShotTrim, type TrimEdge } from '@/lib/shot-editor';
import { getShotExportType, recordShotTrim } from '@/lib/shot-editor-export';

const EMPTY_TRIM: ShotTrim = { inPoint: 0, outPoint: 0 };

export function ShotEditorClient() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState('');
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [trim, setTrim] = useState<ShotTrim>(EMPTY_TRIM);
  const [fps, setFps] = useState<number>(24);
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(true);
  const [supported, setSupported] = useState(false);
  const [problem, setProblem] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [downloadUrl, setDownloadUrl] = useState('');
  const ready = duration > 0;
  const exporting = progress !== null;
  const selectionLength = trim.outPoint - trim.inPoint;

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setSourceUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (downloadUrl) return () => URL.revokeObjectURL(downloadUrl);
  }, [downloadUrl]);

  useEffect(() => () => controllerRef.current?.abort(), []);

  useEffect(() => {
    if (!playing || exporting) return;
    let frameId: number;
    const enforceBounds = () => {
      const video = videoRef.current;
      if (video && !controllerRef.current && !video.paused && !video.seeking && video.currentTime >= trim.outPoint) {
        if (loop) video.currentTime = trim.inPoint;
        else {
          video.pause();
          video.currentTime = trim.outPoint;
        }
      }
      frameId = window.requestAnimationFrame(enforceBounds);
    };
    frameId = window.requestAnimationFrame(enforceBounds);
    return () => window.cancelAnimationFrame(frameId);
  }, [playing, exporting, loop, trim]);

  function chooseTake(take: File | undefined) {
    if (!take) return;
    if (!take.size) {
      setProblem('That file is empty. Choose another take.');
      return;
    }
    videoRef.current?.pause();
    setSourceUrl('');
    setFile(take);
    setDuration(0);
    setTime(0);
    setTrim(EMPTY_TRIM);
    setPlaying(false);
    setProblem('');
    setDownloadUrl('');
    setSupported(false);
  }

  function onMetadata() {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0) {
      setProblem('This file has no readable duration. Try an MP4 or WebM playblast.');
      return;
    }
    setDuration(video.duration);
    setTrim({ inPoint: 0, outPoint: video.duration });
    setSupported(Boolean(getShotExportType(video)));
  }

  function seekTo(seconds: number) {
    const video = videoRef.current;
    if (!video || !ready || exporting) return;
    const target = Math.max(0, Math.min(duration, seconds));
    video.pause();
    video.currentTime = target;
    setTime(target);
  }

  function updateEdge(edge: TrimEdge, value: number) {
    if (!ready || exporting) return;
    setTrim((previous) => updateShotTrim(previous, edge, value, duration, fps));
    setDownloadUrl('');
  }

  async function togglePreview() {
    const video = videoRef.current;
    if (!video || !ready || exporting) return;
    if (!video.paused) {
      video.pause();
      return;
    }
    if (video.currentTime < trim.inPoint || video.currentTime >= trim.outPoint - 0.01) video.currentTime = trim.inPoint;
    try {
      setProblem('');
      await video.play();
    } catch {
      setProblem('Preview could not play this take. Try a browser-decodable MP4 or WebM.');
    }
  }

  function onTimeUpdate() {
    const video = videoRef.current;
    if (!video) return;
    setTime(video.currentTime);
  }

  function onEnded() {
    const video = videoRef.current;
    if (!video || controllerRef.current || !loop) return;
    video.currentTime = trim.inPoint;
    void video.play().catch(() => {});
  }

  async function prepareExport() {
    const video = videoRef.current;
    if (!video || !ready || !supported || controllerRef.current) return;
    const controller = new AbortController();
    controllerRef.current = controller;
    setProblem('');
    setDownloadUrl('');
    setProgress(0);
    try {
      const blob = await recordShotTrim(video, trim, controller.signal, setProgress);
      if (!controller.signal.aborted) setDownloadUrl(URL.createObjectURL(blob));
    } catch (error) {
      if (!controller.signal.aborted) setProblem(error instanceof Error ? error.message : 'Could not export this take.');
    } finally {
      controllerRef.current = null;
      setProgress(null);
    }
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12 lg:px-8">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">
            <Clapperboard className="size-4" aria-hidden /> AnimRef Studio
          </p>
          <h1 className="text-3xl font-black tracking-tight text-white sm:text-5xl">Shot Editor</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-300 sm:text-base">
            Find the right beat in a playblast. Set an In and Out point, review the cut, and export a short clip.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-200">
          <LockKeyhole className="size-4" aria-hidden /> Clip stays in your browser
        </span>
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,.mp4,.webm,.mov,.m4v"
        aria-label="Select local take"
        className="sr-only"
        tabIndex={-1}
        disabled={exporting}
        onChange={(event) => {
          chooseTake(event.currentTarget.files?.[0]);
          event.currentTarget.value = '';
        }}
      />

      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-label="Take preview" className="min-w-0 rounded-2xl border border-white/10 bg-zinc-950">
          {sourceUrl ? (
            <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-t-2xl bg-black">
              <video
                key={sourceUrl}
                ref={videoRef}
                src={sourceUrl}
                playsInline
                preload="metadata"
                aria-label="Playblast preview"
                className="h-full w-full object-contain"
                onLoadedMetadata={onMetadata}
                onTimeUpdate={onTimeUpdate}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={onEnded}
                onError={() => {
                  setDuration(0);
                  setSupported(false);
                  setProblem('This browser cannot decode the selected take. Try an MP4 or WebM.');
                }}
              >
                Your browser cannot preview local video.
              </video>
              {!ready && !problem && <span className="absolute bottom-4 rounded-lg bg-black/80 px-3 py-2 text-sm text-zinc-300">Waiting for playable video…</span>}
            </div>
          ) : (
            <div className="grid min-h-60 place-items-center rounded-t-2xl border-b border-white/10 bg-gradient-to-br from-violet-950/70 via-zinc-900 to-black px-4 py-9 text-center sm:min-h-80">
              <div>
                <FileVideo className="mx-auto mb-4 size-10 text-violet-300" aria-hidden />
                <p className="mb-2 text-lg font-bold text-white">Open a playblast from your device</p>
                <p className="mb-5 text-sm text-zinc-300">Use MP4 or WebM. MOV support depends on your browser and codec.</p>
                <Button onClick={() => fileInputRef.current?.click()} className="bg-violet-600 text-white hover:bg-violet-500">Choose local take</Button>
              </div>
            </div>
          )}

          <div className="space-y-3 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 max-w-full truncate text-sm font-semibold text-zinc-200" title={file?.name}>{file?.name || 'No take selected'}</span>
              {file && <Button variant="outline" size="sm" disabled={exporting} onClick={() => fileInputRef.current?.click()}>Replace take</Button>}
            </div>
            <label htmlFor="shot-scrub" className="flex flex-wrap justify-between gap-1 text-xs font-medium text-zinc-300">
              <span>Playhead</span><time className="font-mono tabular-nums">{formatShotTime(time)} / {formatShotTime(duration)}</time>
            </label>
            <input
              id="shot-scrub" type="range" min={0} max={duration || 1} step="0.001" value={Math.min(time, duration)}
              disabled={!ready || exporting} onChange={(event) => seekTo(Number(event.currentTarget.value))}
              className="h-6 w-full accent-violet-400 disabled:opacity-50"
            />
            <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
              <Button type="button" variant="outline" size="sm" disabled={!ready || exporting} onClick={() => seekTo(time - 1 / fps)} aria-label="Back one study frame">
                <SkipBack aria-hidden /> <span>Frame</span>
              </Button>
              <Button type="button" size="sm" disabled={!ready || exporting} onClick={togglePreview} className="bg-violet-600 text-white hover:bg-violet-500">
                {playing && !exporting ? <><Pause aria-hidden /> Pause</> : <><Play aria-hidden /> Preview</>}
              </Button>
              <Button type="button" variant="outline" size="sm" disabled={!ready || exporting} onClick={() => seekTo(time + 1 / fps)} aria-label="Forward one study frame">
                <SkipForward aria-hidden /> <span>Frame</span>
              </Button>
            </div>
          </div>
        </section>

        <aside aria-label="Trim and export controls" className="min-w-0 space-y-5 rounded-2xl border border-white/10 bg-zinc-900/70 p-4 sm:p-5">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-white"><Scissors className="size-4 text-violet-300" aria-hidden /> Trim range</h2>
            <p className="mt-1 text-sm text-zinc-300">Scrub to a beat, then set In or Out at the playhead.</p>
          </div>
          {([
            { edge: 'inPoint', label: 'In', color: 'accent-violet-400' },
            { edge: 'outPoint', label: 'Out', color: 'accent-emerald-400' },
          ] as const).map(({ edge, label, color }) => (
            <div key={edge}>
              <label htmlFor={`shot-${edge}`} className="flex justify-between gap-2 text-sm font-semibold text-zinc-200">
                <span>{label} point</span><time className="font-mono text-xs tabular-nums">{formatShotTime(trim[edge])}</time>
              </label>
              <input
                id={`shot-${edge}`} type="range" min={0} max={duration || 1} step="0.001" value={trim[edge]}
                onChange={(event) => updateEdge(edge, Number(event.currentTarget.value))} disabled={!ready || exporting}
                className={`h-7 w-full disabled:opacity-50 ${color}`}
              />
              <Button type="button" variant="outline" size="sm" className="w-full" disabled={!ready || exporting} onClick={() => updateEdge(edge, time)}>Set {label} at playhead</Button>
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-zinc-200">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={loop} disabled={exporting} onChange={(event) => setLoop(event.currentTarget.checked)} className="size-4 accent-violet-400" />
              Loop range
            </label>
            <label className="flex items-center gap-2">
              Study FPS
              <select
                aria-label="Study FPS" value={fps} disabled={exporting} onChange={(event) => setFps(Number(event.currentTarget.value))}
                className="min-h-9 rounded-lg border border-white/15 bg-zinc-950 px-2 text-zinc-100"
              >
                {SHOT_EDITOR_FPS.map((rate) => <option key={rate} value={rate}>{rate}</option>)}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <output className="text-sm font-medium text-zinc-200">Selected: <span className="font-mono">{formatShotTime(selectionLength)}</span></output>
            <Button
              type="button" variant="ghost" size="sm" disabled={!ready || exporting}
              onClick={() => {
                setTrim({ inPoint: 0, outPoint: duration });
                setDownloadUrl('');
              }}
            ><RotateCcw aria-hidden /> Reset</Button>
          </div>
          <div className="space-y-3 border-t border-white/10 pt-4">
            <h2 className="text-base font-bold text-white">Export</h2>
            <p className="text-xs leading-relaxed text-zinc-300">
              WebM export records at playback speed. Keep this tab visible; timing may vary slightly from the marked cut.
            </p>
            {ready && !supported && <p className="text-sm text-amber-200">This browser can preview and mark a range, but cannot export WebM here. Try a current desktop Chromium browser for export.</p>}
            {selectionLength > MAX_EXPORT_SECONDS && <p className="text-sm text-amber-200">Choose a range of {MAX_EXPORT_SECONDS} seconds or less to export.</p>}
            {problem && <p role="alert" className="text-sm text-amber-200">{problem}</p>}
            {exporting ? (
              <div className="space-y-2">
                <progress value={progress} max={1} aria-label="Export progress" className="w-full accent-violet-400" />
                <Button variant="outline" className="w-full" onClick={() => controllerRef.current?.abort()}>Cancel export</Button>
              </div>
            ) : (
              <Button type="button" variant="outline" className="w-full" disabled={!ready || !supported || selectionLength > MAX_EXPORT_SECONDS} onClick={prepareExport}>Prepare WebM</Button>
            )}
            {downloadUrl && file && (
              <Button asChild className="w-full bg-violet-600 text-white hover:bg-violet-500">
                <a href={downloadUrl} download={shotExportName(file.name)}><Download aria-hidden /> Download WebM</a>
              </Button>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
