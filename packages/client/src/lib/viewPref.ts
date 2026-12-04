import { useSyncExternalStore } from 'react';

/** How the board draws pieces and buildings: 3D models, or flat 2D art. The player's choice. */
export type ViewMode = '3d' | '2d';

const KEY = 'hm.view';
const listeners = new Set<() => void>();

/**
 * First visit on a weak device (data saver, ≤ 2 GB memory or ≤ 2 cores): start in 2D.
 * Only a default — once the player picks, the choice is kept and never changed for them.
 */
function weakDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return !!n.connection?.saveData || (n.deviceMemory !== undefined && n.deviceMemory <= 2) || (n.hardwareConcurrency ?? 8) <= 2;
}

function read(): ViewMode {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === '2d' || saved === '3d') return saved;
  } catch {
    // No storage: fall through to the device default.
  }
  return weakDevice() ? '2d' : '3d';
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
