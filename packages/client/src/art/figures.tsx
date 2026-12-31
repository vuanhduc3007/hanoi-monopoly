/**
 * The four people on the hanging scrolls of the first screen (tranh tứ bình): whole figures in the
 * same woodcut manner as art/prints.ts, chubby like the children of Đông Hồ prints. 96 × 140 boxes.
 */
import { memo } from 'react';
import { Avatar } from './icons';
import { BROWN, GOLD, GREY, INDIGO, INK, LINE, ORANGE, PAPER, PINK, RED, SKY, box, c, dot, line, oval, petals, round, star, type Shape } from './prints';

const SKIN = '#F2CDA6';
const UNIFORM = '#4F7A3A';
const MAGENTA = '#C2477A';
const DENIM = '#5C7FA3';

/** Head without hair or hat: round cheeks, a smile. Centre (48, 41). */
const head = (): Shape[] => [
  [c(28.5, 43, 4), SKIN],
  [c(67.5, 43, 4), SKIN],
  [c(48, 41, 19), SKIN, 2.4],
  dot(36.5, 48, 3.6, PINK),
  dot(59.5, 48, 3.6, PINK),
  dot(41, 42, 2.1),
  dot(55, 42, 2.1),
  line('M37.5 36.500Q41 34 44 36M52 36Q55 34 58.5 36.5', 1.6),
  ['M42.5 48.500Q48 55 53.5 48.500Z', RED, 1.6],
];
const legs = (color: string, shoes: string): Shape[] => [
  ['M33 98H63L65 128H51.500L48 110L44.5 128H31Z', color, 2.2],
  ['M30 126H45V135H24Q24 128 30 126ZM66 126H51V135H72Q72 128 66 126Z', shoes, 2.2],
];
const torso = 'M31 65Q48 56 65 65L68 103H28Z';
/** Arm hanging at the left, arm raised at the right. */
const armDown = 'M34 64Q19 70 15 88L24 92Q29 83 37 80Z';
const armUp = 'M62 64Q74 66 79 50L88 54Q84 76 64 79Z';

export const FIGURES: Record<string, Shape[]> = {
  // Thợ xây: hard hat, orange vest, bricks under one arm and a trowel in the air.
  C10: [
    ...legs(INDIGO, BROWN),
    [armUp, SKY, 2.2],
    [torso, SKY, 2.2],
    ['M31 65Q36 62 41 61L44 103H28ZM65 65Q60 62 55 61L52 103H68Z', ORANGE, 2],
    line('M30 82H42.500M53.5 82H67', 4, GOLD),
    [box(28, 99, 40, 6), BROWN, 1.8],
    [box(43, 98.5, 10, 7), GOLD, 1.5],
    [box(3, 92, 28, 11), RED, 2],
    [box(3, 103, 28, 11), RED, 2],
    [box(6, 81, 22, 11), ORANGE, 2],
    line('M17 81V92M12 92V103M22 92V103M17 103V114', 1.4),
    [armDown, SKY, 2.2],
    [c(20, 92, 5), SKIN, 2],
    line('M84 49L86 34', 5),
    line('M84 49L86 34', 2.2, BROWN),
    ['M87 35L76 12L95 17Z', GREY, 2.2],
    line('M82 17L88 28', 1.2, PAPER),
    [c(84, 50, 5), SKIN, 2],
    ...head(),
    ['M27 35Q26 11 48 10Q70 11 69 35Z', GOLD, 2.6],
    ['M43 11Q48 8 53 11V34H43Z', ORANGE, 1.8],
    line('M33 29Q33 19 39 16', 2, '#FFF3C4'),
    [round(22, 32, 52, 6, 3), GOLD, 2.4],
  ],
  // Cảnh sát: peaked cap with the gold star, striped baton up, handcuffs hanging from the other hand.
  C21: [
    ...legs(UNIFORM, INK),
    [armUp, UNIFORM, 2.2],
    [torso, UNIFORM, 2.4],
    ['M41 61L48 72L55 61Z', PAPER, 1.6],
    ['M46 68H50L52 88L48 93L44 88Z', RED, 1.4],
    dot(37, 80, 1.7, GOLD),
    dot(37, 90, 1.7, GOLD),
    [round(55, 74, 9, 9, 1.5), UNIFORM, 1.5],
    line('M56 72H63', 3, GOLD),
    ['M31 65L41 61L42 65L32 70ZM65 65L55 61L54 65L64 70Z', RED, 1.4],
    [box(28, 98, 40, 6), BROWN, 1.8],
    [box(43, 97, 10, 8), GOLD, 1.6],
    [armDown, UNIFORM, 2.2],
    line(c(13, 105, 6.5), 3.6),
    line(c(13, 105, 6.5), 1.4, GREY),
    line(c(27, 108, 6.5), 3.6),
    line(c(27, 108, 6.5), 1.4, GREY),
    line('M18.5 104L22 105', 2.4),
    [c(19, 93, 5), SKIN, 2],
    line('M83 56L91 8', 8),
    line('M83 56L91 8', 4.6, PAPER),
    line('M85.7 40L87 32M88.3 24L89.6 16', 4.6, RED),
    [c(84, 50, 5), SKIN, 2],
    ...head(),
    ['M19 21Q30 3 48 3Q66 3 77 21L67 29H29Z', UNIFORM, 2.6],
    [box(29, 25, 38, 6), RED, 1.8],
    ['M27 31H69Q62 37.5 48 37.5Q34 37.5 27 31Z', INK, 1.6],
    [star(48, 14.5, 7.5, 3.2, 5), GOLD, 1.4],
  ],
  // Thánh săn sale: long hair, a phone up to buy from afar, bags on the other arm.
  C13: [
    ['M26 42Q22 12 48 12Q74 12 70 42Q74 66 68 80H28Q22 66 26 42Z', INK, 2],
    line('M38 100V128M58 100V128', 9),
    line('M38 100V128M58 100V128', 5.4, SKIN),
    ['M31 126H43V135H25Q25 128 31 126ZM65 126H53V135H71Q71 128 65 126Z', RED, 2.2],
    [armUp, MAGENTA, 2.2],
    ['M32 65Q48 57 64 65L62 84L73 113Q48 121 23 113L34 84Z', MAGENTA, 2.4],
    line('M34 84Q48 88 62 84', 4, GOLD),
    line('M34 113L38 95M48 116V96M62 113L58 95', 1.3),
    [petals(39, 74, 4.5, 5), GOLD, 0.9],
    [petals(57, 74, 4.5, 5), GOLD, 0.9],
    line('M7 101Q14 84 20 101M17 107Q23 86 30 107', 2),
    [`M2 101H25L23 125H4Z`, PAPER, 2.2],
    [`M14 107H36L34 131H16Z`, RED, 2.2],
    line('M30 113L20 125', 2, PAPER),
    dot(21, 115, 2.3, PAPER),
    dot(29, 123, 2.3, PAPER),
    [armDown, MAGENTA, 2.2],
    [c(20, 91, 5), SKIN, 2],
    [round(76, 18, 16, 28, 3), INK, 2],
    [box(78.5, 22, 11, 18), SKY, 1.2],
    [petals(84, 31, 5, 5), GOLD, 0.9],
    [c(84, 49, 5), SKIN, 2],
    ...head(),
    ['M28.5 42Q26 18 48 18Q70 18 67.5 42Q64 30 54 27Q44 35 34 33Q30 36 28.5 42Z', INK, 1.6],
    [petals(63, 23, 8, 5), RED, 1.4],
    dot(63, 23, 2.2, GOLD),
    dot(28, 49, 1.9, GOLD),
    dot(68, 49, 1.9, GOLD),
  ],
  // Kỹ thuật viên: red cap, denim overalls, a wrench as long as his arm and a gear at his feet.
  C23: [
    ...legs(DENIM, INK),
    [armUp, PAPER, 2.2],
    [torso, PAPER, 2.2],
    ['M35 76H61L67 104H29Z', DENIM, 2.2],
    line('M37 77L35 63M59 77L61 63', 5.5),
    line('M37 77L35 63M59 77L61 63', 2.8, DENIM),
    dot(37, 78, 2.2, GOLD),
    dot(59, 78, 2.2, GOLD),
    [round(41, 83, 14, 12, 2), SKY, 1.6],
    line('M45 80V88M50 79V88', 2.2, RED),
    [star(16, 112, 17, 12.5, 9), GOLD, 2.2],
    [c(16, 112, 6), PAPER, 2],
    [armDown, PAPER, 2.2],
    [c(19, 93, 5), SKIN, 2],
    line('M82 66L88 26', 10),
    line('M82 66L88 26', 5.6, GREY),
    ['M80 24Q75 11 84 4L86 15L93 16L97 6Q102 19 93 27Q86 31 80 24Z', GREY, 2.2],
    [c(84, 50, 5), SKIN, 2],
    ...head(),
    ['M28 34Q27 13 48 12Q69 13 68 34Q48 28 28 34Z', RED, 2.6],
    ['M66 30Q80 28 84 35Q75 39 64 36Z', RED, 2.2],
    [c(48, 23, 5.5), PAPER, 1.5],
    [star(48, 23, 4, 2.6, 7), INDIGO, 0],
    line('M34 27Q35 20 40 17', 1.8, PINK),
  ],
};

/** A whole figure standing on its shadow; somebody not drawn yet shows the round portrait. */
export const Figure = memo(function Figure({ id, className }: { id: string; className?: string }) {
  const shapes = FIGURES[id];
  if (!shapes) return <Avatar character={id} size="100%" label="" />;
  return (
    <svg viewBox="-4 0 106 142" className={className} strokeLinejoin="round" strokeLinecap="round" aria-hidden>
      <path d={oval(48, 135, 40, 5)} fill={INK} opacity={0.22} />
      {shapes.map(([d, fill, w = LINE, ink = INK], i) => (
        <g key={i}>
          {fill && <path d={d} fill={fill} transform={w ? 'translate(.8 .6)' : undefined} />}
          {w > 0 && <path d={d} fill="none" stroke={ink} strokeWidth={w} />}
        </g>
      ))}
    </svg>
  );
});
