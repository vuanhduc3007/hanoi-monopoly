/**
 * Woodcut pictures in the manner of Đông Hồ prints: thick ink lines, flat earth colours laid a
 * hair beside the lines (the blocks never meet exactly) and a paper edge around it all. They are
 * plain paths, so that one drawing serves the canvas of the effects (lib/fxPlayer.ts) and the page
 * (art/Print.tsx). Every picture lives in a 48 × 48 box.
 */
export const INK = '#2B2522';
export const PAPER = '#F7EFDC';
export const RED = '#B8312F';
export const GOLD = '#E3A72F';
export const INDIGO = '#2E4A7D';
export const GREEN = '#5F7F3A';
export const BROWN = '#8A5A3B';
export const PINK = '#E7A6A1';
export const SKY = '#8FB3C9';
export const VIOLET = '#5B3A6E';
export const ORANGE = '#D9822B';
export const JADE = '#3E7C7B';
export const GREY = '#B9B2A3';

/** Path, colour (null: line only), width of the line (0: none), its colour. */
export type Shape = [d: string, fill: string | null, w?: number, ink?: string];
export const LINE = 2;

const n = (x: number): number => Math.round(x * 10) / 10;
export const c = (x: number, y: number, r: number): string => `M${n(x - r)} ${y}a${r} ${r} 0 1 0 ${n(2 * r)} 0a${r} ${r} 0 1 0 ${n(-2 * r)} 0Z`;
export const oval = (x: number, y: number, a: number, b: number): string => `M${n(x - a)} ${y}a${a} ${b} 0 1 0 ${n(2 * a)} 0a${a} ${b} 0 1 0 ${n(-2 * a)} 0Z`;
export const box = (x: number, y: number, w: number, h: number): string => `M${x} ${y}h${w}v${h}h${-w}Z`;
export const round = (x: number, y: number, w: number, h: number, r: number): string =>
  `M${x + r} ${y}h${n(w - 2 * r)}q${r} 0 ${r} ${r}v${n(h - 2 * r)}q0 ${r} ${-r} ${r}h${n(2 * r - w)}q${-r} 0 ${-r} ${-r}v${n(2 * r - h)}q0 ${-r} ${r} ${-r}Z`;
const around = (count: number, f: (a: number, i: number) => string): string =>
  Array.from({ length: count }, (_, i) => f((i / count) * Math.PI * 2 - Math.PI / 2, i)).join('');
const p = (x: number, y: number, r: number, a: number): string => `${n(x + r * Math.cos(a))} ${n(y + r * Math.sin(a))}`;
export const star = (x: number, y: number, far: number, near: number, points: number): string =>
  around(points * 2, (a, i) => `${i ? 'L' : 'M'}${p(x, y, i % 2 ? near : far, a)}`) + 'Z';
export const petals = (x: number, y: number, r: number, count: number, wide = 0.62): string =>
  around(count, (a) => `M${x} ${y}Q${p(x, y, r, a - wide)} ${p(x, y, r, a)}Q${p(x, y, r, a + wide)} ${x} ${y}Z`);
const rays = (x: number, y: number, from: number, to: number, count: number): string =>
  around(count, (a) => `M${p(x, y, from, a)}L${p(x, y, to, a)}`);
/** The curl on Đông Hồ pigs, clouds and waves. */
export const curl = (x: number, y: number, r: number): string =>
  `M${n(x + r)} ${y}a${r} ${r} 0 1 0 ${-r} ${r}a${n(r * 0.6)} ${n(r * 0.6)} 0 1 0 ${n(-r * 0.5)} ${n(-r * 1.05)}`;
export const line = (d: string, w = 1.4, ink = INK): Shape => [d, null, w, ink];
export const dot = (x: number, y: number, r: number, color = INK): Shape => [c(x, y, r), color, 0];
const wheel = (x: number, y: number, r: number): Shape[] => [[c(x, y, r), GREY, 2.4], dot(x, y, r * 0.35)];
const face = (x: number, y: number): Shape[] => [dot(x - 3, y, 1.1), dot(x + 3, y, 1.1), line(`M${x - 3} ${y + 3.4}q3 2.6 6 0`, 1.3)];

const scooter = (color: string): Shape[] => [
  ['M8 25H25L28 32H34L30.5 14H35L41 30L38 34H12Q7 32 8 25Z', color],
  ['M8 21H22Q26 21 25 25.5H7Q6 21 8 21Z', INK, 1],
  line('M27 13.5H36', 3),
  [c(35, 19, 2.2), GOLD, 1.2],
  ...wheel(13, 36, 5.8),
  ...wheel(37, 36, 5.8),
];
const flame = (x = 0): Shape[] => [
  [`M${24 + x} 4Q34 14 34 22Q38 20 37 15Q44 26 40 35Q36 44 24 44Q12 44 8 35Q6 26 14 18Q14 24 18 24Q16 12 ${24 + x} 4Z`, RED],
  ['M25 20Q32 28 30 35Q28 41 24 41Q17 41 17 34Q18 30 21 29Q24 26 25 20Z', GOLD, 1.4],
];
const hat = (color = GOLD): Shape[] => [
  ['M5 25Q15 18 24 7Q33 18 43 25Q24 31 5 25Z', color],
  line('M12 21Q24 26 36 21M17 16Q24 19 31 16', 1.1),
];
const padlock = (open: boolean): Shape[] => [
  line(open ? 'M15 22V14Q15 6 23 6Q31 6 31 13' : 'M15 22V15Q15 7 24 7Q33 7 33 15V22', 4),
  [round(9, 21, 30, 21, 4), open ? GOLD : RED],
  [c(24, 29, 3), INK, 0],
  line('M24 30V36', 3),
];
const envelope = (color: string): Shape[] => [
  [box(5, 12, 38, 26), color],
  line('M5 12L24 27L43 12M5 38L19 24M43 38L29 24', 1.6),
];
const pot = (): Shape[] => [
  ['M9 26H39Q38 40 31 42H17Q10 40 9 26Z', BROWN],
  [box(6, 22, 36, 5), GOLD],
  line('M14 33q3 -3 6 0t6 0t6 0', 1.3, GOLD),
];

export const PRINTS = {
  // ------------------------------------------------ money and papers
  coin: [[c(24, 24, 18), GOLD, 3], [box(18, 18, 12, 12), PAPER], line('M12 20Q14 13 20 11', 2, '#FFF3C4'), line('M36 28Q34 35 28 37', 1.4)],
  ingot: [
    ['M4 18Q11 25 15 21Q24 9 33 21Q37 25 44 18Q46 38 24 38Q2 38 4 18Z', GOLD, 2.4],
    line('M15 21Q24 27 33 21', 1.6),
    line('M10 28Q13 34 20 35', 2, '#FFF3C4'),
  ],
  deed: [
    ['M12 6H36Q40 6 40 11H35V37Q35 42 30 42H8Q13 42 13 37V11Q13 6 12 6Z', PAPER],
    line('M17 14H31M17 19H31M17 24H27', 1.4),
    [box(23, 28, 9, 9), RED, 1.2],
    line('M25 31H30M27.5 31V35', 1, PAPER),
  ],
  seal: [
    [round(5, 5, 38, 38, 3), RED, 2.4],
    [round(9, 9, 30, 30, 1), null, 1.6, PAPER],
    line('M14 15H22V22H14ZM14 27H22M18 22V34M14 34H22M27 14V34M27 15H34V24H27M31 24L35 34', 2, PAPER),
  ],
  lixi: [
    [round(11, 5, 26, 38, 2), RED, 2.2],
    ['M11 7Q24 21 37 7', GOLD, 1.6],
    [petals(24, 28, 8, 5), GOLD, 1],
    dot(24, 28, 1.6, RED),
  ],
  note: [
    [box(4, 13, 40, 22), PINK],
    [box(8, 17, 32, 14), null, 1],
    [c(24, 24, 5.5), PAPER, 1.4],
    line('M22 24H26M24 21.5V26.5', 1.4, RED),
    line('M11 21Q14 24 11 27M37 21Q34 24 37 27', 1.2),
  ],
  wallet: [
    ['M5 15H39Q42 15 42 19V37Q42 40 39 40H8Q5 40 5 37Z', BROWN],
    ['M5 15L33 8V15Z', PINK, 1.6],
    [box(32, 23, 12, 9), GOLD, 1.6],
    dot(36, 27.5, 1.5),
    line('M11 21H26M11 34H26', 1.1),
  ],
  envelope: envelope(PAPER),
  card: [
    [round(9, 4, 30, 40, 3), PAPER],
    [round(13, 8, 22, 32, 1), RED, 1.4],
    [petals(24, 24, 9, 6, 0.5), GOLD, 1],
    dot(24, 24, 2),
  ],
  ticket: [
    ['M4 14H44V21Q40 21 40 24Q40 27 44 27V35H4V27Q8 27 8 24Q8 21 4 21Z', GOLD],
    line('M31 14V35', 1.4),
    [star(19, 24.5, 6.5, 2.8, 5), RED, 1],
  ],
  // ------------------------------------------------ flowers, weather, sparks
  petal: [[petals(24, 24, 23, 5, 0.66), PINK, 1.8], [c(24, 24, 4), GOLD, 1.4], line(rays(24, 24, 5.5, 10, 5), 1.2, RED)],
  apricot: [[petals(24, 24, 23, 5, 0.66), GOLD, 1.8], [c(24, 24, 4), RED, 1.4], line(rays(24, 24, 5.5, 10, 5), 1.2, BROWN)],
  lotus: [
    ['M6 34Q14 26 24 34Q34 26 42 34Q34 43 24 40Q14 43 6 34Z', GREEN],
    ['M24 34Q10 33 8 20Q17 20 24 34ZM24 34Q38 33 40 20Q31 20 24 34Z', PINK],
    ['M24 35Q12 24 17 11Q25 20 24 35ZM24 35Q36 24 31 11Q23 20 24 35Z', PINK],
    ['M24 35Q15 20 24 6Q33 20 24 35Z', PAPER],
    line('M24 14V27', 1, RED),
  ],
  leaf: [['M6 40Q6 14 40 7Q42 36 14 38Z', GREEN], line('M6 41Q18 26 33 14M17 30L18 21M23 25L33 25', 1.4)],
  shred: [['M8 16L33 9L40 27L17 38Z', RED, 1.6], line('M16 21L30 17', 1.6, GOLD)],
  star: [[star(24, 25, 21, 9, 5), GOLD, 2.2], line('M24 12V25L13 31', 1.2, BROWN)],
  flash: [[star(24, 24, 23, 10, 10), GOLD, 2], [star(24, 24, 12, 6, 8), PAPER, 1.2]],
  bang: [[star(24, 24, 23, 13, 9), RED, 2.2], [star(24, 24, 14, 7, 9), GOLD, 1.4]],
  drop: [['M24 4Q38 24 36 32Q34 43 24 43Q14 43 12 32Q10 24 24 4Z', SKY], line('M18 30Q18 37 24 38', 2, PAPER)],
  cloud: [
    ['M8 35Q1 34 4 27Q7 23 12 25Q11 15 21 14Q28 13 31 19Q40 16 43 25Q46 34 38 35Z', PAPER],
    line(curl(21, 22, 5)), line(curl(35, 26, 4)), line('M8 31H29', 1.2),
  ],
  puff: [['M9 32Q3 27 9 22Q9 13 19 15Q25 8 32 15Q41 14 40 24Q45 32 36 34Q30 41 23 35Q14 39 9 32Z', GREY, 1.8], line(curl(21, 24, 5), 1.2), line(curl(33, 25, 3.6), 1.2)],
  smoke: [
    ['M20 44Q8 38 16 30Q24 25 16 18Q12 9 23 4Q19 12 27 17Q36 25 27 32Q21 37 28 43Z', GREY, 1.8],
    line('M21 38Q19 33 24 29Q30 23 22 17', 1.2),
  ],
  bolt: [['M29 3L9 27H21L16 45L39 18H27L33 3Z', GOLD, 2.4], line('M28 8L16 23', 1.6, '#FFF3C4')],
  flame: flame(),
  sun: [
    [star(24, 24, 23, 15, 14), RED, 1.8],
    [c(24, 24, 13), GOLD],
    [c(17, 27, 2), ORANGE, 0], [c(31, 27, 2), ORANGE, 0],
    line('M17 21Q19 19 21 21M27 21Q29 19 31 21M18 28Q24 34 30 28M24 22V26', 1.6),
  ],
  moon: [['M30 5Q12 9 13 26Q15 41 33 42Q22 36 22 24Q22 11 30 5Z', GOLD, 2.2], [star(35, 17, 6, 2.6, 5), PAPER, 1.2], dot(18, 23, 1.2), line('M17 29Q20 31 23 30', 1.2)],
  wave: [
    ['M1 45Q0 22 14 13Q27 6 35 15Q41 23 34 29Q36 21 29 20Q22 21 25 31Q30 38 47 35V45Z', INDIGO, 2.2],
    line('M6 42Q5 25 17 18Q25 14 30 17M12 43Q11 30 20 23M20 43Q18 35 21 30M29 43Q26 41 25 38', 1.7, SKY),
    [c(34, 12, 2.2), PAPER, 1.2], [c(40, 17, 2.8), PAPER, 1.2], [c(41, 25, 1.8), PAPER, 1.2],
  ],
  carp: [
    ['M13 28Q5 23 3 14Q10 17 14 23Q8 33 3 41Q13 40 18 32Z', GOLD],
    ['M19 17Q24 5 35 9L32 14Z', GOLD],
    ['M11 29Q13 13 30 12Q42 12 45 21Q42 32 28 35Q17 36 11 29Z', RED, 2.2],
    line('M35 13Q30 21 35 31M18 21q3 3 0 7M23 18q3 3.5 0 7M23 27q3 2.5 0 6M28 16q3 4 0 8M28 26q3 2.5 0 6', 1.3),
    [c(39, 19, 2), PAPER, 1.2], dot(39.4, 19, 0.9),
    line('M44 24Q47 28 44 31', 1.3),
  ],
  // ------------------------------------------------ animals
  rooster: [
    ['M14 29Q3 28 2 11Q8 11 12 19Q10 8 18 6Q17 16 22 25Q18 26 14 29Z', GREEN],
    ['M13 30Q5 32 2 26Q8 24 14 27Z', RED, 1.6],
    ['M12 28Q14 39 25 39Q37 38 36 25Q38 18 35 13Q31 9 28 13Q28 22 20 24Q14 24 12 28Z', GOLD, 2.2],
    ['M18 28Q26 24 31 29Q28 36 20 35Q17 32 18 28Z', RED, 1.7],
    line('M21 29Q24 31 22 34M25 28.5Q28 31 25.5 34.5', 1.1),
    ['M28 13Q26 6 30 9Q31 3 33.5 8Q37 5 36 13Q32 9 28 13Z', RED, 1.6],
    ['M35.5 12L43 15.5L36 17.5Z', ORANGE, 1.6],
    ['M35 18Q39 22 35.5 25Q32.5 22 35 18Z', RED, 1.4],
    dot(33, 13.6, 1.3),
    line('M22 39V45H27M29 38V44H34', 2),
  ],
  stork: [
    ['M20 26Q11 14 19 2Q32 10 31 26Z', PAPER],
    ['M19 2Q26 6 29 13Q21 14 16 11Q16 6 19 2Z', INK, 1],
    line('M20 17V24M25 16V24', 1.1),
    line('M9 30L1 35M12 31L4 38', 2, ORANGE),
    ['M4 28Q16 20 29 24Q35 24 37 17Q40 11 44 15Q45 19 41.5 20Q40 31 27 33Q14 34 4 28Z', PAPER, 2.2],
    ['M4 28L14 24L14 31Z', INK, 1],
    ['M43.6 14L48 19L42.6 18.6Z', ORANGE, 1.2],
    dot(41, 15.6, 1),
  ],
  pig: [
    line('M8 24Q3 22 5 17Q8 16 8 20', 1.8),
    ['M12 32V41H17V34M31 33V41H36V31', PINK],
    ['M8 26Q7 13 22 13H30Q41 13 41 25Q41 35 31 36H16Q8 35 8 26Z', PINK, 2.2],
    ['M31 13L39 9L38 20Q33 19 31 13Z', RED, 1.7],
    ['M40 21H45V29H40Z', GOLD, 1.6],
    [c(18, 25, 6), GREEN, 1.6], ['M18 19a6 6 0 0 1 0 12a3 3 0 0 1 0 -6a3 3 0 0 0 0 -6Z', GOLD, 1],
    dot(36, 23, 1.3),
  ],
  cat: [
    ['M8 8L16 16Q24 13 32 16L40 8Q44 25 38 34Q32 42 24 42Q16 42 10 34Q4 25 8 8Z', INK],
    [oval(16.5, 25, 4, 4.6), GOLD, 0], [oval(31.5, 25, 4, 4.6), GOLD, 0],
    [oval(16.5, 25, 1.2, 4), INK, 0], [oval(31.5, 25, 1.2, 4), INK, 0],
    ['M21.5 30H26.5L24 33.5Z', PINK, 0],
    line('M24 34Q21 38 18 35M24 34Q27 38 30 35M13 32L4 30M13 34.5L4 36M35 32L44 30M35 34.5L44 36', 1.3, PAPER),
  ],
  cicada: [
    ['M21 14Q6 18 3 41Q14 43 22 27ZM27 14Q42 18 45 41Q34 43 26 27Z', SKY],
    line('M18 20Q9 28 7 38M20 24Q13 33 12 39M30 20Q39 28 41 38M28 24Q35 33 36 39', 1.1),
    ['M24 10Q32 11 31 21Q30 36 24 44Q18 36 17 21Q16 11 24 10Z', GREEN, 2.2],
    line('M18 22H30M18.6 27H29.4M20 32H28M21.6 37H26.4', 1.4),
    ['M17 10Q24 4 31 10Q30 15 24 15Q18 15 17 10Z', GOLD, 1.7],
    [c(17, 10, 2.7), RED, 1.3], [c(31, 10, 2.7), RED, 1.3],
  ],
  butterfly: [
    ['M23 22Q14 3 4 10Q1 23 22 26ZM25 22Q34 3 44 10Q47 23 26 26Z', VIOLET],
    ['M22 27Q7 26 10 38Q17 45 23 30ZM26 27Q41 26 38 38Q31 45 25 30Z', GOLD],
    [c(12, 15, 3), PINK, 1.2], [c(36, 15, 3), PINK, 1.2],
    ['M24 14Q27 25 24 40Q21 25 24 14Z', INK, 0],
    line('M24 15Q22 9 18 7M24 15Q26 9 30 7', 1.4),
  ],
  feather: [['M8 43Q8 20 38 4Q44 22 20 36Z', GREEN], line('M7 44Q18 26 34 10M18 31L12 25M24 25L20 17M22 29L33 28', 1.3)],
  // ------------------------------------------------ what each character works with
  crown: [
    ['M6 37L4 13L15 23L24 7L33 23L44 13L42 37Z', GOLD, 2.4],
    [box(6, 34, 36, 7), RED], [c(24, 29, 3), RED, 1.3], [c(14, 30, 2), JADE, 1.2], [c(34, 30, 2), JADE, 1.2],
    [c(24, 7, 2.4), RED, 1.3],
  ],
  scooter: scooter(RED),
  helmet: [
    ['M6 31Q5 9 24 8Q43 9 42 31Q34 36 33 30Q24 24 6 31Z', RED, 2.4],
    ['M6 31Q22 22 35 30L33 35Q20 29 7 35Z', SKY, 1.8],
    line('M24 8Q19 16 20 25M24 8Q30 16 30 27', 1.3, GOLD),
    line('M34 33Q36 41 27 42', 2),
  ],
  rider: [
    ...scooter(GREEN),
    [box(3, 11, 13, 11), GREEN], line('M5.5 16.5H13.5', 1.6, PAPER),
    ['M18 22Q16 12 23 12L32 16L31 19L25 18L27 25Z', GREEN],
    [c(24, 8, 5), PINK, 1.6], ['M18.4 8Q18 1.5 24 1.5Q30.4 2 30 8Z', GREEN, 1.6],
  ],
  phone: [
    [round(12, 3, 24, 42, 4), INK],
    [box(15, 8, 18, 30), PAPER, 0],
    ['M24 30L17 22.6Q15.6 17.4 20.4 16.6Q23 16.6 24 19.6Q25 16.6 27.6 16.6Q32.4 17.4 31 22.6Z', RED, 1.4],
    dot(24, 41.5, 1.4, GOLD),
  ],
  mask: [
    ['M6 9Q24 3 42 9Q45 31 24 45Q3 31 6 9Z', PAPER, 2.4],
    ['M6 9Q24 3 42 9L40 17Q30 12 24 19Q18 12 8 17Z', RED, 1.6],
    ['M11 21Q16 17 21 22Q16 26 11 21ZM37 21Q32 17 27 22Q32 26 37 21Z', INK, 0],
    ['M16 33Q24 29 32 33Q24 41 16 33Z', RED, 1.6],
    line('M24 20V29M10 27Q13 29 13 33M38 27Q35 29 35 33', 1.4),
  ],
  map: [
    ['M4 11L17 6L31 11L44 6V37L31 42L17 37L4 42Z', PAPER, 2.2],
    ['M17 6L31 11V42L17 37Z', GOLD, 1.4],
    line('M7 31Q16 20 24 26T41 14', 2.6, INDIGO),
    ['M29 25Q23 16 29 12Q36 16 29 25Z', RED, 1.4],
  ],
  signUp: [
    line('M24 30V46', 4, BROWN),
    [round(6, 7, 36, 25, 2), RED, 2.2],
    ['M24 10L34 20H28V28H20V20H14Z', PAPER, 1.2],
  ],
  signDown: [
    line('M24 30V46', 4, BROWN),
    [round(6, 7, 36, 25, 2), INDIGO, 2.2],
    ['M24 29L34 19H28V11H20V19H14Z', PAPER, 1.2],
  ],
  tarot: [
    [round(9, 3, 30, 42, 3), VIOLET, 2.2],
    [round(12.5, 6.5, 23, 35, 1), null, 1.2, GOLD],
    [star(24, 24, 11, 6, 8), GOLD, 1.3],
    [oval(24, 24, 5, 3.4), PAPER, 1.2], dot(24, 24, 1.7),
    [star(16, 11, 2.6, 1.2, 4), GOLD, 0], [star(32, 37, 2.6, 1.2, 4), GOLD, 0],
  ],
  incense: [
    line('M24 24V5M17 24L13 8M31 24L35 8', 1.8, RED),
    dot(24, 5, 1.8, ORANGE), dot(13, 8, 1.8, ORANGE), dot(35, 8, 1.8, ORANGE),
    ...pot(),
  ],
  charm: [
    [box(14, 3, 20, 42), GOLD, 2],
    line('M19 9H29M24 9V16M18 16H30M20 21Q24 18 28 21Q30 26 24 27Q18 29 20 34Q24 38 28 34M24 38V42', 2, RED),
  ],
  gradcap: [
    ['M13 22V33Q24 41 35 33V22Z', INDIGO],
    ['M2 18L24 7L46 18L24 29Z', INK, 2, GOLD],
    line('M24 18L40 21V32', 1.8, GOLD), [c(40, 34, 2.8), GOLD, 1.2],
  ],
  book: [
    ['M4 11Q15 6 24 12Q33 6 44 11V38Q33 33 24 39Q15 33 4 38Z', PAPER, 2.2],
    line('M24 12V39M9 17Q15 15 20 18M9 23Q15 21 20 24M9 29Q15 27 20 30M28 18Q33 15 39 17M28 24Q33 21 39 23', 1.4),
    ['M29 27H37V33H29Z', RED, 1],
  ],
  parasol: [
    line('M24 8V46', 2.6, BROWN),
    ['M3 23Q8 6 24 5Q40 6 45 23Q38 18 34.5 23Q30 18 24 23Q18 18 13.5 23Q10 18 3 23Z', RED, 2.2],
    line('M24 5Q14 12 13.5 23M24 5Q34 12 34.5 23M24 5V22', 1.4, GOLD),
    line('M5 23V28M13.5 23V29M34.5 23V29M43 23V28', 1.6, GOLD),
    [c(24, 4.4, 2.4), GOLD, 1.2],
  ],
  suitcase: [
    line('M17 14V7H31V14', 3),
    [round(4, 14, 40, 27, 4), BROWN, 2.3],
    line('M12 14V41M36 14V41', 3, GOLD),
    ['M18 21L30 19L32 28L20 30Z', RED, 1.2], [c(28, 34, 3.4), JADE, 1.2],
  ],
  postcard: [
    [box(4, 9, 40, 30), PAPER, 2.2],
    ['M7 35V28L15 20L22 27L29 17L41 29V35Z', GREEN, 1.4],
    [c(33, 15.5, 3.4), RED, 1.2],
    line('M10 15H20', 1.2),
  ],
  camera: [
    [box(16, 7, 14, 8), RED],
    [round(3, 13, 42, 28, 4), INK],
    [box(4, 19, 40, 5), BROWN, 1],
    [c(25, 28, 10), GREY, 1.8, PAPER], [c(25, 28, 5.6), INDIGO, 1.4], dot(27.4, 25.4, 1.6, PAPER),
    dot(9, 17, 1.7, GOLD),
  ],
  bowl: [
    ['M4 38Q5 12 24 11Q43 12 44 38Z', INDIGO, 2.4],
    ['M17 11Q17 6 24 6Q31 6 31 11Z', PAPER],
    line('M10 34Q11 21 20 17', 2, SKY), line('M16 32q4 -5 8 0t8 0t7 0', 1.6, PAPER),
    line('M3 38H45', 3),
  ],
  plate: [[oval(24, 27, 22, 12), PAPER, 2.3], [oval(24, 26, 15, 7), null, 1.4, INDIGO], line('M4 30Q24 45 44 30', 1.4)],
  die: [
    [round(6, 6, 36, 36, 6), PAPER, 2.6],
    [c(24, 24, 4.6), RED, 0], dot(14.5, 14.5, 3), dot(33.5, 14.5, 3), dot(14.5, 33.5, 3), dot(33.5, 33.5, 3),
  ],
  trowel: [
    ['M3 25L24 9L33 25Q22 34 3 25Z', GREY, 2.2], line('M9 24L23 14', 1.4, PAPER),
    line('M29 20L35 27', 4), [round(33, 25, 8, 19, 3.5), BROWN],
  ],
  brick: [['M4 20L12 12H44L38 20Z', ORANGE], ['M38 20L44 12V27L38 36Z', BROWN], [box(4, 20, 34, 16), RED, 2.2], line('M9 25H20M24 31H33', 1.3, PINK)],
  wall: [
    [box(4, 8, 40, 34), RED, 2.2],
    line('M4 16.5H44M4 25H44M4 33.5H44M17 8V16.5M31 8V16.5M10 16.5V25M24 16.5V25M38 16.5V25M17 25V33.5M31 25V33.5M10 33.5V42M24 33.5V42M38 33.5V42', 1.6, PAPER),
  ],
  hardhat: [['M8 30Q8 10 24 9Q40 10 40 30Z', GOLD, 2.3], ['M20 9Q24 6 28 9V28H20Z', ORANGE, 1.7], [round(3, 29, 42, 7, 3), GOLD]],
  chartDown: [
    [box(5, 5, 38, 38), PAPER], line('M12 10V38M20 10V38M28 10V38M36 10V38', 0.8, GREY),
    line('M9 12L17 20L23 16L34 33', 4, RED), ['M39 39L28 35L37 27Z', RED, 1],
  ],
  chartUp: [
    [box(5, 5, 38, 38), PAPER], line('M12 10V38M20 10V38M28 10V38M36 10V38', 0.8, GREY),
    line('M9 36L17 27L23 31L34 15', 4, GREEN), ['M39 8L28 13L37 21Z', GREEN, 1],
  ],
  net: [
    line('M30 30L45 45', 5), line('M30 30L45 45', 2.6, BROWN),
    ['M4 18Q4 40 20 44Q33 40 34 18Z', PAPER, 1.8],
    line('M9 20Q12 34 20 43M15 21Q17 34 20 43M25 21Q23 34 20 43M31 20Q28 34 20 43M6 27Q19 32 33 27M9 34Q19 38 30 34', 1.1),
    [oval(19, 17, 16, 6), null, 3, RED],
  ],
  loudspeaker: [
    ['M8 20H17L38 6V42L17 28H8Z', GREY, 2.3], [oval(38, 24, 5, 18), GOLD], [oval(38, 24, 2, 7), INK, 0],
    [box(4, 19, 6, 10), RED], line('M15 29L18 43H24L22 30', 2),
  ],
  sound: [line('M10 15Q19 24 10 33M20 9Q33 24 20 39M31 4Q47 24 31 44', 3.6, RED)],
  clipboard: [
    [round(7, 7, 34, 38, 3), BROWN, 2.2], [box(11, 12, 26, 29), PAPER, 1.4], [round(17, 3, 14, 8, 2), GOLD, 1.7],
    line('M15 19H33M15 25H33M15 31H24', 1.5), [box(26, 29, 9, 9), RED, 1.1],
  ],
  barrier: [
    line('M11 26V44M37 26V44M6 44H16M32 44H42', 3),
    [box(2, 12, 44, 14), PAPER, 2.2],
    ['M4 26L14 12H22L12 26ZM22 26L32 12H40L30 26Z', RED, 0],
    [box(2, 12, 44, 14), null, 2.2],
  ],
  drawer: [
    [box(6, 18, 36, 25), RED, 2.2], ['M6 18L12 10H36L42 18Z', GOLD], line('M18 14H30', 3),
    [petals(24, 30, 8, 5), GOLD, 1], dot(24, 30, 1.6),
  ],
  tag: [
    ['M3 25L22 5H42V25L22 45Z', RED, 2.3], [c(35, 13, 3), PAPER, 1.6], line('M35 13Q42 6 46 3', 1.8),
    line('M29 19L16 32', 2.2, PAPER), dot(19, 23, 2.6, PAPER), dot(26, 30, 2.6, PAPER),
  ],
  scissors: [
    ['M22 24L40 3Q44 8 27 28Z', GREY], ['M26 24L8 3Q4 8 21 28Z', GREY],
    line(c(14, 36, 6.5), 5), line(c(34, 36, 6.5), 5), line(c(14, 36, 6.5), 2.6, RED), line(c(34, 36, 6.5), 2.6, RED), dot(24, 25, 1.7, GOLD),
  ],
  bag: [
    line('M16 17Q16 5 24 5Q32 5 32 17', 2.4), ['M7 16H41L38 44H10Z', PINK, 2.2], [petals(24, 30, 9, 5), RED, 1.2], dot(24, 30, 1.8, GOLD),
  ],
  key: [
    [c(14, 15, 10), GOLD, 2.4], [c(14, 15, 4), PAPER, 1.7], ['M20 21L25 17L44 37L41 44H35V39H31V34H27Z', GOLD, 2.2],
  ],
  door: [
    [box(9, 3, 30, 42), BROWN, 2.3], [box(13, 8, 10, 14), GOLD, 1.4], [box(25, 8, 10, 14), GOLD, 1.4],
    [box(13, 26, 10, 14), RED, 1.4], [box(25, 26, 10, 14), RED, 1.4], line('M24 3V45', 1.7), dot(22, 24, 1.4), dot(26, 24, 1.4),
  ],
  bagua: [
    [star(24, 24, 23, 21.3, 8), GOLD, 2.2],
    line(around(8, (a) => `M${p(24, 24, 18.6, a - 0.26)}L${p(24, 24, 18.6, a + 0.26)}M${p(24, 24, 15.6, a - 0.26)}L${p(24, 24, 15.6, a + 0.26)}`), 1.8),
    [c(24, 24, 11), PAPER, 1.7], ['M24 13a11 11 0 0 1 0 22a5.5 5.5 0 0 1 0 -11a5.5 5.5 0 0 0 0 -11Z', RED, 0],
    dot(24, 18.5, 1.8, RED), dot(24, 29.5, 1.8, PAPER),
  ],
  house: [
    [box(10, 21, 28, 22), PAPER], ['M3 23Q9 20 11 10H37Q39 20 45 23Z', RED, 2.3],
    line('M12 14H36M9.6 18.5H38.4', 1.2, GOLD), [box(20, 29, 8, 14), BROWN, 1.7], line('M14 28V35M34 28V35', 2.4, INDIGO),
  ],
  ruin: [
    ['M10 22H38V43H29L26 35L22 43H10Z', GREY], ['M3 23Q9 20 11 10H21L24 17L28 10H37Q39 20 45 23Z', BROWN, 2.3],
    line('M24 17L21 25L26 30L23 36M14 28L18 32M18 28L14 32', 1.6),
  ],
  briefcase: [
    line('M17 13V7H31V13', 3), [round(3, 13, 42, 29, 3), INK, 2.2, GOLD],
    line('M3 26H45', 1.6, GOLD), [box(20, 22, 8, 8), GOLD, 1.4],
  ],
  leaflet: [
    ['M7 6L38 4L42 40L11 44Z', GOLD, 2], line('M13 13L34 11.6', 3.4, RED), line('M14 20L35 18.6M15 26L36 24.6', 1.6),
    line('M16 35L36 33.6', 3.2, RED),
  ],
  fin: [
    ['M10 38Q12 14 38 5Q29 20 36 38Z', INDIGO, 2.3], line('M17 36Q19 22 29 14M24 36Q25 27 29 21', 1.5, SKY),
    line('M2 40q5 -5 10 0t10 0t10 0t10 0', 2.4, JADE),
  ],
  portal: [
    [star(24, 24, 23, 17, 24), ORANGE, 0], [c(24, 24, 17), VIOLET, 2.4, GOLD],
    line(curl(24, 23, 10), 2, GOLD), line(c(24, 24, 20), 1.4, RED),
  ],
  amulet: [
    line('M8 3L20 14M40 3L28 14', 2, BROWN), [c(24, 27, 16), GOLD, 2.4], [oval(24, 27, 12, 7.5), PAPER, 1.7], [c(24, 27, 5), GREEN, 1.7], dot(24, 27, 2),
  ],
  heart: [['M24 43L7 25Q1 12 12 8Q20 6 24 15Q28 6 36 8Q47 12 41 25Z', RED, 2.3], line('M11 20Q10 13 16 13', 2, PINK)],
  gift: [
    [box(6, 20, 36, 24), PINK], [box(3, 13, 42, 9), RED], [box(20, 13, 8, 31), GOLD, 1.6],
    ['M24 13Q10 12 13 5Q21 3 24 13Q27 3 35 5Q38 12 24 13Z', GOLD, 1.8],
  ],
  thumb: [
    ['M4 22H13V43H4Z', RED], ['M13 23L22 5Q29 4 27 13L26 18H40Q45 20 41 25Q45 28 40 31Q43 34 38 37Q40 41 35 42H20L13 39Z', PINK, 2.2],
    line('M31 25H40M31 31H39M31 37H37', 1.3),
  ],
  headdress: [
    ['M24 34Q6 30 3 10Q15 12 24 30Q13 12 24 2Q35 12 24 30Q33 12 45 10Q42 30 24 34Z', RED],
    ['M24 34Q12 22 14 5Q24 14 24 34ZM24 34Q36 22 34 5Q24 14 24 34Z', GOLD, 1.7],
    ['M5 33Q24 25 43 33L41 41Q24 34 7 41Z', JADE], line('M13 36L17 33M22 34H26M31 33L35 36', 2, PAPER),
  ],
  gavel: [
    line('M24 22L42 42', 6), line('M24 22L42 42', 3.4, BROWN),
    ['M4 20L20 4L30 14L14 30Z', BROWN, 2.3], line('M8 16L18 26M16 8L26 18', 2.4, GOLD),
  ],
  banned: [
    ['M3 11L11 3L45 37L37 45Z', PAPER], ['M45 11L37 3L3 37L11 45Z', PAPER],
    line('M10 10L38 38M38 10L10 38', 3.4, RED),
  ],
  abacus: [
    [box(3, 8, 42, 32), BROWN, 2.3], [box(7, 12, 34, 24), PAPER, 1.4], line('M13 12V36M21 12V36M29 12V36M36 12V36M7 20H41', 1.3),
    dot(13, 16, 2.7, RED), dot(21, 16, 2.7, RED), dot(29, 16, 2.7, RED), dot(36, 16, 2.7, RED),
    dot(13, 32, 2.7), dot(13, 27, 2.7), dot(21, 32, 2.7), dot(29, 25, 2.7), dot(29, 30.5, 2.7), dot(36, 32, 2.7),
  ],
  sundial: [
    [c(24, 24, 22), INDIGO, 2.4], [c(24, 24, 17), PAPER, 1.6], line(rays(24, 24, 12.5, 16, 12), 2),
    ['M24 24L20 12L24 6L28 12Z', RED, 1.4], ['M24 24L36 27L38 31L33 31Z', GOLD, 1.4], dot(24, 24, 2.2),
  ],
  whistle: [
    ['M2 15H25V21Q43 18 44 30Q43 42 31 42Q20 42 19 26H2Z', GOLD, 2.3], [c(31, 30, 5), INK, 0], [box(14, 13, 7, 6), INK, 0],
    line('M31 18Q36 6 45 7', 2, RED),
  ],
  cuffs: [
    line('M20 24H28', 5), line('M20 24H28', 2, GREY), line(c(12, 26, 8.6), 6), line(c(36, 26, 8.6), 6), line(c(12, 26, 8.6), 3, GREY), line(c(36, 26, 8.6), 3, GREY),
    [box(8, 11, 8, 7), GOLD, 1.6], [box(32, 11, 8, 7), GOLD, 1.6],
  ],
  siren: [
    ['M10 34Q10 13 24 13Q38 13 38 34Z', RED, 2.3], line('M17 30Q17 20 24 19', 2.2, PINK), [box(5, 34, 38, 8), INDIGO],
    line('M24 8V2M10 12L6 7M38 12L42 7', 2.4, GOLD),
  ],
  cage: [
    [box(3, 3, 42, 7), INK, 1], [box(3, 39, 42, 7), INK, 1],
    line('M7 9V40M15.5 9V40M24 9V40M32.5 9V40M41 9V40', 5), line('M7 9V40M15.5 9V40M24 9V40M32.5 9V40M41 9V40', 2.2, GREY),
  ],
  hand: [
    ['M13 45V29L6 21Q6 16 11 19L15 23V8Q18 4 20 8V20V5Q23.5 1 25 5V20V7Q29 3 30 8V21V11Q34 8 35 13V32Q34 38 32 45Z', PINK, 2.1],
    [box(11, 38, 23, 8), INK, 1], line('M12 41.5H33', 2, PAPER),
  ],
  tourflag: [line('M9 3V46', 3), ['M10 5Q22 1 28 7Q36 12 44 8L40 17L44 26Q34 30 27 25Q20 20 10 24Z', RED, 2.2], [star(24, 15.5, 6, 2.6, 5), GOLD, 1]],
  tourist: [
    ['M12 45Q12 34 24 34Q36 34 36 45Z', INDIGO], [c(24, 28, 8.4), PINK], ...face(24, 28), ...hat(),
  ],
  cyclo: [
    line('M12 34L24 31L18 17M13 16H23M24 31H29', 2.6),
    ['M24 11Q35 2 45 13L43 19H27Z', RED, 2.2], line('M31 8L32 18M37 7.6L38 18', 1.3, GOLD),
    ['M27 18H31V27H44V32H27Z', GOLD], ...wheel(11, 36, 8.4), ...wheel(37, 38, 6.4),
  ],
  clock: [
    line('M10 8L4 13M38 8L44 13M13 42L9 46M35 42L39 46', 3.2), [c(24, 26, 18), GOLD, 2.5], [c(24, 26, 13.5), PAPER, 1.6],
    line(rays(24, 26, 10, 12.5, 12), 1.4), line('M24 26V17M24 26L30 29', 2.6, RED), dot(24, 26, 2),
  ],
  wrench: [
    ['M9 3Q3 7 5 15Q9 21 16 18L33 42Q39 46 43 41Q46 36 41 32L21 13Q23 6 17 3L15 10L10 10Z', GREY, 2.3], [c(38, 37, 2.2), PAPER, 1.3],
  ],
  phin: [
    [box(13, 25, 22, 18), PAPER], [box(14, 33, 20, 9), BROWN, 0], [box(9, 20, 30, 5), GREY], [box(14, 9, 20, 11), GREY], [oval(24, 8.5, 9, 3), GREY, 1.8],
    line('M24 25V32', 1.8, BROWN), line('M35 29Q42 29 41 34Q40 38 35 37', 2),
  ],
  panel: [
    line('M24 34V44M14 44H34', 3), ['M9 9H39L46 35H2Z', INDIGO, 2.3],
    line('M19 9L16.5 35M29 9L31.5 35M6.7 17.5H41.3M4.3 26H43.7', 1.4, SKY),
  ],
  mic: [
    ['M20 24L30 34L12 46L6 40Z', INK], [c(29, 17, 12.5), GREY, 2.3], line('M20 10L37 25M25 6L41 20M20 24L37 9M17 17L29 5', 1.1), line('M20.5 23.5L31 33', 4, GOLD),
  ],
  beam: [['M18 0H30L47 44Q24 50 1 44Z', '#F3CF6E88', 0], ['M21 0H27L36 45Q24 47 12 45Z', '#FFF3C466', 0]],
  curtain: [
    ['M1 1H41Q44 26 26 37Q17 42 13 47H1Z', RED, 2.2], line('M9 3Q10 28 5 44M18 3Q20 26 10 42M27 3Q28 24 17 40M35 3Q36 20 25 36', 1.7, '#7E1F1D'),
    line('M1 4H42', 3, GOLD), ['M22 33Q29 34 28 40L20 41Z', GOLD, 1.5],
  ],
  fan: [
    ['M24 43L2 21Q10 6 24 5Q38 6 46 21Z', RED, 2.3], ['M24 43L17 34Q24 30 31 34Z', GOLD, 1.6],
    line('M24 43L8 16M24 43L16 9M24 43V6M24 43L32 9M24 43L40 16', 1.3, GOLD), [petals(24, 18, 7, 5), PAPER, 1],
  ],
  lightstick: [
    line('M24 28V44', 7), line('M24 28V44', 4, PAPER), line(rays(24, 15, 16, 19, 8), 2, GOLD), [c(24, 15, 12.5), VIOLET, 2.3], [star(24, 15.5, 8, 3.5, 5), GOLD, 1.2],
  ],
  melody: [
    ['M17 9L41 4V11L17 16Z', INK, 1], line('M17 12V36M41 7V31', 3), [oval(12, 37, 6.5, 5), RED], [oval(36, 32, 6.5, 5), RED],
  ],
  lute: [
    [box(22, 2, 5, 24), BROWN], line('M18 6H31M18 11H31', 2), [c(24, 32, 14), GOLD, 2.4], [c(24, 32, 4), INK, 0], line('M23 14V41M26 14V41', 0.9, PAPER), line('M19 40H30', 2.4, BROWN),
  ],
  plane: [
    ['M28 20L18 4H25L37 18Z', SKY], ['M28 28L16 45H24L37 30Z', SKY], ['M8 22L2 11H8L15 20Z', RED],
    ['M5 27Q4 19 14 19H36Q46 20 47 25Q46 30 36 30H14Q7 30 5 27Z', PAPER, 2.3], line('M17 24.5H33', 2.2, INDIGO), ['M39 20.5Q43 21.5 44 24H38Z', INDIGO, 1],
  ],
  junk: [
    line('M16 8V36M31 4V36', 2.2, BROWN),
    ['M17 7Q3 16 5 31H17Z', ORANGE], ['M32 3Q46 16 43 31H32Q24 20 32 3Z', RED, 2.2],
    line('M6 25H17M9 18H17M29 25H43M28 18H42M30 11H38', 1.2), ['M2 34H46Q43 45 34 45H13Q4 44 2 34Z', BROWN, 2.3], [c(38, 38.5, 1.9), PAPER, 1.2],
  ],
  helm: [
    line(rays(24, 24, 6, 23, 8), 4.5), line(rays(24, 24, 6, 22, 8), 2.2, GOLD), line(c(24, 24, 14.5), 6.5), line(c(24, 24, 14.5), 3.6, BROWN), [c(24, 24, 5), GOLD],
  ],
  festflag: [
    line('M7 3V47', 3, BROWN), ['M8 6L41 2L46 27L10 33L3 30Z', GREEN, 1.7], ['M9 9L38 5.5L42 24L10 29.5Z', GOLD, 1.2], ['M10 12.5L34.5 9L37.5 21L11 26Z', RED, 1.2], [star(24, 17.2, 5.5, 2.4, 5), PAPER, 0.9],
  ],
  stormrider: [
    line('M14 22V2', 2), ['M14 2Q24 -1 32 5L30 13Q22 9 14 13Z', RED, 1.8], [star(22, 7, 3.2, 1.4, 5), GOLD, 0],
    ...scooter(INDIGO), ['M17 22Q16 14 22 14L31 17L30 19L24 19L26 25Z', RED, 1.8], [c(23, 11.5, 4.2), PINK, 1.5], ['M18.7 11Q19 6.5 23 6.5Q27.5 6.7 27.2 11Z', GOLD, 1.4],
  ],
  trumpet: [
    ['M3 21L31 18Q38 16 45 6V42Q38 32 31 30L3 27Z', GOLD, 2.3], line('M11 20.5V27.5M18 20V28M25 19V29', 1.8, RED), line('M45 6V42', 3),
  ],
  drum: [
    ['M8 13Q2 25 8 37Q24 45 40 37Q46 25 40 13Z', RED, 2.3], [oval(24, 13, 16.5, 6.5), PAPER, 2.2], [oval(24, 13, 5, 2), GOLD, 1],
    line('M7 19.5Q24 29 41 19.5M8 35Q24 43 40 35', 1.8, GOLD), line('M29 11L44 1M33 14L47 8', 2.6, BROWN),
  ],
  brazier: [...flame().map(([d, f, w]): Shape => [d, f, w]), ['M7 35H41Q39 46 30 46H18Q9 46 7 35Z', BROWN, 2.2], line('M13 40H35', 1.5, GOLD)],
  broom: [line('M42 4L22 27', 3.6), line('M42 4L22 27', 1.8, GOLD), ['M17 22L28 32Q24 42 6 45Q3 32 17 22Z', GOLD, 2.2], line('M19 27L10 41M23 30L15 42M15 26L7 36', 1.3, BROWN), line('M16 23L27 33', 2.6, RED)],
  kettle: [
    line('M13 18Q24 2 35 18', 2.8), ['M10 20Q24 13 38 20Q42 41 34 43H14Q6 41 10 20Z', GREY, 2.3], ['M37 25Q43 24 45 15L41 14Q40 20 36 21Z', GREY], [oval(24, 17.5, 8, 3), GOLD, 1.7], line('M14 26Q13 34 17 38', 2, PAPER),
  ],
  tea: [
    ['M10 8H38L34 44H14Z', PAPER, 2.3], ['M11.5 16H36.5L33.5 42H14.5Z', GOLD, 0], [box(16, 19, 8, 8), SKY, 1.3], ['M26 24L33 22L34 29L27 31Z', SKY, 1.3], line('M17 34Q22 37 29 35', 1.3, BROWN),
  ],
  stool: [['M7 13H41L38 20H10Z', RED, 2.2], ['M11 20H17L14 43H7ZM37 20H31L34 43H41Z', RED, 2], line('M14 31H34', 3), line('M14 31H34', 1.4, PINK)],
  gig: [
    line('M3 16Q24 5 45 16', 4), line('M3 16Q24 5 45 16', 2, GOLD), line('M7 15L3 30M7 15L15 30M41 15L33 30M41 15L45 30', 1.3),
    ['M1 30H17L14 42H4Z', BROWN], ['M31 30H47L44 42H34Z', BROWN], [box(5, 23, 7, 7), GREY, 1.5], ['M35 30Q39 20 43 30Z', GREEN, 1.5],
  ],
  basket: [
    ['M9 22Q14 10 20 19Q24 8 29 19Q36 9 39 22Z', GREEN], [c(16, 20, 4.5), RED, 1.6], [c(33, 20, 4.5), ORANGE, 1.6],
    ['M3 22H45Q42 42 32 43H16Q6 42 3 22Z', GOLD, 2.3], line('M6 29H42M9 36H39M14 22L18 43M24 22V43M34 22L30 43', 1.3, BROWN),
  ],
  cabbage: [
    ['M24 44Q6 42 6 24Q4 12 16 12Q20 3 28 8Q42 7 42 22Q44 42 24 44Z', GREEN, 2.2], ['M24 44Q14 36 19 22Q28 16 31 26Q33 38 24 44Z', PAPER, 1.5], line('M24 42V25M15 34Q11 27 13 20M34 34Q38 27 35 19', 1.3),
  ],
  gear: [
    [around(9, (a) => `${a < -1.5 ? 'M' : 'L'}${p(24, 24, 22.5, a - 0.17)}L${p(24, 24, 22.5, a + 0.17)}L${p(24, 24, 16.5, a + 0.24)}L${p(24, 24, 16.5, a + 0.46)}`) + 'Z', GREY, 2.2],
    [c(24, 24, 9.5), RED, 1.8], [c(24, 24, 3.8), PAPER, 1.5],
  ],
  dial: [
    [c(24, 25, 21), INK, 2, GOLD], [c(24, 25, 16.5), PAPER, 0], ['M24 25L36.5 14.5Q42 22 39.5 31Z', RED, 0], line(rays(24, 25, 12.5, 16, 12), 1.6), line('M24 25L14 15', 3, RED), dot(24, 25, 3),
  ],
  // ------------------------------------------------ vehicles
  wheelchair: [
    [c(19, 9, 5), PINK, 1.6], line('M12 12V29H28L33 39H39', 2.6), ['M14 15H23L25 25H33V29H15Z', INDIGO], ...wheel(18, 33, 9.5), ...wheel(37, 41, 3.5),
  ],
  car: [
    ['M12 23L18 11H31L38 23Z', SKY], line('M24.5 11V23', 1.8), ['M3 23H41Q46 25 45 36H3Z', RED, 2.3], [c(42.5, 28, 2), GOLD, 1.2], ...wheel(13, 36, 5.6), ...wheel(35, 36, 5.6),
  ],
  racecar: [
    [box(2, 13, 11, 5), INK, 1], line('M8 17V27', 2.6), ['M2 34L6 25H16L21 19H28L32 26L46 31V36H2Z', RED, 2.3], [c(25, 17.5, 4.5), GOLD, 1.6], [c(23, 29, 3.6), PAPER, 1.2], ...wheel(12, 36, 6), ...wheel(37, 36, 6),
  ],
  bus: [
    [round(3, 8, 42, 29, 4), GOLD, 2.3], [box(7, 13, 9, 9), SKY, 1.5], [box(18, 13, 9, 9), SKY, 1.5], [box(29, 13, 12, 9), SKY, 1.5], [box(3, 27, 42, 4), RED, 1.2], ...wheel(13, 38, 5), ...wheel(35, 38, 5),
  ],
  train: [
    ['M4 38V14Q4 8 10 8H28Q44 10 45 30V38Z', GREEN, 2.3], [box(8, 13, 9, 9), SKY, 1.5], [box(20, 13, 9, 9), SKY, 1.5], ['M32 13Q39 16 40.5 24H32Z', SKY, 1.5], line('M4 29H45', 3, GOLD), line('M1 43H47M8 38V43M20 38V43M32 38V43', 2),
  ],
  // ------------------------------------------------ what happens on the board
  betel: [
    ['M3 21Q12 6 24 16Q36 6 45 21Q38 40 24 43Q10 40 3 21Z', GREEN, 2.3], line('M24 17V42M24 24Q15 21 9 24M24 24Q33 21 39 24M24 33Q18 30 14 32M24 33Q30 30 34 32', 1.3, PAPER),
    [oval(18, 13, 4.5, 6), ORANGE, 1.7], [oval(30, 13, 4.5, 6), ORANGE, 1.7], line('M16 8Q18 5 20 8M28 8Q30 5 32 8', 2.2, GREEN),
  ],
  feet: [
    [oval(15, 29, 6, 10), BROWN], [oval(33, 18, 6, 10), BROWN], ...[9, 13.5, 18, 21.5].map((x, i): Shape => dot(x, 15.5 + (i === 3 ? 2.5 : 0), 2)), ...[27, 31.5, 36, 39.5].map((x, i): Shape => dot(x, 4.5 + (i === 3 ? 2.5 : 0), 2)),
  ],
  lock: padlock(false),
  unlock: padlock(true),
  shield: [['M24 3Q33 9 43 9Q44 34 24 45Q4 34 5 9Q15 9 24 3Z', JADE, 2.4], ['M24 9Q31 13 38 13.5Q38 31 24 39Z', GOLD, 0], line('M15 23L22 31L34 16', 4, PAPER)],
  lifebuoy: [[c(24, 24, 21), PAPER, 2.4], ['M9 9.5L17 17A10 10 0 0 0 14 24L3 24A21 21 0 0 1 9 9.5ZM39 38.5L31 31A10 10 0 0 0 34 24H45A21 21 0 0 1 39 38.5ZM24 3A21 21 0 0 1 39 9.5L31 17A10 10 0 0 0 24 14ZM24 45A21 21 0 0 1 9 38.5L17 31A10 10 0 0 0 24 34Z', RED, 0], [c(24, 24, 10), SKY, 2]],
  bank: [
    ['M2 18L24 4L46 18Z', RED, 2.3], [c(24, 13, 2.8), GOLD, 1.2], [box(5, 18, 38, 4), GOLD, 1.6], [box(8, 22, 6, 16), PAPER, 1.7], [box(21, 22, 6, 16), PAPER, 1.7], [box(34, 22, 6, 16), PAPER, 1.7], [box(3, 38, 42, 6), BROWN],
  ],
  whiteflag: [line('M9 3V46', 3, BROWN), ['M10 6Q21 1 28 7Q36 12 45 8V28Q36 32 28 27Q20 22 10 27Z', PAPER, 2.3], line('M17 12Q23 11 28 15T39 17', 1.3, GREY)],
  crackers: [
    line('M24 2V40', 2, BROWN), ...[8, 17, 26, 35].flatMap((y): Shape[] => [[`M23 ${y}L9 ${y + 5}L11 ${y + 10}L24 ${y + 6}Z`, RED, 1.7], [`M25 ${y}L39 ${y + 5}L37 ${y + 10}L24 ${y + 6}Z`, RED, 1.7], line(`M13 ${y + 4}L14 ${y + 8}M35 ${y + 4}L34 ${y + 8}`, 1.5, GOLD)]),
  ],
  weed: [
    ['M24 44Q22 26 8 16Q24 17 25 32Q26 14 38 6Q38 22 27 34Q34 26 44 28Q34 34 27 44Z', GREEN, 2], ['M24 44Q18 33 4 33Q12 42 20 44Z', GREEN, 1.7], line('M4 45H44', 3, BROWN),
  ],
  // ------------------------------------------------ pictures of the cards
  helmetFine: [[box(6, 4, 36, 40), PAPER], line('M12 11H36M12 17H36M12 23H28', 1.5), [c(32, 34, 7), RED, 1.5], line('M28 34H36', 2.4, PAPER), line('M12 31H20M12 37H20', 1.5)],
  banhchung: [[box(7, 9, 34, 32), GREEN, 2.4], line('M7 19.5H41M7 30.5H41M18 9V41M30 9V41', 3, PAPER), line('M13 13L10 16M37 36L34 39', 1.3)],
  cake: [
    line('M16 17V9M24 17V7M32 17V9', 2.6, RED), dot(16, 6, 2, GOLD), dot(24, 4, 2, GOLD), dot(32, 6, 2, GOLD), [box(10, 17, 28, 11), PINK], [box(5, 28, 38, 15), GOLD, 2.2], line('M5 32q4 5 8 0t8 0t8 0t8 0t6 0', 1.8, RED),
  ],
  medicine: [[round(10, 14, 28, 30, 4), PAPER, 2.2], [box(13, 5, 22, 9), RED], ['M21 22H27V27H32V33H27V38H21V33H16V27H21Z', RED, 1.3]],
  tooth: [['M8 10Q14 3 24 9Q34 3 40 10Q44 21 36 30Q35 44 30 44Q27 43 24 31Q21 43 18 44Q13 44 12 30Q4 21 8 10Z', PAPER, 2.4], line('M13 14Q12 19 14 23', 2, SKY), line('M28 16L33 21L29 24L34 29', 1.8, RED)],
  umbrella: [line('M24 6V39Q24 45 18 43', 2.6), ['M3 26Q5 7 24 6Q43 7 45 26Q39 20 34 26Q29 20 24 26Q19 20 14 26Q9 20 3 26Z', INDIGO, 2.2], line('M24 6Q14 14 14 26M24 6Q34 14 34 26', 1.3, SKY)],
  racket: [line('M30 30L43 44', 6), line('M30 30L43 44', 3, RED), [round(6, 4, 26, 30, 11), JADE, 2.3], line('M12 12H26M12 19H26M12 26H26M16 8V30M22 8V30', 1.1, PAPER), [c(39, 13, 5.5), GOLD, 1.6], dot(38, 12, 1), dot(41, 14.5, 1)],
  pho: [line('M16 13Q12 9 16 4M25 13Q21 9 25 4M34 13Q30 9 34 4', 1.7, GREY), [oval(24, 22, 21, 7), GOLD, 2], line('M10 22q4 -4 8 0t8 0t8 0', 1.7, PAPER), dot(17, 24, 1.9, GREEN), dot(31, 20.5, 1.9, GREEN), ['M3 23Q24 34 45 23Q43 42 30 43H18Q5 42 3 23Z', INDIGO, 2.3], line('M11 33q4 -4 8 0t8 0t8 0', 1.5, PAPER)],
  fanMachine: [[round(9, 4, 30, 41, 4), PAPER, 2.2], line(c(24, 19, 10.5), 1.7), [petals(24, 19, 10, 4, 0.5), SKY, 1.2], line('M14 34H34M14 38.5H34', 1.8)],
  building: [[box(12, 4, 24, 41), SKY, 2.2], line('M12 12H36M12 20H36M12 28H36M20 4V36M28 4V36', 1.5), [box(20, 36, 8, 9), BROWN, 1.5], line('M4 45H44', 3)],
  idcard: [[round(3, 10, 42, 29, 3), JADE, 2.2], [box(8, 16, 13, 17), PAPER, 1.4], [c(14.5, 22, 3.3), PINK, 1.2], ['M9 33Q14 25 20 33Z', INDIGO, 1], line('M26 19H40M26 25H40M26 31H35', 1.7, PAPER)],
  beer: [['M9 12H34L32 44H11Z', GOLD, 2.3], line('M34 19Q44 19 42 28Q41 35 33 34', 3), ['M7 14Q6 6 14 8Q20 2 25 7Q35 4 36 13Q28 18 24 14Q17 19 7 14Z', PAPER], line('M16 22V37M22 22V37M28 22V37', 1.5, ORANGE)],
  tree: [line('M27 45L20 24', 6), line('M27 45L20 24', 3.2, BROWN), ['M20 26Q4 30 4 18Q5 9 14 10Q17 1 27 5Q39 5 36 15Q44 22 34 27Q27 31 20 26Z', GREEN, 2.3], line(curl(16, 17, 4), 1.3), line(curl(29, 16, 4.5), 1.3)],
  lantern: [line('M24 2V8M24 40V46', 2), [star(24, 24, 20, 9, 5), RED, 2.3], [c(24, 24, 7), GOLD, 1.5], line(around(5, (a) => `M${p(24, 24, 7, a)}L${p(24, 24, 17, a)}`), 1.2, GOLD), line('M21 44L20 47M27 44L28 47', 1.8, RED)],
  dress: [['M18 4H30L32 13L29 20L37 45H11L19 20L16 13Z', RED, 2.3], line('M24 20V45', 1.5), ['M16 7L6 25L10 28L18 14ZM32 7L42 25L38 28L30 14Z', RED], [petals(21, 34, 5, 5), GOLD, 0.9], line('M20 4Q24 8 28 4', 1.6, GOLD)],
  ice: [['M24 3L42 13V34L24 45L6 34V13Z', SKY, 2.3], line('M6 13L24 23L42 13M24 23V45', 1.6), line('M13 21V31M17 23V33', 2, PAPER)],
} satisfies Record<string, Shape[]>;

export type PrintName = keyof typeof PRINTS;
