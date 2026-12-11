import http from 'node:http';
import https from 'node:https';
import { createHash, timingSafeEqual } from 'node:crypto';

const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const hash = (value) => createHash('sha256').update(value).digest();

/** Only one public buyer edition and its required resources cross this gateway. */
export function permittedRequest(rawPath, method, publicId) {
  if (!new RegExp(`^${uuid}$`, 'i').test(publicId)) return false;
  if (!rawPath?.startsWith('/') || rawPath.startsWith('//')) return false;
  let path;
  try {
    path = decodeURIComponent(rawPath.split('?')[0]);
  } catch {
    return false;
  }
  if (/[\\%\x00-\x1f]/.test(path) || path.split('/').some((p) => p === '.' || p === '..'))
    return false;
  const read = method === 'GET' || method === 'HEAD';
  if (read && (path === '/' || path === '/__phone_test/health')) return true;
  if (path.startsWith('/_next/static/') && !path.endsWith('.map')) return read;
  const root = `/p/${publicId}`;
  if (path === root || path === `${root}/`) return read || method === 'POST';
  if (path === `${root}/inventory`) return read;
  if (new RegExp(`^${root}/assets/${uuid}$`, 'i').test(path)) return read;
  if ([`${root}/map/session`, `${root}/map/credits`].includes(path)) return method === 'POST';
  return read && new RegExp(`^${root}/map/tiles/\\d{1,8}/\\d{1,8}/\\d{1,8}$`).test(path);
}

export function authenticated(header, password) {
  if (typeof header !== 'string' || !/^Basic [A-Za-z0-9+/=]+$/.test(header)) return false;
  return timingSafeEqual(hash(Buffer.from(header.slice(6), 'base64')), hash(`tester:${password}`));
}

export function createGateway({
  host,
  port,
  publicId,
  password,
  key,
  cert,
  expiresAt,
  upstreamPort,
}) {
  const authority = `${host}:${port}`;
  const origin = `https://${authority}`;
  const headers = {
    'Cache-Control': 'private, no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "frame-ancestors 'none'",
  };
  const server = https.createServer({ key, cert, minVersion: 'TLSv1.2' }, (request, response) => {
    const fail = (status, message, extra = {}) => {
      response.writeHead(status, {
        ...headers,
        ...extra,
        'Content-Type': 'text/plain; charset=utf-8',
      });
      response.end(message);
    };
    if (Date.now() >= expiresAt) return fail(410, 'This phone test has ended.');
    if (request.headers.host !== authority) return fail(421, 'Unexpected test host.');
    if (!authenticated(request.headers.authorization, password))
      return fail(401, 'Use the temporary phone-test credentials.', {
        'WWW-Authenticate': 'Basic realm="ApexPlot private phone test", charset="UTF-8"',
      });
    if (!permittedRequest(request.url, request.method, publicId))
      return fail(404, 'Not available.');
    if (request.method === 'POST' && request.headers.origin !== origin)
      return fail(403, 'Open the test link before submitting.');
    const length = Number(request.headers['content-length'] ?? 0);
    if (!Number.isSafeInteger(length) || length < 0 || length > 2 * 1024 * 1024)
      return fail(413, 'Request too large.');
    if (request.url === '/__phone_test/health')
      return fail(200, 'ApexPlot phone test ready. HTTPS and access password are enabled.');
    if (request.url === '/') {
      response.writeHead(302, { ...headers, Location: `/p/${publicId}` });
      return response.end();
    }
    const outgoing = { ...request.headers };
    for (const name of Object.keys(outgoing)) {
      if (
        [
          'authorization',
          'cookie',
          'connection',
          'upgrade',
          'forwarded',
          'proxy-authorization',
          'te',
          'trailer',
          'transfer-encoding',
        ].includes(name) ||
        name.startsWith('x-forwarded-')
      )
        delete outgoing[name];
    }
    outgoing.host = authority;
    outgoing['x-forwarded-proto'] = 'https';
    outgoing['x-forwarded-host'] = authority;
    const proxy = http.request(
      {
        hostname: '127.0.0.1',
        port: upstreamPort,
        path: request.url,
        method: request.method,
        headers: outgoing,
        timeout: 45_000,
      },
      (upstream) => {
        const resultHeaders = { ...upstream.headers, ...headers };
        delete resultHeaders['set-cookie'];
        delete resultHeaders['connection'];
        delete resultHeaders['transfer-encoding'];
        response.writeHead(upstream.statusCode ?? 502, resultHeaders);
        upstream.on('error', () => response.destroy());
        upstream.pipe(response);
      },
    );
    let bytes = 0;
    request.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > 2 * 1024 * 1024) {
        proxy.destroy();
        request.destroy();
      }
    });
    request.on('aborted', () => proxy.destroy());
    response.on('close', () => {
      if (!response.writableEnded) proxy.destroy();
    });
    proxy.on('timeout', () => proxy.destroy());
    proxy.on('error', () => {
      if (!response.headersSent) fail(502, 'The local test application is unavailable.');
      else response.destroy();
    });
    request.pipe(proxy);
  });
  server.headersTimeout = 15_000;
  server.requestTimeout = 60_000;
  const expiry = setTimeout(
    () => {
      server.close();
      server.closeAllConnections();
    },
    Math.max(0, expiresAt - Date.now()),
  );
  expiry.unref();
  server.once('close', () => clearTimeout(expiry));
  return server;
}
