import { useEffect, useRef, useState, type ReactNode } from 'react';
import type * as THREE from 'three';
import { hasWebGL } from './models';
import { Showcase } from './showcase';

/**
 * Renders one turning 3D model. `make` builds it (called again when `id`
 * changes). Falls back to `fallback` (2D art) without WebGL.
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
  make: () => THREE.Object3D;
  height?: number;
  size?: number;
  fallback: ReactNode;
  className?: string;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const stage = useRef<Showcase | null>(null);
  const [ok, setOk] = useState(() => typeof window !== 'undefined' && hasWebGL());

  useEffect(() => {
    if (!ok || !host.current) return;
    // A fresh canvas per mount: the disposed renderer releases its GPU context for good.
    const canvas = document.createElement('canvas');
    canvas.className = `model-3d ${className}`;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    canvas.setAttribute('aria-hidden', 'true');
    host.current.appendChild(canvas);
    try {
      const s = new Showcase(canvas);
      s.setSize(size, size);
      s.start();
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
  }, [ok, size]);

  useEffect(() => {
    stage.current?.show(make(), height);
    // `make` is a fresh closure each render; `id` says when the model changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, height, ok]);

  if (!ok) return <div className={`model-3d model-fallback ${className}`}>{fallback}</div>;
  return <span ref={host} className="model-3d-host" />;
}
