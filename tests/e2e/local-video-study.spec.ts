import { expect, test } from '@playwright/test';
import path from 'node:path';

test('can use a private device video and step it without upload @mobile', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const leaks: string[] = [];
  const outbound: string[] = [];
  const privateFileName = 'local-private-test-7291.webm';
  const fs = await import('node:fs/promises');
  const bytes = await fs.readFile(path.join(process.cwd(), 'tests/fixtures/local-study-silent.webm'));
  await page.route('**/*', async route => {
    const request = route.request();
    const url = request.url();
    if (url.startsWith('blob:')) return route.continue();
    const payload = request.postData() || '';
    if (url.includes(privateFileName) || payload.includes(privateFileName) ||
      request.postDataBuffer()?.includes(bytes.subarray(0, 128)) || payload.includes(bytes.toString('base64')) ||
      /blob%3A|blob:/i.test(url + payload) || payload.includes('video/webm')) leaks.push(url);
    if (new URL(url).origin !== origin) {
      outbound.push(url);
      return route.abort();
    }
    return route.continue();
  });

  await page.goto('/frame-by-frame-player', { waitUntil: 'domcontentloaded' });
  const heading = page.getByRole('heading', { name: 'Study your own video' });
  await page.getByRole('link', { name: 'Open Video Player Free' }).click();
  await expect(heading).toBeVisible();
  await expect(page).toHaveURL(/#local-video-study$/);
  await page.getByLabel('Select a local video').setInputFiles({ name: privateFileName, mimeType: 'video/webm', buffer: bytes });
  const video = page.getByLabel('Local video preview');
  const next = page.getByRole('button', { name: 'Next frame' });
  await expect(next).toBeEnabled();
  await expect(video).toHaveAttribute('src', /^blob:/);
  await next.click();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(1 / 24, 2);
  await page.getByLabel('Study rate').selectOption('60');
  await next.click();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(1 / 24 + 1 / 60, 2);
  await video.evaluate((v: HTMLVideoElement) => v.play());
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.12);
  const initialUrl = await video.getAttribute('src');
  await page.getByLabel('Select a local video').setInputFiles({ name: privateFileName, mimeType: 'video/webm', buffer: bytes });
  await expect(next).toBeEnabled();
  await expect(video).not.toHaveAttribute('src', initialUrl!);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBe(0);
  await page.getByRole('button', { name: 'Close local video' }).click();
  await expect(video).toHaveCount(0);
  expect(leaks).toEqual([]);
  // External requests are blocked, including remote sample media. This is not a GA delivery test.
  expect(outbound.some(url => url.includes(privateFileName))).toBe(false);
});
