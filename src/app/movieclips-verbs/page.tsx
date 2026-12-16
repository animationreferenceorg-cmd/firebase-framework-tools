import type { Metadata } from 'next';
import { MovieclipsVerbsClient } from './MovieclipsVerbsClient';

export const metadata: Metadata = {
  title: 'Movieclips Action & Verb References (Unlisted) | AnimationReference.org',
  description: 'Unlisted curator preview of Movieclips YouTube action and verb animation references.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function MovieclipsVerbsPage() {
  return <MovieclipsVerbsClient />;
}
