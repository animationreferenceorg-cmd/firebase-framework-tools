import type { Metadata } from 'next';
import { ShotEditorClient } from '@/components/tools/ShotEditorClient';

export const metadata: Metadata = {
  title: 'Shot Editor',
  description: 'Trim and review animation playblasts locally. Choose a take, loop an In/Out range, and export a WebM without uploading your footage.',
  alternates: { canonical: '/shot-editor' },
};

export default function ShotEditorPage() {
  return <ShotEditorClient />;
}
