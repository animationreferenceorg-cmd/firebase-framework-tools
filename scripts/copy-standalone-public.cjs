#!/usr/bin/env node
/**
 * Next.js `output: 'standalone'` does NOT automatically copy `public/` or `.next/static/`
 * into `.next/standalone/`. Firebase App Hosting runs `.next/standalone/server.js`, so
 * without this postbuild copy every file under `public/` (plugin ZIPs, promo images, etc.)
 * returns 404 or falls through to dynamic routes in production.
 */
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const distDir = process.env.NEXT_BUILD_DIR || '.next';
const standaloneDir = path.join(root, distDir, 'standalone');

if (!fs.existsSync(standaloneDir)) {
  console.log('[postbuild] No standalone directory found, skipping public copy.');
  process.exit(0);
}

const publicSrc = path.join(root, 'public');
const publicDest = path.join(standaloneDir, 'public');
if (fs.existsSync(publicSrc)) {
  fs.cpSync(publicSrc, publicDest, { recursive: true, force: true });
  console.log(`[postbuild] Copied public/ -> ${path.relative(root, publicDest)}`);
}

const staticSrc = path.join(root, distDir, 'static');
const staticDest = path.join(standaloneDir, distDir, 'static');
if (fs.existsSync(staticSrc)) {
  fs.cpSync(staticSrc, staticDest, { recursive: true, force: true });
  console.log(`[postbuild] Copied ${distDir}/static -> ${path.relative(root, staticDest)}`);
}
