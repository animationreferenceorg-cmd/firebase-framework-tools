import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const runtime = 'nodejs';

const INSTALLERS = {
  maya: 'animref_maya_plugin.zip',
  blender: 'animref_blender_addon.zip',
} as const;

export async function GET(_request: Request, context: { params: Promise<{ plugin: string }> }) {
  const { plugin } = await context.params;
  if (plugin !== 'maya' && plugin !== 'blender') {
    return Response.json({ error: 'Unknown plugin.' }, { status: 404 });
  }

  const name = INSTALLERS[plugin];
  const archive = await readFile(join(process.cwd(), 'public', 'downloads', name)).catch(() => null);
  if (!archive || archive.subarray(0, 4).toString('hex') !== '504b0304') {
    return Response.json(
      { error: 'Installer temporarily unavailable.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return new Response(new Uint8Array(archive), {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${name}"`,
      'Content-Length': String(archive.length),
      'Cache-Control': 'public, max-age=300, must-revalidate',
    },
  });
}
