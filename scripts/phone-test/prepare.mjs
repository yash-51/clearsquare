import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync, unlinkSync, chmodSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { resolve, join } from 'node:path';

const host = process.argv[2];
const publicId = process.argv[3];
const privateIp = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;
if (
  !host ||
  !privateIp.test(host) ||
  !Object.values(networkInterfaces())
    .flat()
    .some((n) => n?.address === host)
)
  throw new Error("Supply this Mac's current private IPv4 address.");
if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(publicId ?? ''))
  throw new Error('Supply the published buyer project ID.');
const directory = resolve('tmp/phone-test', new Date().toISOString().replace(/[:.]/g, '-'));
mkdirSync(directory, { recursive: true, mode: 0o700 });
const config = join(directory, 'certificate.cnf');
writeFileSync(
  config,
  `[req]\nprompt=no\ndistinguished_name=dn\nx509_extensions=ca\n[dn]\nCN=ApexPlot temporary phone test\n[ca]\nbasicConstraints=critical,CA:TRUE,pathlen:0\nkeyUsage=critical,keyCertSign,cRLSign\n[leaf]\nbasicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=IP:${host},IP:127.0.0.1,DNS:localhost\n`,
  { mode: 0o600 },
);
const openssl = (...args) =>
  execFileSync('/usr/bin/openssl', args, { cwd: directory, stdio: 'pipe' });
try {
  openssl(
    'req',
    '-x509',
    '-newkey',
    'rsa:2048',
    '-nodes',
    '-days',
    '2',
    '-sha256',
    '-keyout',
    'ca.key',
    '-out',
    'root.pem',
    '-config',
    config,
  );
  openssl(
    'req',
    '-new',
    '-newkey',
    'rsa:2048',
    '-nodes',
    '-sha256',
    '-keyout',
    'server.key',
    '-out',
    'server.csr',
    '-subj',
    '/CN=ApexPlot phone test',
  );
  openssl(
    'x509',
    '-req',
    '-in',
    'server.csr',
    '-CA',
    'root.pem',
    '-CAkey',
    'ca.key',
    '-CAcreateserial',
    '-days',
    '2',
    '-sha256',
    '-extfile',
    config,
    '-extensions',
    'leaf',
    '-out',
    'server.pem',
  );
  openssl('x509', '-in', 'root.pem', '-outform', 'der', '-out', 'ApexPlot-Phone-Test.cer');
} finally {
  // No further certificates can be issued with this disposable authority.
  try {
    unlinkSync(join(directory, 'ca.key'));
  } catch {}
}
chmodSync(join(directory, 'server.key'), 0o600);
const password = randomBytes(18).toString('base64url');
const settings = { host, port: 3443, publicId, password, upstreamPort: 3002 };
writeFileSync(join(directory, 'settings.json'), JSON.stringify(settings, null, 2), { mode: 0o600 });
writeFileSync(
  join(directory, 'ACCESS-DETAILS.txt'),
  `ApexPlot private Wi-Fi phone test\n\nURL: https://${host}:3443/p/${publicId}\nUsername: tester\nPassword: ${password}\n\nThe gateway stops after two hours. Certificates expire after two days.\nTransfer ONLY ApexPlot-Phone-Test.cer to your own test phones.\nNever transfer server.key or settings.json. Remove certificate trust after testing.\n`,
  { mode: 0o600 },
);
const fingerprint = openssl('x509', '-in', 'root.pem', '-fingerprint', '-sha256', '-noout')
  .toString()
  .trim();
writeFileSync(join(directory, 'certificate-fingerprint.txt'), fingerprint + '\n');
console.log(
  JSON.stringify(
    {
      prepared: directory,
      host,
      port: 3443,
      certificateFingerprint: fingerprint,
      installedTrust: false,
      listening: false,
      credentialsFile: join(directory, 'ACCESS-DETAILS.txt'),
    },
    null,
    2,
  ),
);
