import type { Metadata } from 'next';
export const metadata: Metadata = {
  title: 'Your workspace · ClearSquare',
  description: 'Manage your ClearSquare workspace.',
};
export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return children;
}
