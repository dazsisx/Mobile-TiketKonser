/**
 * Crowd dekoratif untuk venue 3D.
 *
 * - Jumlah & posisi ditentukan HANYA oleh layout (bentuk/ukuran/jenis zona) dan seed dari
 *   layout.signature. Tidak ada hubungan dengan tiket terjual / dipesan / transaksi.
 * - Rendering: InstancedMesh per (pose, gaya rambut, LOD). Warna baju/celana/kulit/rambut per
 *   instance lewat atribut instance + patch shader ringan, jadi satu material untuk semua.
 * - File ini dipakai identik di website dan mobile (WebView).
 */
import * as THREE from "three";
import { arcPoint, arcRowHeight, type ArcPart, type GenLayout, type Ring } from "../venueGenerator";

/* ------------------------------------------------------------------ */
/* Util                                                                */
/* ------------------------------------------------------------------ */

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s: string) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0;
  return h >>> 0;
}

/** Jumlah kursi sepanjang busur potongan tribun. Dipakai bersama oleh tekstur kursi & crowd. */
export function seatCount(ring: Ring, p: ArcPart) {
  const sm = (p.s0 + p.s1) / 2;
  let len = 0;
  let [px, pz] = arcPoint(ring, p.t0, sm);
  for (let k = 1; k <= 24; k++) {
    const [qx, qz] = arcPoint(ring, p.t0 + ((p.t1 - p.t0) * k) / 24, sm);
    len += Math.hypot(qx - px, qz - pz);
    px = qx;
    pz = qz;
  }
  return Math.max(1, Math.round(len / 0.58));
}

/* ------------------------------------------------------------------ */
/* Rencana penonton (deterministik)                                    */
/* ------------------------------------------------------------------ */

export const POSE = { relaxed: 0, oneUp: 1, twoUp: 2, clap: 3, phone: 4, sitRelaxed: 5, sitClap: 6, sitUp: 7 } as const;
const HAIR_COUNT = 3;

export type Person = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  sx: number;
  sy: number;
  sz: number;
  pose: number;
  hair: number;
  seated: boolean;
  zone: number;
  /** 0 diam, 1 goyang, 2 naik-turun (tangan di atas), 3 tepuk. */
  anim: number;
  ph: number;
  shirt: [number, number, number];
  pants: [number, number, number];
  skin: [number, number, number];
  hairC: [number, number, number];
  longSleeve: number;
  shorts: number;
};

const SHIRTS = ["#151515", "#e8e8e8", "#8a8f98", "#b3342f", "#23395b", "#5b6b3a", "#d7a52b", "#2a7f7f", "#c46a8f", "#e07a2f", "#3b2f5c", "#f0e6d2", "#1f4d3a", "#7a2f3f"];
const PANTS = ["#2f4a73", "#1b1f26", "#3a4a63", "#8a7a5c", "#4a4f57", "#6b5a46", "#202d45", "#14181d"];
const SKINS = ["#f1c9a5", "#e0ac86", "#c68642", "#a56b3f", "#7a4a2a", "#5b3a22"];
const HAIRS = ["#0f0d0c", "#241a14", "#3a2a1d", "#6b4a2b", "#b58a45", "#8c3b22", "#777777"];
const lin = (hex: string) => new THREE.Color(hex).toArray().slice(0, 3) as [number, number, number];
const SHIRT_L = SHIRTS.map(lin);
const PANTS_L = PANTS.map(lin);
const SKIN_L = SKINS.map(lin);
const HAIR_L = HAIRS.map(lin);

type Cand = { x: number; y: number; z: number; kind: "festival" | "vip" | "seat" };
export type Rect2 = { x: number; z: number; hw: number; hd: number };

const VIP_RE = /vip|vvip|diamond|platinum|golden|front/i;

function pickPose(kind: Cand["kind"], r: number): number {
  if (kind === "seat") return r < 0.66 ? POSE.sitRelaxed : r < 0.82 ? POSE.sitClap : POSE.sitUp;
  if (kind === "vip") return r < 0.42 ? POSE.relaxed : r < 0.54 ? POSE.oneUp : r < 0.58 ? POSE.twoUp : r < 0.76 ? POSE.clap : POSE.phone;
  return r < 0.3 ? POSE.relaxed : r < 0.5 ? POSE.oneUp : r < 0.62 ? POSE.twoUp : r < 0.76 ? POSE.clap : POSE.phone;
}

/**
 * Susun penonton dari layout saja. `budget` = batas total instance (kualitas perangkat).
 * Setiap zona minimal punya beberapa penonton.
 */
export function planCrowd(layout: GenLayout, budget: number, foh: Rect2): Person[] {
  const seedBase = hashStr(layout.signature || "venue");
  const st = layout.stage;
  const lists: Cand[][] = [];

  layout.zones.forEach((zone, zi) => {
    const rnd = rng(seedBase + zi * 7919 + 17);
    const cands: Cand[] = [];
    const vip = zone.kind === "floor" && VIP_RE.test(zone.label);
    for (const p of zone.parts) {
      if (p.type === "rect") {
        const m = 0.8;
        const x0 = p.x0 + m;
        const x1 = p.x1 - m;
        const z0 = p.z0 + m;
        const z1 = p.z1 - m;
        if (x1 <= x0 || z1 <= z0) continue;
        const d = vip ? 0.95 : 0.74;
        const target = Math.floor((x1 - x0) * (z1 - z0) * (vip ? 0.4 : 0.5));
        const cell = d;
        const grid = new Map<string, [number, number][]>();
        let got = 0;
        for (let a = 0; a < target * 14 && got < target; a++) {
          const x = x0 + rnd() * (x1 - x0);
          const z = z0 + rnd() * (z1 - z0);
          if (Math.abs(x - foh.x) < foh.hw + 0.3 && Math.abs(z - foh.z) < foh.hd + 0.3) continue;
          if (Math.abs(x) < 3.5 && z > st.z1 - 0.2 && z < st.z1 + 8.9) continue; // runway
          const cx = Math.floor(x / cell);
          const cz = Math.floor(z / cell);
          let ok = true;
          for (let i = -1; i <= 1 && ok; i++)
            for (let j = -1; j <= 1 && ok; j++) {
              const q = grid.get(`${cx + i},${cz + j}`);
              if (q) for (const [qx, qz] of q) if (Math.hypot(qx - x, qz - z) < d) ok = false;
            }
          if (!ok) continue;
          const key = `${cx},${cz}`;
          const arr = grid.get(key);
          if (arr) arr.push([x, z]);
          else grid.set(key, [[x, z]]);
          cands.push({ x, y: p.y, z, kind: vip ? "vip" : "festival" });
          got++;
        }
      } else {
        const seats = seatCount(layout.ring, p);
        for (let r = 0; r < p.rows; r++) {
          const sa = p.s0 + ((p.s1 - p.s0) * r) / p.rows;
          const sb = p.s0 + ((p.s1 - p.s0) * (r + 1)) / p.rows;
          const sRow = sa + (sb - sa) * 0.62;
          const h = arcRowHeight(p, r);
          for (let i = 0; i < seats; i++) {
            if (i % 18 === 17) continue; // lorong
            if (rnd() > 0.5) continue; // kursi kosong
            const t = p.t0 + ((p.t1 - p.t0) * (i + 0.5)) / seats;
            const [x, z] = arcPoint(layout.ring, t, sRow);
            cands.push({ x, y: h, z, kind: "seat" });
          }
        }
      }
    }
    // acak deterministik supaya pemotongan budget tidak menghapus satu sisi saja
    for (let i = cands.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [cands[i], cands[j]] = [cands[j], cands[i]];
    }
    lists.push(cands);
  });

  const total = lists.reduce((a, l) => a + l.length, 0);
  const k = total > budget ? budget / total : 1;
  const out: Person[] = [];
  lists.forEach((cands, zi) => {
    const keep = Math.min(cands.length, Math.max(10, Math.round(cands.length * k)));
    const rnd = rng(seedBase + zi * 104729 + 5);
    for (let i = 0; i < keep; i++) {
      const c = cands[i];
      const seated = c.kind === "seat";
      const pose = pickPose(c.kind, rnd());
      const hr = rnd();
      const hair = hr < 0.5 ? 0 : hr < 0.8 ? 1 : 2;
      const yaw = Math.atan2(layout.look.x - c.x, layout.look.z - c.z) + (rnd() - 0.5) * (seated ? 0.3 : 0.55);
      const active = rnd() < 0.55;
      let anim = 0;
      if (active) anim = pose === POSE.relaxed ? 1 : pose === POSE.oneUp || pose === POSE.twoUp || pose === POSE.sitUp ? 2 : pose === POSE.clap || pose === POSE.sitClap ? 3 : 0;
      out.push({
        x: c.x,
        y: c.y,
        z: c.z,
        yaw,
        sy: 0.93 + rnd() * 0.14,
        sx: 0.9 + rnd() * 0.2,
        sz: 0.92 + rnd() * 0.16,
        pose,
        hair,
        seated,
        zone: zi,
        anim,
        ph: rnd() * 6.28,
        shirt: SHIRT_L[Math.floor(rnd() * SHIRT_L.length)],
        pants: PANTS_L[Math.floor(rnd() * PANTS_L.length)],
        skin: SKIN_L[Math.floor(rnd() * SKIN_L.length)],
        hairC: HAIR_L[Math.floor(rnd() * HAIR_L.length)],
        longSleeve: rnd() < 0.3 ? 1 : 0,
        shorts: rnd() < 0.22 ? 1 : 0,
      });
    }
  });
  return out;
}

/* ------------------------------------------------------------------ */
/* Model manusia prosedural                                            */
/* ------------------------------------------------------------------ */

type P3 = [number, number, number];
// part: 0 baju, 1 celana, 2 kulit, 3 rambut, 4 perlengkapan gelap (sepatu, kursi, ponsel), 5 lengan bawah, 6 betis
class Builder {
  pos: number[] = [];
  nor: number[] = [];
  part: number[] = [];
  private v = new THREE.Vector3();
  add(g: THREE.BufferGeometry, m: THREE.Matrix4, part: number) {
    const ng = g.index ? g.toNonIndexed() : g;
    const pa = ng.attributes.position;
    const na = ng.attributes.normal;
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < pa.count; i++) {
      this.v.fromBufferAttribute(pa, i).applyMatrix4(m);
      this.pos.push(this.v.x, this.v.y, this.v.z);
      this.v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize();
      this.nor.push(this.v.x, this.v.y, this.v.z);
      this.part.push(part);
    }
    if (ng !== g) ng.dispose();
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("aPart", new THREE.Float32BufferAttribute(this.part, 1));
    g.computeBoundingSphere();
    return g;
  }
}

const UP = new THREE.Vector3(0, 1, 0);

type Detail = { radial: number; sw: number; sh: number; fine: boolean };
const NEAR: Detail = { radial: 8, sw: 10, sh: 8, fine: true };
const FAR: Detail = { radial: 5, sw: 6, sh: 4, fine: false };

function buildHuman(pose: number, hair: number, d: Detail): THREE.BufferGeometry {
  const b = new Builder();
  const tmpDispose: THREE.BufferGeometry[] = [];
  const seg = (a: P3, c: P3, ra: number, rc: number, part: number, sx = 1, sz = 1) => {
    const dir = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const len = dir.length();
    if (len < 1e-5) return;
    const g = new THREE.CylinderGeometry(rc, ra, 1, d.radial, 1, false);
    const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
    const m = new THREE.Matrix4().compose(new THREE.Vector3((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2), q, new THREE.Vector3(sx, len, sz));
    b.add(g, m, part);
    tmpDispose.push(g);
  };
  const ball = (c: P3, rx: number, ry: number, rz: number, part: number) => {
    const g = new THREE.SphereGeometry(1, d.sw, d.sh);
    b.add(g, new THREE.Matrix4().compose(new THREE.Vector3(...c), new THREE.Quaternion(), new THREE.Vector3(rx, ry, rz)), part);
    tmpDispose.push(g);
  };
  const box = (c: P3, w: number, h: number, dd: number, part: number) => {
    const g = new THREE.BoxGeometry(1, 1, 1);
    b.add(g, new THREE.Matrix4().compose(new THREE.Vector3(...c), new THREE.Quaternion(), new THREE.Vector3(w, h, dd)), part);
    tmpDispose.push(g);
  };

  const seated = pose >= POSE.sitRelaxed;
  const hipY = seated ? 0.3 : 0.92;
  const shY = seated ? 0.86 : 1.45;
  const hw = 0.09;
  const sw = 0.2;

  // kaki
  for (const s of [-1, 1]) {
    if (seated) {
      seg([s * hw, hipY, 0], [s * 0.1, 0.33, 0.4], 0.078, 0.064, 1);
      seg([s * 0.1, 0.33, 0.4], [s * 0.1, 0.03, 0.44], 0.062, 0.045, 6);
      if (d.fine) box([s * 0.1, 0.03, 0.5], 0.1, 0.07, 0.22, 4);
    } else {
      seg([s * hw, hipY, 0], [s * 0.1, 0.5, 0.01], 0.08, 0.065, 1);
      seg([s * 0.1, 0.5, 0.01], [s * 0.1, 0.07, 0], 0.062, 0.045, 6);
      if (d.fine) box([s * 0.1, 0.04, 0.05], 0.1, 0.08, 0.25, 4);
    }
  }
  ball([0, hipY + 0.02, 0], 0.17, 0.1, 0.12, 1);
  // badan
  seg([0, hipY + 0.02, 0], [0, shY - 0.04, 0], 0.145, 0.185, 0, 1, 0.62);
  if (d.fine) seg([-sw, shY - 0.04, 0], [sw, shY - 0.04, 0], 0.055, 0.055, 0);
  // leher & kepala
  seg([0, shY - 0.02, 0], [0, shY + 0.1, 0], 0.045, 0.04, 2);
  const hy = shY + 0.2;
  ball([0, hy, 0.012], 0.093, 0.115, 0.1, 2);
  // rambut: topi bola yang sedikit lebih besar & mundur, wajah tetap terlihat
  ball([0, hy + 0.022, -0.014], 0.1, 0.108, 0.108, 3);
  if (d.fine && hair === 1) box([0, hy - 0.14, -0.085], 0.19, 0.3, 0.05, 3);
  if (d.fine && hair === 2) ball([0, hy + 0.12, -0.07], 0.05, 0.05, 0.05, 3);

  // lengan: [siku, tangan]
  type Arm = [P3, P3];
  const dy = seated ? shY - 1.45 : 0;
  const A = (e: P3, h: P3): Arm => [e, [h[0], h[1], h[2]]];
  const y = (v: number) => v + dy;
  let L: Arm;
  let R: Arm;
  let phone = false;
  const downL: Arm = seated ? A([-0.23, 0.6, 0.05], [-0.15, 0.5, 0.3]) : A([-0.24, 1.15, 0.02], [-0.22, 0.9, 0.06]);
  const downR: Arm = seated ? A([0.23, 0.6, 0.05], [0.15, 0.5, 0.3]) : A([0.24, 1.15, 0.02], [0.22, 0.9, 0.06]);
  switch (pose) {
    case POSE.oneUp:
      L = downL;
      R = A([0.34, y(1.68), 0.04], [0.36, y(1.95), 0.08]);
      break;
    case POSE.twoUp:
      L = A([-0.33, y(1.66), 0.04], [-0.38, y(1.94), 0.1]);
      R = A([0.33, y(1.66), 0.04], [0.38, y(1.94), 0.1]);
      break;
    case POSE.clap:
      L = A([-0.22, y(1.22), 0.14], [-0.03, y(1.35), 0.3]);
      R = A([0.22, y(1.22), 0.14], [0.03, y(1.35), 0.3]);
      break;
    case POSE.phone:
      L = downL;
      R = A([0.26, y(1.27), 0.16], [0.09, y(1.55), 0.34]);
      phone = true;
      break;
    case POSE.sitClap:
      L = A([-0.2, 0.66, 0.15], [-0.03, 0.78, 0.32]);
      R = A([0.2, 0.66, 0.15], [0.03, 0.78, 0.32]);
      break;
    case POSE.sitUp:
      L = downL;
      R = A([0.34, 1.1, 0.04], [0.36, 1.37, 0.08]);
      break;
    default:
      L = downL;
      R = downR;
  }
  for (const [s, arm] of [
    [-1, L],
    [1, R],
  ] as [number, Arm][]) {
    const sh: P3 = [s * sw, shY - 0.04, 0];
    seg(sh, arm[0], 0.05, 0.042, 0);
    seg(arm[0], arm[1], 0.04, 0.032, 5);
    if (d.fine) {
      ball(sh, 0.058, 0.058, 0.058, 0);
      ball(arm[1], 0.038, 0.038, 0.038, 2);
    }
  }
  if (phone && d.fine) box([R[1][0], R[1][1] + 0.06, R[1][2] + 0.03], 0.07, 0.13, 0.015, 4);

  // kursi untuk yang duduk (hanya bagi yang menempati)
  if (seated) {
    box([0, 0.13, -0.02], 0.34, 0.26, 0.34, 4);
    box([0, 0.46, -0.2], 0.4, 0.4, 0.04, 4);
  }

  const g = b.geometry();
  tmpDispose.forEach((x) => x.dispose());
  return g;
}

/* ------------------------------------------------------------------ */
/* Instanced crowd                                                     */
/* ------------------------------------------------------------------ */

export type CrowdView = {
  /** Posisi mata first-person, atau null untuk overview. */
  eye: { x: number; z: number } | null;
  /** Penonton lebih dekat dari ini disembunyikan (tidak menutup pandangan). */
  hideR: number;
  /** 1 = skala overview (sedikit diperbesar agar terlihat sebagai manusia), 0 = skala nyata. */
  ov: number;
};

export type CrowdHandle = {
  group: THREE.Group;
  count: number;
  setView: (v: Partial<CrowdView>) => void;
  animate: (t: number) => void;
  dispose: () => void;
};

function crowdMaterial() {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.02 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aPart;\nattribute vec3 iShirt;\nattribute vec3 iPants;\nattribute vec3 iSkin;\nattribute vec3 iHair;\nattribute vec2 iFlag;\nvarying vec3 vAlb;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec3 alb = iHair;
        if (aPart < 0.5) alb = iShirt;
        else if (aPart < 1.5) alb = iPants;
        else if (aPart < 2.5) alb = iSkin;
        else if (aPart < 3.5) alb = iHair;
        else if (aPart < 4.5) alb = vec3(0.02, 0.022, 0.028);
        else if (aPart < 5.5) alb = iFlag.x > 0.5 ? iShirt : iSkin;
        else alb = iFlag.y > 0.5 ? iSkin : iPants;
        vAlb = alb;`,
      );
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vAlb;").replace("vec4 diffuseColor = vec4( diffuse, opacity );", "vec4 diffuseColor = vec4( vAlb, opacity );");
  };
  mat.customProgramCacheKey = () => "veneu-crowd-v1";
  return mat;
}

type Slot = { mesh: THREE.InstancedMesh; idx: number };

export function createCrowd(people: Person[], opts: { low: boolean; receiveShadow: boolean }): CrowdHandle {
  const group = new THREE.Group();
  const mat = crowdMaterial();
  const geoms: THREE.BufferGeometry[] = [];
  const meshes: THREE.InstancedMesh[] = [];
  const nearOn = !opts.low;
  const nearR = 26;

  const baseCache = new Map<string, THREE.BufferGeometry>();
  const getBase = (pose: number, hair: number, d: Detail, tag: string) => {
    const k = `${tag}${pose}.${hair}`;
    let g = baseCache.get(k);
    if (!g) {
      g = buildHuman(pose, hair, d);
      baseCache.set(k, g);
    }
    return g;
  };

  // kelompokkan
  const nearGroups = new Map<number, number[]>();
  const farGroups = new Map<number, number[]>();
  people.forEach((p, i) => {
    const kf = p.pose;
    (farGroups.get(kf) ?? farGroups.set(kf, []).get(kf)!).push(i);
    if (nearOn) {
      const kn = p.pose * HAIR_COUNT + p.hair;
      (nearGroups.get(kn) ?? nearGroups.set(kn, []).get(kn)!).push(i);
    }
  });

  const nearSlot: (Slot | null)[] = people.map(() => null);
  const farSlot: Slot[] = [];
  const make = (ids: number[], base: THREE.BufferGeometry, setSlot: (pi: number, s: Slot) => void) => {
    const geo = base.clone();
    const n = ids.length;
    const aS = new Float32Array(n * 3);
    const aP = new Float32Array(n * 3);
    const aK = new Float32Array(n * 3);
    const aH = new Float32Array(n * 3);
    const aF = new Float32Array(n * 2);
    ids.forEach((pi, j) => {
      const p = people[pi];
      aS.set(p.shirt, j * 3);
      aP.set(p.pants, j * 3);
      aK.set(p.skin, j * 3);
      aH.set(p.hairC, j * 3);
      aF[j * 2] = p.longSleeve;
      aF[j * 2 + 1] = p.shorts;
    });
    geo.setAttribute("iShirt", new THREE.InstancedBufferAttribute(aS, 3));
    geo.setAttribute("iPants", new THREE.InstancedBufferAttribute(aP, 3));
    geo.setAttribute("iSkin", new THREE.InstancedBufferAttribute(aK, 3));
    geo.setAttribute("iHair", new THREE.InstancedBufferAttribute(aH, 3));
    geo.setAttribute("iFlag", new THREE.InstancedBufferAttribute(aF, 2));
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    mesh.frustumCulled = false;
    mesh.receiveShadow = opts.receiveShadow;
    mesh.layers.set(1); // lapisan 1: tidak ikut raycast pemilihan / cek halangan
    group.add(mesh);
    meshes.push(mesh);
    geoms.push(geo);
    ids.forEach((pi, j) => setSlot(pi, { mesh, idx: j }));
  };
  farGroups.forEach((ids, pose) => make(ids, getBase(pose, 0, FAR, "f"), (pi, s) => (farSlot[pi] = s)));
  nearGroups.forEach((ids, k) => {
    const pose = Math.floor(k / HAIR_COUNT);
    const hair = k % HAIR_COUNT;
    make(ids, getBase(pose, hair, NEAR, "n"), (pi, s) => (nearSlot[pi] = s));
  });

  const view: CrowdView = { eye: null, hideR: 0, ov: 1 };
  const lod = new Uint8Array(people.length).fill(2); // 0 sembunyi, 1 dekat, 2 jauh
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const qt = new THREE.Quaternion();
  const pv = new THREE.Vector3();
  const sv = new THREE.Vector3();
  const AX_Y = new THREE.Vector3(0, 1, 0);
  const AX_Z = new THREE.Vector3(0, 0, 1);
  const AX_X = new THREE.Vector3(1, 0, 0);
  let anim: number[] = [];

  const ovScale = (p: Person) => 1 + ((p.seated ? 0.22 : 0.4) * view.ov);

  const writePerson = (i: number, t?: number) => {
    const p = people[i];
    const k = ovScale(p);
    q.setFromAxisAngle(AX_Y, p.yaw);
    let yOff = 0;
    if (t !== undefined && p.anim) {
      const w = p.anim === 1 ? 1.5 : p.anim === 2 ? 3.2 : 4.4;
      const s = Math.sin(t * w + p.ph);
      if (p.anim === 1) qt.setFromAxisAngle(AX_Z, s * 0.06);
      else qt.setFromAxisAngle(AX_X, Math.abs(s) * -0.035);
      q.multiply(qt);
      yOff = p.anim === 1 ? 0 : Math.abs(s) * 0.03;
    }
    pv.set(p.x, p.y + yOff, p.z);
    sv.set(p.sx * k, p.sy * k, p.sz * k);
    m4.compose(pv, q, sv);
    return m4;
  };

  const refresh = () => {
    const e = view.eye;
    anim = [];
    for (let i = 0; i < people.length; i++) {
      const p = people[i];
      let l = 2;
      if (e) {
        const d = Math.hypot(p.x - e.x, p.z - e.z);
        if (d < view.hideR) l = 0;
        else if (nearOn && d < nearR) l = 1;
        if (l === 1 && p.anim && d < 18) anim.push(i);
      }
      lod[i] = l;
      const near = nearSlot[i];
      const far = farSlot[i];
      if (l === 0) {
        near?.mesh.setMatrixAt(near.idx, ZERO);
        far.mesh.setMatrixAt(far.idx, ZERO);
      } else {
        const m = writePerson(i);
        if (l === 1 && near) {
          near.mesh.setMatrixAt(near.idx, m);
          far.mesh.setMatrixAt(far.idx, ZERO);
        } else {
          near?.mesh.setMatrixAt(near.idx, ZERO);
          far.mesh.setMatrixAt(far.idx, m);
        }
      }
    }
    for (const m of meshes) m.instanceMatrix.needsUpdate = true;
  };
  refresh();

  let lastAnim = 0;
  return {
    group,
    count: people.length,
    setView(v) {
      Object.assign(view, v);
      refresh();
    },
    animate(t) {
      if (opts.low || !anim.length || t - lastAnim < 0.033) return;
      lastAnim = t;
      const dirty = new Set<THREE.InstancedMesh>();
      for (const i of anim) {
        const near = nearSlot[i];
        if (!near || lod[i] !== 1) continue;
        near.mesh.setMatrixAt(near.idx, writePerson(i, t));
        dirty.add(near.mesh);
      }
      dirty.forEach((m) => (m.instanceMatrix.needsUpdate = true));
    },
    dispose() {
      for (const m of meshes) m.dispose();
      geoms.forEach((g) => g.dispose());
      baseCache.forEach((g) => g.dispose());
      mat.dispose();
      group.clear();
    },
  };
}
