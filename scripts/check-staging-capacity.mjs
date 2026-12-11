// Set CLEARSQUARE_STAGING_URL and pipe in an untracked JSON array of staging sessions.
// Each entry has role ("admin", "owner", or "sales"), cookie, and projectId.
// Sessions use separate synthetic accounts and may use fake projects in a separate database.
import { readFileSync } from 'node:fs';
import { setTimeout as pause } from 'node:timers/promises';

const origin = new URL(process.env.CLEARSQUARE_STAGING_URL ?? '');
if (
  origin.protocol !== 'https:' ||
  origin.pathname !== '/' ||
  origin.search ||
  origin.hash ||
  origin.username ||
  origin.password ||
  ['clearsquare.in', 'www.clearsquare.in'].includes(origin.hostname)
) {
  throw new Error('Provide the HTTPS origin of an isolated ClearSquare staging deployment.');
}

const sessions = JSON.parse(readFileSync(0, 'utf8'));
const roles = ['admin', 'owner', 'sales'];
if (
  !Array.isArray(sessions) ||
  sessions.some(
    (session) =>
      !session ||
      !roles.includes(session.role) ||
      typeof session.cookie !== 'string' ||
      !session.cookie.trim() ||
      /[\r\n]/.test(session.cookie) ||
      typeof session.projectId !== 'string' ||
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(session.projectId),
  )
)
  throw new Error('Staging sessions must have a role, session cookie, and project UUID.');
if (new Set(sessions.map(({ cookie }) => cookie)).size !== sessions.length)
  throw new Error('Use a distinct staging session for every test account.');
const owners = sessions.filter(({ role }) => role === 'owner');
const staff = sessions.filter(({ role }) => role !== 'owner');
if (
  owners.length < 100 ||
  !staff.some(({ role }) => role === 'admin') ||
  !staff.some(({ role }) => role === 'sales')
) {
  throw new Error('Provide at least 100 developer owner sessions plus admin and sales sessions.');
}

function pages({ role, projectId }) {
  const project = `/dashboard/projects/${projectId}`;
  return [
    ['/dashboard/projects', 200],
    ['/dashboard/team', role === 'sales' ? 404 : 200],
    ['/dashboard/organisations', role === 'admin' ? 200 : 404],
    [project, 200],
    [`${project}/inventory`, 200],
    [`${project}/pricing`, 200],
    [`${project}/enquiries`, 200],
  ];
}

async function visit(path, expected, cookie, role) {
  const start = performance.now();
  try {
    const response = await fetch(new URL(path, origin), {
      headers: { cookie },
      redirect: 'manual',
      signal: AbortSignal.timeout(15_000),
    });
    const body = await response.text();
    const cpuLimit = /\bError 1102\b|Worker exceeded resource limits/i.test(body);
    const streamedNotFound =
      response.status === 200 &&
      /<meta name="robots" content="noindex"\s*\/?>(?=[\s\S]*404: This page could not be found)/i.test(
        body,
      );
    return {
      role,
      expected,
      status: streamedNotFound ? 404 : response.status,
      ms: Math.round(performance.now() - start),
      cpuLimit,
    };
  } catch {
    return {
      role,
      expected,
      status: 0,
      ms: Math.round(performance.now() - start),
      cpuLimit: false,
    };
  }
}

for (const count of [10, 25, 100]) {
  const active = [...owners.slice(0, count), ...staff];
  const results = (
    await Promise.all(
      active.map(async (session) => {
        const visits = [];
        for (const [path, expected] of pages(session)) {
          visits.push(await visit(path, expected, session.cookie, session.role));
        }
        return visits;
      }),
    )
  ).flat();

  const byRole = Object.fromEntries(
    roles.map((role) => {
      const own = results.filter((result) => result.role === role);
      const times = own.map(({ ms }) => ms).sort((a, b) => a - b);
      return [
        role,
        {
          requests: own.length,
          p95Ms: times[Math.ceil(times.length * 0.95) - 1],
          unexpectedResponses: own.filter(({ status, expected }) => status !== expected).length,
          workerLimitErrors: own.filter(({ cpuLimit }) => cpuLimit).length,
        },
      ];
    }),
  );
  console.log(JSON.stringify({ developerOwners: count, totalSessions: active.length, byRole }));
  if (results.some(({ status, expected, cpuLimit }) => status !== expected || cpuLimit)) {
    process.exitCode = 1;
    break;
  }
  if (count < 100) await pause(2_000);
}
