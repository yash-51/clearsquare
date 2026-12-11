'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  Building2,
  ChartNoAxesColumn,
  ClipboardList,
  FolderOpen,
  MapPinned,
  Users,
} from 'lucide-react';
import styles from '../workspace.module.css';

export function DashboardNav({ canManage, isAdmin }: { canManage: boolean; isAdmin: boolean }) {
  const pathname = usePathname();
  const links = [
    { href: '/dashboard/projects', label: 'Projects', icon: FolderOpen, show: true },
    { href: '/dashboard/team', label: 'Team & access', icon: Users, show: canManage },
    { href: '/dashboard/organisations', label: 'Workspaces', icon: Building2, show: isAdmin },
    { href: '/dashboard/maps', label: 'Map connection', icon: MapPinned, show: isAdmin },
    { href: '/dashboard/map-health', label: 'Map health', icon: Activity, show: isAdmin },
    { href: '/dashboard/operations', label: 'Operations', icon: ClipboardList, show: isAdmin },
    {
      href: '/dashboard/analytics',
      label: 'Product analytics',
      icon: ChartNoAxesColumn,
      show: isAdmin,
    },
  ];
  return (
    <nav aria-label="Workspace navigation" className={styles.nav}>
      {links
        .filter((link) => link.show)
        .map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            prefetch={false}
            aria-current={pathname === href || pathname.startsWith(`${href}/`) ? 'page' : undefined}
          >
            <Icon size={19} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
    </nav>
  );
}
