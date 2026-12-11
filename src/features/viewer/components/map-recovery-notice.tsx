import { useEffect, useState } from 'react';
import { mapRecoveryMessage, type MapRecoveryIssue } from '@/features/maps/map-failure';
import styles from '../viewer.module.css';

export function MapRecoveryNotice({
  issue,
  onRetry,
}: {
  issue: MapRecoveryIssue;
  onRetry: () => void;
}) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    setNow(Date.now());
    if (!issue.retryAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [issue.retryAt]);
  const remaining = Math.max(0, Math.ceil(((issue.retryAt ?? 0) - now) / 1000));
  return (
    <div className={styles.mapFeedback} role="status" aria-label="Map recovery">
      <span>{mapRecoveryMessage(issue, remaining)}</span>
      <button type="button" onClick={onRetry} disabled={remaining > 0}>
        Retry map
      </button>
    </div>
  );
}
