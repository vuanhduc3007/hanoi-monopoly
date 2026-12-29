import { memo } from 'react';
import { INK, LINE, PAPER, PRINTS, type PrintName, type Shape } from './prints';

const EDGE = 5;

/** A woodcut picture on the page. `name` comes from art/prints.ts. */
export const Print = memo(function Print({ name, size = 24, className }: { name: PrintName; size?: number | string; className?: string }) {
  const shapes: Shape[] = PRINTS[name];
  return (
    <svg viewBox="-2 -2 52 52" width={size} height={size} className={`print${className ? ` ${className}` : ''}`} strokeLinejoin="round" strokeLinecap="round" aria-hidden>
      <path d={shapes.map((s) => s[0]).join('')} fill="none" stroke={PAPER} strokeWidth={EDGE} />
      {shapes.map(([d, fill, w = LINE, ink = INK], i) => (
        <g key={i}>
          {fill && <path d={d} fill={fill} transform={w ? 'translate(.8 .6)' : undefined} />}
          {w > 0 && <path d={d} fill="none" stroke={ink} strokeWidth={w} />}
        </g>
      ))}
    </svg>
  );
});
