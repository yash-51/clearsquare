type FetchTiming = { endpoint: string; method: string; status: number; durationMs: number };

/** Optional diagnostics: never report URLs, query parameters, headers, tokens or bodies. */
export function timedFetch(
  fetcher: typeof fetch,
  report: (timing: FetchTiming) => void,
): typeof fetch {
  return async (input, init) => {
    const start = performance.now();
    const url = new URL(input instanceof Request ? input.url : String(input));
    const path = url.pathname;
    const endpoint = /^\/rest\/v1\/(?:rpc\/)?[a-z_]+$/.test(path)
      ? path.replace('/rest/v1/', '')
      : path === '/auth/v1/user'
        ? 'auth/user'
        : 'other';
    let status = 0;
    try {
      const response = await fetcher(input, init);
      status = response.status;
      return response;
    } finally {
      report({
        endpoint,
        method: init?.method ?? (input instanceof Request ? input.method : 'GET'),
        status,
        durationMs: Math.round(performance.now() - start),
      });
    }
  };
}
