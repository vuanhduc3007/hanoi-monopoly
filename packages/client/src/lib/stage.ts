import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';

/**
 * Who has the middle of the board: the banners and pop-ups that open by themselves say so, and
 * the skill banner (which can wait) stays out of their way.
 */
const taken = new Set<object>();
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

export const stageBusy = (): boolean => taken.size > 0;

/** This component covers the middle of the board while `shown`. */
export function useOnStage(shown: boolean): void {
  const me = useRef({});
  useLayoutEffect(() => {
    if (!shown) return;
    const key = me.current;
    taken.add(key);
    changed();
    return () => {
      taken.delete(key);
      changed();
    };
  }, [shown]);
}

export function useStageBusy(): boolean {
  return useSyncExternalStore((l) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  }, stageBusy);
}
