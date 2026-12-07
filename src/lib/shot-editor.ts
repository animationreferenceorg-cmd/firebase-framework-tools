export const SHOT_EDITOR_FPS = [24, 25, 30, 60] as const;
export const MAX_EXPORT_SECONDS = 90;

export type ShotTrim = { inPoint: number; outPoint: number };
export type TrimEdge = keyof ShotTrim;

export function updateShotTrim(
  trim: ShotTrim,
  edge: TrimEdge,
  value: number,
  duration: number,
  fps: number,
): ShotTrim {
  if (!Number.isFinite(value) || !Number.isFinite(duration) || duration <= 0 || fps <= 0) return trim;
  const gap = Math.min(duration, 1 / fps);
  if (edge === 'inPoint') {
    return { ...trim, inPoint: Math.max(0, Math.min(value, trim.outPoint - gap)) };
  }
  return { ...trim, outPoint: Math.min(duration, Math.max(value, trim.inPoint + gap)) };
}

export function formatShotTime(seconds: number): string {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const minutes = Math.floor(ms / 60_000);
  const remainder = ms % 60_000;
  return `${String(minutes).padStart(2, '0')}:${String(Math.floor(remainder / 1000)).padStart(2, '0')}.${String(remainder % 1000).padStart(3, '0')}`;
}

export function shotExportName(fileName: string): string {
  const stem = fileName.replace(/\.[^.]+$/, '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').trim();
  return `${(stem || 'playblast').slice(0, 120)}-trimmed.webm`;
}
