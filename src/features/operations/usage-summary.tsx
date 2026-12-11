import Link from 'next/link';
import type { PreviewBudget } from '@/features/maps/preview-model';
import styles from '@/features/maps/components/map-health.module.css';
import workspace from '@/features/dashboard/workspace.module.css';
import { hostingLogs } from './hosting-logs';
import { usageLevel, type InfrastructureHealth } from './usage-model';
import { TransferSnapshotForm } from './transfer-snapshot-form';

const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const updated = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
});

function configuredLimit(value: string | undefined, defaultMb: number) {
  const limit = Number(value);
  return Number.isFinite(limit) && limit > 0 ? limit : defaultMb;
}

function Usage({
  label,
  used,
  limit,
  units = '',
  current = true,
}: {
  label: string;
  used: number;
  limit: number;
  units?: string;
  current?: boolean;
}) {
  const level = current ? usageLevel(used, limit) : 'within';
  return (
    <div className={styles.meter}>
      <span>{label}</span>
      <strong>
        {number.format(used)} / {number.format(limit)}
        {units && ` ${units}`}
      </strong>
      {current && <meter aria-label={label} min={0} max={limit} value={Math.min(used, limit)} />}
      {level !== 'within' && (
        <small className={styles.issue}>
          {level === 'reached' ? 'Limit reached' : 'Approaching limit'}
        </small>
      )}
    </div>
  );
}

export function UsageSummary({
  budget,
  infrastructure,
}: {
  budget: PreviewBudget | null;
  infrastructure: InfrastructureHealth | null;
}) {
  const logs = hostingLogs();
  const transfer = infrastructure?.transfer;
  const storageLimit = configuredLimit(process.env.SUPABASE_STORAGE_LIMIT_MB, 1000);
  const uncachedLimit = configuredLimit(process.env.SUPABASE_UNCACHED_EGRESS_LIMIT_MB, 5000);
  const cachedLimit = configuredLimit(process.env.SUPABASE_CACHED_EGRESS_LIMIT_MB, 5000);
  return (
    <section className={`${workspace.panel} ${styles.section}`}>
      <h2>Usage and limits</h2>
      <p>Usage warnings start at 80%. Live map failures appear below.</p>
      <h3>Google Maps</h3>
      {budget ? (
        <>
          {!budget.enabled && <p className={styles.issue}>Satellite imagery is paused</p>}
          <div className={styles.meters}>
            <Usage
              label="Shared requests this minute"
              used={budget.minute_used}
              limit={budget.minute_limit}
            />
            <Usage
              label="Satellite tile attempts today"
              used={budget.usage.tiles.used}
              limit={budget.usage.tiles.limit}
            />
            <Usage
              label="Map session and attribution attempts today"
              used={budget.usage.metadata.used}
              limit={budget.usage.metadata.limit}
            />
          </div>
          <p>These counters use ClearSquare’s map allowances.</p>
        </>
      ) : (
        <p>Map allowance counters are unavailable.</p>
      )}
      <a
        href="https://console.cloud.google.com/apis/api/tile.googleapis.com/quotas"
        target="_blank"
        rel="noreferrer"
      >
        Google Map Tiles quotas
      </a>
      <h3>Supabase</h3>
      {infrastructure ? (
        <>
          <div className={styles.meters}>
            <Usage
              label="Files stored in ClearSquare"
              used={infrastructure.storage_bytes / 1_000_000}
              limit={storageLimit}
              units="MB"
            />
            {transfer && (
              <>
                <Usage
                  label="Uncached transfer"
                  used={transfer.uncached_mb}
                  limit={uncachedLimit}
                  units="MB"
                  current={transfer.current_period}
                />
                <Usage
                  label="Cached transfer"
                  used={transfer.cached_mb}
                  limit={cachedLimit}
                  units="MB"
                  current={transfer.current_period}
                />
              </>
            )}
          </div>
          <p>
            {transfer
              ? `Transfer snapshot for ${transfer.period_start} to ${transfer.period_end}. Recorded ${updated.format(new Date(transfer.recorded_at))} IST.${transfer.current_period ? '' : ' Update for the current billing period.'}`
              : 'Record a Supabase Usage snapshot to see transfer against your billing limits.'}
          </p>
          <TransferSnapshotForm snapshot={transfer ?? null} />
        </>
      ) : (
        <p>
          Storage and transfer data are unavailable. Check the infrastructure database migration.
        </p>
      )}
      <p>
        In the{' '}
        <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">
          Supabase dashboard
        </a>
        , open your organisation’s Usage page.
      </p>
      <h3>{logs.provider}</h3>
      <p>
        <Link href="/dashboard/operations">Buyer and inventory response times</Link>
        {' · '}
        <a href={logs.url} target="_blank" rel="noreferrer">
          Open {logs.label}
        </a>
      </p>
    </section>
  );
}
