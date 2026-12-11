import type { Metadata } from 'next';
import { DashboardShell } from '@/features/dashboard/components/dashboard-shell';
export const metadata: Metadata = {
  title: 'Workspace · ClearSquare',
  description: 'Your projects and team, in one place.',
};
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <DashboardShell>{children}</DashboardShell>;
}
