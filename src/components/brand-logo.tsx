import Image from 'next/image';
import styles from './brand-logo.module.css';

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  const size = compact ? 32 : 80;
  return (
    <span className={compact ? `${styles.logo} ${styles.compact}` : styles.logo} aria-hidden="true">
      <Image
        src="/brand/clearsquare-logo.png"
        alt=""
        width={size}
        height={size}
        className={styles.image}
      />
    </span>
  );
}
