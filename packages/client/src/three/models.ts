/**
 * Low-poly 3D models built from primitives: toon shading + an ink outline
 * (inverted hull) to match the Đông Hồ woodcut look of the 2D board.
 * Units: a model is about 1 unit tall; callers scale it to the tile size.
 */
import * as THREE from 'three';

/** Định Tiên Du (Đại Ái Tiên Tôn's butterfly). */
const BUTTERFLY = { light: 0x2e9e4f, deep: 0x1f7a3a };

export const COLORS = {
  ink: 0x2b2522,
  paper: 0xf3e9d2,
  red: 0xb8312f,
  gold: 0xe3a72f,
  indigo: 0x2e4a7d,
  green: 0x5f7f3a,
  brown: 0x8a5a3b,
  pink: 0xe7a6a1,
  skin: 0xf1c9a0,
  sky: 0x8fb3c9,
  purple: 0x5b3a6e,
};

let gradient: THREE.DataTexture | null = null;
/** Three-step light ramp: flat, print-like shading. */
function toonRamp(): THREE.DataTexture {
  if (gradient) return gradient;
  const data = new Uint8Array([90, 90, 90, 255, 180, 180, 180, 255, 255, 255, 255, 255]);
  gradient = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  gradient.minFilter = THREE.NearestFilter;
  gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;
  return gradient;
}

const outlineMaterial = new THREE.MeshBasicMaterial({ color: COLORS.ink, side: THREE.BackSide });

export function toon(color: number | string): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({ color, gradientMap: toonRamp() });
}

/** Mesh + slightly larger back-faced black copy = ink outline. */
export function inked(geometry: THREE.BufferGeometry, color: number | string, thickness = 0.06): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(geometry, toon(color));
  const outline = new THREE.Mesh(geometry, outlineMaterial);
  outline.scale.setScalar(1 + thickness);
  g.add(outline, body);
  return g;
}

function at<T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T {
  o.position.set(x, y, z);
  return o;
}

// ---------------------------------------------------------------- characters

type Accessory = (head: THREE.Vector3) => THREE.Object3D[];

const ACCESSORIES: Record<string, Accessory> = {
  // Thiếu gia Vin: gold crown.
  C01: (h) => {
    const crown = new THREE.Group();
    crown.add(inked(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 10), COLORS.gold));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      crown.add(at(inked(new THREE.ConeGeometry(0.045, 0.12, 4), COLORS.gold), Math.cos(a) * 0.14, 0.1, Math.sin(a) * 0.14));
    }
    return [at(crown, h.x, h.y + 0.17, h.z)];
  },
  // Ninja Lead: red helmet + black face mask.
  C02: (h) => [
    at(inked(new THREE.SphereGeometry(0.21, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), COLORS.red), h.x, h.y + 0.01, h.z),
    at(inked(new THREE.BoxGeometry(0.26, 0.09, 0.08), COLORS.ink), h.x, h.y - 0.07, h.z + 0.15),
  ],
  // Tài xế Grab: green helmet.
  C03: (h) => [at(inked(new THREE.SphereGeometry(0.21, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), COLORS.green), h.x, h.y + 0.01, h.z)],
  // Idol TikTok: phone held up.
  C04: (h) => [
    at(inked(new THREE.BoxGeometry(0.1, 0.18, 0.025), COLORS.ink), h.x + 0.24, h.y - 0.05, h.z + 0.08),
    at(inked(new THREE.SphereGeometry(0.035, 8, 6), COLORS.red), h.x + 0.24, h.y + 0.1, h.z + 0.08),
  ],
  // Cò đất: flag on a pole.
  C05: (h) => {
    const flag = new THREE.Group();
    flag.add(at(inked(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6), COLORS.brown), 0, 0, 0));
    flag.add(at(inked(new THREE.BoxGeometry(0.18, 0.11, 0.015), COLORS.red), 0.09, 0.18, 0));
    return [at(flag, h.x + 0.24, h.y - 0.05, h.z)];
  },
  // Nghiện Tarot: pointed purple hat with a gold star.
  C06: (h) => [
    at(inked(new THREE.ConeGeometry(0.17, 0.32, 10), COLORS.purple), h.x, h.y + 0.26, h.z),
    at(inked(new THREE.OctahedronGeometry(0.05), COLORS.gold), h.x, h.y + 0.45, h.z),
  ],
  // SVBK: mortarboard.
  C07: (h) => [
    at(inked(new THREE.BoxGeometry(0.34, 0.03, 0.34), COLORS.ink), h.x, h.y + 0.19, h.z),
    at(inked(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 10), COLORS.ink), h.x, h.y + 0.14, h.z),
    at(inked(new THREE.SphereGeometry(0.03, 6, 4), COLORS.gold), h.x + 0.15, h.y + 0.12, h.z + 0.1),
  ],
  // Nô lệ tư bản: briefcase + red tie.
  C08: (h) => [
    at(inked(new THREE.BoxGeometry(0.2, 0.14, 0.07), COLORS.brown), h.x + 0.24, h.y - 0.33, h.z + 0.02),
    at(inked(new THREE.ConeGeometry(0.035, 0.16, 4), COLORS.red), h.x, h.y - 0.25, h.z + 0.15),
  ],
  // Con bạc: dark glasses and a pair of dice in hand.
  C09: (h) => [
    at(inked(new THREE.BoxGeometry(0.26, 0.05, 0.04), COLORS.ink), h.x, h.y + 0.02, h.z + 0.16),
    at(inked(new THREE.BoxGeometry(0.08, 0.08, 0.08), COLORS.paper), h.x + 0.22, h.y - 0.3, h.z + 0.1),
    at(inked(new THREE.BoxGeometry(0.08, 0.08, 0.08), COLORS.red), h.x + 0.3, h.y - 0.24, h.z + 0.04),
  ],
  // Thợ xây: yellow hard hat with a brim, trowel in hand.
  C10: (h) => [
    at(inked(new THREE.SphereGeometry(0.19, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), COLORS.gold), h.x, h.y + 0.04, h.z),
    at(inked(new THREE.CylinderGeometry(0.25, 0.25, 0.025, 16), COLORS.gold), h.x, h.y + 0.05, h.z + 0.02),
    at(inked(new THREE.BoxGeometry(0.12, 0.02, 0.1), COLORS.paper), h.x + 0.25, h.y - 0.3, h.z + 0.08),
  ],
  // F0 chứng khoán: phone showing a green chart, blue tie.
  C11: (h) => [
    at(inked(new THREE.BoxGeometry(0.11, 0.18, 0.025), COLORS.ink), h.x + 0.24, h.y - 0.08, h.z + 0.1),
    at(inked(new THREE.ConeGeometry(0.04, 0.08, 3), COLORS.green), h.x + 0.24, h.y - 0.05, h.z + 0.13),
    at(inked(new THREE.ConeGeometry(0.035, 0.16, 4), COLORS.indigo), h.x, h.y - 0.25, h.z + 0.15),
  ],
  // Tổ trưởng dân phố: loudspeaker and a red armband.
  C12: (h) => {
    const horn = inked(new THREE.CylinderGeometry(0.1, 0.03, 0.2, 10, 1, true), COLORS.paper);
    horn.rotation.z = -Math.PI / 2;
    return [
      at(horn, h.x + 0.3, h.y - 0.02, h.z + 0.06),
      at(inked(new THREE.CylinderGeometry(0.2, 0.22, 0.06, 14), COLORS.red), 0, h.y - 0.42, 0),
    ];
  },
  // Thánh săn sale: a shopping bag in hand.
  C13: (h) => [
    at(inked(new THREE.BoxGeometry(0.16, 0.16, 0.08), COLORS.paper), h.x + 0.26, h.y - 0.3, h.z + 0.06),
    at(inked(new THREE.BoxGeometry(0.07, 0.05, 0.02), COLORS.red), h.x + 0.26, h.y - 0.27, h.z + 0.11),
  ],
  // Chủ trọ: a big gold key.
  C14: (h) => [
    at(inked(new THREE.TorusGeometry(0.05, 0.018, 6, 12), COLORS.gold), h.x + 0.26, h.y - 0.12, h.z + 0.08),
    at(inked(new THREE.BoxGeometry(0.03, 0.16, 0.02), COLORS.gold), h.x + 0.26, h.y - 0.25, h.z + 0.08),
  ],
  // Thầy phong thủy: a round la bàn held in front.
  C15: (h) => {
    const plate = inked(new THREE.CylinderGeometry(0.11, 0.11, 0.025, 16), COLORS.gold);
    plate.rotation.x = Math.PI / 2;
    return [
      at(plate, h.x, h.y - 0.22, h.z + 0.2),
      at(inked(new THREE.ConeGeometry(0.02, 0.1, 4), COLORS.red), h.x, h.y - 0.2, h.z + 0.23),
    ];
  },
  // Tín dụng đen: dark glasses and a wad of cash.
  C16: (h) => [
    at(inked(new THREE.BoxGeometry(0.26, 0.05, 0.04), COLORS.ink), h.x, h.y + 0.02, h.z + 0.16),
    at(inked(new THREE.BoxGeometry(0.16, 0.06, 0.09), COLORS.green), h.x + 0.25, h.y - 0.3, h.z + 0.08),
  ],
  // Bác sĩ lạ: a ring of sparks behind and a red cape collar.
  C17: (h) => [
    at(inked(new THREE.TorusGeometry(0.17, 0.02, 6, 20), COLORS.gold), h.x, h.y - 0.1, h.z - 0.18),
    at(inked(new THREE.CylinderGeometry(0.2, 0.16, 0.08, 14), COLORS.red), 0, h.y - 0.17, 0),
  ],
  // Streamer Tộc trưởng: headset over the head, mic in front, red LIVE light.
  C18: (h) => {
    const band = inked(new THREE.TorusGeometry(0.19, 0.025, 6, 16, Math.PI), COLORS.ink);
    return [
      at(band, h.x, h.y + 0.02, h.z),
      at(inked(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), COLORS.ink), h.x - 0.19, h.y, h.z).rotateZ(Math.PI / 2),
      at(inked(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), COLORS.ink), h.x + 0.19, h.y, h.z).rotateZ(Math.PI / 2),
      at(inked(new THREE.SphereGeometry(0.03, 8, 6), COLORS.gold), h.x - 0.08, h.y - 0.12, h.z + 0.16),
      at(inked(new THREE.SphereGeometry(0.035, 8, 6), COLORS.red), h.x, h.y + 0.24, h.z),
    ];
  },
  // Cán bộ thuế: a peaked cap and a red-sealed notice in hand.
  C19: (h) => [
    at(inked(new THREE.CylinderGeometry(0.19, 0.17, 0.09, 14), COLORS.green), h.x, h.y + 0.15, h.z),
    at(inked(new THREE.BoxGeometry(0.2, 0.02, 0.12), COLORS.ink), h.x, h.y + 0.11, h.z + 0.14),
    at(inked(new THREE.BoxGeometry(0.13, 0.17, 0.02), COLORS.paper), h.x + 0.25, h.y - 0.28, h.z + 0.08),
    at(inked(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 10), COLORS.red), h.x + 0.27, h.y - 0.32, h.z + 0.1).rotateX(Math.PI / 2),
  ],
  // Đại Ái Tiên Tôn: a small gold crown and Định Tiên Du, a green butterfly hovering by his head.
  C20: (h) => {
    const butterfly = new THREE.Group();
    const wing = (r: number, color: number, x: number, y: number, tilt: number) => {
      // A flat wing, blue from both sides, with a thin ink ring round its edge.
      const w = new THREE.Group();
      const face = toon(color);
      face.side = THREE.DoubleSide;
      const rim = new THREE.MeshBasicMaterial({ color: COLORS.ink, side: THREE.DoubleSide });
      w.add(new THREE.Mesh(new THREE.CircleGeometry(r, 14), face), new THREE.Mesh(new THREE.RingGeometry(r, r * 1.14, 14), rim));
      w.scale.set(1, 0.72, 1);
      w.position.set(x, y, 0);
      w.rotation.set(0, x < 0 ? tilt : -tilt, x < 0 ? 0.35 : -0.35);
      return w;
    };
    butterfly.add(
      wing(0.085, BUTTERFLY.light, -0.075, 0.035, 0.5),
      wing(0.085, BUTTERFLY.light, 0.075, 0.035, 0.5),
      wing(0.055, BUTTERFLY.deep, -0.055, -0.055, 0.5),
      wing(0.055, BUTTERFLY.deep, 0.055, -0.055, 0.5),
      at(inked(new THREE.CylinderGeometry(0.013, 0.013, 0.16, 6), COLORS.ink), 0, 0, 0.005),
    );
    butterfly.rotation.set(-0.3, -0.5, 0.15);
    // Big enough to read from the board's camera, not only in the close-up preview.
    butterfly.scale.setScalar(1.6);
    return [
      at(inked(new THREE.CylinderGeometry(0.06, 0.09, 0.08, 8), COLORS.gold), h.x, h.y + 0.19, h.z),
      at(butterfly, h.x + 0.34, h.y + 0.16, h.z + 0.1),
    ];
  },
};

const BODY_COLORS: Record<string, number> = {
  C01: COLORS.gold,
  C02: COLORS.indigo,
  C03: COLORS.green,
  C04: COLORS.pink,
  C05: COLORS.brown,
  C06: COLORS.purple,
  C07: COLORS.red,
  C08: COLORS.sky,
  C09: 0x2f6b4f,
  C10: 0xd9822b,
  C11: 0xdfe6ee,
  C12: 0x9c8a5a,
  C13: 0xc2477a,
  C14: 0x6b5b95,
  C15: 0x3e7c7b,
  C16: 0x3a3a3a,
  C17: 0x2e2a4f,
  C18: 0x2f5d50,
  C19: 0x5e6b3a,
  C20: 0x2e5a3c,
};

export const CHARACTER_MODEL_IDS = Object.keys(ACCESSORIES);

/**
 * A pawn-like figure: player-coloured base ring, robe in the character's
 * colour, head, and the character's accessory. Origin at the feet.
 */
export function makeCharacter(character: string | null, playerColor: string): THREE.Group {
  const g = new THREE.Group();
  g.name = `character:${character ?? 'none'}`;
  g.add(at(inked(new THREE.CylinderGeometry(0.34, 0.38, 0.08, 20), playerColor, 0.04), 0, 0.04, 0));
  const robe = character ? (BODY_COLORS[character] ?? COLORS.paper) : playerColor;
  g.add(at(inked(new THREE.CylinderGeometry(0.13, 0.27, 0.5, 14), robe), 0, 0.33, 0));
  g.add(at(inked(new THREE.SphereGeometry(0.11, 10, 8), robe), 0, 0.6, 0)); // shoulders
  const head = new THREE.Vector3(0, 0.8, 0);
  g.add(at(inked(new THREE.SphereGeometry(0.17, 16, 12), COLORS.skin), head.x, head.y, head.z));
  // Eyes face +z (towards the tilted camera).
  for (const x of [-0.06, 0.06]) g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 4), toon(COLORS.ink)), x, head.y + 0.01, head.z + 0.155));
  const acc = character ? ACCESSORIES[character] : undefined;
  if (acc) g.add(...acc(head));
  return g;
}

// ---------------------------------------------------------------- buildings

function gableRoof(width: number, depth: number, height: number, color: number): THREE.Group {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2 - 0.04, 0);
  shape.lineTo(0, height);
  shape.lineTo(width / 2 + 0.04, 0);
  shape.lineTo(-width / 2 - 0.04, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: depth + 0.08, bevelEnabled: false });
  geo.translate(0, 0, -(depth + 0.08) / 2);
  return inked(geo, color, 0.04);
}

/**
 * Nhà ống mái ngói: narrow tall house with a gable roof. The roof (and a band
 * on the wall) take the owner's colour so everyone sees whose houses they are.
 */
export function makeHouse(ownerColor: number | string = COLORS.red): THREE.Group {
  const g = new THREE.Group();
  g.name = 'house';
  g.add(at(inked(new THREE.BoxGeometry(0.32, 0.5, 0.4), COLORS.paper), 0, 0.25, 0));
  g.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.06, 0.41), toon(ownerColor)), 0, 0.45, 0));
  g.add(at(gableRoof(0.32, 0.4, 0.2, new THREE.Color(ownerColor).getHex()), 0, 0.5, 0));
  g.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.17, 0.01), toon(COLORS.brown)), 0, 0.085, 0.205));
  g.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.01), toon(COLORS.sky)), 0, 0.33, 0.205));
  return g;
}

/** Tòa cao tầng in the owner's colour, gold window bands, dark cap. */
export function makeHotel(ownerColor: number | string = COLORS.indigo): THREE.Group {
  const g = new THREE.Group();
  g.name = 'hotel';
  g.add(at(inked(new THREE.BoxGeometry(0.46, 1.1, 0.46), ownerColor), 0, 0.55, 0));
  for (let i = 0; i < 4; i++) {
    g.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.05, 0.47), toon(COLORS.gold)), 0, 0.22 + i * 0.22, 0));
  }
  // Gold roof: an ink one read as a black square from the board's camera.
  g.add(at(inked(new THREE.ConeGeometry(0.36, 0.22, 4), COLORS.gold), 0, 1.21, 0));
  g.children[g.children.length - 1].rotation.y = Math.PI / 4;
  return g;
}

/**
 * A purchase: an empty plot (buying land gives land, not a house) with a low
 * fence, boundary stakes at the corners and a flag in the buyer's colour —
 * the same flag that marks owned tiles on the board.
 */
export function makeDeed(color: string): THREE.Group {
  const g = new THREE.Group();
  g.name = 'deed';
  g.add(at(inked(new THREE.BoxGeometry(1.1, 0.08, 0.8), COLORS.green, 0.03), 0, 0.04, 0));
  // Bare soil patch: nothing built yet.
  g.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.012, 0.4), toon(COLORS.brown)), -0.12, 0.086, -0.04));
  for (let i = 0; i < 6; i++) {
    const x = -0.5 + i * 0.2;
    g.add(at(inked(new THREE.BoxGeometry(0.04, 0.14, 0.04), COLORS.paper, 0.1), x, 0.15, 0.36));
  }
  g.add(at(inked(new THREE.BoxGeometry(1.0, 0.03, 0.03), COLORS.paper, 0.1), 0, 0.17, 0.36));
  // Mốc giới: white stakes with red tops at the plot's corners.
  for (const [x, z] of [[-0.5, -0.34], [0.5, -0.34], [-0.5, 0.2], [0.5, 0.2]]) {
    g.add(at(inked(new THREE.BoxGeometry(0.06, 0.2, 0.06), COLORS.paper, 0.08), x, 0.18, z));
    g.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.05, 0.065), toon(COLORS.red)), x, 0.3, z));
  }
  const flag = new THREE.Group();
  flag.name = 'flag';
  flag.add(at(inked(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 6), COLORS.brown), 0, 0.58, 0));
  flag.add(at(inked(new THREE.SphereGeometry(0.045, 8, 6), COLORS.gold), 0, 1.1, 0));
  flag.add(at(inked(new THREE.BoxGeometry(0.42, 0.26, 0.02), color), 0.22, 0.93, 0));
  flag.position.set(0.12, 0, -0.05);
  g.add(flag);
  return g;
}

/** "Bạn" marker: a downward arrow that floats above your own piece. */
export function makeYouMarker(color: string): THREE.Group {
  const g = new THREE.Group();
  g.name = 'you-marker';
  const cone = inked(new THREE.ConeGeometry(0.16, 0.3, 4), color, 0.08);
  cone.rotation.x = Math.PI;
  g.add(cone);
  return g;
}

export function disposeObject(o: THREE.Object3D): void {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    m.geometry?.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x !== outlineMaterial && x.dispose());
    else if (mat && mat !== outlineMaterial) mat.dispose();
  });
}

let webglChecked: boolean | null = null;

/**
 * WebGL works here. Checked once: every probe opens a GPU context, and a browser keeps
 * only ~16 alive — past that it drops the oldest one, which is the board's.
 */
export function hasWebGL(): boolean {
  if (webglChecked !== null) return webglChecked;
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    webglChecked = !!(window.WebGLRenderingContext && gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    webglChecked = false;
  }
  return webglChecked;
}

// ---------------------------------------------------------------- dice

/** Face values in three.js BoxGeometry material order (+x, -x, +y, -y, +z, -z); opposite faces sum to 7. */
export const DIE_FACES = [3, 4, 1, 6, 2, 5];

const PIPS: Record<number, [number, number][]> = {
  1: [[0.5, 0.5]],
  2: [[0.28, 0.28], [0.72, 0.72]],
  3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]],
  4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]],
  5: [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]],
  6: [[0.28, 0.24], [0.72, 0.24], [0.28, 0.5], [0.72, 0.5], [0.28, 0.76], [0.72, 0.76]],
};

function dieFace(value: number): THREE.Material {
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const g = c?.getContext('2d');
  if (!c || !g) return toon(COLORS.paper);
  c.width = c.height = 128;
  g.fillStyle = '#fffaf0';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#2B2522';
  g.lineWidth = 10;
  g.strokeRect(5, 5, 118, 118);
  for (const [x, y] of PIPS[value]) {
    g.fillStyle = value === 1 ? '#B8312F' : '#2B2522';
    g.beginPath();
    g.arc(x * 128, y * 128, value === 1 ? 17 : 12, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshToonMaterial({ map: tex, gradientMap: toonRamp() });
}

/** A die (1 unit cube) with pip faces and an ink outline. */
export function makeDie(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'die';
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const outline = new THREE.Mesh(geo, outlineMaterial);
  outline.scale.setScalar(1.08);
  g.add(outline, new THREE.Mesh(geo, DIE_FACES.map(dieFace)));
  return g;
}

/** Euler rotation that puts `value` on top (+y). */
export function dieRotationFor(value: number): [number, number, number] {
  switch (value) {
    case 6:
      return [Math.PI, 0, 0];
    case 2:
      return [-Math.PI / 2, 0, 0];
    case 5:
      return [Math.PI / 2, 0, 0];
    case 3:
      return [0, 0, Math.PI / 2];
    case 4:
      return [0, 0, -Math.PI / 2];
    default:
      return [0, 0, 0];
  }
}

/** Police beacon (đèn còi): red and blue halves, spun while a piece is arrested. */
export function makeBeacon(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'beacon';
  const red = at(inked(new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI), COLORS.red), 0, 0, 0);
  const blue = at(inked(new THREE.SphereGeometry(0.16, 12, 8, Math.PI, Math.PI), 0x2f6fd6), 0, 0, 0);
  g.add(red, blue);
  g.add(at(inked(new THREE.CylinderGeometry(0.17, 0.19, 0.08, 12), COLORS.ink), 0, -0.07, 0));
  return g;
}
