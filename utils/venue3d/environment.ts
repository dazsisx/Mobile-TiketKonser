/**
 * Lingkungan arena indoor: lantai beton, dinding mengikuti bentuk venue, atap + rangka baja,
 * kolom penopang dan pencahayaan arsitektural. Dipakai identik di website dan mobile.
 *
 * Dinding & atap sengaja single-sided menghadap ke dalam (cutaway): dari luar/atas (kamera overview)
 * sisi dekat tidak terlihat dan tidak menutupi venue, sementara sisi jauh tetap terlihat sebagai
 * konteks bangunan. Dari dalam (first-person) semuanya terlihat utuh.
 */
import * as THREE from "three";
import { arcPoint, type GenLayout, type Ring } from "../venueGenerator";

export type EnvHandle = {
  group: THREE.Group;
  /** Kubah langit gradasi; ikuti posisi kamera. */
  sky: THREE.Object3D;
  /** true = kamera di dalam arena (atap, rangka baja, kolom sisi dekat ditampilkan). false = overview dari luar. */
  setInside: (inside: boolean) => void;
  dispose: () => void;
};

const WALL_S = 2.3; // skala radius dinding terhadap cincin tribun
const WALL_H = 34;
const ROOF_RISE = 13;

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const ringR = (r: Ring, x: number, z: number) => {
  const nx = Math.abs((x - r.cx) / r.a);
  const nz = Math.abs((z - r.cz) / r.b);
  return Math.pow(Math.pow(nx, r.n) + Math.pow(nz, r.n), 1 / r.n);
};

/** Pastikan normal segitiga pertama searah `want`; kalau tidak, balik semua winding. */
function orient(pos: number[], want: THREE.Vector3) {
  const a = new THREE.Vector3(pos[0], pos[1], pos[2]);
  const b = new THREE.Vector3(pos[3], pos[4], pos[5]);
  const c = new THREE.Vector3(pos[6], pos[7], pos[8]);
  const n = b.sub(a).cross(c.sub(a));
  if (n.dot(want) >= 0) return;
  for (let i = 0; i < pos.length; i += 9) {
    for (let k = 0; k < 3; k++) {
      const t = pos[i + 3 + k];
      pos[i + 3 + k] = pos[i + 6 + k];
      pos[i + 6 + k] = t;
    }
  }
}

export function buildEnvironment(layout: GenLayout, opts: { low: boolean }): EnvHandle {
  const group = new THREE.Group();
  const inner = new THREE.Group(); // hanya terlihat dari dalam (tidak menutupi overview)
  group.add(inner);
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(o: T) => {
    disposables.push(o);
    return o;
  };
  const ring = layout.ring;
  const N = opts.low ? 56 : 96;
  const circ = (() => {
    let l = 0;
    let [px, pz] = arcPoint(ring, 0, WALL_S);
    for (let i = 1; i <= 64; i++) {
      const [qx, qz] = arcPoint(ring, (i / 64) * Math.PI * 2, WALL_S);
      l += Math.hypot(qx - px, qz - pz);
      px = qx;
      pz = qz;
    }
    return l;
  })();
  const centre = new THREE.Vector3(ring.cx, WALL_H / 2, ring.cz);

  /* ----- lantai beton arena ----- */
  const floorTex = track(
    canvasTex(256, 256, (g) => {
      g.fillStyle = "#4a5259";
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 900; i++) {
        const v = 66 + ((i * 53) % 22);
        g.fillStyle = `rgb(${v},${v + 3},${v + 6})`;
        g.fillRect((i * 97) % 256, (i * 61) % 256, 2, 2);
      }
      g.strokeStyle = "rgba(0,0,0,.1)";
      g.lineWidth = 1;
      g.strokeRect(0, 0, 256, 256);
    }),
  );
  floorTex.repeat.set(110, 110);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), track(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.92, metalness: 0.05 })));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(ring.cx, -0.02, ring.cz);
  ground.receiveShadow = !opts.low;
  group.add(ground);

  /* ----- dinding keliling (menghadap ke dalam) ----- */
  const wallTex = track(
    canvasTex(256, 256, (g) => {
      g.fillStyle = "#3b434a";
      g.fillRect(0, 0, 256, 256);
      // panel vertikal
      for (let x = 0; x < 256; x += 32) {
        g.fillStyle = x % 64 === 0 ? "#434b53" : "#394148";
        g.fillRect(x, 0, 30, 256);
        g.fillStyle = "rgba(0,0,0,.35)";
        g.fillRect(x + 30, 0, 2, 256);
      }
      // balok horizontal
      g.fillStyle = "rgba(0,0,0,.4)";
      g.fillRect(0, 0, 256, 3);
      g.fillRect(0, 126, 256, 3);
      g.fillStyle = "rgba(255,255,255,.05)";
      g.fillRect(0, 3, 256, 2);
    }),
  );
  wallTex.repeat.set(circ / 16, WALL_H / 16);
  const wp: number[] = [];
  const wuv: number[] = [];
  for (let i = 0; i < N; i++) {
    const [ax, az] = arcPoint(ring, (i / N) * Math.PI * 2, WALL_S);
    const [bx, bz] = arcPoint(ring, ((i + 1) / N) * Math.PI * 2, WALL_S);
    wp.push(ax, 0, az, bx, 0, bz, bx, WALL_H, bz, ax, 0, az, bx, WALL_H, bz, ax, WALL_H, az);
    const u0 = i / N;
    const u1 = (i + 1) / N;
    wuv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1);
  }
  // normal harus menghadap ke pusat
  orient(wp, new THREE.Vector3(ring.cx - wp[0], 0, ring.cz - wp[2]));
  const wallG = track(new THREE.BufferGeometry());
  wallG.setAttribute("position", new THREE.Float32BufferAttribute(wp, 3));
  wallG.setAttribute("uv", new THREE.Float32BufferAttribute(wuv, 2));
  wallG.computeVertexNormals();
  const wallMat = track(new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.85, metalness: 0.1, emissive: "#161b20", emissiveIntensity: 1, side: THREE.FrontSide }));
  group.add(new THREE.Mesh(wallG, wallMat));

  /* ----- pita cahaya arsitektural (bawah & atas dinding) ----- */
  const strip = (y: number, h: number, color: number) => {
    const p: number[] = [];
    const s = WALL_S - 0.012;
    for (let i = 0; i < N; i++) {
      const [ax, az] = arcPoint(ring, (i / N) * Math.PI * 2, s);
      const [bx, bz] = arcPoint(ring, ((i + 1) / N) * Math.PI * 2, s);
      p.push(ax, y, az, bx, y, bz, bx, y + h, bz, ax, y, az, bx, y + h, bz, ax, y + h, az);
    }
    orient(p, new THREE.Vector3(ring.cx - p[0], 0, ring.cz - p[2]));
    const g = track(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    return new THREE.Mesh(g, track(new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false })));
  };
  group.add(strip(0.5, 0.5, 0xffb766), strip(WALL_H - 5, 0.45, 0x9fc5ff), strip(WALL_H * 0.5, 0.3, 0xffb766));

  /* ----- kolom penopang ----- */
  const colCount = opts.low ? 18 : 28;
  const colGeo = track(new THREE.BoxGeometry(1.8, WALL_H, 1.4));
  const colMat = track(new THREE.MeshStandardMaterial({ color: "#2c3339", roughness: 0.7, metalness: 0.25, emissive: "#0f1316" }));
  const lampGeo = track(new THREE.BoxGeometry(0.5, 1.4, 0.3));
  const lampMat = track(new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false, fog: false }));
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  type ColPos = { x: number; z: number; dx: number; dz: number };
  const farCols: ColPos[] = [];
  const nearCols: ColPos[] = [];
  for (let i = 0; i < colCount; i++) {
    const t = ((i + 0.5) / colCount) * Math.PI * 2;
    const [x, z] = arcPoint(ring, t, WALL_S - 0.1);
    const dir = new THREE.Vector3(ring.cx - x, 0, ring.cz - z).normalize();
    // sisi yang membelakangi kamera overview selalu tampil; sisi dekat hanya saat di dalam arena
    (Math.cos(t - 0.55) < -0.15 ? farCols : nearCols).push({ x, z, dx: dir.x, dz: dir.z });
  }
  const colMeshes: THREE.InstancedMesh[] = [];
  const makeCols = (list: ColPos[], target: THREE.Object3D) => {
    if (!list.length) return;
    const c = new THREE.InstancedMesh(colGeo, colMat, list.length);
    const l = new THREE.InstancedMesh(lampGeo, lampMat, list.length);
    list.forEach((cp, i) => {
      q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(cp.dx, 0, cp.dz));
      m4.compose(new THREE.Vector3(cp.x + cp.dx * 0.6, WALL_H / 2, cp.z + cp.dz * 0.6), q, new THREE.Vector3(1, 1, 1));
      c.setMatrixAt(i, m4);
      m4.compose(new THREE.Vector3(cp.x + cp.dx * 1.45, 16, cp.z + cp.dz * 1.45), q, new THREE.Vector3(1, 1, 1));
      l.setMatrixAt(i, m4);
    });
    colMeshes.push(c, l);
    target.add(c, l);
  };
  makeCols(farCols, group);
  makeCols(nearCols, inner);

  /* ----- atap (menghadap ke bawah) + downlight ----- */
  const roofTex = track(
    canvasTex(128, 128, (g) => {
      g.fillStyle = "#30373d";
      g.fillRect(0, 0, 128, 128);
      g.strokeStyle = "rgba(0,0,0,.45)";
      g.lineWidth = 2;
      g.strokeRect(1, 1, 126, 126);
      g.fillStyle = "rgba(255,255,255,.04)";
      g.fillRect(2, 2, 124, 3);
    }),
  );
  const roofAt = (t: number, u: number): [number, number, number] => {
    const [x, z] = arcPoint(ring, t, WALL_S * u);
    return [x, WALL_H + ROOF_RISE * (1 - u * u), z];
  };
  const rp: number[] = [];
  const ruv: number[] = [];
  const M = 7;
  for (let i = 0; i < N; i++) {
    const ta = (i / N) * Math.PI * 2;
    const tb = ((i + 1) / N) * Math.PI * 2;
    for (let j = 0; j < M; j++) {
      const ua = (j + 0.0) / M;
      const ub = (j + 1) / M;
      const A = roofAt(ta, ua);
      const B = roofAt(tb, ua);
      const C = roofAt(tb, ub);
      const D = roofAt(ta, ub);
      rp.push(...A, ...B, ...C, ...A, ...C, ...D);
      const uv = (p: number[]) => ruv.push((p[0] - ring.cx) / 12, (p[2] - ring.cz) / 12);
      uv(A);
      uv(B);
      uv(C);
      uv(A);
      uv(C);
      uv(D);
    }
  }
  orient(rp, new THREE.Vector3(0, -1, 0));
  const roofG = track(new THREE.BufferGeometry());
  roofG.setAttribute("position", new THREE.Float32BufferAttribute(rp, 3));
  roofG.setAttribute("uv", new THREE.Float32BufferAttribute(ruv, 2));
  roofG.computeVertexNormals();
  roofTex.repeat.set(1, 1);
  const roofMat = track(new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.9, metalness: 0.1, emissive: "#1a2025", side: THREE.FrontSide }));
  inner.add(new THREE.Mesh(roofG, roofMat));

  // downlight
  const rings: [number, number][] = [
    [0.3, 10],
    [0.55, 18],
    [0.8, 26],
  ];
  const total = rings.reduce((a, r) => a + r[1], 0);
  const dl = new THREE.InstancedMesh(track(new THREE.CylinderGeometry(0.7, 0.7, 0.2, 8)), track(new THREE.MeshBasicMaterial({ color: 0xfff0d0, toneMapped: false, fog: false })), total);
  let di = 0;
  for (const [u, n] of rings) {
    for (let k = 0; k < n; k++) {
      const [x, y, z] = roofAt(((k + 0.5) / n) * Math.PI * 2, u);
      m4.compose(new THREE.Vector3(x, y - 0.4, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
      dl.setMatrixAt(di++, m4);
    }
  }
  inner.add(dl);

  /* ----- rangka baja: busur melintang (terlihat dari atas & dari bawah) ----- */
  const steel = track(new THREE.MeshStandardMaterial({ color: "#59626b", roughness: 0.45, metalness: 0.7, emissive: "#1a2025" }));
  const archZ = [-0.55, -0.18, 0.18, 0.55];
  for (const k of archZ) {
    const zz = ring.cz + k * ring.b * WALL_S;
    const pts: THREE.Vector3[] = [];
    const steps = 26;
    const half = ring.a * WALL_S * Math.pow(Math.max(0.001, 1 - Math.pow(Math.abs(k), ring.n)), 1 / ring.n);
    for (let i = 0; i <= steps; i++) {
      const x = ring.cx - half + (2 * half * i) / steps;
      const u = Math.min(1, ringR(ring, x, zz) / WALL_S);
      pts.push(new THREE.Vector3(x, WALL_H + ROOF_RISE * (1 - u * u) - 0.9, zz));
    }
    const tube = new THREE.Mesh(track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps * 2, 0.55, 5, false)), steel);
    inner.add(tube);
  }
  // gording penghubung antar busur
  for (const sx of [-0.45, 0, 0.45]) {
    const xx = ring.cx + sx * ring.a * WALL_S;
    const pts: THREE.Vector3[] = [];
    const steps = 20;
    const half = ring.b * WALL_S * Math.pow(Math.max(0.001, 1 - Math.pow(Math.abs(sx), ring.n)), 1 / ring.n);
    for (let i = 0; i <= steps; i++) {
      const z = ring.cz - half * 0.9 + (2 * half * 0.9 * i) / steps;
      const u = Math.min(1, ringR(ring, xx, z) / WALL_S);
      pts.push(new THREE.Vector3(xx, WALL_H + ROOF_RISE * (1 - u * u) - 1.0, z));
    }
    inner.add(new THREE.Mesh(track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps * 2, 0.32, 5, false)), steel));
  }

  /* ----- kubah langit gradasi (di luar bangunan, mengikuti kamera) ----- */
  const skyG = track(new THREE.SphereGeometry(650, 20, 12));
  const col = new THREE.Color();
  const cols3: number[] = [];
  const pa = skyG.attributes.position;
  for (let i = 0; i < pa.count; i++) {
    const t = (pa.getY(i) / 650 + 1) / 2; // 0 bawah .. 1 atas
    col.set(t > 0.5 ? "#2a3239" : "#1c2227").lerp(new THREE.Color("#3a444c"), Math.max(0, 1 - Math.abs(t - 0.5) * 5));
    cols3.push(col.r, col.g, col.b);
  }
  skyG.setAttribute("color", new THREE.Float32BufferAttribute(cols3, 3));
  const sky = new THREE.Mesh(skyG, track(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  group.add(sky);
  void centre;
  inner.visible = false;

  return {
    group,
    sky,
    setInside(inside) {
      inner.visible = inside;
    },
    dispose() {
      for (const d of disposables) d.dispose();
      colMeshes.forEach((m) => m.dispose());
      dl.dispose();
    },
  };
}
