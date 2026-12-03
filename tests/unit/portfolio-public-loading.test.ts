import { afterEach, describe, expect, it, vi } from 'vitest';
import { getUserPortfolioItems } from '@/lib/portfolio-service';

const mocked = vi.hoisted(() => ({ getDocs: vi.fn(), write: vi.fn() }));
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(), query: vi.fn(), where: vi.fn(), getDocs: mocked.getDocs,
  setDoc: mocked.write, updateDoc: mocked.write,
}));
vi.mock('@/lib/firebase', () => ({ db: {}, storage: {}, auth: { currentUser: null } }));

describe('public portfolio loading', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('does not read or migrate a browser-only portfolio draft on a public profile', async () => {
    const localRead = vi.fn(() => JSON.stringify([{ id: 'draft', userId: 'owner' }]));
    vi.stubGlobal('window', {});
    vi.stubGlobal('localStorage', { getItem: localRead });
    mocked.getDocs.mockResolvedValue({
      docs: [{ id: 'published', data: () => ({ userId: 'owner', createdAt: 10 }) }],
    });

    expect((await getUserPortfolioItems('owner', { publicOnly: true })).map(item => item.id)).toEqual(['published']);
    expect(localRead).not.toHaveBeenCalled();
    expect(mocked.write).not.toHaveBeenCalled();
  });

  it('keeps the browser recovery path available to the owner workspace', async () => {
    const localRead = vi.fn(() => null);
    vi.stubGlobal('window', {});
    vi.stubGlobal('localStorage', { getItem: localRead });
    mocked.getDocs.mockResolvedValue({ docs: [] });

    expect(await getUserPortfolioItems('owner')).toEqual([]);
    expect(localRead).toHaveBeenCalledWith('local_portfolio_items_owner');
  });
});
