import { BrandLogo } from '@/components/brand-logo';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { requireAccess } from '@/features/auth/session';
import { AccountMenu } from './account-menu';
import { DashboardNav } from './dashboard-nav';
import styles from '../workspace.module.css';

export async function DashboardShell({ children }: { children: React.ReactNode }) {
  const context = await requireAccess();
  const canManage =
    context.isPlatformAdmin || context.memberships.some((member) => member.role === 'owner');
  const role = context.isPlatformAdmin
    ? 'Platform admin'
    : canManage
      ? 'Developer'
      : context.memberships.length
        ? 'Sales member'
        : 'Pending access';
  return (
    <div className={`${styles.root} ${styles.dashboard}`}>
      <a href="#workspace-content" className={styles.skipLink}>
        Skip to content
      </a>
      <aside className={styles.sidebar}>
        <Link href="/dashboard/projects" prefetch={false} className={styles.brand}>
          <BrandLogo />
          ClearSquare
        </Link>
        <p className={styles.navLabel}>WORKSPACE</p>
        <DashboardNav canManage={canManage} isAdmin={context.isPlatformAdmin} />
        <div className={styles.sidebarFooter}>
          <span className={styles.badge}>{role}</span>
          <p>A clear view of every project.</p>
        </div>
      </aside>
      <div className={styles.mainColumn}>
        <header className={styles.topbar}>
          <Link
            href="/"
            prefetch={false}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.previewLink}
          >
            Sample layout
            <ArrowUpRight size={15} aria-hidden="true" />
            <span className={styles.srOnly}> (opens in a new tab)</span>
          </Link>
          <AccountMenu email={context.user.email ?? 'Your account'} role={role} />
        </header>
        <main className={styles.content} id="workspace-content" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
