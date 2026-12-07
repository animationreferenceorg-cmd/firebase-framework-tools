import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const take = resolve('tests/fixtures/shot-editor-tone.webm');

test.beforeEach(async ({ page, baseURL }) => {
  // Simulate dismissing the app’s unrelated marketing popup before opening the editor.
  await page.addInitScript(() => localStorage.setItem('animref:bf-popup-2026-dismissed', Date.now().toString()));
  const origin = new URL(baseURL!).origin;
  await page.route(/^https?:/, (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
});

test('previews a local take and downloads a trimmed WebM @mobile', async ({ page }, testInfo) => {
  await page.goto('/shot-editor');
  await page.getByLabel('Select local take').setInputFiles(take);
  const video = page.getByLabel('Playblast preview');
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.duration)).toBeGreaterThan(1.5);
  const playhead = page.locator('#shot-scrub');
  await playhead.fill('0.5');
  await page.getByRole('button', { name: 'Set In at playhead' }).click();
  await playhead.fill('1.25');
  await page.getByRole('button', { name: 'Set Out at playhead' }).click();
  await expect(page.getByText('Selected:')).toContainText('00:00.750');

  await page.getByRole('button', { name: 'Preview' }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  const exportButton = page.getByRole('button', { name: 'Prepare WebM' });
  if (await exportButton.isDisabled()) {
    await expect(page.getByText('This browser can preview and mark a range', { exact: false })).toBeVisible();
    return;
  }
  await exportButton.click();
  const downloadLink = page.getByRole('link', { name: 'Download WebM' });
  await expect(downloadLink).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), downloadLink.click()]);
  expect(download.suggestedFilename()).toBe('shot-editor-tone-trimmed.webm');
  const output = testInfo.outputPath(download.suggestedFilename());
  await download.saveAs(output);
  const bytes = await readFile(output);
  expect(bytes.subarray(0, 4).toString('hex')).toBe('1a45dfa3');
  expect(bytes.length).toBeGreaterThan(1_000);
});

test('keeps preview and trim available without capture support @mobile', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(HTMLMediaElement.prototype, 'captureStream', { value: undefined });
    Object.defineProperty(HTMLMediaElement.prototype, 'mozCaptureStream', { value: undefined });
  });
  await page.goto('/shot-editor');
  await page.getByLabel('Select local take').setInputFiles(take);
  await expect(page.getByRole('button', { name: 'Preview' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Set In at playhead' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Prepare WebM' })).toBeDisabled();
  await expect(page.getByText('This browser can preview and mark a range', { exact: false })).toBeVisible();
});
