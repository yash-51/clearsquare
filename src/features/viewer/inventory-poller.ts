/** Single-flight polling with bounded backoff. Visibility/connectivity is owned by the hook. */
export function createInventoryPoller({
  request,
  onError,
  delay = 30000,
}: {
  request: (signal: AbortSignal) => Promise<void>;
  onError: (error: unknown) => void;
  delay?: number;
}) {
  let active = false,
    stopped = false,
    pending = false,
    failures = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let controller: AbortController | undefined;
  function schedule(ms: number) {
    clearTimeout(timer);
    if (active && !stopped) timer = setTimeout(run, ms);
  }
  async function run() {
    if (!active || stopped || pending) return;
    pending = true;
    const current = new AbortController();
    controller = current;
    const timeout = setTimeout(
      () => current.abort(new Error('Inventory request timed out')),
      15000,
    );
    try {
      await request(current.signal);
      if (!current.signal.aborted) failures = 0;
    } catch (error) {
      if (active && controller === current) {
        failures++;
        onError(error);
      }
    } finally {
      clearTimeout(timeout);
      pending = false;
      if (controller === current) controller = undefined;
      schedule(Math.min(delay * 2 ** failures, 300000));
    }
  }
  return {
    start(immediate = false) {
      if (stopped || active) return;
      active = true;
      schedule(immediate ? 0 : delay);
    },
    pause() {
      active = false;
      clearTimeout(timer);
      controller?.abort();
      controller = undefined; /* Ignore responses even if fetch cancellation races. */
    },
    retry() {
      if (active && !pending) {
        failures = 0;
        schedule(0);
      }
    },
    stop() {
      stopped = true;
      active = false;
      clearTimeout(timer);
      controller?.abort();
    },
  };
}
