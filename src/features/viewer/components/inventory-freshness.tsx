import type { useLiveInventory } from './use-live-inventory';
import { formatInventoryTime } from '../inventory-time';
import styles from '../live-inventory.module.css';
export function InventoryFreshness({
  live,
  sample,
  publicPage = false,
}: {
  live: ReturnType<typeof useLiveInventory>;
  sample: boolean;
  publicPage?: boolean;
}) {
  const time = formatInventoryTime(live.checkedAt);
  return (
    <div
      className={styles.freshness}
      role="status"
      aria-live="polite"
      title="Update times are shown in India Standard Time"
    >
      {sample ? (
        'Sample inventory · live updates off'
      ) : live.state === 'signed_out' ? (
        <>
          {publicPage ? (
            <>
              Buyer page changed or unpublished ·{' '}
              <button onClick={() => window.location.reload()}>Reopen</button>
            </>
          ) : (
            <>
              Updates paused · <a href="/login">Sign in again</a>
            </>
          )}
        </>
      ) : live.state === 'offline' ? (
        <>Offline · last checked {time ?? 'unavailable'}</>
      ) : live.state === 'error' ? (
        <>
          Updates delayed · showing saved data <button onClick={live.retry}>Retry</button>
        </>
      ) : (
        <>Last updated {time ?? 'on page load'}</>
      )}
    </div>
  );
}
