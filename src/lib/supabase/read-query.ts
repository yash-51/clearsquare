type ReadResult = { error: { code: string } | null; status: number };

/** Retry only transient read failures once. Never use this for writes or paid map calls. */
export async function readQuery<T extends ReadResult>(query: () => PromiseLike<T>): Promise<T> {
  const result = await query();
  if (
    result.error &&
    (result.status === 0 || result.status >= 500) &&
    !['42501', '42P01', '42703', 'PGRST205'].includes(result.error.code)
  )
    return await query();
  return result;
}
