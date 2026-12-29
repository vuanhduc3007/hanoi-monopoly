/**
 * Đông Hồ-style woodcut art as inline SVG: thick ink outlines, flat earth
 * colours, hatching. Placeholder-quality but consistent; a painter can later
 * replace any icon by key without touching game code.
 */
import { memo, type ReactNode } from 'react';

const INK = '#2B2522';
const PAPER = '#F3E9D2';
const RED = '#B8312F';
const GOLD = '#E3A72F';
const INDIGO = '#2E4A7D';
const GREEN = '#5F7F3A';
const BROWN = '#8A5A3B';
const PINK = '#E7A6A1';
const SKY = '#8FB3C9';

const s = { stroke: INK, strokeWidth: 2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

function Svg({ children, size = 48, title, className }: { children: ReactNode; size?: number | string; title?: string; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className={className} role={title ? 'img' : 'presentation'} aria-label={title}>
      {children}
    </svg>
  );
}

/** Parallel hatch lines clipped to a box — the woodcut texture. */
const Hatch = ({ x, y, w, h, gap = 4 }: { x: number; y: number; w: number; h: number; gap?: number }) => (
  <g stroke={INK} strokeWidth={0.8} opacity={0.55}>
    {Array.from({ length: Math.floor((w + h) / gap) }, (_, i) => {
      const d = i * gap;
      const x1 = x + Math.max(0, d - h);
      const y1 = y + Math.min(h, d);
      const x2 = x + Math.min(w, d);
      const y2 = y + Math.max(0, d - w);
      return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />;
    })}
  </g>
);

const Water = ({ y = 36 }: { y?: number }) => (
  <g>
    <rect x={2} y={y} width={44} height={46 - y} fill={SKY} {...s} />
    {[0, 1].map((r) => (
      <path
        key={r}
        d={`M6 ${y + 4 + r * 4} q3 -2 6 0 t6 0 t6 0 t6 0 t6 0 t6 0`}
        fill="none"
        stroke={INK}
        strokeWidth={1}
      />
    ))}
  </g>
);

const TubeHouse = ({ x, w, h, roof = RED, wall = PAPER }: { x: number; w: number; h: number; roof?: string; wall?: string }) => (
  <g>
    <rect x={x} y={42 - h} width={w} height={h} fill={wall} {...s} />
    <path d={`M${x - 1} ${42 - h} L${x + w / 2} ${36 - h} L${x + w + 1} ${42 - h} Z`} fill={roof} {...s} />
    <rect x={x + w / 2 - 2} y={36} width={4} height={6} fill={BROWN} {...s} strokeWidth={1.4} />
  </g>
);

export const TILE_ICONS: Record<string, () => JSX.Element> = {
  rural: () => (
    <>
      <circle cx={36} cy={12} r={6} fill={GOLD} {...s} />
      <path d="M2 30 Q24 24 46 30 L46 46 L2 46 Z" fill={GREEN} {...s} />
      <Hatch x={4} y={32} w={40} h={12} gap={5} />
      <path d="M8 30 L14 20 L20 30 Z" fill={BROWN} {...s} />
      <rect x={10} y={26} width={8} height={6} fill={PAPER} {...s} />
    </>
  ),
  district: () => (
    <>
      <TubeHouse x={4} w={10} h={18} />
      <TubeHouse x={18} w={10} h={24} roof={BROWN} />
      <TubeHouse x={32} w={11} h={16} />
      <line x1={2} y1={42} x2={46} y2={42} {...s} />
    </>
  ),
  stadium: () => (
    <>
      <ellipse cx={24} cy={30} rx={20} ry={10} fill={PAPER} {...s} />
      <ellipse cx={24} cy={30} rx={12} ry={5} fill={GREEN} {...s} />
      <path d="M8 22 L8 14 M40 22 L40 14" {...s} />
      <path d="M8 14 l6 3 -6 3 M40 14 l6 3 -6 3" fill={RED} {...s} />
    </>
  ),
  tower: () => (
    <>
      <rect x={17} y={6} width={14} height={36} fill={SKY} {...s} />
      <path d="M17 6 L24 2 L31 6" fill={GOLD} {...s} />
      {[12, 18, 24, 30, 36].map((y) => (
        <line key={y} x1={19} y1={y} x2={29} y2={y} stroke={INK} strokeWidth={1} />
      ))}
      <rect x={6} y={26} width={9} height={16} fill={PAPER} {...s} />
      <rect x={33} y={20} width={9} height={22} fill={PAPER} {...s} />
      <line x1={2} y1={42} x2={46} y2={42} {...s} />
    </>
  ),
  bridge: () => (
    <>
      <Water y={32} />
      <path d="M2 30 L46 30" {...s} strokeWidth={3} />
      {[2, 13, 24, 35].map((x) => (
        <path key={x} d={`M${x} 30 L${x + 5.5} 16 L${x + 11} 30 M${x + 5.5} 16 L${x + 5.5} 30`} fill="none" {...s} stroke={BROWN} />
      ))}
      <path d="M2 16 L46 16" {...s} stroke={BROWN} />
      <rect x={20} y={30} width={8} height={10} fill={BROWN} {...s} />
    </>
  ),
  complex: () => (
    <>
      <rect x={4} y={14} width={12} height={28} fill={PAPER} {...s} />
      <rect x={18} y={8} width={12} height={34} fill={PINK} {...s} />
      <rect x={32} y={18} width={12} height={24} fill={PAPER} {...s} />
      {[18, 24, 30, 36].map((y) => (
        <g key={y} stroke={INK} strokeWidth={1}>
          <line x1={6} y1={y} x2={14} y2={y} />
          <line x1={34} y1={y + 2} x2={42} y2={y + 2} />
        </g>
      ))}
      <Hatch x={19} y={10} w={10} h={30} />
      <circle cx={10} cy={40} r={4} fill={GREEN} {...s} />
      <line x1={2} y1={42} x2={46} y2={42} {...s} />
    </>
  ),
  mall: () => (
    <>
      <rect x={6} y={14} width={36} height={28} fill={PAPER} {...s} />
      <rect x={6} y={14} width={36} height={7} fill={RED} {...s} />
      <path d="M18 30 h12 l-2 10 h-8 Z" fill={GOLD} {...s} />
      <path d="M21 30 q3 -6 6 0" fill="none" {...s} />
      <line x1={2} y1={42} x2={46} y2={42} {...s} />
    </>
  ),
  mound: () => (
    <>
      <path d="M2 42 Q24 14 46 42 Z" fill={GREEN} {...s} />
      <Hatch x={10} y={28} w={28} h={14} gap={5} />
      <line x1={24} y1={22} x2={24} y2={6} {...s} />
      <path d="M24 6 L36 10 L24 14 Z" fill={RED} {...s} />
    </>
  ),
  flagpole: () => (
    <>
      <path d="M12 42 L14 28 L34 28 L36 42 Z" fill={BROWN} {...s} />
      <path d="M17 28 L18 18 L30 18 L31 28 Z" fill={PAPER} {...s} />
      <line x1={24} y1={18} x2={24} y2={4} {...s} />
      <path d="M24 4 L38 8 L24 12 Z" fill={RED} {...s} />
      <circle cx={30} cy={8} r={1.5} fill={GOLD} />
    </>
  ),
  westlake: () => (
    <>
      <Water y={32} />
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={20 - i * 0} y={10 + i * 5} width={8} height={5} fill={i % 2 ? PAPER : RED} {...s} strokeWidth={1.5} />
      ))}
      <path d="M17 30 L31 30 L28 32 L20 32 Z" fill={BROWN} {...s} />
      <path d="M22 10 L24 5 L26 10" fill={GOLD} {...s} />
      <circle cx={38} cy={12} r={5} fill={GOLD} {...s} />
    </>
  ),
  oldquarter: () => (
    <>
      <rect x={10} y={20} width={28} height={22} fill={PAPER} {...s} />
      <path d="M6 22 Q24 10 42 22 L38 22 Q24 14 10 22 Z" fill={RED} {...s} />
      <path d="M6 22 Q24 6 42 22" fill="none" {...s} />
      <rect x={20} y={30} width={8} height={12} fill={BROWN} {...s} />
      <ellipse cx={14} cy={28} rx={3} ry={4} fill={RED} {...s} strokeWidth={1.4} />
      <ellipse cx={34} cy={28} rx={3} ry={4} fill={GOLD} {...s} strokeWidth={1.4} />
    </>
  ),
  hoankiem: () => (
    <>
      <Water y={30} />
      <rect x={16} y={20} width={16} height={10} fill={PAPER} {...s} />
      <rect x={19} y={13} width={10} height={7} fill={PAPER} {...s} />
      <rect x={21} y={8} width={6} height={5} fill={PAPER} {...s} />
      <path d="M20 8 L24 4 L28 8" fill={RED} {...s} />
      <path d="M21 30 v-5 a3 3 0 0 1 6 0 v5" fill={INK} />
      <path d="M8 40 q4 -3 8 0" fill={GREEN} {...s} strokeWidth={1.4} />
    </>
  ),
  gate: () => (
    <>
      <rect x={6} y={18} width={36} height={24} fill={PAPER} {...s} />
      <path d="M18 42 v-12 a6 6 0 0 1 12 0 v12" fill={INK} />
      <rect x={10} y={10} width={28} height={8} fill={BROWN} {...s} />
      <path d="M6 10 Q24 0 42 10" fill={RED} {...s} />
      <Hatch x={7} y={19} w={10} h={22} gap={4} />
      <Hatch x={31} y={19} w={10} h={22} gap={4} />
    </>
  ),
  jail: () => (
    <>
      <rect x={4} y={14} width={40} height={6} fill={PAPER} {...s} />
      {[4, 12, 20, 28, 36].map((x) => (
        <rect key={x} x={x} y={14} width={4} height={6} fill={RED} />
      ))}
      <line x1={8} y1={20} x2={8} y2={42} {...s} />
      <circle cx={20} cy={38} r={4} fill={PAPER} {...s} />
      <circle cx={36} cy={38} r={4} fill={PAPER} {...s} />
      <path d="M20 38 L26 30 L34 30 L36 38 M26 30 L24 26 L28 26" fill="none" {...s} />
      <path d="M24 30 h10 v4 h-8 Z" fill={INDIGO} {...s} />
    </>
  ),
  vanmieu: () => (
    <>
      <rect x={8} y={30} width={32} height={12} fill={PAPER} {...s} />
      <path d="M18 42 v-6 a6 6 0 0 1 12 0 v6" fill={INK} />
      <rect x={14} y={16} width={20} height={12} fill={RED} {...s} />
      <circle cx={24} cy={22} r={4} fill={GOLD} {...s} />
      {[0, 1, 2, 3].map((i) => (
        <line key={i} x1={24} y1={18} x2={24 + Math.cos((i * Math.PI) / 2) * 0} y2={26} stroke={INK} strokeWidth={0.8} />
      ))}
      <path d="M8 30 Q24 24 40 30" fill={BROWN} {...s} />
      <path d="M10 16 Q24 8 38 16" fill={BROWN} {...s} />
    </>
  ),
  police: () => (
    <>
      <path d="M10 22 Q24 8 38 22 Z" fill={GOLD} {...s} />
      <rect x={8} y={22} width={32} height={5} fill={INDIGO} {...s} />
      <circle cx={24} cy={16} r={3} fill={RED} {...s} strokeWidth={1.4} />
      <path d="M16 36 h14 a6 6 0 1 1 -2 4 h-12 Z" fill={PAPER} {...s} />
      <path d="M34 34 q4 -4 8 -2" fill="none" {...s} />
    </>
  ),
  bus: () => (
    <>
      <rect x={4} y={14} width={40} height={22} rx={4} fill={GREEN} {...s} />
      {[8, 18, 28].map((x) => (
        <rect key={x} x={x} y={18} width={8} height={7} fill={SKY} {...s} strokeWidth={1.4} />
      ))}
      <rect x={38} y={18} width={4} height={10} fill={PAPER} {...s} strokeWidth={1.4} />
      <circle cx={13} cy={38} r={4} fill={INK} />
      <circle cx={35} cy={38} r={4} fill={INK} />
    </>
  ),
  metro: () => (
    <>
      <path d="M2 18 L46 18" {...s} />
      <rect x={6} y={20} width={36} height={16} rx={6} fill={PINK} {...s} />
      <rect x={10} y={23} width={10} height={6} fill={SKY} {...s} strokeWidth={1.4} />
      <rect x={28} y={23} width={10} height={6} fill={SKY} {...s} strokeWidth={1.4} />
      <path d="M4 42 L44 42 M10 36 L8 42 M38 36 L40 42" {...s} />
    </>
  ),
  train: () => (
    <>
      <rect x={14} y={14} width={26} height={20} fill={RED} {...s} />
      <rect x={6} y={22} width={10} height={12} fill={INK} />
      <rect x={30} y={8} width={6} height={6} fill={INK} />
      <rect x={18} y={18} width={8} height={7} fill={SKY} {...s} strokeWidth={1.4} />
      {[12, 24, 36].map((x) => (
        <circle key={x} cx={x} cy={38} r={4} fill={PAPER} {...s} />
      ))}
      <path d="M2 43 L46 43" {...s} />
    </>
  ),
  plane: () => (
    <>
      <path d="M6 26 L40 22 Q46 22 44 26 L40 28 L6 28 Z" fill={PAPER} {...s} />
      <path d="M20 26 L14 12 L20 12 L30 25 Z" fill={INDIGO} {...s} />
      <path d="M20 28 L16 38 L21 38 L28 28 Z" fill={INDIGO} {...s} />
      <path d="M6 26 L4 18 L8 18 L12 25 Z" fill={RED} {...s} />
    </>
  ),
  power: () => (
    <>
      <circle cx={24} cy={24} r={18} fill={GOLD} {...s} />
      <path d="M26 8 L14 26 L23 26 L20 40 L34 20 L25 20 Z" fill={RED} {...s} />
    </>
  ),
  water: () => (
    <>
      <path d="M24 4 Q40 24 36 32 A12 12 0 0 1 12 32 Q8 24 24 4 Z" fill={SKY} {...s} />
      <path d="M17 30 a7 7 0 0 0 6 6" fill="none" stroke={PAPER} strokeWidth={2.5} strokeLinecap="round" />
    </>
  ),
  chance: () => (
    <>
      <rect x={10} y={4} width={28} height={40} rx={3} fill={RED} {...s} />
      <text x={24} y={33} textAnchor="middle" fontSize={26} fontWeight={700} fill={PAPER} stroke={INK} strokeWidth={1}>
        ?
      </text>
    </>
  ),
  community: () => (
    <>
      <rect x={8} y={10} width={32} height={30} rx={2} fill={RED} {...s} />
      <path d="M8 18 L40 18" {...s} />
      <circle cx={24} cy={29} r={7} fill={GOLD} {...s} />
      <rect x={21.5} y={26.5} width={5} height={5} fill={RED} {...s} strokeWidth={1.2} />
    </>
  ),
  event: () => <Drum />,
  tax: () => (
    <>
      {[0, 1, 2].map((i) => (
        <ellipse key={i} cx={20 + i * 3} cy={36 - i * 7} rx={13} ry={5} fill={GOLD} {...s} />
      ))}
      <rect x={21} y={14} width={4} height={4} fill={INK} transform="rotate(45 23 16)" />
    </>
  ),
  parking: () => (
    <>
      <rect x={10} y={6} width={28} height={28} rx={4} fill={INDIGO} {...s} />
      <text x={24} y={28} textAnchor="middle" fontSize={20} fontWeight={700} fill={PAPER}>
        P
      </text>
      <line x1={24} y1={34} x2={24} y2={44} {...s} />
    </>
  ),
};

/** Trống đồng — concentric rings with a star, used for Hanoi Event. */
export function Drum({ color = INDIGO }: { color?: string }) {
  return (
    <>
      <circle cx={24} cy={24} r={20} fill={color} {...s} />
      <circle cx={24} cy={24} r={14} fill="none" stroke={GOLD} strokeWidth={1.5} />
      <circle cx={24} cy={24} r={9} fill="none" stroke={GOLD} strokeWidth={1} strokeDasharray="2 2" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6;
        return (
          <line key={i} x1={24} y1={24} x2={24 + Math.cos(a) * 7} y2={24 + Math.sin(a) * 7} stroke={GOLD} strokeWidth={1.4} />
        );
      })}
      <circle cx={24} cy={24} r={2.5} fill={GOLD} />
    </>
  );
}

/** Memoised (see the export below): 40 of these redraw on every game update otherwise. */
function TileIconImpl({ kind, size = '100%' }: { kind: string; size?: number | string }) {
  const Icon = TILE_ICONS[kind];
  if (!Icon) return null;
  return (
    <Svg size={size} className="tile-icon">
      <Icon />
    </Svg>
  );
}

// ---------------------------------------------------------------- characters

/** The spokes and tyre of a wheel. */
const wheelAt = (x: number, y: number, r: number) => (
  <>
    <circle cx={x} cy={y} r={r} fill={PAPER} {...s} strokeWidth={2.4} />
    <circle cx={x} cy={y} r={r * 0.3} fill={INK} />
  </>
);
/** Dân độ xe: xe lăn (still in plaster), xe máy, xe hơi, xe đua. */
const RIDES: JSX.Element[] = [
  <>
    <circle cx={21} cy={13} r={5.4} fill={PINK} {...s} strokeWidth={1.6} />
    <path d="M16 11.4 q5 -4.6 10 0 l0 -2 q-5 -4.4 -10 0 Z" fill={PAPER} {...s} strokeWidth={1.1} />
    <path d="M19 19 h6 l2 9 h8 l2 8" fill="none" stroke={INK} strokeWidth={6.4} strokeLinejoin="round" strokeLinecap="round" />
    <path d="M19 19 h6 l2 9 h4" fill="none" stroke={INDIGO} strokeWidth={3.8} strokeLinejoin="round" strokeLinecap="round" />
    <path d="M31 28 h4 l2 8" fill="none" stroke={PAPER} strokeWidth={3.8} strokeLinejoin="round" strokeLinecap="round" />
    <path d="M13 17 V30 H30" fill="none" {...s} strokeWidth={2} />
    {wheelAt(19, 33.5, 7.5)}
    {wheelAt(35.5, 40, 2.6)}
  </>,
  <>
    <path d="M12 26 h13 l4 6 h5 l-3 -14 h-4" fill="none" stroke={INK} strokeWidth={5.6} strokeLinejoin="round" strokeLinecap="round" />
    <path d="M12 26 h13 l4 6 h5 l-3 -14 h-4" fill="none" stroke={RED} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
    <path d="M10 23.4 h13 q0 -3.4 -4 -3.4 h-6 q-3 0 -3 3.4 Z" fill={INK} {...s} strokeWidth={1} />
    <circle cx={32} cy={21} r={2.2} fill={GOLD} {...s} strokeWidth={1} />
    {wheelAt(13, 34, 5.8)}
    {wheelAt(35, 34, 5.8)}
  </>,
  <>
    <path d="M13 24 L18 15.5 H30 L35.5 24 Z" fill={PAPER} {...s} />
    <path d="M24 15.5 V24" {...s} strokeWidth={1.6} />
    <path d="M7 24 H37 q4 .6 4 5 V33 H7 Z" fill={INDIGO} {...s} />
    <circle cx={38.6} cy={27.4} r={1.6} fill={GOLD} {...s} strokeWidth={0.8} />
    {wheelAt(15, 33.5, 4.8)}
    {wheelAt(33, 33.5, 4.8)}
  </>,
  <>
    <path d="M5.4 17 H14 V20.4 H5.4 Z" fill={INK} {...s} strokeWidth={1.2} />
    <path d="M9.6 20 V27" {...s} strokeWidth={2} />
    <path d="M6 32 L8 25.6 H17 L21 21 H27 L30 26 L43 31 V33.6 H6 Z" fill={RED} {...s} />
    <circle cx={24} cy={19.6} r={3.8} fill={GOLD} {...s} strokeWidth={1.4} />
    <path d="M24.4 19 h3.4" {...s} strokeWidth={1.6} />
    <circle cx={22.5} cy={28.6} r={3} fill={PAPER} {...s} strokeWidth={1} />
    <path d="M21.6 27.4 l1.3 -.6 v3.6" fill="none" {...s} strokeWidth={1.1} />
    {wheelAt(13, 34, 5)}
    {wheelAt(34.5, 34, 5)}
    <path d="M3 37 h5 M2 33 h3" stroke={PAPER} strokeWidth={1.6} strokeLinecap="round" />
  </>,
];

const AVATARS: Record<string, { bg: string; draw: (variant?: number) => JSX.Element }> = {
  C01: {
    bg: GOLD,
    draw: () => (
      <>
        <circle cx={24} cy={28} r={10} fill={PINK} {...s} />
        <path d="M14 18 L16 8 L21 14 L24 6 L27 14 L32 8 L34 18 Z" fill={GOLD} {...s} />
        <circle cx={20} cy={27} r={1.3} fill={INK} />
        <circle cx={28} cy={27} r={1.3} fill={INK} />
        <path d="M20 32 q4 3 8 0" fill="none" {...s} strokeWidth={1.5} />
      </>
    ),
  },
  C02: {
    bg: INDIGO,
    draw: () => (
      <>
        <path d="M12 26 a12 12 0 0 1 24 0 v4 h-24 Z" fill={RED} {...s} />
        <rect x={13} y={28} width={22} height={8} rx={3} fill={INK} />
        <rect x={16} y={24} width={16} height={4} fill={SKY} {...s} strokeWidth={1.4} />
        <circle cx={20} cy={26} r={1} fill={INK} />
        <circle cx={28} cy={26} r={1} fill={INK} />
      </>
    ),
  },
  C03: {
    bg: PAPER,
    draw: () => (
      <>
        <path d="M11 26 a13 12 0 0 1 26 0 v3 h-26 Z" fill={GREEN} {...s} />
        <path d="M11 29 h26" {...s} />
        <circle cx={24} cy={33} r={7} fill={PINK} {...s} />
        <circle cx={21} cy={32} r={1} fill={INK} />
        <circle cx={27} cy={32} r={1} fill={INK} />
        <path d="M22 16 h4" stroke={PAPER} strokeWidth={2} />
      </>
    ),
  },
  C04: {
    bg: PINK,
    draw: () => (
      <>
        <rect x={16} y={8} width={16} height={30} rx={3} fill={INK} {...s} />
        <rect x={18} y={11} width={12} height={22} fill={PAPER} />
        <path d="M24 28 l-5 -5 a3 3 0 0 1 5 -4 a3 3 0 0 1 5 4 Z" fill={RED} {...s} strokeWidth={1.2} />
        <circle cx={24} cy={35.5} r={1.2} fill={PAPER} />
      </>
    ),
  },
  C05: {
    bg: GREEN,
    draw: () => (
      <>
        <path d="M8 36 L18 30 L28 34 L40 28 L40 40 L8 40 Z" fill={GOLD} {...s} />
        <line x1={24} y1={32} x2={24} y2={10} {...s} />
        <path d="M24 10 L36 14 L24 18 Z" fill={RED} {...s} />
        <text x={30} y={16} fontSize={5} fill={PAPER} fontWeight={700} textAnchor="middle">
          ₫
        </text>
      </>
    ),
  },
  C06: {
    bg: '#5B3A6E',
    draw: () => (
      <>
        <rect x={10} y={14} width={12} height={20} rx={2} fill={PAPER} {...s} transform="rotate(-15 16 24)" />
        <rect x={26} y={14} width={12} height={20} rx={2} fill={PAPER} {...s} transform="rotate(15 32 24)" />
        <rect x={18} y={11} width={12} height={22} rx={2} fill={GOLD} {...s} />
        <path d="M24 16 l1.5 3.5 3.5 .5 -2.5 2.5 .7 3.5 -3.2 -1.8 -3.2 1.8 .7 -3.5 -2.5 -2.5 3.5 -.5 Z" fill={RED} />
      </>
    ),
  },
  C07: {
    bg: RED,
    draw: () => (
      <>
        <circle cx={24} cy={30} r={9} fill={PINK} {...s} />
        <path d="M8 18 L24 11 L40 18 L24 25 Z" fill={INK} {...s} />
        <path d="M16 21 v5 q8 4 16 0 v-5" fill={INK} />
        <path d="M38 18 v8" stroke={GOLD} strokeWidth={2} />
        <circle cx={38} cy={27} r={1.6} fill={GOLD} />
      </>
    ),
  },
  C08: {
    bg: SKY,
    draw: () => (
      <>
        <rect x={10} y={20} width={28} height={18} rx={3} fill={BROWN} {...s} />
        <path d="M19 20 v-4 h10 v4" fill="none" {...s} />
        <path d="M10 27 h28" {...s} />
        <rect x={21} y={25} width={6} height={5} fill={GOLD} {...s} strokeWidth={1.4} />
        <path d="M24 6 l3 6 -3 8 -3 -8 Z" fill={RED} {...s} strokeWidth={1.4} />
      </>
    ),
  },
  // Con bạc: three dice on a green felt table.
  C09: {
    bg: '#2F6B4F',
    draw: () => (
      <>
        <rect x={9} y={22} width={12} height={12} rx={2} fill={PAPER} {...s} transform="rotate(-12 15 28)" />
        <rect x={27} y={22} width={12} height={12} rx={2} fill={PAPER} {...s} transform="rotate(10 33 28)" />
        <rect x={18} y={10} width={12} height={12} rx={2} fill={RED} {...s} />
        <circle cx={24} cy={16} r={1.6} fill={PAPER} />
        <circle cx={15} cy={28} r={1.4} fill={INK} />
        <circle cx={31} cy={25.5} r={1.2} fill={INK} />
        <circle cx={35} cy={30.5} r={1.2} fill={INK} />
      </>
    ),
  },
  // Thợ xây: yellow hard hat over a brick wall.
  C10: {
    bg: '#D9822B',
    draw: () => (
      <>
        <rect x={10} y={30} width={28} height={8} fill={RED} {...s} />
        <path d="M10 34 h28 M17 30 v4 M31 30 v4 M24 34 v4" {...s} strokeWidth={1.2} />
        <path d="M13 26 a11 10 0 0 1 22 0 Z" fill={GOLD} {...s} />
        <rect x={10} y={25} width={28} height={3.5} rx={1.5} fill={GOLD} {...s} />
        <path d="M24 16 v9" {...s} strokeWidth={1.2} />
      </>
    ),
  },
  // F0 chứng khoán: a chart that zigzags up.
  C11: {
    bg: PAPER,
    draw: () => (
      <>
        <path d="M10 38 V10 M10 38 H38" {...s} />
        <path d="M12 32 L19 25 L24 29 L31 17 L36 20" fill="none" stroke={GREEN} strokeWidth={2.4} strokeLinejoin="round" />
        <path d="M31 17 l-1 -5 5 3" fill={GREEN} stroke={GREEN} strokeWidth={1.4} />
        <rect x={15} y={30} width={3} height={7} fill={RED} {...s} strokeWidth={1} />
        <rect x={27} y={26} width={3} height={11} fill={GREEN} {...s} strokeWidth={1} />
      </>
    ),
  },
  // Tổ trưởng dân phố: loudspeaker and red armband.
  C12: {
    bg: '#9C8A5A',
    draw: () => (
      <>
        <path d="M12 21 h7 l12 -8 v22 l-12 -8 h-7 Z" fill={PAPER} {...s} />
        <rect x={12} y={21} width={7} height={6} fill={INK} />
        <path d="M34 18 q4 6 0 12" fill="none" {...s} strokeWidth={1.4} />
        <rect x={14} y={33} width={18} height={5} fill={RED} {...s} strokeWidth={1.4} />
      </>
    ),
  },
  // Thánh săn sale: a shopping bag with a red % tag.
  C13: {
    bg: '#C2477A',
    draw: () => (
      <>
        <path d="M13 18 h22 l-2 20 h-18 Z" fill={PAPER} {...s} />
        <path d="M19 18 v-3 a5 5 0 0 1 10 0 v3" fill="none" {...s} />
        <path d="M27 24 l9 -2 3 8 -9 3 Z" fill={RED} {...s} strokeWidth={1.4} />
        <text x={33} y={30} fontSize={5.5} fill={PAPER} fontWeight={700} textAnchor="middle">
          %
        </text>
        <circle cx={20} cy={28} r={2} fill={GOLD} {...s} strokeWidth={1} />
      </>
    ),
  },
  // Chủ trọ: a row of tiny rented rooms and a big key.
  C14: {
    bg: '#6B5B95',
    draw: () => (
      <>
        <rect x={10} y={18} width={22} height={18} fill={PAPER} {...s} />
        <path d="M9 19 L21 11 L33 19" fill={RED} {...s} />
        <rect x={13} y={22} width={5} height={5} fill={SKY} {...s} strokeWidth={1} />
        <rect x={24} y={22} width={5} height={5} fill={SKY} {...s} strokeWidth={1} />
        <rect x={18} y={29} width={6} height={7} fill={BROWN} {...s} strokeWidth={1} />
        <circle cx={35} cy={30} r={3.2} fill={GOLD} {...s} strokeWidth={1.4} />
        <path d="M35 33 v6 h2 M35 36 h2" fill="none" {...s} strokeWidth={1.4} />
      </>
    ),
  },
  // Thầy phong thủy: a la bàn with the needle pointing to luck.
  C15: {
    bg: '#3E7C7B',
    draw: () => (
      <>
        <circle cx={24} cy={24} r={13} fill={GOLD} {...s} />
        <circle cx={24} cy={24} r={8.5} fill={PAPER} {...s} strokeWidth={1.2} />
        <path d="M24 11 v4 M24 33 v4 M11 24 h4 M33 24 h4" {...s} strokeWidth={1.2} />
        <path d="M24 17 l2.5 7 -2.5 7 -2.5 -7 Z" fill={RED} {...s} strokeWidth={1} />
        <circle cx={24} cy={24} r={1.4} fill={INK} />
      </>
    ),
  },
  // Tín dụng đen: a fat wad of cash with a red "vay nóng" band.
  C16: {
    bg: '#3A3A3A',
    draw: () => (
      <>
        <rect x={9} y={22} width={26} height={13} rx={1.5} fill={GREEN} {...s} transform="rotate(-8 22 28)" />
        <rect x={12} y={18} width={26} height={13} rx={1.5} fill={GREEN} {...s} />
        <circle cx={25} cy={24.5} r={3.2} fill={PAPER} {...s} strokeWidth={1} />
        <rect x={20} y={16.5} width={6} height={16} fill={RED} {...s} strokeWidth={1.2} />
        <text x={36} y={14} fontSize={8} fill={GOLD} fontWeight={700} textAnchor="middle">
          %
        </text>
      </>
    ),
  },
  // Bác sĩ lạ: a ring of sparks opening a portal.
  C17: {
    bg: '#2E2A4F',
    draw: () => (
      <>
        <circle cx={24} cy={24} r={13} fill="none" stroke={GOLD} strokeWidth={3} strokeDasharray="3 2" />
        <circle cx={24} cy={24} r={9} fill={SKY} {...s} strokeWidth={1.2} />
        <path d="M24 17 l1.6 4.4 4.6 .2 -3.6 2.9 1.3 4.5 -3.9 -2.6 -3.9 2.6 1.3 -4.5 -3.6 -2.9 4.6 -.2 Z" fill={PAPER} {...s} strokeWidth={0.8} />
        <path d="M10 38 q14 -6 28 0" fill="none" stroke={RED} strokeWidth={2.4} />
      </>
    ),
  },
  // Streamer Tộc trưởng: gaming headset with a mic and a red LIVE badge.
  C18: {
    bg: '#2F5D50',
    draw: () => (
      <>
        <path d="M13 27 v-4 a11 11 0 0 1 22 0 v4" fill="none" {...s} strokeWidth={2.4} />
        <rect x={10} y={25} width={6} height={10} rx={2} fill={INK} {...s} />
        <rect x={32} y={25} width={6} height={10} rx={2} fill={INK} {...s} />
        <path d="M16 33 q2 5 8 5" fill="none" {...s} strokeWidth={1.6} />
        <circle cx={25} cy={38} r={1.8} fill={GOLD} {...s} strokeWidth={0.8} />
        <rect x={17} y={11} width={14} height={7} rx={2} fill={RED} {...s} strokeWidth={1} />
        <text x={24} y={16.4} fontSize={4.6} fill={PAPER} fontWeight={800} textAnchor="middle">
          LIVE
        </text>
      </>
    ),
  },
  // Cán bộ thuế: a tax notice with a red round seal.
  C19: {
    bg: '#5E6B3A',
    draw: () => (
      <>
        <rect x={12} y={10} width={20} height={27} rx={1.5} fill={PAPER} {...s} />
        <path d="M15 16 h14 M15 20 h14 M15 24 h9" {...s} strokeWidth={1.1} />
        <circle cx={30} cy={31} r={6.5} fill="none" stroke={RED} strokeWidth={2.2} />
        <circle cx={30} cy={31} r={3.6} fill="none" stroke={RED} strokeWidth={1} />
        <path d="M27.5 31 h5" stroke={RED} strokeWidth={1.2} />
      </>
    ),
  },
  // Đại Ái Tiên Tôn: Định Tiên Du, a green butterfly in flight.
  C20: {
    bg: '#1F2340',
    draw: () => (
      <>
        <path d="M24 22 C19 12 9 9 8 15 C7 21 14 25 23 25 Z" fill="#2E9E4F" {...s} strokeWidth={1.4} />
        <path d="M24 22 C29 12 39 9 40 15 C41 21 34 25 25 25 Z" fill="#2E9E4F" {...s} strokeWidth={1.4} />
        <path d="M23 26 C16 26 11 30 13 35 C15 39 21 35 23.5 29 Z" fill="#1F7A3A" {...s} strokeWidth={1.3} />
        <path d="M25 26 C32 26 37 30 35 35 C33 39 27 35 24.5 29 Z" fill="#1F7A3A" {...s} strokeWidth={1.3} />
        <circle cx={14} cy={16} r={2.4} fill="#B8F0B0" />
        <circle cx={34} cy={16} r={2.4} fill="#B8F0B0" />
        <circle cx={17} cy={32} r={1.6} fill="#B8F0B0" />
        <circle cx={31} cy={32} r={1.6} fill="#B8F0B0" />
        {/* Light body and antennae: ink would vanish on the night background. */}
        <path d="M24 19 v15" stroke={PAPER} strokeWidth={2.4} strokeLinecap="round" />
        <path d="M23.4 19 q-2 -5 -5 -6 M24.6 19 q2 -5 5 -6" fill="none" stroke={PAPER} strokeWidth={1} />
        <circle cx={18.4} cy={13} r={0.9} fill={PAPER} />
        <circle cx={29.6} cy={13} r={0.9} fill={PAPER} />
        <circle cx={10} cy={38} r={0.9} fill="#B8F0B0" />
        <circle cx={7} cy={34} r={0.6} fill="#B8F0B0" />
        <circle cx={39} cy={39} r={0.7} fill="#B8F0B0" />
      </>
    ),
  },
  // Cảnh sát: peaked cap with a gold star, handcuffs below.
  C21: {
    bg: '#8FB26A',
    draw: () => (
      <>
        <path d="M9 18 Q24 5 39 18 L35 25 H13 Z" fill="#4F7A3A" {...s} />
        <rect x={13} y={22} width={22} height={4.5} fill={RED} {...s} strokeWidth={1.3} />
        <path d="M12 26.5 Q24 33 36 26.5 Z" fill={INK} {...s} />
        <path d="M24 10.5 l1.5 3.3 3.5 .4 -2.6 2.4 .7 3.5 -3.1 -1.7 -3.1 1.7 .7 -3.5 -2.6 -2.4 3.5 -.4 Z" fill={GOLD} {...s} strokeWidth={0.9} />
        <circle cx={18.5} cy={36.5} r={4} fill="none" stroke={INK} strokeWidth={2.2} />
        <circle cx={29.5} cy={36.5} r={4} fill="none" stroke={INK} strokeWidth={2.2} />
        <path d="M22.5 36.5 h3" stroke={INK} strokeWidth={1.8} strokeDasharray="1.2 0.7" />
      </>
    ),
  },
  // Hướng dẫn viên du lịch: the guide's flag over Khuê Văn Các's round window, and a footprint trail.
  C22: {
    bg: '#E98A3A',
    draw: () => (
      <>
        <path d="M16 40 V9" {...s} strokeWidth={2.4} />
        <path d="M16 9 H37 L32 15.5 L37 22 H16 Z" fill={PAPER} {...s} />
        <path d="M25 11.5 c-3 0 -4.2 2.3 -4.2 4 0 2.4 4.2 5.2 4.2 5.2 s4.2 -2.8 4.2 -5.2 c0 -1.7 -1.2 -4 -4.2 -4 Z" fill={RED} {...s} strokeWidth={1} />
        <circle cx={25} cy={15.4} r={1.4} fill={PAPER} />
        <path d="M21 38 q4 -5 8 -3 t8 -4" fill="none" stroke={INK} strokeWidth={1.8} strokeDasharray="2.4 2.2" strokeLinecap="round" />
        <circle cx={37} cy={30.5} r={2} fill={RED} {...s} strokeWidth={1} />
      </>
    ),
  },
  // Kỹ thuật viên: a wrench across a gear.
  C23: {
    bg: '#5C7FA3',
    draw: () => (
      <>
        <path
          d="M21 10 h6 l.8 3.6 3 1.3 3.2 -2 4.1 4.1 -2 3.2 1.3 3 3.6 .8 v5.8 l-3.6 .8 -1.3 3 2 3.2 -4.1 4.1 -3.2 -2 -3 1.3 -.8 3.6 h-6 l-.8 -3.6 -3 -1.3 -3.2 2 -4.1 -4.1 2 -3.2 -1.3 -3 -3.6 -.8 v-5.8 l3.6 -.8 1.3 -3 -2 -3.2 4.1 -4.1 3.2 2 3 -1.3 Z"
          fill={GOLD}
          {...s}
          strokeWidth={1.6}
          transform="translate(3.6 1.6) scale(0.85)"
        />
        <circle cx={24} cy={24} r={5.6} fill={PAPER} {...s} strokeWidth={1.5} />
        <g transform="rotate(45 24 24)">
          <path d="M22 18 V37 a2 2 0 0 0 4 0 V18 a5 5 0 0 0 2.6 -7 l-2.4 2.4 h-4.4 l-2.4 -2.4 a5 5 0 0 0 2.6 7 Z" fill={PAPER} {...s} strokeWidth={1.5} />
        </g>
      </>
    ),
  },
  // Tù nhân: striped shirt behind bars.
  C24: {
    bg: '#B9B2A3',
    draw: () => (
      <>
        <path d="M11 41 q1 -11 13 -11 t13 11 Z" fill={PAPER} {...s} />
        <path d="M13 35.5 h22 M11.6 39 h24.8" stroke={INK} strokeWidth={2.2} />
        <circle cx={24} cy={21} r={8.5} fill={PINK} {...s} />
        <path d="M15.4 18.6 a8.7 8.7 0 0 1 17.2 0 Z" fill={PAPER} {...s} strokeWidth={1.5} />
        <path d="M16.6 15.4 h14.8" stroke={INK} strokeWidth={1.7} />
        <circle cx={21} cy={22} r={1.1} fill={INK} />
        <circle cx={27} cy={22} r={1.1} fill={INK} />
        <path d="M12 6 V42 M20 4.5 V43.5 M28 4.5 V43.5 M36 6 V42" stroke={INK} strokeWidth={2} />
      </>
    ),
  },
  // Phú thợ điện: a bolt between two insulators.
  C25: {
    bg: '#F0C83C',
    draw: () => (
      <>
        <path d="M27 6 L14 26 H22.5 L19.5 42 L34 20 H25.5 Z" fill={RED} {...s} />
        <path d="M6.5 15 h7 M34.5 33 h7" {...s} strokeWidth={2.6} />
        <path d="M9 11.5 v7 M12 12.5 v5 M36 30.5 v5 M39 29.5 v7" {...s} strokeWidth={1.5} />
      </>
    ),
  },
  // Thủy Tinh: a trident rising out of the flood.
  C26: {
    bg: '#8FC1D6',
    draw: () => (
      <>
        <path d="M24 8 V34 M15 11 v6 q0 6 9 6 t9 -6 v-6" fill="none" stroke={INK} strokeWidth={4.6} strokeLinecap="round" />
        <path d="M24 8 V34 M15 11 v6 q0 6 9 6 t9 -6 v-6" fill="none" stroke={GOLD} strokeWidth={2.2} strokeLinecap="round" />
        <path d="M4.5 32 q4 -5 8 0 t8 0 8 0 8 0 7 -1 Q40 44 24 46 Q8 44 4.5 32 Z" fill={INDIGO} {...s} />
        <path d="M9 37.5 q3.5 -3 7 0 t7 0 7 0 7 0" fill="none" stroke={PAPER} strokeWidth={1.5} strokeLinecap="round" />
      </>
    ),
  },
  // MC danh hài: a microphone and a laughing mask.
  C27: {
    bg: '#D9536F',
    draw: () => (
      <>
        <path d="M8 14 h21 v10 a10.5 12 0 0 1 -21 0 Z" fill={PAPER} {...s} />
        <path d="M12 20 q2.5 -3 5 0 M20 20 q2.5 -3 5 0" fill="none" {...s} strokeWidth={1.7} />
        <path d="M12.5 26 q6 7 12 0 Z" fill={RED} {...s} strokeWidth={1.3} />
        <g transform="rotate(24 34 28)">
          <rect x={32} y={25} width={5} height={16} rx={2} fill={INK} {...s} strokeWidth={1.2} />
          <circle cx={34.5} cy={20.5} r={5.4} fill={GOLD} {...s} />
          <path d="M29.6 18.6 h9.8 M29.6 22 h9.8 M34.5 15.4 v10.2" stroke={INK} strokeWidth={0.8} />
        </g>
      </>
    ),
  },
  // Thuyền trưởng: a ship's wheel with a captain's cap on top.
  C28: {
    bg: '#2E5A7D',
    draw: () => (
      <>
        <g stroke={INK} strokeWidth={3.4} strokeLinecap="round">
          <path d="M24 16 V42 M11 29 H37 M14.8 19.8 L33.2 38.2 M33.2 19.8 L14.8 38.2" />
        </g>
        <circle cx={24} cy={29} r={9.4} fill="none" stroke={INK} strokeWidth={5.4} />
        <circle cx={24} cy={29} r={9.4} fill="none" stroke={BROWN} strokeWidth={3} />
        <circle cx={24} cy={29} r={3} fill={GOLD} {...s} strokeWidth={1.2} />
        <path d="M13 12 Q24 2.5 35 12 L32.5 16 H15.5 Z" fill={PAPER} {...s} strokeWidth={1.6} />
        <path d="M15 16 H33 Q24 21 15 16 Z" fill={INK} {...s} strokeWidth={1.2} />
        <circle cx={24} cy={11} r={2} fill={GOLD} {...s} strokeWidth={0.9} />
      </>
    ),
  },
  // J79: a stage with two beams of light and a star.
  C29: {
    bg: '#3B2352',
    draw: () => (
      <>
        <path d="M10 9 L21 33 H8 Z" fill={GOLD} opacity={0.55} />
        <path d="M38 9 L27 33 H40 Z" fill={GOLD} opacity={0.55} />
        <path d="M24 8 l2.8 6.2 6.7 .8 -5 4.6 1.4 6.7 -5.9 -3.4 -5.9 3.4 1.4 -6.7 -5 -4.6 6.7 -.8 Z" fill={PINK} {...s} strokeWidth={1.4} />
        <path d="M7 33 H41 L37.5 40 H10.5 Z" fill={RED} {...s} />
        <path d="M13 36.5 h22" stroke={GOLD} strokeWidth={1.8} strokeDasharray="1.2 2.6" strokeLinecap="round" />
        <path d="M13 30 q1.5 -4 3 0 M32 30 q1.5 -4 3 0" fill="none" stroke={PAPER} strokeWidth={1.5} strokeLinecap="round" />
      </>
    ),
  },
  // Tiếp viên hàng không: a little hat, a scarf, and a plane taking off.
  C30: {
    bg: '#A9D3DE',
    draw: () => (
      <>
        <circle cx={22} cy={25} r={8.5} fill={PINK} {...s} />
        <path d="M13.4 24 q-.8 -9.5 8.6 -9.5 t8.6 9.5 q-4 -5 -8.6 -5 t-8.6 5 Z" fill={INK} {...s} strokeWidth={1.2} />
        <path d="M14.5 15.5 q7 -7 15 -1.2 l-1.6 3.2 q-6 -3 -12 .6 Z" fill={INDIGO} {...s} strokeWidth={1.4} />
        <path d="M10 41.5 q1.5 -8 12 -8 t12 8 Z" fill={INDIGO} {...s} />
        <path d="M17 33.5 q5 4 10 0 l-2.6 5.6 -2.4 -2.4 -2.4 2.4 Z" fill={RED} {...s} strokeWidth={1.2} />
        <circle cx={19.4} cy={26} r={1} fill={INK} />
        <circle cx={25} cy={26} r={1} fill={INK} />
        <path d="M31 14 l9.5 -4.5 q2 -.6 1.6 .8 l-9 5 -1 4.6 -1.6 .6 -.4 -3.8 -3.4 1.4 -.8 -1.2 Z" fill={PAPER} {...s} strokeWidth={1.2} />
      </>
    ),
  },
  // Trưởng đoàn đi bão: a red headband and the flag with its yellow star waved high.
  C31: {
    bg: '#E9C46A',
    draw: () => (
      <>
        <path d="M9 42 q1 -9 12 -9 t12 9 Z" fill={RED} {...s} />
        <circle cx={21} cy={25} r={8.5} fill={PINK} {...s} />
        <path d="M12.6 23 q8.4 -3.4 16.8 0 l0 -3 q-8.4 -3.4 -16.8 0 Z" fill={RED} {...s} strokeWidth={1.3} />
        <path d="M13.4 19.6 q1.5 -7 7.6 -7 t7.6 7 q-7.6 -2.6 -15.2 0 Z" fill={INK} {...s} strokeWidth={1.2} />
        <circle cx={18.2} cy={26} r={1} fill={INK} />
        <circle cx={24} cy={26} r={1} fill={INK} />
        <path d="M18 29 q3 3.4 6 0 Z" fill={PAPER} {...s} strokeWidth={1.1} />
        <path d="M32 40 L34 8" fill="none" {...s} strokeWidth={2} />
        <path d="M34 8 q4 -2.4 8 0 v9.5 q-4 -2.4 -8.4 0 Z" fill={RED} {...s} strokeWidth={1.4} />
        <path d="M38.2 9.6 l.9 2 2 .2 -1.5 1.4 .4 2.1 -1.8 -1.1 -1.8 1.1 .4 -2.1 -1.5 -1.4 2 -.2 Z" fill={GOLD} />
      </>
    ),
  },
  // Thánh Nhọ: his own little storm cloud, rain on nobody else.
  C32: {
    bg: '#8C93A8',
    draw: () => (
      <>
        <path d="M11 42 q1.5 -9 13 -9 t13 9 Z" fill={BROWN} {...s} />
        <circle cx={24} cy={27} r={8.4} fill={PINK} {...s} />
        <path d="M15.7 26 q.4 -7.4 8.3 -7.4 t8.3 7.4 q-3 -3.6 -8.3 -3.6 t-8.3 3.6 Z" fill={INK} {...s} strokeWidth={1.2} />
        <path d="M19.4 26.6 l3 1.2 M28.6 26.6 l-3 1.2" {...s} strokeWidth={1.3} />
        <path d="M21 32 q3 -2.6 6 0" fill="none" {...s} strokeWidth={1.4} />
        <path d="M13 16.5 q-4 -.4 -3.4 -4 t5 -3 q2 -4.6 7.4 -4 t6.6 3.8 q5 -1.4 6.4 2 t-3 5.2 Z" fill={INK} {...s} strokeWidth={1.2} />
        <path d="M12 20 l-1.4 4 M36.4 19 l-1.4 4 M39 25 l-1.2 3.6 M9.6 28 l-1.2 3.6" stroke={PAPER} strokeWidth={1.6} strokeLinecap="round" />
        <path d="M25.6 9.4 l-3.4 4 h2.6 l-1.4 3.6 4.4 -4.8 h-2.6 l1.6 -2.8 Z" fill={GOLD} {...s} strokeWidth={0.8} />
      </>
    ),
  },
  // Bà trà đá: a glass of iced tea on a low plastic stool.
  C33: {
    bg: '#7FA886',
    draw: () => (
      <>
        <path d="M15 11 H33 L30.4 31 H17.6 Z" fill={PAPER} {...s} />
        <path d="M15.9 17 H32.1 L30.3 30.6 H17.7 Z" fill={GOLD} opacity={0.85} />
        <rect x={18.6} y={15} width={5.6} height={5.6} rx={1} fill={PAPER} {...s} strokeWidth={1} transform="rotate(-12 21 18)" />
        <rect x={24.6} y={17} width={5} height={5} rx={1} fill={PAPER} {...s} strokeWidth={1} transform="rotate(14 27 19)" />
        <path d="M28 6.5 L25.5 20" {...s} strokeWidth={1.8} />
        <path d="M10 32 H38 L36.8 35.4 H11.2 Z" fill={RED} {...s} />
        <path d="M13.4 35.6 L11.8 42 M34.6 35.6 L36.2 42" {...s} strokeWidth={2.6} />
        <path d="M14 39 H34" {...s} strokeWidth={1.4} />
      </>
    ),
  },
  // Bà trùm chợ: gold earrings, a bun, and the price fan of banknotes.
  C34: {
    bg: '#C96F4A',
    draw: () => (
      <>
        <circle cx={20} cy={10.5} r={4} fill={INK} {...s} strokeWidth={1} />
        <path d="M8 42 q1.5 -9 12 -9 t12 9 Z" fill={INDIGO} {...s} />
        <circle cx={20} cy={24} r={9} fill={PINK} {...s} />
        <path d="M11 23.4 q.4 -10 9 -10 t9 10 q-2 -5 -9 -5.6 q-7 .6 -9 5.6 Z" fill={INK} {...s} strokeWidth={1.2} />
        <path d="M15 24 q1.6 -1.6 3.2 0 M22 24 q1.6 -1.6 3.2 0" fill="none" {...s} strokeWidth={1.3} />
        <path d="M17.4 28.4 q2.6 2.6 5.2 0 Z" fill={RED} {...s} strokeWidth={1} />
        <circle cx={10.8} cy={28.4} r={1.7} fill={GOLD} {...s} strokeWidth={0.9} />
        <circle cx={29.2} cy={28.4} r={1.7} fill={GOLD} {...s} strokeWidth={0.9} />
        {[-32, -8, 16].map((a, i) => (
          <rect key={a} x={32.4} y={21} width={6.4} height={13} rx={1} fill={[GOLD, PAPER, RED][i]} {...s} strokeWidth={1.2} transform={`rotate(${a} 35.6 36)`} />
        ))}
      </>
    ),
  },
  // Dân độ xe: his ride of the moment (an arm in plaster after the last race, until the xe đua).
  C35: { bg: '#D7DCE2', draw: (variant = 3) => RIDES[variant] ?? RIDES[3] },
};

function AvatarImpl({ character, size = 40, label, variant }: { character: string | null; size?: number | string; label?: string; variant?: number }) {
  const a = character ? AVATARS[character] : undefined;
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className="avatar" role="img" aria-label={label}>
      <circle cx={24} cy={24} r={22} fill={a?.bg ?? PAPER} stroke={INK} strokeWidth={2.5} />
      <circle cx={24} cy={24} r={18.5} fill="none" stroke={INK} strokeWidth={0.8} />
      {a ? a.draw(variant) : <text x={24} y={30} textAnchor="middle" fontSize={16} fontWeight={700} fill={INK}>{label?.[0]?.toUpperCase() ?? '?'}</text>}
    </svg>
  );
}

export const AVATAR_IDS = Object.keys(AVATARS);
/** The ground a character's portrait stands on. */
export const avatarGround = (character: string | null | undefined): string | undefined => (character ? AVATARS[character]?.bg : undefined);

// ---------------------------------------------------------------- buildings & cards

/** Nhà ống mái ngói. */
export function House({ size = 12, color = RED }: { size?: number; color?: string }) {
  return (
    <svg viewBox="0 0 12 14" width={size} height={size * (14 / 12)} className="house" aria-hidden>
      <rect x={2} y={5} width={8} height={8.5} fill={PAPER} stroke={INK} strokeWidth={1} />
      <path d="M1 5.5 L6 1 L11 5.5 Z" fill={color} stroke={INK} strokeWidth={1} strokeLinejoin="round" />
      <rect x={5} y={9} width={2} height={4.5} fill={BROWN} />
    </svg>
  );
}

/**
 * Quán trà đá on a tile: an awning striped in her colour, a glass of iced tea on a low table,
 * a red plastic stool for every chair she has put out. Faded while the stall is closed.
 */
export function TeaStall({ color = GOLD, chairs = 0, open = true, size = 24 }: { color?: string; chairs?: number; open?: boolean; size?: number }) {
  const stools = [5, 19, 12].slice(0, Math.max(0, Math.min(3, chairs)));
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={`tea-stall${open ? '' : ' shut'}`} aria-hidden>
      <rect x={0.75} y={0.75} width={22.5} height={22.5} rx={4} fill="#FFFDF6" stroke={color} strokeWidth={1.5} />
      {/* awning */}
      <path d="M3 4 H21 V8.2 H3 Z" fill="#FFFDF6" stroke={INK} strokeWidth={0.8} />
      {[3, 7.5, 12, 16.5].map((x) => (
        <rect key={x} x={x} y={4} width={2.25} height={4.2} fill={color} />
      ))}
      <path d="M3 8.2 q1.125 1.4 2.25 0 q1.125 1.4 2.25 0 q1.125 1.4 2.25 0 q1.125 1.4 2.25 0 q1.125 1.4 2.25 0 q1.125 1.4 2.25 0 q1.125 1.4 2.25 0 q1.125 1.4 2.25 0" fill={color} stroke={INK} strokeWidth={0.6} />
      <line x1={4} y1={9} x2={4} y2={16} stroke={INK} strokeWidth={0.8} />
      <line x1={20} y1={9} x2={20} y2={16} stroke={INK} strokeWidth={0.8} />
      {/* table and a glass of iced tea */}
      <rect x={7} y={15.2} width={10} height={1.4} rx={0.4} fill={BROWN} stroke={INK} strokeWidth={0.5} />
      <path d="M9.6 9.8 H14.4 L13.7 15.2 H10.3 Z" fill="#E39A2F" stroke={INK} strokeWidth={0.7} strokeLinejoin="round" />
      <rect x={10.4} y={10.6} width={1.6} height={1.6} rx={0.3} fill="#FFFFFF" opacity={0.9} />
      <rect x={12.2} y={11.6} width={1.4} height={1.4} rx={0.3} fill="#FFFFFF" opacity={0.85} />
      <line x1={13.2} y1={9.8} x2={14.6} y2={8.4} stroke={INK} strokeWidth={0.5} />
      {/* plastic stools */}
      {stools.map((x) => (
        <g key={x}>
          <rect x={x - 2.2} y={18.2} width={4.4} height={1.2} rx={0.5} fill={RED} stroke={INK} strokeWidth={0.5} />
          <path d={`M${x - 1.8} 19.4 L${x - 2.3} 22 M${x + 1.8} 19.4 L${x + 2.3} 22`} stroke={RED} strokeWidth={0.9} strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
}

/** Tòa cao tầng. */
export function Hotel({ size = 14, color = INDIGO }: { size?: number; color?: string }) {
  return (
    <svg viewBox="0 0 12 18" width={size * (12 / 18) * 1.4} height={size * 1.4} className="hotel" aria-hidden>
      <rect x={2} y={2} width={8} height={15.5} fill={color} stroke={INK} strokeWidth={1} />
      {[4.5, 7.5, 10.5, 13.5].map((y) => (
        <line key={y} x1={3.5} y1={y} x2={8.5} y2={y} stroke={GOLD} strokeWidth={1} />
      ))}
      <path d="M2 2 L6 0.5 L10 2" fill={RED} stroke={INK} strokeWidth={0.8} />
    </svg>
  );
}

type Draw = (color: string) => JSX.Element;
const thin = { stroke: INK, strokeWidth: 1.1, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
/** A lightning bolt around (x, y). */
const bolt = (x: number, y: number, k = 1) => (
  <path d={`M${x + 1.2 * k} ${y - 5 * k} L${x - 2.8 * k} ${y + 0.6 * k} H${x - 0.3 * k} L${x - 1.3 * k} ${y + 5 * k} L${x + 2.8 * k} ${y - 1 * k} H${x + 0.4 * k} Z`} fill={GOLD} {...thin} strokeWidth={0.9} />
);
/** A steel pylon standing at x, `top` high, with the owner's insulators on its arms. */
const pylon = (x: number, top: number, w: number, color: string, arms: number) => (
  <>
    <path d={`M${x - w} 25 L${x - 0.7} ${top} H${x + 0.7} L${x + w} 25 L${x - w * 0.55} ${top + (25 - top) * 0.55} M${x - w} 25 L${x + w * 0.55} ${top + (25 - top) * 0.55}`} fill="none" {...thin} strokeWidth={1.4} />
    {Array.from({ length: arms }, (_, i) => {
      const y = top + 2 + i * 3.6;
      const r = w * 0.85 + i * 0.6;
      return (
        <g key={i}>
          <path d={`M${x - r} ${y} H${x + r}`} {...thin} strokeWidth={1.5} />
          <path d={`M${x - r} ${y} v2.2 M${x + r} ${y} v2.2`} stroke={color} strokeWidth={1.8} />
        </g>
      );
    })}
  </>
);

/** Each step another building, the last one the landmark (as the hotel is after the houses). */
const WORKS: Record<'power' | 'water' | 'station', Draw[]> = {
  power: [
    // Hạ áp: cột gỗ.
    (c) => (
      <>
        <rect x={10.8} y={6} width={2.4} height={19} fill={BROWN} {...thin} />
        <rect x={4.5} y={9} width={15} height={2.2} fill={BROWN} {...thin} />
        {[6, 12, 18].map((x) => (
          <rect key={x} x={x - 1.1} y={5.8} width={2.2} height={3.2} fill={c} {...thin} strokeWidth={0.9} />
        ))}
      </>
    ),
    // Trung áp: trạm biến áp giữa hai cột.
    (c) => (
      <>
        <path d="M4 25 V5 M20 25 V5" {...thin} stroke={INK} strokeWidth={2.4} />
        <path d="M2 7 H22" {...thin} strokeWidth={2.4} />
        <rect x={6.5} y={11} width={11} height={11} rx={1} fill={c} {...thin} />
        <path d="M9 11 V8 M15 11 V8" {...thin} strokeWidth={1.6} />
        {bolt(12, 16.5, 0.9)}
      </>
    ),
    // Cao áp: một tháp thép.
    (c) => pylon(12, 2, 6.5, c, 2),
    // Siêu cao áp: hai tháp, nhà điều khiển và tia điện.
    (c) => (
      <>
        {pylon(5.4, 2, 4.2, c, 3)}
        {pylon(18.6, 2, 4.2, c, 3)}
        <rect x={7.4} y={16.5} width={9.2} height={8.5} fill={c} {...thin} />
        <rect x={6.6} y={14.8} width={10.8} height={2} fill={GOLD} {...thin} strokeWidth={0.9} />
        {bolt(12, 8.4, 1.35)}
      </>
    ),
  ],
  water: [
    // Giếng khoan.
    (c) => (
      <>
        <path d="M6.5 19 V10 M17.5 19 V10" {...thin} strokeWidth={1.8} />
        <path d="M3.5 11 L12 4.5 L20.5 11 Z" fill={c} {...thin} />
        <path d="M5 18 H19 V24 Q12 26 5 24 Z" fill={PAPER} {...thin} />
        <ellipse cx={12} cy={18} rx={7} ry={2} fill={SKY} {...thin} />
      </>
    ),
    // Trạm bơm: nhà bơm và bồn nước.
    (c) => (
      <>
        <rect x={2.5} y={14} width={10.5} height={11} fill={PAPER} {...thin} />
        <path d="M1 14.5 L7.8 8 L14.5 14.5 Z" fill={c} {...thin} />
        <rect x={5.8} y={18.5} width={4} height={6.5} fill={BROWN} {...thin} strokeWidth={0.8} />
        <rect x={15} y={8} width={7.5} height={17} rx={1.2} fill={SKY} {...thin} />
        <rect x={14.6} y={6.6} width={8.3} height={3} rx={1} fill={c} {...thin} strokeWidth={0.9} />
      </>
    ),
    // Nhà máy nước: tháp nước và hai bể.
    (c) => (
      <>
        <path d="M9 25 L10 13 M15 25 L14 13 M9.6 19 H14.4" fill="none" {...thin} strokeWidth={1.7} />
        <path d="M4.5 6.5 H19.5 V11 Q12 16.5 4.5 11 Z" fill={SKY} {...thin} />
        <path d="M3.8 6.8 L12 1.5 L20.2 6.8 Z" fill={c} {...thin} />
        <rect x={1.4} y={18.5} width={6.4} height={6.5} rx={1} fill={PAPER} {...thin} />
        <rect x={16.2} y={18.5} width={6.4} height={6.5} rx={1} fill={PAPER} {...thin} />
      </>
    ),
    // Thủy cung: mái vòm nước giữa hai tháp vàng.
    (c) => (
      <>
        <path d="M5 17 Q5 7 12 7 Q19 7 19 17 Z" fill={SKY} {...thin} />
        <path d="M12 7 V1.5" {...thin} stroke={GOLD} strokeWidth={1.6} />
        <path d="M9.5 13.5 q2.5 -2.6 5 0 q-2.5 2.6 -5 0 Z M14.5 13.5 l1.8 -1.3 v2.6 Z" fill={GOLD} {...thin} strokeWidth={0.8} />
        <rect x={4.5} y={17} width={15} height={8} fill={c} {...thin} />
        <path d="M4.5 17.6 H19.5" stroke={GOLD} strokeWidth={1.6} />
        <path d="M9.8 25 V21.4 Q12 18.8 14.2 21.4 V25 Z" fill={INK} />
        {[2.9, 21.1].map((x) => (
          <g key={x}>
            <rect x={x - 2} y={9.5} width={4} height={15.5} fill={PAPER} {...thin} />
            <path d={`M${x - 2.5} 9.8 L${x} 3.5 L${x + 2.5} 9.8 Z`} fill={GOLD} {...thin} strokeWidth={0.9} />
          </g>
        ))}
      </>
    ),
  ],
  station: [
    // Bến đậu: cầu tàu, cọc neo, cờ hiệu.
    (c) => (
      <>
        <path d="M5 21 V25 M18 21 V25" {...thin} strokeWidth={2.2} />
        <rect x={2} y={18.5} width={20} height={3.2} fill={BROWN} {...thin} />
        <path d="M5 18.5 V13.8 H4 V11.5 H10 V13.8 H9 V18.5 Z" fill={INK} />
        <path d="M15.5 18.5 V5" {...thin} strokeWidth={1.6} />
        <path d="M15.5 5 L22.5 7.6 L15.5 10.4 Z" fill={c} {...thin} />
      </>
    ),
    // Kho hàng: nhà kho và thùng hàng.
    (c) => (
      <>
        <rect x={2.5} y={12} width={19} height={13} fill={PAPER} {...thin} />
        <path d="M1 12.6 L12 4.5 L23 12.6 Z" fill={c} {...thin} />
        <rect x={11.5} y={15.5} width={7} height={9.5} fill={BROWN} {...thin} />
        <rect x={3.2} y={18.4} width={6.6} height={6.6} fill={GOLD} {...thin} />
        <path d="M3.2 18.4 L9.8 25 M9.8 18.4 L3.2 25" {...thin} strokeWidth={0.8} />
      </>
    ),
    // Sào huyệt: lũy đá, hải đăng và lá cờ của thuyền trưởng.
    (c) => (
      <>
        <path d="M15.8 25 L16.8 7.5 H21.2 L22.4 25 Z" fill={PAPER} {...thin} />
        <path d="M16.4 14.5 H21.7 L22 19 H16.1 Z" fill={c} {...thin} strokeWidth={0.8} />
        <rect x={16.6} y={4.4} width={4.8} height={3.4} fill={GOLD} {...thin} />
        <path d="M15.8 4.6 L19 1.2 L22.2 4.6 Z" fill={c} {...thin} />
        <path d="M1 25 V15.5 H3.6 V17.5 H6 V15.5 H8.6 V17.5 H11 V15.5 H13.6 V17.5 H16 V25 Z" fill={BROWN} {...thin} />
        <path d="M5.8 25 V21.8 Q8 19.4 10.2 21.8 V25 Z" fill={INK} />
        <path d="M4.2 15.5 V1.8" {...thin} strokeWidth={1.5} />
        <path d="M4.2 2 H13.6 L11.8 5.6 L13.6 9.2 H4.2 Z" fill={INK} {...thin} />
        <circle cx={8.2} cy={5} r={1.7} fill={PAPER} />
        <path d="M6.4 7.6 H10" stroke={PAPER} strokeWidth={1.1} strokeLinecap="round" />
      </>
    ),
  ],
};

/** Công trình trên bến xe, sân bay, Điện lực, Nước sạch: mỗi cấp một hình, cấp cuối là công trình lớn. */
export function Works({ kind, level, color = RED, size }: { kind: string; level: number; color?: string; size?: number }) {
  const steps = WORKS[kind === 'power' || kind === 'water' ? kind : 'station'];
  const step = Math.min(Math.max(1, level), steps.length);
  return (
    <svg viewBox="0 0 24 26" width={size} height={size && (size * 26) / 24} className={`works${step === steps.length ? ' works-top' : ''}`} aria-hidden>
      {steps[step - 1](color)}
    </svg>
  );
}

/** Cờ cắm đất: cán tre, lá cờ màu người chủ. Thế chấp = cờ rủ, có gạch chéo. */
export function Flag({ color, mortgaged = false }: { color: string; mortgaged?: boolean }) {
  return (
    <svg viewBox="0 0 16 20" className="flag" aria-hidden>
      <ellipse cx={3.2} cy={18.6} rx={2.6} ry={1} fill={INK} opacity={0.35} />
      {/* A white edge keeps it apart from the picture behind. Drawn, not a CSS shadow: one of those
          per owned tile made every repaint of a late board half as dear again. */}
      <path d={mortgaged ? 'M3.2 1 V18.6 M3.8 2 L8.5 2.4 L8 11 L3.8 10.2 Z' : 'M3.2 1 V18.6 M3.8 1.6 C7 0.4 9.5 3.4 15 1.8 L13 5.6 L15 9.4 C9.5 11 7 8 3.8 9.2 Z'} fill="none" stroke="#fff" strokeWidth={3.4} strokeLinejoin="round" strokeLinecap="round" />
      <line x1={3.2} y1={1} x2={3.2} y2={18.6} stroke={BROWN} strokeWidth={1.6} strokeLinecap="round" />
      {mortgaged ? (
        <>
          <path d="M3.8 2 L8.5 2.4 L8 11 L3.8 10.2 Z" fill={color} stroke={INK} strokeWidth={1} strokeLinejoin="round" />
          <path d="M4.2 3 L7.8 10" stroke={PAPER} strokeWidth={1.2} />
        </>
      ) : (
        <path
          d="M3.8 1.6 C7 0.4 9.5 3.4 15 1.8 L13 5.6 L15 9.4 C9.5 11 7 8 3.8 9.2 Z"
          fill={color}
          stroke={INK}
          strokeWidth={1.1}
          strokeLinejoin="round"
        />
      )}
      <circle cx={3.2} cy={1.2} r={1.1} fill={GOLD} stroke={INK} strokeWidth={0.6} />
    </svg>
  );
}

export function CardBack({ deck, size = 48 }: { deck: 'chance' | 'community' | 'event'; size?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className="card-back" aria-hidden>
      {deck === 'event' ? (
        <Drum />
      ) : (
        <>
          <rect x={4} y={4} width={40} height={40} rx={4} fill={deck === 'chance' ? RED : GOLD} stroke={INK} strokeWidth={2} />
          <rect x={8} y={8} width={32} height={32} rx={2} fill="none" stroke={deck === 'chance' ? GOLD : RED} strokeWidth={1.2} />
          {deck === 'chance' ? (
            <text x={24} y={33} textAnchor="middle" fontSize={24} fontWeight={700} fill={PAPER}>
              ?
            </text>
          ) : (
            <path d="M24 14 q6 6 0 14 q-6 -8 0 -14 M16 22 q6 2 8 8 q-8 0 -8 -8 M32 22 q-6 2 -8 8 q8 0 8 -8" fill={RED} stroke={INK} strokeWidth={1} />
          )}
        </>
      )}
    </svg>
  );
}

/** Pure on their props: skip re-rendering the SVG when nothing about it changed. */
export const TileIcon = memo(TileIconImpl);
export const Avatar = memo(AvatarImpl);
