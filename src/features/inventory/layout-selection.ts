type Revision = { id: string; status: string };

/** Start scoped plot reads early, but only return a layout after the role check.
 * Sales always receives a reviewed revision, including when a newer draft exists.
 */
export async function selectLayoutPlots<R extends Revision, P>(
  canManage: Promise<boolean>,
  latest: () => PromiseLike<{ revision: R; plots: P[] } | null>,
  reviewed: () => PromiseLike<{ revision: R; plots: P[] } | null>,
) {
  const [manage, candidate] = await Promise.all([canManage, latest()]);
  const result =
    candidate && !manage && candidate.revision.status !== 'reviewed' ? await reviewed() : candidate;
  return result ?? { revision: null, plots: [] };
}
