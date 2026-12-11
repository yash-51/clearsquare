import Link from 'next/link';
import styles from '../workspace.module.css';

export const dashboardPageSize = 50;

export function dashboardPage(value: string | string[] | undefined) {
  if (typeof value !== 'string' || !/^[1-9]\d{0,6}$/.test(value)) return 1;
  return Number(value);
}

export function ListPages({
  page,
  hasNext,
  label,
}: {
  page: number;
  hasNext: boolean;
  label: string;
}) {
  if (page === 1 && !hasNext) return null;
  return (
    <nav className={styles.inlineAction} aria-label={label}>
      {page > 1 && (
        <Link href={`?page=${page - 1}`} prefetch={false}>
          ← Previous
        </Link>
      )}
      <span>Page {page}</span>
      {hasNext && (
        <Link href={`?page=${page + 1}`} prefetch={false}>
          Next →
        </Link>
      )}
    </nav>
  );
}
