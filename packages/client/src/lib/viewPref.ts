import { useSyncExternalStore } from 'react';

/** How the board draws pieces and buildings: 3D models, or flat 2D art. The player's choice. */
export type ViewMode = '3d' | '2d';

const KEY = 'hm.view';
const listeners = new Set<() => void>();

function read(): ViewMode {
  try {
    return localStorage.getItem(KEY) === '2d' ? '2d' : '3d';
  } catch {
    return '3d';
  }
}

let mode: ViewMode = typeof window === 'undefined' ? '3d' : read();

export function setViewMode(m: ViewMode): void {
  mode = m;
  try {
    localStorage.setItem(KEY, m);
  } catch {
    // Private mode: the choice lasts until the page closes.
  }
  for (const l of listeners) l();
}

export function useViewMode(): ViewMode {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => mode,
    () => mode,
  );
}
