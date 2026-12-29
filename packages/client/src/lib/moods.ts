/** A piece takes a blow or is glad: said here, played by whichever board is up (2D or 3D). */
export type Mood = 'hurt' | 'cheer';
type Listener = (player: string, mood: Mood) => void;
const listeners = new Set<Listener>();

export function onMood(l: Listener): () => void {
  listeners.add(l);
  return () => void listeners.delete(l);
}

export const showMood: Listener = (player, mood) => listeners.forEach((l) => l(player, mood));
