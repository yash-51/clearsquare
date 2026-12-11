import { notFound } from 'next/navigation';
import Link from 'next/link';
import { requireAccess } from '@/features/auth/session';
import { ConnectionCheck } from '@/features/maps/components/connection-check';
import { isGoogleMapsConfigured } from '@/features/maps/server';
import styles from '@/features/dashboard/workspace.module.css';

export default async function MapsPage() {
  const context = await requireAccess();
  if (!context.isPlatformAdmin) notFound();
  return (
    <>
      <div className={styles.pageHeading}>
        <span className={styles.eyebrow}>PLATFORM ADMIN</span>
        <h1>Map connection</h1>
        <p>Connect Google imagery, then verify each project’s placement.</p>
      </div>
      <div className={styles.twoColumns}>
        <section className={styles.panel}>
          <h2>Google satellite</h2>
          <p>
            Use a dedicated Google Cloud project with billing and Map Tiles API enabled. Keep the
            API key in the server environment; developer and sales accounts do not need it.
          </p>
          <ConnectionCheck configured={isGoogleMapsConfigured()} />
          <p>
            <Link href="/dashboard/maps/preview" className={styles.secondaryButton}>
              Open private satellite preview
            </Link>
          </p>
          <p className={styles.help}>
            Sessions are reused until shortly before expiry. A successful check confirms session
            access, not imagery coverage, production quotas or geographic approval.
          </p>
          <a
            href="https://developers.google.com/maps/documentation/tile/get-api-key"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.formLink}
          >
            Google’s setup guide (opens in a new tab)
          </a>
        </section>
        <section className={styles.panel}>
          <h2>Before placing a layout</h2>
          <p>
            Identify at least three matching, well-separated corners on the source plan and the
            actual site. Use a fourth point to check the fit. A nearby business pin locates the
            neighbourhood, but cannot establish the project boundary or orientation.
          </p>
          <p>
            Visually identified corners produce an approximate marketing alignment. Record their
            source and review the result before publication. Source plot areas stay unchanged.
          </p>
          <p className={styles.notice}>
            Buyer previews currently show local plans. Satellite rendering and project alignment
            will be connected after setup and placement checks.
          </p>
        </section>
      </div>
    </>
  );
}
