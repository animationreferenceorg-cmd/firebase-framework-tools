import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';

const ALLOWED_DOWNLOADS = new Set([
  'animref_blender_addon.zip',
  'animref_maya_plugin.zip',
  'animation-reference-clip-save.zip',
]);

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  if (!filename || !ALLOWED_DOWNLOADS.has(filename)) {
    return NextResponse.json({ error: 'Download not found' }, { status: 404 });
  }

  const candidatePaths = [
    path.join(process.cwd(), 'public', 'downloads', filename),
    path.join(process.cwd(), '.next', 'standalone', 'public', 'downloads', filename),
  ];

  for (const filePath of candidatePaths) {
    try {
      const data = await fs.readFile(filePath);
      return new NextResponse(data, {
        status: 200,
        headers: {
          'Content-Type': 'application/zip',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Content-Length': String(data.byteLength),
          'Cache-Control': 'public, max-age=300, must-revalidate',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    } catch {
      // Try next candidate path
    }
  }

  return NextResponse.json({ error: 'Plugin archive missing on server' }, { status: 404 });
}
