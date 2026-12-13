import type { PortfolioItem } from './types';

type PortfolioShareSelection = { reelOnly?: boolean; itemId?: string };

export function parsePortfolioShareQuery(query: { view?: string | string[]; item?: string | string[] }): PortfolioShareSelection {
  return {
    reelOnly: query.view === 'reel',
    itemId: typeof query.item === 'string' && query.item.length > 0 && query.item.length <= 200 ? query.item : undefined,
  };
}

export function portfolioSharePath(slug: string, selection: PortfolioShareSelection = {}): string {
  const params = new URLSearchParams();
  if (selection.reelOnly) params.set('view', 'reel');
  if (selection.itemId) params.set('item', selection.itemId);
  return '/' + encodeURIComponent(slug) + (params.size ? '?' + params.toString() : '');
}

export function getSharedPortfolioItem(items: readonly PortfolioItem[], itemId?: string): PortfolioItem | null {
  return (itemId && items.find(item => item.id === itemId)) || null;
}

function isVideo(item: PortfolioItem): boolean {
  return item.mediaType === 'video_file' || item.mediaType === 'video_url';
}

function hasRemoteMedia(item: PortfolioItem): boolean {
  try {
    const url = new URL(item.mediaUrl);
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function getRecruiterPortfolioItems(publicItems: readonly PortfolioItem[]): PortfolioItem[] {
  return publicItems
    .filter(item => item.type === 'portfolio' && hasRemoteMedia(item))
    .sort((a, b) =>
      Number(isVideo(b)) - Number(isVideo(a))
      || Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured))
      || (a.sortIndex ?? Number.MAX_SAFE_INTEGER) - (b.sortIndex ?? Number.MAX_SAFE_INTEGER),
    );
}
