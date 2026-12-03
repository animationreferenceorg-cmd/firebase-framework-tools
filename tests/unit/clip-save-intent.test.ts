import { describe, expect, it } from 'vitest';
import { clipSaveAuthHref, consumeClipSaveIntent } from '../../src/lib/clip-save-intent';

describe('clip save intent', () => {
  it('returns sign-in and sign-up to the exact clip with the board picker intent', () => {
    const signIn = new URL(clipSaveAuthHref('clip-id'), 'https://animationreference.org');
    const signUp = new URL(clipSaveAuthHref('clip-id', true), 'https://animationreference.org');
    expect(signIn.pathname).toBe('/login');
    expect(signIn.searchParams.get('tab')).toBeNull();
    expect(signUp.searchParams.get('tab')).toBe('sign-up');
    expect(signIn.searchParams.get('redirect')).toBe('/clip/clip-id?save=1');
    expect(signUp.searchParams.get('redirect')).toBe('/clip/clip-id?save=1');
  });

  it('cannot inject a new query, path, or origin through a clip ID', () => {
    const signIn = new URL(clipSaveAuthHref('//host/path?save=0#x'), 'https://animationreference.org');
    expect(signIn.searchParams.get('redirect')).toBe('/clip/%2F%2Fhost%2Fpath%3Fsave%3D0%23x?save=1');
  });

  it('consumes an explicit intent once without removing other query parameters or the hash', () => {
    const url = new URL('https://animationreference.org/clip/one?utm_source=instagram&save=1#player');
    expect(consumeClipSaveIntent(url)).toBe('/clip/one?utm_source=instagram#player');
    expect(consumeClipSaveIntent(url)).toBeNull();
    expect(consumeClipSaveIntent(new URL('https://animationreference.org/clip/one?save=0'))).toBeNull();
  });
});
