import { readFileSync, statSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { resolve, join } from 'node:path';
import { createGateway } from './gateway.mjs';

const directory = resolve(process.argv[2] ?? '');
const path = join(directory, 'settings.json');
if ((statSync(path).mode & 0o077) !== 0) throw new Error('Protect settings.json with chmod 600.');
const settings = JSON.parse(readFileSync(path, 'utf8'));
if (
  !Object.values(networkInterfaces())
    .flat()
    .some((n) => n?.address === settings.host)
)
  throw new Error('The Mac address changed. Prepare a fresh certificate for this Wi-Fi address.');
if (!/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(settings.host))
  throw new Error('Only a private Wi-Fi address is supported.');
if (settings.port !== 3443 || settings.upstreamPort !== 3002 || settings.password?.length < 20)
  throw new Error('Invalid phone-test settings.');
const expiresAt = Date.now() + 2 * 60 * 60 * 1000;
const server = createGateway({
  ...settings,
  expiresAt,
  key: readFileSync(join(directory, 'server.key')),
  cert: readFileSync(join(directory, 'server.pem')),
});
server.listen(settings.port, settings.host, () => {
  console.log(
    `Private Wi-Fi HTTPS test listening on ${settings.host}:${settings.port}; stops after two hours.`,
  );
  console.log(`Read credentials privately in ${join(directory, 'ACCESS-DETAILS.txt')}`);
});
const stop = () => {
  server.close();
  server.closeAllConnections();
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
server.on('error', () => {
  console.error('Phone-test listener could not start. Check the address and port.');
  process.exitCode = 1;
});
