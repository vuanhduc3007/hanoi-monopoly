import { useCallback, useSyncExternalStore } from 'react';

const list = (query: string) => (typeof matchMedia === 'function' ? matchMedia(query) : null);

export const matches = (query: string): boolean => !!list(query)?.matches;

/** Follows a CSS media query (false where there is none, as in tests). */
export function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const m = list(query);
      m?.addEventListener?.('change', onChange);
      return () => m?.removeEventListener?.('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => matches(query));
}
