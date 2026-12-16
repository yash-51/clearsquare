import styles from '../viewer.module.css';

export function ProjectMapUnavailable({ name }: { name: string }) {
  return (
    <main className={styles.loading}>
      <h1>{name}</h1>
      <p>The project map is temporarily unavailable.</p>
    </main>
  );
}
