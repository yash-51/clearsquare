/** Next may bind to 0.0.0.0 behind a proxy. Compare the browser origin with the
 * request Host rather than the internal listening address. Never accept a suffix match.
 */
export function sameRequestOrigin(request: Pick<Request, 'headers'>) {
  const origin = request.headers.get('origin'),
    host = request.headers.get('host');
  if (!origin || !host) return false;
  try {
    const url = new URL(origin);
    return (
      ['https:', 'http:'].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      url.origin === origin &&
      url.host === host
    );
  } catch {
    return false;
  }
}
