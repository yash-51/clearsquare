import { MapRequestError, type MapRecoveryIssue } from './map-failure';

type Job = { signal: AbortSignal; start: () => void; cancel: () => void };

/** Four requests at a time, one shared cooldown, and one minute-limit retry per operation. */
export function createMapRequestQueue({
  now = Date.now,
  onIssue = () => {},
}: {
  now?: () => number;
  onIssue?: (issue: MapRecoveryIssue | null) => void;
} = {}) {
  const lifetime = new AbortController();
  const pending: Job[] = [];
  let active = 0;
  let resumeAt = 0;
  let failure: MapRecoveryIssue | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function pump() {
    if (lifetime.signal.aborted) return;
    if (timer) clearTimeout(timer);
    timer = undefined;
    const delay = resumeAt - now();
    if (delay > 0) {
      timer = setTimeout(pump, delay);
      return;
    }
    while (active < 4 && pending.length) {
      const job = pending.shift()!;
      if (!job.signal.aborted) job.start();
    }
    if (!active && !pending.length) onIssue(failure);
  }

  function attempt<T>(operation: (signal: AbortSignal) => Promise<T>, signal: AbortSignal) {
    signal.throwIfAborted();
    return new Promise<T>((resolve, reject) => {
      const job: Job = {
        signal,
        cancel() {
          const index = pending.indexOf(job);
          if (index >= 0) pending.splice(index, 1);
          signal.removeEventListener('abort', job.cancel);
          reject(signal.reason);
          pump();
        },
        start() {
          signal.removeEventListener('abort', job.cancel);
          active++;
          Promise.resolve()
            .then(() => {
              signal.throwIfAborted();
              return operation(signal);
            })
            .then(resolve, (error: unknown) => {
              if (
                !signal.aborted &&
                error instanceof MapRequestError &&
                error.failure.reason === 'minute'
              ) {
                const seconds = error.failure.retryAfterSeconds ?? 60;
                resumeAt = Math.max(resumeAt, now() + Math.max(1, Math.min(61, seconds)) * 1000);
                onIssue(
                  failure
                    ? { ...failure, retryAt: resumeAt }
                    : { reason: 'minute', retryAt: resumeAt, automatic: true },
                );
              }
              reject(error);
            })
            .finally(() => {
              active--;
              pump();
            });
        },
      };
      signal.addEventListener('abort', job.cancel, { once: true });
      pending.push(job);
      pump();
    });
  }

  return {
    signal: lifetime.signal,
    clearFailure() {
      failure = null;
      if (resumeAt <= now()) onIssue(null);
    },
    async run<T>(operation: (signal: AbortSignal) => Promise<T>, signal?: AbortSignal): Promise<T> {
      const combined = signal ? AbortSignal.any([signal, lifetime.signal]) : lifetime.signal;
      for (let retry = 0; ; retry++) {
        try {
          return await attempt(operation, combined);
        } catch (error) {
          if (combined.aborted) throw combined.reason;
          const reason = error instanceof MapRequestError ? error.failure.reason : 'unavailable';
          if (reason === 'minute' && retry === 0) continue;
          failure = { reason, ...(resumeAt > now() ? { retryAt: resumeAt } : {}) };
          onIssue(failure);
          throw error;
        }
      }
    },
    dispose() {
      lifetime.abort();
      if (timer) clearTimeout(timer);
    },
  };
}
