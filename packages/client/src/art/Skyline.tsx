/**
 * Hà Nội along the foot of the home page: tube houses, Cột cờ, Long Biên bridge, Tháp Rùa on its
 * island, towers. One still picture, 1280 × 220, and nothing in the middle, where the buttons and words stand.
 */
import { memo, type ReactNode } from 'react';
import { BROWN, GOLD, GREEN, INK, PAPER, PINK, RED, SKY } from './prints';

const LAND = 176;

const At = ({ x, flip = false, size = 1, children }: { x: number; flip?: boolean; size?: number; children: ReactNode }) => (
  <g transform={`translate(${x} ${LAND}) scale(${flip ? -size : size} ${size})`}>{children}</g>
);

/** Nhà ống: narrow, uneven, tiled roofs. */
const HOUSES: [w: number, h: number, wall: string][] = [
  [30, 62, PAPER],
  [26, 84, GOLD],
  [34, 54, PAPER],
  [24, 74, PINK],
  [32, 60, PAPER],
];
function Houses() {
  let x = 0;
  return (
    <>
      {HOUSES.map(([w, h, wall], i) => {
        const left = x;
        x += w;
        return (
          <g key={i}>
            <path d={`M${left} 0V${-h}H${left + w}V0Z`} fill={wall} />
            <path d={`M${left - 3} ${-h}L${left + w / 2} ${-h - 16}L${left + w + 3} ${-h}Z`} fill={RED} />
            <path d={`M${left + w / 2 - 5} 0V-18H${left + w / 2 + 5}V0Z`} fill={BROWN} />
            {Array.from({ length: Math.floor((h - 26) / 16) }, (_, k) => (
              <path key={k} d={`M${left + 6} ${-h + 8 + k * 16}h${w - 12}v7h${12 - w}Z`} fill={k % 2 ? GREEN : BROWN} strokeWidth={1.2} />
            ))}
          </g>
        );
      })}
    </>
  );
}

/** Cột cờ Hà Nội. */
const FlagTower = () => (
  <>
    <path d="M0 0L6 -26H74L80 0Z" fill={BROWN} />
    <path d="M12 -26L16 -48H64L68 -26Z" fill={BROWN} />
    <path d="M28 -48L32 -96H48L52 -48Z" fill={PAPER} />
    <path d="M30 -96H50V-104H30Z" fill={RED} />
    <path d="M36 0V-14a4 4 0 0 1 8 0V0Z" fill={INK} />
    <path d="M40 -104V-146" strokeWidth={3} />
    <path d="M40 -146Q54 -152 62 -145T80 -145V-122Q70 -118 62 -122T40 -122Z" fill={RED} />
    <path d="M60 -141l2 5h5l-4 3 2 5-5-3-5 3 2-5-4-3h5Z" fill={GOLD} strokeWidth={0.8} />
  </>
);

/** Cầu Long Biên: the long run of rusty trusses. */
function Bridge({ spans }: { spans: number }) {
  const truss = Array.from({ length: spans }, (_, i) => `M${i * 56} -20L${i * 56 + 28} -62L${i * 56 + 56} -20M${i * 56 + 28} -62V-20`).join('');
  return (
    <>
      {Array.from({ length: spans + 1 }, (_, i) => (
        <path key={i} d={`M${i * 56 - 6} -16H${i * 56 + 6}L${i * 56 + 8} 12H${i * 56 - 8}Z`} fill={PAPER} />
      ))}
      <path d={`${truss}M28 -62H${spans * 56 - 28}`} fill="none" stroke={BROWN} strokeWidth={4} />
      <path d={`M-10 -18H${spans * 56 + 10}`} strokeWidth={6} />
    </>
  );
}

/** Tháp Rùa on its grassy island in the lake. */
const TurtleTower = () => (
  <>
    <path d="M-66 16Q-40 -8 0 -8T66 16Z" fill={GREEN} />
    <path d="M-34 -4V-40H34V-4Z" fill={PAPER} />
    <path d="M-25 -40V-68H25V-40Z" fill={PAPER} />
    <path d="M-15 -68V-88H15V-68Z" fill={PAPER} />
    <path d="M-20 -86Q-10 -92 0 -106Q10 -92 20 -86Z" fill={RED} />
    {[-22, 0, 22].map((x) => (
      <path key={x} d={`M${x - 6} -4V-20a6 6 0 0 1 12 0V-4Z`} fill={INK} />
    ))}
    {[-12, 12].map((x) => (
      <path key={x} d={`M${x - 5} -44V-54a5 5 0 0 1 10 0V-44Z`} fill={INK} />
    ))}
    <circle cx={0} cy={-77} r={4.5} fill={INK} />
  </>
);

/** The new city: two glass towers and their low neighbour. */
const Towers = () => (
  <>
    <path d="M0 0V-128H36V0Z" fill={SKY} />
    <path d="M0 -128L18 -146L36 -128Z" fill={GOLD} />
    <path d="M44 0V-98H74V0Z" fill={SKY} />
    <path d="M44 -98L59 -112L74 -98Z" fill={GOLD} />
    <path d="M82 0V-58H122V0Z" fill={PINK} />
    <path d="M6 -112H30M6 -96H30M6 -80H30M6 -64H30M6 -48H30M6 -32H30M6 -16H30M50 -82H68M50 -66H68M50 -50H68M50 -34H68M50 -18H68M89 -44H115M89 -30H115M89 -16H115" strokeWidth={1.4} />
  </>
);

const Tree = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 0)`}>
    <path d="M0 0V-22" strokeWidth={5} />
    <path d="M0 -14Q-22 -14 -18 -30Q-18 -44 -4 -44Q6 -52 14 -42Q26 -36 18 -24Q16 -14 0 -14Z" fill={GREEN} />
  </g>
);

export const Skyline = memo(function Skyline() {
  return (
    <div className="skyline" aria-hidden>
      <svg viewBox="0 0 1280 220" stroke={INK} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round">
        <path d={`M-10 ${LAND + 4}H1290V230H-10Z`} fill={SKY} />
        <At x={-6}><Houses /></At>
        <At x={160} size={0.82}><FlagTower /></At>
        <At x={252}><Tree x={0} /></At>
        <At x={360}><TurtleTower /></At>
        <At x={870}><Bridge spans={4} /></At>
        <At x={1286} flip><Houses /></At>
        <At x={1110} size={0.84}><Towers /></At>
        <path
          d="M300 206q10 -7 20 0t20 0t20 0M860 207q10 -7 20 0t20 0t20 0M60 200q10 -7 20 0t20 0t20 0M1010 207q10 -7 20 0t20 0t20 0M1180 199q10 -7 20 0t20 0t20 0"
          fill="none"
          strokeWidth={1.8}
        />
      </svg>
    </div>
  );
});
