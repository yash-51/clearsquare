# Private Wi-Fi buyer testing

Prepared 15 November 2026. This workflow tests the public buyer page on actual phones using HTTPS, without deploying to a host or creating an internet tunnel. It is separate from production deployment and developer/sales mobile testing.

## What the setup does

- Serves an optimized production build on loopback port 3002 behind a temporary HTTPS gateway on the Mac's specific private Wi-Fi address, port 3443.
- Requires independent HTTP Basic credentials before forwarding requests. Credentials and TLS private keys stay in the ignored, owner-readable `tmp/phone-test/` directory and are not printed by the scripts.
- Allows one published buyer project's page, assets, inventory, map endpoints and required Next static assets. Blocks dashboard, login, private previews, notification-worker endpoints, source maps and other projects.
- Strips authorization and cookies before forwarding, rejects unexpected Host values and cross-origin submissions, and stops the gateway after two hours.
- Creates a two-day test certificate authority and server certificate. The authority's private signing key is removed immediately after signing; nothing is installed in the Mac's certificate trust store.

The phone must explicitly trust the generated authority for its browser to accept this local HTTPS connection. That adds a trust anchor to the phone; the owner must approve and perform installation, then remove it after testing. Do not bypass a browser certificate warning. A trusted network alone is not a substitute for HTTPS or an access password. Do not enable router forwarding or expose port 3443 through an internet tunnel.

The existing development process may already listen on all interfaces because package scripts use `0.0.0.0`. Before enabling the phone gateway, rebind that specific development process to `127.0.0.1` so it does not provide an unprotected parallel LAN entry. Confirm the current process and preserve unrelated work; do not kill arbitrary Node processes.

## Prepare and validate

Use Node 24 and the repository root. Replace the private address and public project UUID with the intended values.

```sh
node scripts/phone-test/prepare.mjs 192.168.0.109 82d4e9cc-b7f7-4c82-813b-02876a139d5b
```

The preparation command prints the generated directory and certificate fingerprint, never the password. It opens no listener. Use its directory as `PHONE_TEST_FIXTURE_DIR` for the loopback-only integration check:

```sh
PHONE_TEST_FIXTURE_DIR=tmp/phone-test/GENERATED-DIRECTORY node --test scripts/phone-test/*.test.mjs
node node_modules/next/dist/bin/next build --webpack
```

Four checks passed with real TLS certificate validation on 15 November. They cover route/method boundaries, traversal, access-password rejection, Host/Origin checks, and stripping credentials/cookies before forwarding. The production build and its TypeScript check also passed. Phone/browser acceptance of the certificate is not proven by these checks.

## Enable after owner approval

1. Confirm both phones and Mac use the same trusted Wi-Fi; identify whether its router isolates clients. Do not change router/firewall settings silently.
2. Rebind only the existing development server to loopback if needed. Start the newly built production server separately:

```sh
node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3002
```

3. Start the gateway with the directory returned by preparation:

```sh
node scripts/phone-test/start.mjs tmp/phone-test/GENERATED-DIRECTORY
```

4. Verify the HTTPS health endpoint using the generated CA, then test 401 without credentials, successful buyer load with credentials, rejection of private routes, and public map/inventory/form behavior. Do not use `curl -k`, disable TLS validation, or install the root CA on the Mac just for testing.
5. Transfer **only** `ApexPlot-Phone-Test.cer` to the owner's test phone, using a private method such as AirDrop/USB. Never transfer `server.key`, `settings.json` or the whole generated directory. Confirm the certificate name and fingerprint against `certificate-fingerprint.txt`.
6. The owner installs/trusts the certificate manually and reads the temporary username/password privately from `ACCESS-DETAILS.txt`. The HTTPS URL is in that same file. Never put credentials in query strings, screenshots, source or logs.

iPhone/iPad: install the certificate profile, then enable its SSL trust in Settings → General → About → Certificate Trust Settings. See [Apple's manual certificate trust instructions](https://support.apple.com/en-us/102390). Android: install the CA certificate through the phone's security/credential settings; labels vary by manufacturer. See [Google's certificate installation/removal instructions](https://support.google.com/pixelphone/answer/2844832?hl=en). Only enable the specifically generated ApexPlot authority.

The website is available only while this Mac remains awake, on the same Wi-Fi address, with the local production server and gateway running. If the private address changes or certificates expire, stop the gateway and prepare a fresh set. Testing still uses the development backend, saved inventory, Google requests and normal enquiry limits. Do not claim production isolation or create leads with another person's real details.

## Stop and clean up

Stop the gateway and port-3002 production process using Ctrl+C (or their recorded process IDs). Verify neither port 3443 nor 3002 is listening. Leave ordinary desktop development loopback-only. Remove the ApexPlot certificate profile/trust from every test phone, and remove the generated TLS key/settings directory when no longer needed. Certificate expiry does not itself remove a phone's installed trust profile.

No public DNS, Supabase email redirect, router forwarding or production email configuration is required for this buyer-only local check. Any future internet-accessible link or expanded authenticated mobile testing requires a separate review of exposure and allowed routes.
