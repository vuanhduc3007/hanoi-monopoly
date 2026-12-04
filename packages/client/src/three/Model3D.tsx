import { useEffect, useRef, useState, type ReactNode } from 'react';
import type * as THREE from 'three';
import { useViewMode } from '../lib/viewPref';
import type { Showcase } from './showcase';
import { hasWebGL } from './webgl';

export type Models = typeof import('./models');
interface Kit {
  Showcase: typeof Showcase;
  models: Models;
}
let kit: Promise<Kit> | null = null;

/** three.js and the models, fetched once, the first time a 3D model is about to be drawn. */
export function load3D(): Promise<Kit> {
  kit ??= Promise.all([import('./showcase'), import('./models')]).then(([s, models]) => ({ Showcase: s.Showcase, models }));
  return kit;
}

/**
 * Renders one turning 3D model. `make` builds it from the models module (called again
 * when `id` changes). Shows `fallback` (2D art) without WebGL or when the player chose
 * the 2D board — then three.js is never downloaded.
 */
export function Model3D({
  id,
  make,
  height = 1,
  size = 160,
  fallback,
  className = '',
}: {
  id: string;
  make: (m: Models) => THREE.Object3D;
  height?: number;
  size?: number;
  fallback: ReactNode;
  className?: string;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const stage = useRef<Showcase | null>(null);
  const view = useViewMode();
  const [ok, setOk] = useState(() => typeof window !== 'undefined' && hasWebGL());
  const [k, setK] = useState<Kit | null>(null);
  const flat = !ok || view === '2d';

  useEffect(() => {
    if (flat) return;
    let live = true;
    load3D()
      .then((x) => live && setK(x))
      .catch(() => live && setOk(false));
    return () => {
      live = false;
    };
  }, [flat]);

  useEffect(() => {
    if (flat || !k || !host.current) return;
    // A fresh canvas per mount: the disposed renderer releases its GPU context for good.
    const canvas = document.createElement('canvas');
    canvas.className = `model-3d ${className}`;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    canvas.setAttribute('aria-hidden', 'true');
    host.current.appendChild(canvas);
    try {
      const s = new k.Showcase(canvas);
      s.setSize(size, size);
      s.start();
      s.show(make(k.models), height);
      stage.current = s;
      return () => {
        s.dispose();
        canvas.remove();
        stage.current = null;
      };
    } catch {
      canvas.remove();
      setOk(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flat, k, size]);

  useEffect(() => {
    if (k) stage.current?.show(make(k.models), height);
    // `make` is a fresh closure each render; `id` says when the model changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, height]);

  if (flat) return <div className={`model-3d model-fallback ${className}`}>{fallback}</div>;
  return <span ref={host} className="model-3d-host" />;
}
