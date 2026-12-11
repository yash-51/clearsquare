import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import https from 'node:https';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createGateway } from './gateway.mjs';

const directory = process.env.PHONE_TEST_FIXTURE_DIR;
test(
  'verified TLS, password, route/origin guards and credential stripping protect the upstream',
  {
    skip: !directory,
  },
  async () => {
    const settings = JSON.parse(readFileSync(join(directory, 'settings.json'), 'utf8'));
    const observed = [];
    const upstream = http.createServer((request, response) => {
      observed.push({ url: request.url, headers: request.headers });
      response.setHeader('Set-Cookie', 'private-upstream-cookie=must-not-leave');
      response.end('upstream-ok');
    });
    const listen = (server) =>
      new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', () => resolve(server.address().port));
      });
    const stop = (server) =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      });
    const upstreamPort = await listen(upstream);
    const gateway = createGateway({
      ...settings,
      upstreamPort,
      expiresAt: Date.now() + 60_000,
      key: readFileSync(join(directory, 'server.key')),
      cert: readFileSync(join(directory, 'server.pem')),
    });
    try {
      const port = await listen(gateway);
      const authority = `${settings.host}:${settings.port}`;
      const origin = `https://${authority}`;
      const authorization = `Basic ${Buffer.from(`tester:${settings.password}`).toString('base64')}`;
      const request = (path, headers = {}, method = 'GET') =>
        new Promise((resolve, reject) => {
          const req = https.request(
            {
              hostname: '127.0.0.1',
              servername: 'localhost',
              port,
              path,
              method,
              ca: readFileSync(join(directory, 'root.pem')),
              rejectUnauthorized: true,
              headers: { host: authority, authorization, ...headers },
            },
            (response) => {
              const parts = [];
              response.on('data', (chunk) => parts.push(chunk));
              response.on('end', () =>
                resolve({
                  status: response.statusCode,
                  headers: response.headers,
                  body: Buffer.concat(parts).toString(),
                }),
              );
            },
          );
          req.on('error', reject);
          req.end();
        });
      assert.equal((await request('/__phone_test/health')).status, 200);
      assert.equal((await request('/__phone_test/health', { authorization: '' })).status, 401);
      assert.equal((await request('/dashboard/projects')).status, 404);
      assert.equal((await request('/.env.local')).status, 404);
      assert.equal(
        (await request('/__phone_test/health', { host: 'attacker.example' })).status,
        421,
      );
      const path = `/p/${settings.publicId}`;
      assert.equal(
        (await request(path, { origin: 'https://attacker.example' }, 'POST')).status,
        403,
      );
      const passed = await request(
        path,
        {
          cookie: 'sb-test=private',
          'x-forwarded-for': 'attacker',
          'x-forwarded-host': 'attacker.example',
          origin,
        },
        'POST',
      );
      assert.equal(passed.status, 200);
      assert.equal(passed.body, 'upstream-ok');
      assert.equal(passed.headers['set-cookie'], undefined);
      assert.equal(observed.length, 1);
      assert.equal(observed[0].headers.authorization, undefined);
      assert.equal(observed[0].headers.cookie, undefined);
      assert.equal(observed[0].headers['x-forwarded-for'], undefined);
      assert.equal(observed[0].headers.host, authority);
      assert.equal(observed[0].headers['x-forwarded-host'], authority);
      assert.equal(observed[0].headers['x-forwarded-proto'], 'https');
    } finally {
      await stop(gateway);
      await stop(upstream);
    }
  },
);
