import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
process.chdir(projectRoot);
try {
  process.loadEnvFile('.env.local');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
if (!process.env.SUPABASE_MAP_SERVER_KEY?.trim()) {
  console.error(
    'Set SUPABASE_MAP_SERVER_KEY in the local environment before starting the buyer monitor.',
  );
  process.exit(1);
}

const secret = randomBytes(32).toString('hex');
const port = '3001';
const interval = 30 * 60_000;
const stop = new AbortController();
const app = spawn(
  process.execPath,
  [
    'node_modules/next/dist/bin/next',
    'dev',
    '--webpack',
    '--hostname',
    '127.0.0.1',
    '--port',
    port,
  ],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      OPERATIONS_CHECK_SECRET: secret,
    },
  },
);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    stop.abort();
    app.kill(signal);
  });
}
app.on('exit', (code) => {
  stop.abort();
  process.exitCode = code ?? 0;
});
app.on('error', () => {
  stop.abort();
  process.exitCode = 1;
});

async function tick() {
  const response = await fetch(`http://127.0.0.1:${port}/api/internal/buyer-checks`, {
    method: 'POST',
    redirect: 'error',
    headers: { Authorization: `Bearer ${secret}` },
    signal: AbortSignal.any([AbortSignal.timeout(95_000), stop.signal]),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`worker HTTP ${response.status}`);
  }
  const { checked, writeErrors } = await response.json();
  console.log(
    `[${new Date().toISOString()}] Buyer checks recorded: ${checked}. Write errors: ${writeErrors}.`,
  );
}

let initial = true;
const startupDeadline = Date.now() + 30_000;
try {
  while (!stop.signal.aborted) {
    const started = Date.now();
    try {
      await tick();
    } catch (error) {
      if (stop.signal.aborted) break;
      if (initial && error.cause?.code === 'ECONNREFUSED' && Date.now() < startupDeadline) {
        await delay(1000, undefined, { signal: stop.signal });
        continue;
      }
      console.error(`[${new Date().toISOString()}] Buyer check request failed: ${error.message}`);
    }
    initial = false;
    await delay(Math.max(0, interval - (Date.now() - started)), undefined, { signal: stop.signal });
  }
} catch (error) {
  if (!stop.signal.aborted) throw error;
}
