import { MAX_EXPORT_SECONDS, type ShotTrim } from './shot-editor';

type BrowserCaptureVideo = HTMLVideoElement & {
  captureStream?: () => MediaStream;
  mozCaptureStream?: () => MediaStream;
};

const WEBM_TYPES = ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm'];

function getCapture(video: HTMLVideoElement) {
  const captureVideo = video as BrowserCaptureVideo;
  return captureVideo.captureStream ?? captureVideo.mozCaptureStream;
}

export function getShotExportType(video: HTMLVideoElement): string | undefined {
  if (typeof MediaRecorder === 'undefined' || !getCapture(video)) return undefined;
  return WEBM_TYPES.find((mimeType) => MediaRecorder.isTypeSupported(mimeType));
}

function waitUntilVideoReady(video: HTMLVideoElement, time: number, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const finish = (error?: Error) => {
      window.clearTimeout(timeout);
      video.removeEventListener('loadeddata', checkReady);
      video.removeEventListener('seeked', checkReady);
      video.removeEventListener('error', mediaError);
      signal.removeEventListener('abort', aborted);
      if (error) reject(error);
      else resolve();
    };
    const aborted = () => finish(new DOMException('Export canceled.', 'AbortError'));
    const mediaError = () => finish(new Error('The browser could not decode this file.'));
    const checkReady = () => {
      if (!video.seeking && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) finish();
    };
    const timeout = window.setTimeout(() => finish(new Error('The video did not finish seeking. Try an earlier In point.')), 8_000);
    video.addEventListener('loadeddata', checkReady);
    video.addEventListener('seeked', checkReady);
    video.addEventListener('error', mediaError, { once: true });
    signal.addEventListener('abort', aborted, { once: true });
    try {
      video.currentTime = time;
      checkReady();
    } catch {
      mediaError();
    }
  });
}

/** Capture the local source in real time. No remote encoder, storage or network calls. */
export async function recordShotTrim(
  video: HTMLVideoElement,
  { inPoint, outPoint }: ShotTrim,
  signal: AbortSignal,
  onProgress: (fraction: number) => void,
): Promise<Blob> {
  const capture = getCapture(video);
  const mimeType = getShotExportType(video);
  const length = outPoint - inPoint;
  if (!capture || !mimeType) throw new Error('WebM export is unavailable in this browser.');
  if (!Number.isFinite(length) || !Number.isFinite(video.duration) || inPoint < 0 || outPoint > video.duration || length <= 0 || length > MAX_EXPORT_SECONDS) {
    throw new Error('Choose a valid selection of 90 seconds or less.');
  }

  const previousTime = video.currentTime;
  const previousRate = video.playbackRate;
  let stream: MediaStream | undefined;
  let recorder: MediaRecorder | undefined;
  video.pause();
  video.playbackRate = 1;

  try {
    await waitUntilVideoReady(video, inPoint, signal);
    signal.throwIfAborted();
    stream = capture.call(video);
    if (!stream.getVideoTracks().length) throw new Error('This browser cannot capture a video track from this file.');
    recorder = new MediaRecorder(stream, { mimeType });
    const activeRecorder = recorder;
    const chunks: Blob[] = [];

    return await new Promise((resolve, reject) => {
      let stopping = false;
      let settled = false;
      let interval: number | undefined;
      let timeout: number | undefined;
      const cleanup = () => {
        if (interval !== undefined) window.clearInterval(interval);
        if (timeout !== undefined) window.clearTimeout(timeout);
        signal.removeEventListener('abort', aborted);
        video.removeEventListener('ended', stop);
        video.removeEventListener('error', mediaError);
        document.removeEventListener('visibilitychange', onVisibility);
        activeRecorder.ondataavailable = null;
        activeRecorder.onerror = null;
        activeRecorder.onstop = null;
      };
      function fail(error: Error) {
        if (settled) return;
        settled = true;
        cleanup();
        reject(error);
      }
      function stop() {
        if (stopping || settled) return;
        stopping = true;
        // At the source end, the last captured track may end before 'ended'.
        // In that case the recorder has already queued its final data and stop.
        if (activeRecorder.state !== 'inactive') activeRecorder.stop();
        video.pause();
      }
      const aborted = () => fail(new DOMException('Export canceled.', 'AbortError'));
      const mediaError = () => fail(new Error('This file could not play through the selected range.'));
      const onVisibility = () => {
        if (document.hidden) fail(new Error('Keep the editor tab visible while exporting. Please try again.'));
      };
      const update = () => {
        const fraction = (video.currentTime - inPoint) / length;
        onProgress(Math.min(1, Math.max(0, fraction)));
        if (video.currentTime >= outPoint) stop();
      };
      signal.addEventListener('abort', aborted, { once: true });
      video.addEventListener('ended', stop, { once: true });
      video.addEventListener('error', mediaError, { once: true });
      document.addEventListener('visibilitychange', onVisibility);
      activeRecorder.ondataavailable = ({ data }) => {
        if (data.size) chunks.push(data);
      };
      activeRecorder.onerror = () => fail(new Error('The browser could not write a WebM from this file.'));
      activeRecorder.onstop = () => {
        if (!stopping && video.currentTime + 0.1 < outPoint) {
          fail(new Error('Recording stopped before the selected Out point.'));
          return;
        }
        if (!chunks.length) {
          fail(new Error('The exported clip was empty. Try a longer selection.'));
          return;
        }
        settled = true;
        cleanup();
        onProgress(1);
        resolve(new Blob(chunks, { type: activeRecorder.mimeType || 'video/webm' }));
      };
      try {
        activeRecorder.start(250);
        interval = window.setInterval(update, 15);
        timeout = window.setTimeout(() => fail(new Error('Playback stalled. Try a smaller selection.')), (length + 15) * 1000);
        void video.play().catch(() => fail(new Error('The browser blocked playback during export. Play the take once and try again.')));
      } catch {
        fail(new Error('Could not start the browser’s WebM recorder.'));
      }
    });
  } finally {
    video.pause();
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    stream?.getTracks().forEach((track) => track.stop());
    video.playbackRate = previousRate;
    if (video.readyState >= HTMLMediaElement.HAVE_METADATA) video.currentTime = previousTime;
  }
}
