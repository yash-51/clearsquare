import { requestKinds, usageLabels, type PreviewBudget } from '../usage-model';
import styles from '../usage.module.css';

/** A snapshot refreshed explicitly; viewing these counts never calls Google. */
export function RequestUsage({ budget }: { budget: PreviewBudget }) {
  const checked = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(budget.checked_at));
  return (
    <div className={styles.usage}>
      <p>Daily development allowances · resets at 05:30 IST</p>
      <dl className={styles.categories}>
        {requestKinds.map((kind) => {
          const { used, limit } = budget.usage[kind];
          return (
            <div key={kind}>
              <dt>{usageLabels[kind]}</dt>
              <dd>
                <span>
                  {used.toLocaleString('en-IN')} / {limit.toLocaleString('en-IN')}
                </span>
                <meter
                  aria-label={`${usageLabels[kind]} used today`}
                  min={0}
                  max={limit}
                  value={Math.min(used, limit)}
                />
                {used >= limit && <strong>Daily limit reached</strong>}
              </dd>
            </div>
          );
        })}
      </dl>
      {budget.unclassified_used > 0 && (
        <p>
          Earlier unclassified requests:{' '}
          <strong>{budget.unclassified_used.toLocaleString('en-IN')}</strong>. These were counted
          before the breakdown was added and remain in today’s total.
        </p>
      )}
      <p>
        Total today: <strong>{budget.day_used.toLocaleString('en-IN')}</strong> attempts. Shared
        burst limit: {budget.minute_limit}/minute.
      </p>
      <p className={styles.timestamp}>
        Snapshot at {checked} IST. Refresh to include recent map activity.
      </p>
    </div>
  );
}
