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
/** Used by many models at once: never disposed with one of them. */
const shared = new Set<unknown>([outlineMaterial]);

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

type Flat = THREE.MeshToonMaterial | THREE.MeshBasicMaterial;
/** Materials of flattened models: the colours are in the vertices, so one of each kind does for all. */
const flatMaterials = new Map<string, Flat>();
function flatMaterial(like: Flat): Flat {
  const key = `${like.type}:${like.side}`;
  let m = flatMaterials.get(key);
  if (!m) {
    m =
      like instanceof THREE.MeshToonMaterial
        ? new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(), side: like.side })
        : new THREE.MeshBasicMaterial({ vertexColors: true, side: like.side });
    flatMaterials.set(key, m);
    shared.add(m);
  }
  return m;
}

/** The parts as one geometry, in the coordinates `toModel` leads to. */
function bake(parts: THREE.Mesh[], toModel: THREE.Matrix4, coloured: boolean): THREE.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  const v = new THREE.Vector3();
  const place = new THREE.Matrix4();
  const turn = new THREE.Matrix3();
  for (const part of parts) {
    place.multiplyMatrices(toModel, part.matrixWorld);
    turn.getNormalMatrix(place);
    const pos = part.geometry.getAttribute('position');
    const nor = part.geometry.getAttribute('normal');
    const order = part.geometry.getIndex();
    const c = (part.material as Flat).color;
    const base = position.length / 3;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(place);
      position.push(v.x, v.y, v.z);
      if (!coloured) continue;
      v.fromBufferAttribute(nor, i).applyMatrix3(turn).normalize();
      normal.push(v.x, v.y, v.z);
      color.push(c.r, c.g, c.b);
    }
    for (let i = 0; i < (order?.count ?? pos.count); i++) index.push(base + (order ? order.getX(i) : i));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  if (coloured) {
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  }
  geo.setIndex(index);
  return geo;
}

/**
 * The same model in as few meshes as possible: one ink outline and one coloured body. A house has
 * 8 meshes and a hotel 9; drawn one by one, a built-up board took some 600 draw calls a frame,
 * which is what weak laptops and phones choke on.
 */
export function flatten(model: THREE.Object3D): THREE.Group {
  model.updateMatrixWorld(true);
  const kinds = new Map<Flat, THREE.Mesh[]>();
  model.traverse((o) => {
    const part = o as THREE.Mesh;
    if (!part.isMesh) return;
    const m = part.material as Flat;
    const kind = m === outlineMaterial ? m : flatMaterial(m);
    if (!kinds.has(kind)) kinds.set(kind, []);
    kinds.get(kind)!.push(part);
  });
  const out = new THREE.Group();
  out.name = model.name;
  const toModel = model.matrixWorld.clone().invert();
  for (const [material, parts] of kinds) out.add(new THREE.Mesh(bake(parts, toModel, material !== outlineMaterial), material));
  disposeObject(model);
  return out;
}

/**
 * Flattened models that stand still, as one: a mesh for each material whatever their number.
 * Their own geometry is left alone (they are drawn by themselves again when one of them changes).
 */
export function mergeStill(models: THREE.Group[]): THREE.Group {
  const kinds = new Map<THREE.Material, { geo: THREE.BufferGeometry; at: THREE.Vector3 }[]>();
  for (const model of models) {
    for (const part of model.children as THREE.Mesh[]) {
      const m = part.material as THREE.Material;
      if (!kinds.has(m)) kinds.set(m, []);
      kinds.get(m)!.push({ geo: part.geometry, at: model.position });
    }
  }
  const out = new THREE.Group();
  for (const [material, parts] of kinds) {
    const points = parts.reduce((n, p) => n + p.geo.getAttribute('position').count, 0);
    const corners = parts.reduce((n, p) => n + p.geo.getIndex()!.count, 0);
    const geo = new THREE.BufferGeometry();
    const index = new Uint32Array(corners);
    for (const name of Object.keys(parts[0].geo.attributes)) geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(points * 3), 3));
    let base = 0;
    let next = 0;
    for (const { geo: from, at: p } of parts) {
      for (const name of Object.keys(geo.attributes)) (geo.getAttribute(name).array as Float32Array).set(from.getAttribute(name).array, base * 3);
      const pos = geo.getAttribute('position').array as Float32Array;
      const count = from.getAttribute('position').count;
      for (let i = base * 3; i < (base + count) * 3; i += 3) {
        pos[i] += p.x;
        pos[i + 1] += p.y;
        pos[i + 2] += p.z;
      }
      const order = from.getIndex()!;
      for (let i = 0; i < order.count; i++) index[next++] = base + order.getX(i);
      base += count;
    }
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    const mesh = new THREE.Mesh(geo, material);
    // It covers the board: always in view, and it never moves.
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    out.add(mesh);
  }
  out.matrixAutoUpdate = false;
  return out;
}

function at<T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T {
  o.position.set(x, y, z);
  return o;
}

// ---------------------------------------------------------------- characters

type Accessory = (head: THREE.Vector3, variant?: number) => THREE.Object3D[];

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
  // Cảnh sát: a green peaked cap with a red band and a gold badge, a baton in hand.
  C21: (h) => [
    at(inked(new THREE.CylinderGeometry(0.23, 0.17, 0.09, 14), 0x4f7a3a), h.x, h.y + 0.19, h.z),
    at(inked(new THREE.CylinderGeometry(0.175, 0.175, 0.05, 14), COLORS.red), h.x, h.y + 0.13, h.z),
    at(inked(new THREE.BoxGeometry(0.2, 0.02, 0.1), COLORS.ink), h.x, h.y + 0.1, h.z + 0.18),
    at(inked(new THREE.OctahedronGeometry(0.04), COLORS.gold), h.x, h.y + 0.19, h.z + 0.21),
    at(inked(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 8), COLORS.ink), h.x + 0.26, h.y - 0.22, h.z + 0.08).rotateZ(-0.5),
  ],
  // Hướng dẫn viên du lịch: a straw hat and the guide's little flag held high.
  C22: (h) => [
    at(inked(new THREE.CylinderGeometry(0.28, 0.28, 0.025, 18), 0xe3c27a), h.x, h.y + 0.1, h.z),
    at(inked(new THREE.CylinderGeometry(0.14, 0.17, 0.12, 14), 0xe3c27a), h.x, h.y + 0.17, h.z),
    at(inked(new THREE.CylinderGeometry(0.014, 0.014, 0.62, 6), COLORS.brown), h.x + 0.28, h.y + 0.02, h.z + 0.06),
    at(inked(new THREE.BoxGeometry(0.2, 0.13, 0.015), COLORS.red), h.x + 0.39, h.y + 0.26, h.z + 0.06),
  ],
  // Kỹ thuật viên: a blue cap and a wrench.
  C23: (h) => [
    at(inked(new THREE.SphereGeometry(0.185, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), COLORS.indigo), h.x, h.y + 0.04, h.z),
    at(inked(new THREE.BoxGeometry(0.2, 0.02, 0.14), COLORS.indigo), h.x, h.y + 0.05, h.z + 0.2),
    at(inked(new THREE.BoxGeometry(0.045, 0.26, 0.03), 0xb9bfc6), h.x + 0.26, h.y - 0.22, h.z + 0.08),
    at(inked(new THREE.TorusGeometry(0.05, 0.02, 6, 10, Math.PI * 1.5), 0xb9bfc6), h.x + 0.26, h.y - 0.05, h.z + 0.08).rotateZ(Math.PI * 0.75),
  ],
  // Tù nhân: striped cap and shirt, ball and chain at his feet.
  C24: (h) => [
    at(inked(new THREE.CylinderGeometry(0.17, 0.175, 0.08, 14), COLORS.paper), h.x, h.y + 0.15, h.z),
    at(inked(new THREE.CylinderGeometry(0.178, 0.178, 0.025, 14), COLORS.ink, 0.01), h.x, h.y + 0.15, h.z),
    ...[0.2, 0.33, 0.46].map((y) => at(inked(new THREE.CylinderGeometry(0.262 - y * 0.27, 0.272 - y * 0.27, 0.05, 14), COLORS.ink, 0.01), 0, y, 0)),
    at(inked(new THREE.SphereGeometry(0.09, 12, 8), COLORS.ink), 0.34, 0.1, 0.2),
    at(inked(new THREE.TorusGeometry(0.035, 0.012, 5, 10), 0xb9bfc6), 0.24, 0.1, 0.22),
  ],
  // Phú thợ điện: yellow helmet, and a red bolt in hand.
  C25: (h) => [
    at(inked(new THREE.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xf0c83c), h.x, h.y + 0.03, h.z),
    at(inked(new THREE.BoxGeometry(0.06, 0.18, 0.03), COLORS.red), h.x + 0.29, h.y - 0.1, h.z + 0.08).rotateZ(-0.45),
    at(inked(new THREE.BoxGeometry(0.06, 0.18, 0.03), COLORS.red), h.x + 0.25, h.y - 0.25, h.z + 0.08).rotateZ(-0.45),
  ],
  // Thủy Tinh: a crown of blue waves and a golden trident.
  C26: (h) => {
    const trident = new THREE.Group();
    trident.add(inked(new THREE.CylinderGeometry(0.016, 0.016, 0.7, 6), COLORS.gold));
    trident.add(at(inked(new THREE.BoxGeometry(0.2, 0.025, 0.025), COLORS.gold), 0, 0.3, 0));
    for (const x of [-0.09, 0, 0.09]) trident.add(at(inked(new THREE.ConeGeometry(0.025, 0.14, 5), COLORS.gold), x, 0.38, 0));
    const crown = [0, 1, 2, 3, 4].map((i) => {
      const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
      return at(inked(new THREE.ConeGeometry(0.06, 0.16, 5), 0x2e6f9e), h.x + Math.cos(a) * 0.13, h.y + 0.19, h.z + Math.sin(a) * 0.13);
    });
    return [...crown, at(trident, h.x + 0.3, h.y - 0.12, h.z + 0.06)];
  },
  // MC danh hài: a red bow tie, slick hair and a golden microphone.
  C27: (h) => [
    at(inked(new THREE.SphereGeometry(0.18, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), COLORS.ink), h.x, h.y + 0.02, h.z - 0.01),
    at(inked(new THREE.ConeGeometry(0.05, 0.09, 4), COLORS.red), h.x - 0.05, h.y - 0.2, h.z + 0.15).rotateZ(-Math.PI / 2),
    at(inked(new THREE.ConeGeometry(0.05, 0.09, 4), COLORS.red), h.x + 0.05, h.y - 0.2, h.z + 0.15).rotateZ(Math.PI / 2),
    at(inked(new THREE.CylinderGeometry(0.02, 0.026, 0.18, 8), COLORS.ink), h.x + 0.25, h.y - 0.2, h.z + 0.1),
    at(inked(new THREE.SphereGeometry(0.06, 10, 8), COLORS.gold), h.x + 0.25, h.y - 0.07, h.z + 0.1),
  ],
  // Thuyền trưởng: a white captain's cap and a ship's wheel.
  C28: (h) => {
    const wheel = new THREE.Group();
    wheel.add(inked(new THREE.TorusGeometry(0.12, 0.022, 6, 16), COLORS.brown));
    for (const a of [0, Math.PI / 4, Math.PI / 2, (Math.PI * 3) / 4]) {
      wheel.add(inked(new THREE.BoxGeometry(0.36, 0.022, 0.022), COLORS.brown).rotateZ(a));
    }
    wheel.add(inked(new THREE.SphereGeometry(0.035, 8, 6), COLORS.gold));
    return [
      at(inked(new THREE.CylinderGeometry(0.22, 0.18, 0.09, 14), 0xffffff), h.x, h.y + 0.2, h.z),
      at(inked(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 14), COLORS.indigo), h.x, h.y + 0.14, h.z),
      at(inked(new THREE.BoxGeometry(0.2, 0.02, 0.1), COLORS.ink), h.x, h.y + 0.11, h.z + 0.18),
      at(wheel, h.x + 0.27, h.y - 0.28, h.z + 0.14),
    ];
  },
  // J79: spiky bright hair, dark glasses and a microphone on its stand.
  C29: (h) => [
    ...[-0.1, 0, 0.1].map((x) => at(inked(new THREE.ConeGeometry(0.07, 0.2, 5), COLORS.pink), h.x + x, h.y + 0.2 - Math.abs(x) * 0.4, h.z)),
    at(inked(new THREE.BoxGeometry(0.28, 0.06, 0.04), COLORS.ink), h.x, h.y + 0.02, h.z + 0.16),
    at(inked(new THREE.CylinderGeometry(0.015, 0.015, 0.62, 6), COLORS.ink), h.x + 0.28, 0.36, h.z + 0.14),
    at(inked(new THREE.SphereGeometry(0.055, 10, 8), COLORS.gold), h.x + 0.28, 0.7, h.z + 0.14),
  ],
  // Tiếp viên hàng không: a small blue hat, a red scarf and a paper plane.
  C30: (h) => {
    const plane = new THREE.Group();
    plane.add(inked(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 8), 0xffffff).rotateZ(Math.PI / 2));
    plane.add(inked(new THREE.BoxGeometry(0.07, 0.015, 0.3), 0xffffff));
    plane.add(at(inked(new THREE.BoxGeometry(0.05, 0.09, 0.015), COLORS.red), -0.11, 0.05, 0));
    plane.rotation.set(0.2, 0.5, 0.35);
    return [
      at(inked(new THREE.SphereGeometry(0.18, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.2), COLORS.ink), h.x, h.y + 0.01, h.z - 0.02),
      at(inked(new THREE.CylinderGeometry(0.11, 0.13, 0.07, 12), COLORS.indigo), h.x + 0.03, h.y + 0.19, h.z),
      at(inked(new THREE.CylinderGeometry(0.15, 0.17, 0.06, 12), COLORS.red), 0, h.y - 0.18, 0),
      at(plane, h.x + 0.34, h.y + 0.12, h.z + 0.08),
    ];
  },
  // Trưởng đoàn đi bão: a red headband and a big flag with a yellow star.
  C31: (h) => [
    at(inked(new THREE.CylinderGeometry(0.176, 0.176, 0.05, 14), COLORS.red), h.x, h.y + 0.07, h.z),
    at(inked(new THREE.CylinderGeometry(0.016, 0.016, 0.86, 6), COLORS.brown), h.x + 0.3, h.y - 0.06, h.z + 0.06),
    at(inked(new THREE.BoxGeometry(0.36, 0.24, 0.015), COLORS.red), h.x + 0.49, h.y + 0.26, h.z + 0.06),
    at(inked(new THREE.OctahedronGeometry(0.06), COLORS.gold), h.x + 0.49, h.y + 0.26, h.z + 0.075),
  ],
  // Thánh Nhọ: a dark cloud right over his head, with its own bolt.
  C32: (h) => [
    ...[[-0.13, 0, 0.09], [0, 0.04, 0.12], [0.13, 0, 0.09]].map(([x, y, r]) => at(inked(new THREE.SphereGeometry(r, 10, 8), 0x4a4f60), h.x + x, h.y + 0.38 + y, h.z)),
    at(inked(new THREE.ConeGeometry(0.035, 0.14, 4), COLORS.gold), h.x + 0.04, h.y + 0.24, h.z + 0.05).rotateZ(Math.PI),
    ...[-0.13, 0.15].map((x) => at(inked(new THREE.CylinderGeometry(0.01, 0.01, 0.08, 5), COLORS.sky), h.x + x, h.y + 0.22, h.z + 0.04)),
  ],
  // Bà trà đá: a cone hat, and a stool with a glass of iced tea beside her.
  C33: (h) => [
    at(inked(new THREE.ConeGeometry(0.27, 0.17, 18), 0xe8d6a4), h.x, h.y + 0.19, h.z),
    at(inked(new THREE.CylinderGeometry(0.11, 0.13, 0.16, 8), COLORS.red), h.x + 0.32, 0.12, h.z + 0.12),
    at(inked(new THREE.CylinderGeometry(0.055, 0.04, 0.13, 10), COLORS.gold), h.x + 0.32, 0.27, h.z + 0.12),
  ],
  // Bà trùm chợ: a bun, gold earrings and a full basket.
  C34: (h) => [
    at(inked(new THREE.SphereGeometry(0.18, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.2), COLORS.ink), h.x, h.y + 0.01, h.z - 0.02),
    at(inked(new THREE.SphereGeometry(0.075, 10, 8), COLORS.ink), h.x, h.y + 0.22, h.z - 0.03),
    ...[-0.17, 0.17].map((x) => at(inked(new THREE.SphereGeometry(0.03, 8, 6), COLORS.gold), h.x + x, h.y - 0.05, h.z + 0.02)),
    at(inked(new THREE.CylinderGeometry(0.15, 0.1, 0.12, 12), 0xb98a4a), h.x + 0.3, h.y - 0.3, h.z + 0.12),
    ...[[-0.05, COLORS.red], [0.05, COLORS.green]].map(([x, color]) => at(inked(new THREE.SphereGeometry(0.06, 8, 6), color), h.x + 0.3 + x, h.y - 0.22, h.z + 0.12)),
  ],
  // Dân độ xe: a helmet, and whatever he drives now.
  C35: (h, variant = 3) => [
    at(inked(new THREE.SphereGeometry(0.19, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), variant === 0 ? 0xffffff : COLORS.red), h.x, h.y + 0.02, h.z),
    ...ride(variant),
  ],
};

/** The vehicle under Dân độ xe: xe lăn, xe máy, xe hơi, xe đua. It faces right, along the board's edge. */
function ride(variant: number): THREE.Object3D[] {
  const wheel = (x: number, r: number, z: number) => at(inked(new THREE.CylinderGeometry(r, r, 0.05, 14), COLORS.ink), x, r, z).rotateX(Math.PI / 2);
  const box = (w: number, hh: number, d: number, color: number, x: number, y: number, z = 0) => at(inked(new THREE.BoxGeometry(w, hh, d), color), x, y, z);
  if (variant === 0)
    return [
      ...[-0.27, 0.27].map((z) => wheel(-0.04, 0.24, z)),
      ...[-0.2, 0.2].map((z) => wheel(0.3, 0.07, z)),
      box(0.06, 0.42, 0.44, COLORS.indigo, -0.28, 0.46),
      box(0.36, 0.09, 0.1, 0xffffff, 0.3, 0.3, 0.12), // the leg in plaster
    ];
  if (variant === 1)
    return [
      wheel(-0.34, 0.14, 0.12),
      wheel(0.36, 0.14, 0.12),
      box(0.62, 0.12, 0.14, COLORS.red, 0, 0.26, 0.14),
      at(inked(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 6), COLORS.ink), 0.33, 0.42, 0.14).rotateZ(0.25),
      box(0.05, 0.03, 0.3, COLORS.ink, 0.29, 0.6, 0.14),
    ];
  const race = variant === 3;
  const y = race ? 0.17 : 0.2;
  return [
    ...[-0.29, 0.29].flatMap((x) => [-0.26, 0.26].map((z) => wheel(x, 0.12, z))),
    box(race ? 0.96 : 0.84, race ? 0.13 : 0.2, 0.44, race ? COLORS.red : COLORS.indigo, 0.02, y),
    ...(race
      ? [box(0.05, 0.2, 0.05, COLORS.ink, -0.42, 0.33), box(0.12, 0.03, 0.5, COLORS.ink, -0.42, 0.44), box(0.97, 0.02, 0.1, 0xffffff, 0.02, 0.245)]
      : [box(0.04, 0.16, 0.4, 0xbfd6e3, 0.27, 0.37), box(0.03, 0.05, 0.3, COLORS.gold, 0.44, 0.22)]),
  ];
}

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
  C21: 0x5d8a45,
  C22: 0xe98a3a,
  C23: 0x5c7fa3,
  C24: COLORS.paper,
  C25: 0xd98a2b,
  C26: 0x2e6f9e,
  C27: 0x8e2f4a,
  C28: 0x1f3f5f,
  C29: 0x3b2352,
  C30: 0x2f6c8f,
  C31: 0xb8312f,
  C32: 0x6d6f7d,
  C33: 0x7fa886,
  C34: 0x8c4a6b,
  C35: 0x3b3f46,
};

export const CHARACTER_MODEL_IDS = Object.keys(ACCESSORIES);

/**
 * A pawn-like figure: player-coloured base ring, robe in the character's
 * colour, head, and the character's accessory (`variant`: which one, of Dân độ xe's vehicles). Origin at the feet.
 */
export function makeCharacter(character: string | null, playerColor: string, variant?: number): THREE.Group {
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
  if (acc) g.add(...acc(head, variant));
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

// ---------------------------------------------------------------- works on stations and utilities

/** Whose works: Phú thợ điện's, Thủy Tinh's, Thuyền trưởng's. */
export type WorksKind = 'power' | 'water' | 'station';

const box = (w: number, h: number, d: number, color: number | string, x: number, y: number, z = 0, ink = 0.06) =>
  at(inked(new THREE.BoxGeometry(w, h, d), color, ink), x, y, z);
const tube = (top: number, bottom: number, h: number, color: number | string, x: number, y: number, z = 0, sides = 12) =>
  at(inked(new THREE.CylinderGeometry(top, bottom, h, sides), color, 0.08), x, y, z);
/** A square roof with its sides to the front. */
const roof = (r: number, h: number, color: number | string, x: number, y: number, z = 0) => {
  const m = at(inked(new THREE.ConeGeometry(r, h, 4), color, 0.06), x, y, z);
  m.rotation.y = Math.PI / 4;
  return m;
};

/** A steel pylon: four legs to a point, arms with the owner's insulators. */
function pylon(h: number, x: number, color: number | string, arms: number): THREE.Object3D[] {
  const out: THREE.Object3D[] = [tube(0.04, 0.2, h, COLORS.sky, x, h / 2, 0, 4), tube(0.05, 0.05, 0.06, COLORS.gold, x, h + 0.02)];
  for (let i = 0; i < arms; i++) {
    const y = h * (0.9 - i * 0.2);
    const w = 0.4 + i * 0.1;
    out.push(box(w, 0.05, 0.06, COLORS.ink, x, y));
    for (const side of [-1, 1]) out.push(tube(0.045, 0.045, 0.12, color, x + (side * w) / 2, y - 0.08, 0, 6));
  }
  return out;
}

/** A lightning bolt, seen from the front. */
function bolt(size: number, x: number, y: number, z: number): THREE.Object3D {
  const s = new THREE.Shape();
  for (const [i, [px, py]] of [[0.1, 0.5], [-0.28, -0.06], [-0.02, -0.06], [-0.12, -0.5], [0.28, 0.1], [0.04, 0.1]].entries()) {
    if (i) s.lineTo(px * size, py * size);
    else s.moveTo(px * size, py * size);
  }
  return at(inked(new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }), COLORS.gold, 0.1), x, y, z);
}

const WORKS: Record<WorksKind, ((color: number | string) => THREE.Object3D[])[]> = {
  power: [
    // Hạ áp: a wooden pole with one arm.
    (c) => [
      tube(0.05, 0.07, 0.85, COLORS.brown, 0, 0.43, 0, 8),
      box(0.56, 0.07, 0.07, COLORS.brown, 0, 0.72),
      ...[-0.22, 0, 0.22].map((x) => tube(0.05, 0.05, 0.11, c, x, 0.81, 0, 6)),
    ],
    // Trung áp: a transformer between two poles.
    (c) => [
      ...[-0.3, 0.3].map((x) => tube(0.045, 0.055, 0.95, COLORS.brown, x, 0.48, 0, 8)),
      box(0.78, 0.07, 0.08, COLORS.brown, 0, 0.88),
      box(0.42, 0.4, 0.34, c, 0, 0.42),
      ...[-0.12, 0.12].map((x) => tube(0.04, 0.04, 0.16, COLORS.paper, x, 0.7, 0, 6)),
      bolt(0.3, 0, 0.42, 0.19),
    ],
    // Cao áp: one tall steel pylon.
    (c) => [box(0.5, 0.06, 0.5, COLORS.paper, 0, 0.03), ...pylon(1.12, 0, c, 2)],
    // Siêu cao áp: twin pylons over a control house, and the bolt that says it all.
    (c) => [
      box(1.15, 0.07, 0.6, COLORS.paper, 0, 0.035),
      ...pylon(1.3, -0.38, c, 3),
      ...pylon(1.3, 0.38, c, 3),
      box(0.4, 0.42, 0.4, c, 0, 0.28, 0.12),
      box(0.46, 0.07, 0.46, COLORS.gold, 0, 0.52, 0.12),
      bolt(0.62, 0, 0.95, 0.1),
    ],
  ],
  water: [
    // Giếng khoan: a round well under a little roof.
    (c) => [
      tube(0.27, 0.27, 0.26, COLORS.paper, 0, 0.13),
      tube(0.2, 0.2, 0.03, COLORS.sky, 0, 0.27),
      ...[-0.22, 0.22].map((x) => tube(0.03, 0.03, 0.5, COLORS.brown, x, 0.45, 0, 6)),
      roof(0.42, 0.24, c, 0, 0.8),
    ],
    // Trạm bơm: a pump house and its tank.
    (c) => [
      box(0.44, 0.42, 0.4, COLORS.paper, -0.18, 0.21),
      roof(0.4, 0.24, c, -0.18, 0.54),
      tube(0.2, 0.2, 0.62, COLORS.sky, 0.28, 0.31),
      tube(0.21, 0.21, 0.07, c, 0.28, 0.64),
    ],
    // Nhà máy nước: a tower with a big bowl, and two tanks.
    (c) => [
      ...[-0.16, 0.16].map((x) => tube(0.035, 0.035, 0.75, COLORS.ink, x, 0.38, 0, 6)),
      tube(0.34, 0.22, 0.36, COLORS.sky, 0, 0.88),
      at(inked(new THREE.ConeGeometry(0.4, 0.2, 14), c, 0.06), 0, 1.15, 0),
      ...[-0.3, 0.3].map((x) => tube(0.17, 0.17, 0.28, COLORS.paper, x, 0.14, 0.12)),
    ],
    // Thủy cung: a dome of water between two towers with golden tops.
    (c) => [
      box(1.2, 0.12, 0.7, COLORS.paper, 0, 0.06),
      tube(0.42, 0.42, 0.26, c, 0, 0.25),
      at(inked(new THREE.SphereGeometry(0.42, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), COLORS.sky, 0.04), 0, 0.38, 0),
      tube(0.43, 0.43, 0.05, COLORS.gold, 0, 0.39),
      at(inked(new THREE.SphereGeometry(0.08, 10, 8), COLORS.gold), 0, 0.85, 0),
      at(inked(new THREE.ConeGeometry(0.05, 0.3, 8), COLORS.gold), 0, 1.02, 0),
      ...[-0.5, 0.5].flatMap((x) => [
        tube(0.11, 0.12, 0.72, COLORS.paper, x, 0.48),
        tube(0.125, 0.125, 0.07, c, x, 0.7),
        at(inked(new THREE.ConeGeometry(0.16, 0.32, 10), COLORS.gold), x, 1.0, 0),
      ]),
    ],
  ],
  station: [
    // Bến đậu: a jetty with a bollard and a pennant.
    (c) => [
      box(0.8, 0.09, 0.42, COLORS.brown, 0, 0.14),
      ...[-0.3, 0.3].map((x) => tube(0.05, 0.05, 0.2, COLORS.ink, x, 0.08, 0.16, 6)),
      tube(0.1, 0.12, 0.2, COLORS.ink, -0.2, 0.28),
      tube(0.025, 0.025, 0.65, COLORS.paper, 0.2, 0.5, 0, 6),
      box(0.26, 0.17, 0.03, c, 0.34, 0.72),
    ],
    // Kho hàng: a warehouse with crates at the door.
    (c) => [
      box(0.72, 0.42, 0.5, COLORS.paper, 0, 0.21),
      at(gableRoof(0.72, 0.5, 0.3, new THREE.Color(c).getHex()), 0, 0.42, 0),
      box(0.26, 0.28, 0.02, COLORS.brown, 0.08, 0.14, 0.26),
      box(0.2, 0.2, 0.2, COLORS.gold, -0.32, 0.1, 0.38),
      box(0.16, 0.16, 0.16, COLORS.brown, -0.1, 0.08, 0.42),
    ],
    // Sào huyệt: a walled den, a lighthouse and the captain's black flag.
    (c) => [
      box(1.15, 0.34, 0.6, COLORS.ink, 0, 0.17),
      ...[-0.46, -0.2, 0.06].map((x) => box(0.14, 0.12, 0.6, COLORS.ink, x, 0.4)),
      box(0.26, 0.24, 0.02, COLORS.gold, -0.2, 0.14, 0.31),
      tube(0.15, 0.2, 0.85, COLORS.paper, 0.38, 0.72),
      tube(0.175, 0.185, 0.16, c, 0.38, 0.62),
      tube(0.12, 0.12, 0.14, COLORS.gold, 0.38, 1.2),
      at(inked(new THREE.ConeGeometry(0.19, 0.2, 10), c), 0.38, 1.36, 0),
      tube(0.03, 0.03, 0.95, COLORS.brown, -0.34, 0.85, 0, 6),
      box(0.46, 0.3, 0.03, c, -0.1, 1.14),
      at(inked(new THREE.SphereGeometry(0.07, 8, 6), COLORS.paper), -0.1, 1.15, 0.04),
    ],
  ],
};

export const worksKind = (art: string): WorksKind => (art === 'power' || art === 'water' ? art : 'station');

/** What stands on a station or a utility after `level` works: every step another building, the last one the landmark. */
export function makeWorks(kind: WorksKind, level: number, ownerColor: number | string = COLORS.red): THREE.Group {
  const g = new THREE.Group();
  g.name = 'works';
  const steps = WORKS[kind];
  g.add(...steps[Math.min(Math.max(1, level), steps.length) - 1](ownerColor));
  return g;
}
export const WORKS_STEPS = Object.fromEntries(Object.entries(WORKS).map(([k, v]) => [k, v.length])) as Record<WorksKind, number>;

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
    if (m.geometry && !shared.has(m.geometry)) m.geometry.dispose();
    const mat = m.material as THREE.Material | undefined;
    if (mat && !shared.has(mat)) mat.dispose();
  });
}

export { hasWebGL } from './webgl';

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

/** The six faces side by side, in DIE_FACES order. */
function diePicture(): THREE.Material {
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const g = c?.getContext('2d');
  if (!c || !g) return toon(COLORS.paper);
  c.width = 128 * DIE_FACES.length;
  c.height = 128;
  DIE_FACES.forEach((value, i) => {
    const left = i * 128;
    g.fillStyle = '#fffaf0';
    g.fillRect(left, 0, 128, 128);
    g.strokeStyle = '#2B2522';
    g.lineWidth = 10;
    g.strokeRect(left + 5, 5, 118, 118);
    for (const [x, y] of PIPS[value]) {
      g.fillStyle = value === 1 ? '#B8312F' : '#2B2522';
      g.beginPath();
      g.arc(left + x * 128, y * 128, value === 1 ? 17 : 12, 0, Math.PI * 2);
      g.fill();
    }
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshToonMaterial({ map: tex, gradientMap: toonRamp() });
}

/** Painted once: a throw used to draw and upload twelve pictures. */
let dieKit: { cube: THREE.BufferGeometry; faces: THREE.Material } | null = null;
function die(): { cube: THREE.BufferGeometry; faces: THREE.Material } {
  if (dieKit) return dieKit;
  const cube = new THREE.BoxGeometry(1, 1, 1);
  // Four corners per face: each face shows its own sixth of the picture.
  const uv = cube.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setX(i, (Math.floor(i / 4) + uv.getX(i)) / DIE_FACES.length);
  cube.clearGroups();
  dieKit = { cube, faces: diePicture() };
  shared.add(cube).add(dieKit.faces);
  return dieKit;
}

/** A die (1 unit cube) with pip faces and an ink outline. */
export function makeDie(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'die';
  const { cube, faces } = die();
  const outline = new THREE.Mesh(cube, outlineMaterial);
  outline.scale.setScalar(1.08);
  g.add(outline, new THREE.Mesh(cube, faces));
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
