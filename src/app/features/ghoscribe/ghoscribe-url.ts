/** Build a GHOScribe launch URL. Only the opaque appointment ID is variable. */
export function buildGhoScribeUrl(idAlt: string | number): string {
  const id = String(idAlt ?? '').trim();
  if (!id || id.length > 256) {
    throw new Error('A valid GHOScribe IDAlt (1-256 characters) is required.');
  }

  // Never accept an arbitrary URL from the caller. The trusted origin is fixed.
  const url = new URL('https://scribe.ghoapps.com/');
  url.searchParams.set('id', id);
  return url.toString();
}
