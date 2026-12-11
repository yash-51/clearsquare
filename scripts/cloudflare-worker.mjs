import app from '../.open-next/worker.js';

export * from '../.open-next/worker.js';

export default {
  async fetch(request, env, context) {
    const response = await app.fetch(request, env, context);
    if (!new URL(request.url).hostname.endsWith('.workers.dev')) return response;

    const previewResponse = new Response(response.body, response);
    previewResponse.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return previewResponse;
  },

  async scheduled(_controller, env, context) {
    const secret = env.OPERATIONS_CHECK_SECRET?.trim();
    if (!secret || !env.APP_URL) throw new Error('Scheduled QR checks are not configured');

    const request = new Request(new URL('/api/internal/buyer-checks', env.APP_URL), {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret}` },
    });
    const response = await app.fetch(request, env, context);
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`Scheduled QR checks returned HTTP ${response.status}`);
    }

    const { checked } = await response.json();
    console.info('Scheduled QR checks completed', { checked });
  },
};
