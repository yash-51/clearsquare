import { BrandLogo } from '@/components/brand-logo';
import Link from 'next/link';
import { MapPinned } from 'lucide-react';
import styles from '@/features/dashboard/workspace.module.css';

export function AuthShell({
  title,
  description,
  children,
  backToWorkspace = false,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  backToWorkspace?: boolean;
}) {
  return (
    <main className={`${styles.root} ${styles.authPage}`}>
      <section className={styles.authStory} aria-label="ClearSquare">
        <Link href="/" className={styles.brand}>
          <BrandLogo />
          ClearSquare
        </Link>
        <div>
          <span className={styles.eyebrow}>YOUR PROJECT. ONE PLACE.</span>
          <h1>
            Bring every plot
            <br />
            into perspective.
          </h1>
          <p>A clear view of your projects, your team and the next conversation.</p>
        </div>
        <div className={styles.storyFooter}>
          <MapPinned size={18} />
          <span>Built around the land you develop.</span>
        </div>
      </section>
      <section className={styles.authPanel}>
        <div className={styles.authCard}>
          <span className={styles.eyebrow}>CLEARSQUARE WORKSPACE</span>
          <h2>{title}</h2>
          <p className={styles.intro}>{description}</p>
          {children}
          <Link href={backToWorkspace ? '/dashboard/projects' : '/'} className={styles.backLink}>
            {backToWorkspace ? '← Back to workspace' : '← Explore the sample layout'}
          </Link>
        </div>
      </section>
    </main>
  );
}
