/** Share only concurrently running work. Completed results are never cached.
 * Each subscriber owns its cancellation; one cancelled view cannot cancel another.
 */
export function createInFlightRequests<T>() {
  type Entry = { controller: AbortController; promise: Promise<T>; subscribers: number };
  const entries = new Map<string, Entry>();
  return (
    key: string,
    signal: AbortSignal,
    run: (signal: AbortSignal) => Promise<T>,
  ): Promise<T> => {
    signal.throwIfAborted();
    let entry = entries.get(key);
    if (!entry || entry.controller.signal.aborted) {
      const controller = new AbortController();
      const created: Entry = {
        controller,
        subscribers: 0,
        promise: Promise.resolve().then(() => run(controller.signal)),
      };
      created.promise = created.promise.finally(() => {
        if (entries.get(key) === created) entries.delete(key);
      });
      entries.set(key, created);
      entry = created;
    }
    const current = entry;
    current.subscribers++;
    return new Promise<T>((resolve, reject) => {
      let complete = false;
      const finish = (callback: () => void) => {
        if (complete) return;
        complete = true;
        signal.removeEventListener('abort', abort);
        current.subscribers--;
        if (!current.subscribers) current.controller.abort();
        callback();
      };
      const abort = () => finish(() => reject(signal.reason));
      signal.addEventListener('abort', abort, { once: true });
      current.promise.then(
        (value) => finish(() => resolve(value)),
        (error) => finish(() => reject(error)),
      );
      if (signal.aborted) abort();
    });
  };
}
