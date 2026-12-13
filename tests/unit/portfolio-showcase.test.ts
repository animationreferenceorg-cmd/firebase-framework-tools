import { describe, expect, it } from 'vitest';
import type { PortfolioItem } from '@/lib/types';
import { getRecruiterPortfolioItems, getSharedPortfolioItem, parsePortfolioShareQuery, portfolioSharePath } from '@/lib/portfolio-showcase';

function sample(id: string, settings: Partial<PortfolioItem> = {}): PortfolioItem {
  return {
    id, userId: 'animator', authorName: 'Animator', title: id, type: 'portfolio',
    mediaType: 'video_file', mediaUrl: 'https://cdn.example.com/reel.mp4',
    tags: [], software: [], createdAt: 0, updatedAt: 0, ...settings,
  };
}

describe('portfolio recruiter view', () => {
  it('keeps finished public media, orders featured videos first, and leaves source order untouched', () => {
    const source = [
      sample('still', { mediaType: 'image', isFeatured: true }),
      sample('second-video', { sortIndex: 30 }),
      sample('first-video', { isFeatured: true, sortIndex: 60 }),
      sample('wip', { type: 'wip', isFeatured: true }),
      sample('local', { mediaUrl: 'blob:https://example.com/preview' }),
      sample('credential', { mediaUrl: 'https://user:password@cdn.example.com/video' }),
    ];
    expect(getRecruiterPortfolioItems(source).map(item => item.id)).toEqual(['first-video', 'second-video', 'still']);
    expect(source[0].id).toBe('still');
  });

  it('only opens IDs provided by the caller’s public item list', () => {
    const target = sample('reel');
    expect(getSharedPortfolioItem([target], 'reel')).toEqual(target);
    expect(getSharedPortfolioItem([target], 'other-profile-item')).toBeNull();
    expect(getSharedPortfolioItem([target])).toBeNull();
  });

  it('round-trips a recruiter shot link and rejects ambiguous query values', () => {
    const path = portfolioSharePath('artist', { reelOnly: true, itemId: 'clip+#' });
    expect(path).toBe('/artist?view=reel&item=clip%2B%23');
    const query = new URL(path, 'https://animationreference.org').searchParams;
    expect(parsePortfolioShareQuery({ view: query.get('view')!, item: query.get('item')! })).toEqual({ reelOnly: true, itemId: 'clip+#' });
    expect(parsePortfolioShareQuery({ view: ['reel', 'profile'], item: ['one', 'two'] })).toEqual({ reelOnly: false, itemId: undefined });
  });
});
