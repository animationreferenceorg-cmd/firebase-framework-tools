/** Auth stays on this site; the return target is derived from the loaded clip. */
export function clipSaveAuthHref(clipId: string, signUp = false): string {
  const query = new URLSearchParams();
  if (signUp) query.set('tab', 'sign-up');
  query.set('redirect', `/clip/${encodeURIComponent(clipId)}?save=1`);
  return `/login?${query.toString()}`;
}

/** Consume only the save intent so refreshes don't reopen a dismissed dialog. */
export function consumeClipSaveIntent(url: URL): string | null {
  if (url.searchParams.get('save') !== '1') return null;
  url.searchParams.delete('save');
  return `${url.pathname}${url.search}${url.hash}`;
}
