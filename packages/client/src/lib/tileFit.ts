/**
 * How large each tile's name is set, so that its picture always has room.
 *
 * The picture used to get what the name and the price left over: next to nothing under a long
 * name, and up the sides, where a tile is low, the price fell off the edge as well.
 *
 * Everything is in cells: one cell is the short side of a tile. The tiles at the top and the
 * bottom are 1 × 1.6, those up the sides 1.6 × 1 with the price beside the picture. The styles
 * ("what stands in a tile" in styles.css) use the same shares.
 */
export const TILE = {
  long: 1.6,
  /** Around a tile's contents, and under them: marks below a letter (ạ, ộ) clear the owner's border. */
  pad: 0.03,
  foot: 0.05,
  /** Under the colour band, and between the picture and the name. */
  gap: 0.02,
  band: { tall: 0.22, wide: 0.13 },
  /** Text size of the price. */
  price: 0.2,
  line: 1.08,
  /** Name sizes, from the normal one down. */
  names: [0.22, 0.21, 0.2, 0.19, 0.18, 0.17, 0.16],
  /** The room a picture must have. */
  picture: { tall: 0.36, wide: 0.31 },
} as const;

export interface TileText {
  name: string;
  /** A low tile up the side of the board. */
  wide: boolean;
  /** A colour band across its top. */
  band: boolean;
  /** It is for sale, so it shows a price until somebody owns it. */
  price: boolean;
}

/** Rough width of a letter of the name font (Be Vietnam Pro, 600), in em: never less than it is. */
function em(letter: string): number {
  if (letter === ' ') return 0.23;
  if ('iIlj'.includes(letter)) return 0.28;
  if ('rtf1.'.includes(letter)) return 0.43;
  if (letter === 's') return 0.53;
  if ('mMwW'.includes(letter)) return 0.9;
  if (letter === '–' || 'abdgopq023456789'.includes(letter)) return 0.7;
  return letter === letter.toUpperCase() ? 0.77 : 0.6;
}

/** Vietnamese marks stand above and below a letter: they do not widen it. */
const bare = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
const widthOf = (word: string): number => [...bare(word)].reduce((sum, letter) => sum + em(letter), 0);

/** Lines a name takes at this size, broken between words as the browser does; Infinity when a word is wider than the tile. */
export function nameLines(x: TileText, size: number): number {
  const room = ((x.wide ? TILE.long : 1) - 2 * TILE.pad) / size;
  let lines = 1;
  let used = 0;
  for (const word of x.name.split(' ')) {
    const w = widthOf(word);
    if (w > room) return Infinity;
    if (used && used + em(' ') + w > room) {
      lines++;
      used = w;
    } else used += used ? em(' ') + w : w;
  }
  return lines;
}

/** Height left for the picture with the name at this size. */
export function pictureRoom(x: TileText, size: number): number {
  const shape = x.wide ? 'wide' : 'tall';
  return (
    (x.wide ? 1 : TILE.long) -
    TILE.pad -
    TILE.foot -
    (x.band ? TILE.band[shape] + TILE.gap : 0) -
    TILE.gap -
    nameLines(x, size) * size * TILE.line -
    (x.price && !x.wide ? TILE.price * TILE.line : 0)
  );
}

/** The largest size that leaves the picture its room; failing that, the one that leaves it most. */
export function nameSize(x: TileText): number {
  const enough = TILE.picture[x.wide ? 'wide' : 'tall'];
  return (
    TILE.names.find((size) => pictureRoom(x, size) >= enough) ??
    TILE.names.reduce((best, size) => (pictureRoom(x, size) > pictureRoom(x, best) ? size : best), TILE.names[0])
  );
}
