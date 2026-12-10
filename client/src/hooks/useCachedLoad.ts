import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Stale-while-revalidate for screens.
 *   - paints immediately from `peek()` when something was loaded before
 *   - `loading` is true ONLY when there is nothing to show yet (first ever load)
 *   - background refreshes never flip the screen back into a loading state
 */
export function useCachedLoad<T>(peek: () => T | undefined, load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | undefined>(peek);
  const [loading, setLoading] = useState(data === undefined);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const run = useCallback(async () => {
    try {
      const next = await load();
      if (!alive.current) return;
      setData(next);
      setError(null);
    } catch (e) {
      if (alive.current) setError(e);
    } finally {
      if (alive.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  // When the inputs change, show whatever we already know for them, then refresh
  useEffect(() => {
    const known = peek();
    setData(known);
    setLoading(known === undefined);
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    return run();
  }, [run]);

  return { data, loading, refreshing, error, reload: run, refresh };
}
