import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getUserProfileByUsernameOrId } from '@/lib/firestore';
import { getUserPortfolioItems } from '@/lib/portfolio-service';
import { UsernamePublicProfileClient } from '@/components/portfolio/UsernamePublicProfileClient';
import { getRecruiterPortfolioItems, parsePortfolioShareQuery } from '@/lib/portfolio-showcase';
import type { PortfolioItem } from '@/lib/types';

export const dynamic = 'force-dynamic';

type PageProps = {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ view?: string | string[]; item?: string | string[] }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { username } = await params;
  if (!username || username.includes('.') || username.startsWith('_') || username.startsWith('.')) {
    return { title: 'Page Not Found', robots: { index: false } };
  }
  const profile = await getUserProfileByUsernameOrId(username);
  if (!profile) {
    return { title: 'Page Not Found', robots: { index: false } };
  }
  const name = profile.displayName || profile.username || username;
  return {
    title: `${name} — Animation Portfolio`,
    description: profile.bio || `Explore the animation portfolio and shot breakdown of ${name}. Frame-by-frame reels and study reference.`,
  };
}

export default async function UsernamePublicProfilePage({ params, searchParams }: PageProps) {
  const [{ username }, query] = await Promise.all([params, searchParams]);
  const { reelOnly, itemId } = parsePortfolioShareQuery(query);
  if (!username || username.includes('.') || username.startsWith('_') || username.startsWith('.')) {
    notFound();
  }

  const [profile, itemsByUsername] = await Promise.all([
    getUserProfileByUsernameOrId(username),
    getUserPortfolioItems(username, { publicOnly: true }),
  ]);

  let items = itemsByUsername || [];
  if (profile?.uid && profile.uid !== username) {
    const itemsByUid = await getUserPortfolioItems(profile.uid, { publicOnly: true });
    const map = new Map<string, PortfolioItem>();
    [...items, ...itemsByUid].forEach((i) => i?.id && map.set(i.id, i));
    items = Array.from(map.values());
  }

  if (!profile && items.length === 0) {
    notFound();
  }

  return (
    <UsernamePublicProfileClient
      key={JSON.stringify([username, reelOnly, itemId])}
      rawUsername={username}
      reelOnly={reelOnly}
      sharedItemId={itemId}
      initialProfile={profile}
      initialItems={reelOnly ? getRecruiterPortfolioItems(items) : items}
    />
  );
}
