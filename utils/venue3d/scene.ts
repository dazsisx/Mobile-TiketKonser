/**
 * Venue 3D otomatis (three.js): tampilan isometrik arsitektural + first-person view.
 *
 * Satu file ini dipakai website (di-import langsung) dan mobile (dibundel jadi HTML
 * untuk WebView, lihat scripts/venue3d). Tidak bergantung pada React / React Native.
 * Input JSON dari utils/venueGenerator (Scene3DInput); output berupa callback.
 *
 * Mode:
 *  - overview: kamera isometrik, bisa diputar terbatas dan di-zoom. Ketuk zona -> first-person.
 *  - fpv: kamera di posisi pengunjung (titik yang diketuk), menghadap panggung. Geser untuk
 *    menoleh, cubit / gulir untuk zoom. Tombol "Denah" kembali ke overview.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { buildEnvironment, type EnvHandle } from "./environment";
import { createCrowd, planCrowd, seatCount, type CrowdHandle } from "./crowd";
import { arcPoint, arcRowAt, arcRowHeight, seatPoint, type GenLayout, type GenZone, type Scene3DInput, type ZoneState } from "../venueGenerator";

export type SceneHandlers = {
  /** Kamera mulai menuju first-person di zona ini. */
  onEnterZone?: (zoneId: string) => void;
  /** Zona diketuk di overview (id) atau ketukan di luar zona (null). Belum masuk first-person. */
  onPickZone?: (zoneId: string | null) => void;
  /** Kamera mulai kembali ke overview. */
  onOverview?: () => void;
  onReady?: () => void;
  onError?: (message: string) => void;
};
export type VenueSceneApi = {
  update: (input: Scene3DInput) => void;
  enterZone: (zoneId: string) => void;
  /** Sorot zona di overview tanpa masuk first-person (null = batal). */
  focusZone: (zoneId: string | null) => void;
  exit: () => void;
  dispose: () => void;
};
export type SceneOptions = { quality?: "auto" | "high" | "low" };

type V3 = [number, number, number];

export function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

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

function el(tag: string, css: string, text?: string): HTMLDivElement {
  const e = document.createElement(tag) as HTMLDivElement;
  e.style.cssText = css;
  if (text !== undefined) e.textContent = text;
  return e;
}

const rp = (n: number) => {
  if (n >= 1_000_000) {
    const v = n / 1_000_000;
    return `Rp${(Number.isInteger(v) ? v : Math.round(v * 10) / 10).toString().replace(".", ",")}jt`;
  }
  return `Rp${Math.round(n / 1000)}rb`;
};

const FONT = "system-ui,-apple-system,'Segoe UI',Arial,sans-serif";

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function ledTexture(title: string) {
  return canvasTex(1024, 448, (g) => {
    const gr = g.createLinearGradient(0, 0, 1024, 448);
    gr.addColorStop(0, "#0f3d38");
    gr.addColorStop(0.55, "#1b6b60");
    gr.addColorStop(1, "#f59e0b");
    g.fillStyle = gr;
    g.fillRect(0, 0, 1024, 448);
    g.globalAlpha = 0.15;
    g.fillStyle = "#fff";
    for (let i = 0; i < 12; i++) g.fillRect(i * 96 + 20, 0, 34, 448);
    g.globalAlpha = 1;
    for (let y = 0; y < 448; y += 6) {
      g.fillStyle = "rgba(0,0,0,0.16)";
      g.fillRect(0, y, 1024, 2);
    }
    const raw = (title || "LIVE IN CONCERT").toUpperCase();
    const text = raw.length > 26 ? `${raw.slice(0, 25).trimEnd()}…` : raw;
    let size = 120;
    g.font = `800 ${size}px ${FONT}`;
    while (g.measureText(text).width > 900 && size > 40) {
      size -= 6;
      g.font = `800 ${size}px ${FONT}`;
    }
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = "rgba(0,0,0,0.45)";
    g.shadowBlur = 18;
    g.fillStyle = "#fff8ea";
    g.fillText(text, 512, 200);
    g.shadowBlur = 0;
    g.font = `700 32px ${FONT}`;
    g.fillStyle = "rgba(255,248,234,0.8)";
    g.fillText("L I V E   I N   C O N C E R T", 512, 330);
  });
}

/** Pola kursi tribun (abu-abu terang; warna zona didapat dari tint material). u = per kursi, v = per baris. */
function seatTexture() {
  const t = canvasTex(128, 128, (g) => {
    g.fillStyle = "#cfd2d6";
    g.fillRect(0, 0, 128, 128);
    // jalur injak di depan kursi
    g.fillStyle = "#e4e6e9";
    g.fillRect(0, 0, 128, 36);
    // kursi: bantalan + sandaran
    for (let i = 0; i < 2; i++) {
      const x = i * 64;
      g.fillStyle = "#f4f5f6";
      g.fillRect(x + 6, 46, 52, 44);
      g.fillStyle = "#9aa0a6";
      g.fillRect(x + 6, 96, 52, 22);
      g.fillStyle = "#b9bec3";
      g.fillRect(x + 62, 40, 2, 84);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Lantai area berdiri: aspal/karpet halus dengan garis tipis. */
function floorTexture() {
  const t = canvasTex(128, 128, (g) => {
    g.fillStyle = "#d9dcdf";
    g.fillRect(0, 0, 128, 128);
    const r = rng(7);
    for (let i = 0; i < 700; i++) {
      const v = 190 + Math.floor(r() * 50);
      g.fillStyle = `rgb(${v},${v},${v + 3})`;
      g.fillRect(r() * 128, r() * 128, 2, 2);
    }
    g.fillStyle = "rgba(0,0,0,.10)";
    g.fillRect(0, 0, 128, 2);
    g.fillRect(0, 0, 2, 128);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function glowTexture() {
  return canvasTex(256, 256, (g) => {
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, "rgba(255,200,120,0.5)");
    r.addColorStop(0.5, "rgba(255,160,90,0.14)");
    r.addColorStop(1, "rgba(255,160,90,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
  });
}

/* ------------------------------------------------------------------ */
/* Geometri zona (tribun berundak / lantai)                            */
/* ------------------------------------------------------------------ */

const tri = (b: number[], p: V3, q: V3, r: V3) => b.push(...p, ...q, ...r);
const quad = (b: number[], p: V3, q: V3, r: V3, s: V3) => {
  tri(b, p, q, r);
  tri(b, p, r, s);
};
const quadUV = (b: number[], u: number[], p: V3, q: V3, r: V3, s: V3, uvp: [number, number], uvq: [number, number], uvr: [number, number], uvs: [number, number]) => {
  quad(b, p, q, r, s);
  u.push(...uvp, ...uvq, ...uvr, ...uvp, ...uvr, ...uvs);
};

/** Warna dasar zona untuk kursi/lantai: sedikit diredam supaya terlihat material, bukan cat. */
function seatTint(fill: string) {
  const c = new THREE.Color(fill);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  return c.setHSL(hsl.h, Math.min(0.6, hsl.s * 0.75), Math.max(0.3, Math.min(0.5, hsl.l * 0.9)));
}
function concreteFor(fill: string) {
  return new THREE.Color("#7d848b").lerp(new THREE.Color(fill), 0.1);
}

function zoneGeometry(layout: GenLayout, zone: GenZone) {
  const tread: number[] = [];
  const tuv: number[] = [];
  const riser: number[] = [];
  const trim: number[] = [];
  const ring = layout.ring;
  for (const p of zone.parts) {
    if (p.type === "rect") {
      const { x0, x1, z0, z1, y } = p;
      const U = 0.8;
      quadUV(tread, tuv, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [x0 / U, z0 / U], [x1 / U, z0 / U], [x1 / U, z1 / U], [x0 / U, z1 / U]);
      quad(riser, [x0, 0, z0], [x1, 0, z0], [x1, y, z0], [x0, y, z0]);
      quad(riser, [x0, 0, z1], [x1, 0, z1], [x1, y, z1], [x0, y, z1]);
      quad(riser, [x0, 0, z0], [x0, 0, z1], [x0, y, z1], [x0, y, z0]);
      quad(riser, [x1, 0, z0], [x1, 0, z1], [x1, y, z1], [x1, y, z0]);
      continue;
    }
    const K = Math.max(4, Math.ceil((p.t1 - p.t0) / 0.05));
    const seats = seatCount(ring, p);
    for (let r = 0; r < p.rows; r++) {
      const sa = p.s0 + ((p.s1 - p.s0) * r) / p.rows;
      const sb = p.s0 + ((p.s1 - p.s0) * (r + 1)) / p.rows;
      const h = arcRowHeight(p, r);
      const hp = r === 0 ? 0 : arcRowHeight(p, r - 1);
      for (let k = 0; k < K; k++) {
        const ta = p.t0 + ((p.t1 - p.t0) * k) / K;
        const tb = p.t0 + ((p.t1 - p.t0) * (k + 1)) / K;
        const [ax, az] = arcPoint(ring, ta, sa);
        const [bx, bz] = arcPoint(ring, tb, sa);
        const [cx, cz] = arcPoint(ring, tb, sb);
        const [dx, dz] = arcPoint(ring, ta, sb);
        const ua = (k / K) * seats;
        const ub = ((k + 1) / K) * seats;
        quadUV(tread, tuv, [ax, h, az], [bx, h, bz], [cx, h, cz], [dx, h, dz], [ua, 0], [ub, 0], [ub, 1], [ua, 1]);
        quad(riser, [ax, hp, az], [bx, hp, bz], [bx, h, bz], [ax, h, az]);
        if (r === p.rows - 1) {
          quad(riser, [dx, 0, dz], [cx, 0, cz], [cx, h, cz], [dx, h, dz]);
          // dinding belakang diperpanjang (concourse)
          quad(trim, [dx, h, dz], [cx, h, cz], [cx, h + 1.5, cz], [dx, h + 1.5, dz]);
        }
        if (r === 0) {
          // pagar pembatas depan (parapet)
          quad(trim, [ax, h, az], [bx, h, bz], [bx, h + 0.8, bz], [ax, h + 0.8, az]);
        }
      }
      // sisi ujung potongan
      for (const t of [p.t0, p.t1]) {
        const [ax, az] = arcPoint(ring, t, sa);
        const [bx, bz] = arcPoint(ring, t, sb);
        quad(riser, [ax, 0, az], [bx, 0, bz], [bx, h, bz], [ax, h, az]);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  const nT = tread.length / 3;
  const nR = riser.length / 3;
  const nW = trim.length / 3;
  geo.setAttribute("position", new THREE.Float32BufferAttribute([...tread, ...riser, ...trim], 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute([...tuv, ...new Array(((nR + nW) * 2)).fill(0)], 2));
  geo.addGroup(0, nT, 0);
  geo.addGroup(nT, nR, 1);
  if (nW) geo.addGroup(nT + nR, nW, 2);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Titik anchor label (di atas bagian pertama zona) dan posisi tengah. */
function zoneAnchor(layout: GenLayout, zone: GenZone, idx = 0): V3 {
  const p = zone.parts[idx];
  if (p.type === "rect") return [(p.x0 + p.x1) / 2, p.y + 1.4, (p.z0 + p.z1) / 2];
  const sm = (p.s0 + p.s1) / 2;
  const tm = (p.t0 + p.t1) / 2;
  const [x, z] = arcPoint(layout.ring, tm, sm);
  return [x, arcRowHeight(p, arcRowAt(p, sm)) + 1.6, z];
}

/* ------------------------------------------------------------------ */

type ZoneRef = {
  zone: GenZone;
  mesh: THREE.Mesh;
  top: THREE.MeshStandardMaterial;
  side: THREE.MeshStandardMaterial;
  anchor: THREE.Vector3;
  label: HTMLDivElement;
  nameEl: HTMLDivElement;
  subEl: HTMLDivElement;
  badgeEl: HTMLDivElement;
  pin: THREE.Group;
  area: number;
  phase: number;
  hover: boolean;
  swatch: HTMLElement;
  /** Label tambahan untuk bagian zona lain (mis. sisi kanan tribun yang berwarna sama). */
  extras: { el: HTMLDivElement; anchor: THREE.Vector3 }[];
};

export function createVenueScene(container: HTMLElement, initial: Scene3DInput, handlers: SceneHandlers = {}, opts: SceneOptions = {}): VenueSceneApi {
  let input = initial;
  let layout = initial.layout;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
  const gl = renderer.getContext();
  const dbg = gl.getExtension("WEBGL_debug_renderer_info");
  const gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : "";
  const nav = navigator as Navigator & { deviceMemory?: number };
  const weak = /swiftshader|llvmpipe|software|mali-4|mali-t|adreno \(tm\) [2-4]\d\d\b/i.test(gpu) || (nav.hardwareConcurrency ?? 8) <= 3 || (nav.deviceMemory ?? 8) <= 2;
  let low = opts.quality === "low" || (opts.quality !== "high" && weak);

  container.style.position = "relative";
  container.style.overflow = "hidden";
  container.style.touchAction = "none";
  container.style.background = "#1c2227";
  container.style.userSelect = "none";
  (container.style as CSSStyleDeclaration & { webkitUserSelect?: string }).webkitUserSelect = "none";

  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;outline:none;touch-action:none";
  container.appendChild(canvas);

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.4;

  const scene = new THREE.Scene();
  // Latar bukan lagi hitam: kubah langit gradasi charcoal + fog senada + bangunan arena (environment.ts)
  const BG = new THREE.Color("#222a30");
  scene.background = BG;
  scene.fog = new THREE.Fog(BG, 260, 620);

  const OVERVIEW_FOV = 30;
  const FPV_FOV = 68;
  const camera = new THREE.PerspectiveCamera(OVERVIEW_FOV, 1, 0.3, 700);
  camera.layers.enable(1); // lapisan 1 = penonton
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.rotateSpeed = 0.7;
  controls.zoomSpeed = 0.9;
  controls.screenSpacePanning = false;
  controls.minPolarAngle = 0.5;
  controls.maxPolarAngle = 1.3;
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

  const materials = new Set<THREE.Material>();
  const track = <M extends THREE.Material>(m: M) => {
    materials.add(m);
    return m;
  };
  const std = (color: THREE.ColorRepresentation, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => track(new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05, side: THREE.DoubleSide, ...o, color }));

  scene.add(new THREE.HemisphereLight(0xdfe7ff, 0x4a5560, 2.4));
  const sun = new THREE.DirectionalLight(0xfff1d6, 1.3);
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);
  const wash = new THREE.PointLight(0xffa24a, 900, 140, 1.5);
  scene.add(wash);

  let world = new THREE.Group();
  scene.add(world);
  const refs = new Map<string, ZoneRef>();
  const pickables: THREE.Object3D[] = [];
  const labelsLayer = el("div", "position:absolute;inset:0;pointer-events:none;overflow:hidden;transition:opacity .35s");
  container.appendChild(labelsLayer);
  const extra: { el: HTMLElement; pos: THREE.Vector3 }[] = [];
  let beams: { g: THREE.Group; base: THREE.Vector3; i: number }[] = [];
  let crowdH: CrowdHandle | null = null;
  let hoverId: string | null = null;
  let focusId: string | null = null;
  let lastHit: { zoneId: string; p: THREE.Vector3 } | null = null;
  let envH: EnvHandle | null = null;
  let geomSig = "";
  let hideR = 3.6;
  let fohRect = { x: 0, z: 0, hw: 0, hd: 0 };

  /* ---------------- HUD ---------------- */
  const pill = "box-sizing:border-box;border-radius:999px;background:rgba(15,23,22,.78);color:#fff8ea;border:1px solid rgba(255,248,234,.22);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);font:600 12px " + FONT;
  const backBtn = el("button", `all:unset;cursor:pointer;position:absolute;left:10px;top:10px;padding:8px 13px;display:none;pointer-events:auto;${pill}`, "‹ Denah");
  backBtn.setAttribute("type", "button");
  backBtn.addEventListener("click", () => api.exit());
  const zoneChip = el("div", `position:absolute;left:50%;top:10px;transform:translateX(-50%);padding:7px 13px;display:none;pointer-events:none;max-width:56%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;${pill}`);
  const note = el("div", `position:absolute;left:50%;bottom:10px;transform:translateX(-50%);padding:6px 12px;pointer-events:none;font-weight:500;font-size:11px;white-space:nowrap;max-width:94%;overflow:hidden;text-overflow:ellipsis;transition:opacity .6s;${pill}`);
  container.append(backBtn, zoneChip, note);
  const OVERVIEW_NOTE = "Ketuk zona untuk melihat dari sana · geser untuk memutar";
  const FPV_NOTE = "Perkiraan pandangan, bukan simulasi venue asli · geser untuk menoleh";
  note.textContent = OVERVIEW_NOTE;
  let noteTimer: ReturnType<typeof setTimeout> | undefined;
  const flashNote = (text: string, ms = 5000) => {
    note.textContent = text;
    note.style.opacity = "1";
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => {
      note.style.opacity = "0";
    }, ms);
  };
  flashNote(OVERVIEW_NOTE, 7000);

  /* ---------------- bangun dunia ---------------- */
  function disposeWorld() {
    scene.remove(world);
    world.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
    for (const m of materials) {
      (m as THREE.MeshStandardMaterial).map?.dispose();
      m.dispose();
    }
    materials.clear();
    labelsLayer.textContent = "";
    refs.clear();
    pickables.length = 0;
    extra.length = 0;
    beams = [];
    crowdH?.dispose();
    crowdH = null;
    envH?.dispose();
    envH = null;
  }

  function box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, cast = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h / 2, z);
    m.castShadow = cast && !low;
    m.receiveShadow = true;
    return m;
  }

  const labelBase = `position:absolute;left:0;top:0;transform:translate(-50%,-50%);white-space:nowrap;font-family:${FONT};will-change:transform;`;

  function build() {
    disposeWorld();
    world = new THREE.Group();
    scene.add(world);
    layout = input.layout;
    const L = layout;
    const st = L.stage;
    const bw = L.bounds;
    const cxw = (bw.x0 + bw.x1) / 2;
    const czw = (bw.z0 + bw.z1) / 2;

    sun.position.set(cxw + 40, 90, czw + 70);
    sun.target.position.set(cxw, 0, czw);
    const half = Math.max(bw.x1 - bw.x0, bw.z1 - bw.z0) * 0.62;
    sun.shadow.camera.left = -half;
    sun.shadow.camera.right = half;
    sun.shadow.camera.top = half;
    sun.shadow.camera.bottom = -half;
    sun.shadow.camera.far = 320;
    sun.shadow.camera.updateProjectionMatrix();

    // lantai dasar
    envH?.dispose();
    envH = buildEnvironment(L, { low });
    world.add(envH.group);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(bw.x1 - bw.x0, bw.z1 - bw.z0), std("#2b3338", { roughness: 0.95 }));
    plate.rotation.x = -Math.PI / 2;
    plate.position.set(cxw, 0.02, czw);
    plate.receiveShadow = true;
    world.add(plate);
    if (!L.floor.zoned) {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(L.floor.x1 - L.floor.x0, L.floor.z1 - L.floor.z0), std("#25362f", { roughness: 0.9 }));
      f.rotation.x = -Math.PI / 2;
      f.position.set((L.floor.x0 + L.floor.x1) / 2, 0.05, (L.floor.z0 + L.floor.z1) / 2);
      f.receiveShadow = true;
      world.add(f);
    }

    /* ----- panggung ----- */
    const sw = st.x1 - st.x0;
    const stageTop = std("#1a2128", { roughness: 0.5, metalness: 0.35 });
    world.add(box(sw, st.h, st.z1 - st.z0, stageTop, 0, 0, (st.z0 + st.z1) / 2));
    const edge = new THREE.Mesh(new THREE.BoxGeometry(sw - 1, 0.18, 0.18), new THREE.MeshBasicMaterial({ color: 0xffc46b }));
    edge.position.set(0, st.h + 0.1, st.z1 - 0.25);
    world.add(edge);
    // runway tipis ke lantai
    world.add(box(5, st.h - 0.7, 8, stageTop, 0, 0, st.z1 + 4));
    // skirt LED di depan panggung, tangga samping, riser drum, monitor depan
    const skirt = new THREE.Mesh(new THREE.PlaneGeometry(sw - 6, 0.7), new THREE.MeshBasicMaterial({ color: 0xffb35c, toneMapped: false }));
    skirt.position.set(0, st.h * 0.5, st.z1 + 0.02);
    world.add(skirt);
    const stairMat = std("#2a323a", { roughness: 0.6, metalness: 0.3 });
    for (const sgn of [-1, 1]) {
      for (let k = 0; k < 4; k++) world.add(box(2.4, (st.h * (k + 1)) / 4, 0.7, stairMat, sgn * (sw / 2 - 2), 0, st.z1 + 0.35 + (3 - k) * 0.7));
    }
    world.add(box(5, 0.7, 4, stairMat, 0, st.h, st.z0 + 5.5));
    const wedge = std("#0f1419", { roughness: 0.5, metalness: 0.4 });
    for (let k = -3; k <= 3; k++) world.add(box(1.4, 0.55, 0.9, wedge, k * 4.2, st.h, st.z1 - 1.0, false));
    // atap/kanopi struktur panggung
    const roofMat = std("#1b2229", { roughness: 0.5, metalness: 0.55 });
    const roofY = st.h + 10.5 + 5.4;
    world.add(box(sw + 6, 0.9, st.z1 - st.z0 + 1.2, roofMat, 0, roofY, (st.z0 + st.z1) / 2 + 0.2));
    world.add(box(sw + 6, 0.25, 0.3, new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }), 0, roofY + 0.3, st.z1 + 0.9, false));

    const ledW = 24;
    const ledH = 10.5;
    const ledY = st.h + 0.7 + ledH / 2;
    const led = new THREE.Mesh(new THREE.PlaneGeometry(ledW, ledH), new THREE.MeshBasicMaterial({ map: ledTexture(input.title), toneMapped: false }));
    led.position.set(0, ledY, st.z0 + 1.4);
    world.add(led);
    const ledFrame = new THREE.Mesh(new THREE.BoxGeometry(ledW + 0.7, ledH + 0.7, 0.4), std("#0a0e11", { roughness: 0.4, metalness: 0.5 }));
    ledFrame.position.set(0, ledY, st.z0 + 1.0);
    world.add(ledFrame);
    for (const sgn of [-1, 1]) {
      const sideLed = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 9), new THREE.MeshBasicMaterial({ map: ledTexture(""), toneMapped: false }));
      sideLed.position.set(sgn * 16.2, st.h + 0.7 + 4.5, st.z0 + 2.2);
      sideLed.rotation.y = -sgn * 0.3;
      world.add(sideLed);
    }

    // truss + lampu
    const trussY = st.h + ledH + 4;
    const trussMat = std("#2b333c", { roughness: 0.35, metalness: 0.8 });
    const tz = st.z1 - 3;
    world.add(box(sw + 2, 0.55, 0.55, trussMat, 0, trussY, tz));
    world.add(box(sw + 2, 0.55, 0.55, trussMat, 0, trussY, st.z0 + 3));
    for (const sx of [-sw / 2 - 0.4, sw / 2 + 0.4]) {
      for (const z of [tz, st.z0 + 3]) world.add(box(0.5, trussY - st.h, 0.5, trussMat, sx, st.h, z));
      world.add(box(0.5, 0.5, tz - (st.z0 + 3), trussMat, sx, trussY, (tz + st.z0 + 3) / 2));
    }
    const colors = [0xffd27a, 0x5fe0c9, 0xff7aa8, 0xffd27a, 0x7aa8ff, 0x5fe0c9, 0xff7aa8, 0xffd27a];
    const nLights = low ? 4 : 8;
    const headMat = std("#11161b", { metalness: 0.6 });
    for (let i = 0; i < nLights; i++) {
      const lx = -sw / 2 + ((i + 0.5) / nLights) * sw;
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.28, 0.7, 8), headMat);
      head.position.set(lx, trussY - 0.6, tz + 0.3);
      world.add(head);
      const len = 90;
      const g = new THREE.CylinderGeometry(4.2, 0.1, len, 14, 1, true);
      g.translate(0, len / 2, 0);
      g.rotateX(Math.PI / 2);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: colors[i % colors.length], transparent: true, opacity: 0.055, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      const grp = new THREE.Group();
      grp.position.copy(head.position);
      grp.add(m);
      world.add(grp);
      beams.push({ g: grp, base: new THREE.Vector3(lx * 0.8, 0.5, tz + 40 + (i % 3) * 8), i });
    }
    wash.position.set(0, st.h + 9, st.z1 + 8);
    wash.distance = 170;
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(sw * 2.2, 60), new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(0, 0.08, st.z1 + 26);
    world.add(glow);

    // speaker (line array) di kedua sisi
    const spk = std("#10151a", { roughness: 0.6, metalness: 0.3 });
    const grill = std("#232d36", { roughness: 0.5, metalness: 0.4, emissive: "#0e1418" });
    for (const sgn of [-1, 1]) {
      const x = sgn * (sw / 2 + 4.2);
      for (let k = 0; k < 6; k++) world.add(box(2.4, 1.7, 2.2, k % 2 ? spk : grill, x, st.h + 2.6 + k * 1.75, st.z1 - 3));
      world.add(box(3.2, 2.4, 3, spk, x, 0, st.z1 - 2));
      world.add(box(3.2, 2.4, 3, grill, x + sgn * 3.4, 0, st.z1 - 2));
    }

    /* ----- pagar & pembatas ----- */
    const rail = std("#cfd6dc", { roughness: 0.4, metalness: 0.5, emissive: "#6b7280", emissiveIntensity: 0.25 });
    world.add(box(sw - 2, 1.15, 0.14, rail, 0, 0, st.z1 + 2.2, false));
    const F = L.floor;
    const fw = F.x1 - F.x0;
    const fd = F.z1 - F.z0;
    if (F.zoned) {
      world.add(box(0.14, 1.15, fd, rail, F.x0, 0, (F.z0 + F.z1) / 2, false));
      world.add(box(0.14, 1.15, fd, rail, F.x1, 0, (F.z0 + F.z1) / 2, false));
      world.add(box(fw, 1.15, 0.14, rail, 0, 0, F.z1, false));
    }
    for (const zone of L.zones) {
      if (zone.kind === "floor") {
        const p = zone.parts[0];
        if (p.type === "rect" && p.z0 > F.z0 + 0.5) world.add(box(fw, 1.15, 0.14, rail, 0, 0, p.z0 - 0.15, false));
      }
    }
    // FOH
    const foh = box(6.5, 2.6, 4, std("#1f2933", { roughness: 0.6, metalness: 0.25 }), 0, 0, F.z1 - 7);
    world.add(foh);
    fohRect = { x: 0, z: F.z1 - 7, hw: 4.8, hd: 3.6 };
    const fohLab = el("div", `${labelBase}padding:2px 7px;border-radius:6px;background:rgba(15,23,22,.78);color:#e5e7eb;font-weight:700;font-size:9px;letter-spacing:.12em`, "FOH");
    labelsLayer.appendChild(fohLab);
    extra.push({ el: fohLab, pos: new THREE.Vector3(0, 4.4, F.z1 - 7) });

    // gerbang + jalur masuk
    const gateMat = std("#cbd5e1", { roughness: 0.5, metalness: 0.3, emissive: "#94a3b8", emissiveIntensity: 0.18 });
    const pathMat = std("#d1d5db", { roughness: 0.9 });
    for (const g of L.gates) {
      world.add(box(0.5, 4.2, 0.6, gateMat, g.x - g.w / 2, 0, g.z));
      world.add(box(0.5, 4.2, 0.6, gateMat, g.x + g.w / 2, 0, g.z));
      world.add(box(g.w + 0.9, 0.7, 0.8, gateMat, g.x, 4.2, g.z));
      const lab = el("div", `${labelBase}padding:2px 8px;border-radius:999px;background:rgba(255,255,255,.92);color:#374151;font-weight:700;font-size:9px;letter-spacing:.14em`, g.label);
      labelsLayer.appendChild(lab);
      extra.push({ el: lab, pos: new THREE.Vector3(g.x, 6.2, g.z) });
    }
    const gc = L.gates.find((g) => g.id === "gC");
    if (gc) world.add(box(3.2, 0.06, gc.z - F.z1, pathMat, 0, 0.02, (gc.z + F.z1) / 2, false));
    for (const g of L.gates.filter((x) => x.id !== "gC")) world.add(box(Math.abs(g.x) - fw / 2 + 0.4, 0.06, 3.4, pathMat, g.x - Math.sign(g.x) * 1.4, 0.02, g.z, false));

    /* ----- zona ----- */
    const seatTex = track(new THREE.MeshBasicMaterial({ map: seatTexture() })).map!;
    const floorTex = track(new THREE.MeshBasicMaterial({ map: floorTexture() })).map!;
    L.zones.forEach((zone, zi) => {
      const geo = zoneGeometry(L, zone);
      const isStand = zone.kind === "stand";
      const top = std(seatTint(zone.fill).multiplyScalar(isStand ? 1 : 0.62), { map: isStand ? seatTex : floorTex, emissive: zone.fill, emissiveIntensity: 0.05, roughness: isStand ? 0.7 : 0.85 });
      const side = std(concreteFor(zone.fill), { roughness: 0.95 });
      const trimMat = std("#7b838b", { roughness: 0.85 });
      const mesh = new THREE.Mesh(geo, [top, side, trimMat]);
      mesh.castShadow = !low;
      mesh.receiveShadow = true;
      mesh.userData.zoneId = zone.id;
      world.add(mesh);
      pickables.push(mesh);
      const [ax, ay, az] = zoneAnchor(L, zone);
      const anchor = new THREE.Vector3(ax, ay, az);
      if (!isStand) {
        const stripe = std(zone.fill, { emissive: zone.fill, emissiveIntensity: 0.55, roughness: 0.5 });
        for (const p of zone.parts) {
          if (p.type !== "rect") continue;
          const w = 0.22;
          const yy = p.y + 0.03;
          world.add(box(p.x1 - p.x0, 0.05, w, stripe, (p.x0 + p.x1) / 2, yy, p.z0 + w / 2, false));
          world.add(box(p.x1 - p.x0, 0.05, w, stripe, (p.x0 + p.x1) / 2, yy, p.z1 - w / 2, false));
          world.add(box(w, 0.05, p.z1 - p.z0, stripe, p.x0 + w / 2, yy, (p.z0 + p.z1) / 2, false));
          world.add(box(w, 0.05, p.z1 - p.z0, stripe, p.x1 - w / 2, yy, (p.z0 + p.z1) / 2, false));
        }
      }

      const pinMat = new THREE.MeshBasicMaterial({ color: 0xffc46b, fog: false });
      const pin = new THREE.Group();
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.2, 10), pinMat);
      cone.rotation.x = Math.PI;
      cone.position.y = 1.1;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 10), pinMat);
      ball.position.y = 2.9;
      pin.add(cone, ball);
      pin.position.set(ax, ay + 0.2, az);
      pin.visible = false;
      world.add(pin);

      const label = el("div", `${labelBase}display:flex;flex-direction:column;align-items:center;gap:1px;padding:3px 8px 4px;border-radius:9px;background:rgba(12,18,17,.76);border:1.5px solid rgba(255,255,255,.18);line-height:1.15`);
      const swatch = el("span", `display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px;flex:none;background:${zone.fill};box-shadow:0 0 0 1.5px rgba(255,255,255,.7)`);
      const nameWrap = el("div", "display:flex;align-items:center");
      const nameEl = el("div", "font-weight:800;font-size:10px;letter-spacing:.06em;color:#fff", zone.label.toUpperCase());
      nameWrap.append(swatch, nameEl);
      const subEl = el("div", "font-weight:600;font-size:9px;color:rgba(255,248,234,.82)");
      const badge = el("div", "position:absolute;right:-8px;top:-9px;min-width:19px;height:19px;border-radius:10px;background:#F59E0B;color:#1F2937;font-weight:800;font-size:11px;display:none;align-items:center;justify-content:center;padding:0 5px;box-sizing:border-box");
      label.append(nameWrap, subEl, badge);
      labelsLayer.appendChild(label);
      const extras: { el: HTMLDivElement; anchor: THREE.Vector3 }[] = [];
      for (let pi = 1; pi < zone.parts.length; pi++) {
        const [ex, ey, ez] = zoneAnchor(L, zone, pi);
        const el2 = el("div", `${labelBase}display:flex;align-items:center;padding:3px 8px;border-radius:9px;background:rgba(12,18,17,.76);border:1.5px solid rgba(255,255,255,.18);line-height:1.15`);
        el2.append(el("span", `display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px;flex:none;background:${zone.fill};box-shadow:0 0 0 1.5px rgba(255,255,255,.7)`), el("div", "font-weight:800;font-size:10px;letter-spacing:.06em;color:#fff", zone.label.toUpperCase()));
        labelsLayer.appendChild(el2);
        extras.push({ el: el2, anchor: new THREE.Vector3(ex, ey, ez) });
      }
      let area = 0;
      for (const p of zone.parts) area += p.type === "rect" ? (p.x1 - p.x0) * (p.z1 - p.z0) : (p.t1 - p.t0) * (p.s1 - p.s0);
      refs.set(zone.id, { zone, mesh, top, side, anchor, label, nameEl, subEl, badgeEl: badge, pin, area, phase: zi * 1.7, hover: false, swatch, extras });
    });

    /* ----- penonton dekoratif: ditentukan layout saja, TIDAK dari tiket terjual ----- */
    crowdH = createCrowd(planCrowd(L, low ? 650 : 2000, fohRect), { low, receiveShadow: !low });
    world.add(crowdH.group);
    crowdEye = null;
    crowdHide = 0;
    crowdOv = 1;
    envH.setInside(mode === "fpv");
  }

  /* ---------------- status dinamis ---------------- */
  const grey = new THREE.Color("#8a929c");
  function applyState() {
    for (const r of refs.values()) r.hover = r.zone.id === hoverId || r.zone.id === focusId;
    for (const s of input.states) {
      const r = refs.get(s.id);
      if (!r) continue;
      const base = seatTint(r.zone.fill).multiplyScalar(r.zone.kind === "stand" ? 1 : 0.62);
      if (!s.available) base.lerp(grey, 0.72).multiplyScalar(0.7);
      r.top.color.copy(base);
      r.top.emissive.copy(s.available ? new THREE.Color(r.zone.fill) : new THREE.Color("#000000"));
      r.top.emissiveIntensity = s.selected ? 0.32 : r.hover ? 0.2 : 0.05;
      r.side.color.copy(s.available ? concreteFor(r.zone.fill) : new THREE.Color("#6b7280"));
      r.pin.visible = s.selected && mode === "overview";
      r.nameEl.textContent = r.zone.label.toUpperCase();
      r.subEl.textContent = !s.available ? (input.saleOpen ? "HABIS" : "DITUTUP") : s.tierCount > 1 ? `${s.tierCount} kategori · mulai ${rp(s.minPrice)}` : `${rp(s.minPrice)} · sisa ${s.sisa}`;
      r.label.style.opacity = s.available ? "1" : "0.7";
      r.label.style.borderColor = s.selected ? "#F59E0B" : "rgba(255,255,255,.18)";
      r.label.style.background = s.selected ? "rgba(60,38,4,.86)" : "rgba(12,18,17,.76)";
      r.badgeEl.style.display = s.selected && s.qty > 0 ? "flex" : "none";
      r.badgeEl.textContent = String(s.qty);
    }
  }
  const stateOf = (id: string): ZoneState | undefined => input.states.find((s) => s.id === id);

  /* ---------------- kamera ---------------- */
  type Mode = "overview" | "to-fpv" | "fpv" | "to-overview";
  let mode: Mode = "overview";
  type Tween = { t0: number; dur: number; fp: THREE.Vector3; tp: THREE.Vector3; fq: THREE.Quaternion; tq: THREE.Quaternion; ff: number; tf: number; done: () => void };
  let tween: Tween | null = null;
  let saved = { pos: new THREE.Vector3(), target: new THREE.Vector3() };
  const fpv = { yaw: 0, pitch: 0, yaw0: 0, fov: FPV_FOV };

  const eulerQ = (yaw: number, pitch: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, "YXZ"));
  function aim(from: THREE.Vector3, to: THREE.Vector3) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
  }

  function overviewPose() {
    const b = layout.bounds;
    const target = new THREE.Vector3((b.x0 + b.x1) / 2, 2, (b.z0 + b.z1) / 2 + 2);
    const halfW = (b.x1 - b.x0) / 2;
    const halfD = (b.z1 - b.z0) / 2;
    const R = Math.hypot(halfW, halfD) * (camera.aspect < 1.25 ? 0.7 : 0.58);
    const vf = (OVERVIEW_FOV * Math.PI) / 180;
    const hf = 2 * Math.atan(Math.tan(vf / 2) * Math.max(0.45, camera.aspect));
    const dist = R / Math.sin(Math.min(vf, hf) / 2);
    const phi = camera.aspect < 1 ? 0.8 : 0.98;
    const theta = 0.55;
    const pos = new THREE.Vector3(target.x + dist * Math.sin(phi) * Math.sin(theta), target.y + dist * Math.cos(phi), target.z + dist * Math.sin(phi) * Math.cos(theta));
    return { pos, target, dist, theta };
  }
  function applyOverviewLimits() {
    const o = overviewPose();
    controls.minDistance = o.dist * 0.35;
    controls.maxDistance = o.dist * 1.5;
    controls.minAzimuthAngle = o.theta - 1.05;
    controls.maxAzimuthAngle = o.theta + 1.05;
    return o;
  }
  function placeOverview() {
    const o = applyOverviewLimits();
    camera.fov = OVERVIEW_FOV;
    camera.updateProjectionMatrix();
    camera.position.copy(o.pos);
    controls.target.copy(o.target);
    controls.update();
    saved = { pos: o.pos.clone(), target: o.target.clone() };
  }

  function startTween(toPos: THREE.Vector3, toQ: THREE.Quaternion, toFov: number, dur: number, done: () => void) {
    tween = { t0: performance.now(), dur, fp: camera.position.clone(), tp: toPos, fq: camera.quaternion.clone(), tq: toQ, ff: camera.fov, tf: toFov, done };
  }

  function setLabelsVisible(v: boolean) {
    labelsLayer.style.opacity = v ? "1" : "0";
  }
  let crowdEye: { x: number; z: number } | null = null;
  let crowdHide = 0;
  let crowdOv = 1; // 1 = skala overview, 0 = skala nyata (first-person)
  let ovTarget = 1;
  const crowdSet = (eye: { x: number; z: number } | null, hide: number, ov: number) => {
    crowdEye = eye;
    crowdHide = hide;
    crowdOv = ov;
    crowdH?.setView({ eye, hideR: hide, ov });
  };

  function enterAt(zoneId: string, eyeIn: THREE.Vector3) {
    const r = refs.get(zoneId);
    if (!r) return;
    // jangan taruh kamera di dalam meja FOH
    const eye = eyeIn.clone();
    // feet -> mata: berdiri 1.62 m; duduk di tribun lebih rendah
    eye.y += r.zone.kind === "stand" ? 1.3 : 1.62;
    if (Math.abs(eye.x - fohRect.x) < fohRect.hw && Math.abs(eye.z - fohRect.z) < fohRect.hd) eye.z = fohRect.z + fohRect.hd;
    if (mode === "overview") saved = { pos: camera.position.clone(), target: controls.target.clone() };
    controls.enabled = false;
    const look = new THREE.Vector3(layout.look.x, layout.look.y, layout.look.z);
    let a = aim(eye, look);
    // pandangan terhalang (pagar/FOH/dinding) -> pakai titik pandang bawaan zona yang pasti lapang
    const dir = new THREE.Vector3(-Math.sin(a.yaw) * Math.cos(a.pitch), Math.sin(a.pitch), -Math.cos(a.yaw) * Math.cos(a.pitch));
    const blocked = new THREE.Raycaster(eye, dir, 0, 4).intersectObjects(scene.children, true).length > 0;
    if (blocked) {
      const [sx, sy, sz] = seatPoint(layout, r.zone);
      eye.set(sx, sy - 1.62 + (r.zone.kind === "stand" ? 1.3 : 1.62), sz);
      a = aim(eye, look);
    }
    fpv.yaw0 = a.yaw;
    fpv.yaw = a.yaw;
    fpv.pitch = Math.max(-0.2, Math.min(0.35, a.pitch));
    fpv.fov = FPV_FOV;
    mode = "to-fpv";
    setLabelsVisible(false);
    for (const x of refs.values()) x.pin.visible = false;
    zoneChip.textContent = "";
    const dot = el("span", `display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;background:${r.zone.fill};box-shadow:0 0 0 1.5px rgba(255,255,255,.7)`);
    zoneChip.append(dot, document.createTextNode(r.zone.label));
    backBtn.style.display = "block";
    zoneChip.style.display = "block";
    flashNote(FPV_NOTE, 6000);
    hideR = r.zone.kind === "stand" ? 4.5 : 3.2;
    ovTarget = 0;
    crowdSet({ x: eye.x, z: eye.z }, 0, 1); // LOD dekat langsung aktif; penonton sekitar disembunyikan setelah tiba
    startTween(eye, eulerQ(fpv.yaw, fpv.pitch), FPV_FOV, 1100, () => {
      mode = "fpv";
      crowdSet({ x: eye.x, z: eye.z }, hideR, 0);
    });
    handlers.onEnterZone?.(zoneId);
  }

  function exitFpv() {
    if (mode !== "fpv" && mode !== "to-fpv") return;
    mode = "to-overview";
    backBtn.style.display = "none";
    zoneChip.style.display = "none";
    ovTarget = 1;
    crowdSet(crowdEye, 0, crowdOv);
    const o = applyOverviewLimits();
    const tmp = new THREE.PerspectiveCamera();
    tmp.position.copy(saved.pos);
    tmp.lookAt(saved.target);
    handlers.onOverview?.();
    startTween(saved.pos.clone(), tmp.quaternion.clone(), OVERVIEW_FOV, 1000, () => {
      camera.position.copy(saved.pos);
      controls.target.copy(saved.target);
      controls.enabled = true;
      controls.update();
      mode = "overview";
      crowdSet(null, 0, 1);
      setLabelsVisible(true);
      for (const x of refs.values()) x.pin.visible = !!stateOf(x.zone.id)?.selected;
      flashNote(OVERVIEW_NOTE, 4000);
      void o;
    });
  }

  /* ---------------- input ---------------- */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pointers = new Map<number, { x: number; y: number }>();
  let tapStart: { x: number; y: number; t: number } | null = null;
  let pinchPrev = 0;

  const onDown = (e: PointerEvent) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) tapStart = { x: e.clientX, y: e.clientY, t: performance.now() };
    else tapStart = null;
    if (mode === "fpv") {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinchPrev = Math.hypot(a.x - b.x, a.y - b.y);
      }
    }
  };
  const onMove = (e: PointerEvent) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (mode !== "fpv") return;
    if (pointers.size === 1) {
      const k = (fpv.fov / FPV_FOV) * 0.0042;
      fpv.yaw = Math.max(fpv.yaw0 - 1.7, Math.min(fpv.yaw0 + 1.7, fpv.yaw + dx * k));
      fpv.pitch = Math.max(-0.75, Math.min(0.9, fpv.pitch + dy * k));
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchPrev > 0) fpv.fov = Math.max(34, Math.min(84, fpv.fov * (pinchPrev / d)));
      pinchPrev = d;
    }
  };
  const onUp = (e: PointerEvent) => {
    const hadOne = pointers.size === 1;
    pointers.delete(e.pointerId);
    pinchPrev = 0;
    if (!hadOne || !tapStart) return;
    const moved = Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y);
    const dt = performance.now() - tapStart.t;
    tapStart = null;
    if (mode !== "overview" || moved > 7 || dt > 500) return;
    const rect = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables, false)[0];
    const id = hit?.object.userData.zoneId as string | undefined;
    if (!id || !hit) {
      if (focusId) {
        focusId = null;
        lastHit = null;
        applyState();
        handlers.onPickZone?.(null);
      }
      return;
    }
    focusId = id;
    lastHit = { zoneId: id, p: hit.point.clone() };
    applyState();
    handlers.onPickZone?.(id);
  };
  const setHover = (id: string | null) => {
    if (id === hoverId) return;
    hoverId = id;
    canvas.style.cursor = id ? "pointer" : "";
    applyState();
  };
  const onHover = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || mode !== "overview" || e.buttons) return;
    const rect = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    setHover((ray.intersectObjects(pickables, false)[0]?.object.userData.zoneId as string | undefined) ?? null);
  };
  const onLeave = () => setHover(null);
  canvas.addEventListener("pointermove", onHover);
  canvas.addEventListener("pointerleave", onLeave);
  const onCancel = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    tapStart = null;
  };
  const onWheel = (e: WheelEvent) => {
    if (mode !== "fpv") return;
    e.preventDefault();
    fpv.fov = Math.max(34, Math.min(84, fpv.fov + e.deltaY * 0.04));
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onCancel);
  canvas.addEventListener("wheel", onWheel, { passive: false });

  /* ---------------- ukuran & loop ---------------- */
  const resize = () => {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (mode === "overview") applyOverviewLimits();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  const applyQuality = () => {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : 2));
    renderer.shadowMap.enabled = !low;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    sun.castShadow = !low;
    for (const m of materials) m.needsUpdate = true;
  };

  const tmp = new THREE.Vector3();
  const placeLabel = (e: HTMLElement, p: THREE.Vector3, w: number, h: number, clamp = false) => {
    tmp.copy(p).project(camera);
    const vis = tmp.z < 1 && tmp.z > -1;
    e.style.visibility = vis ? "visible" : "hidden";
    if (!vis) return;
    let x = ((tmp.x + 1) / 2) * w;
    if (clamp) x = Math.max(e.offsetWidth / 2 + 4, Math.min(w - e.offsetWidth / 2 - 4, x));
    e.style.transform = `translate(-50%,-50%) translate(${x}px, ${((1 - tmp.y) / 2) * h}px)`;
  };

  let raf = 0;
  let last = 0;
  let frames = 0;
  let slow = 0;
  let visible = true;
  let disposed = false;
  const io = new IntersectionObserver((es) => {
    visible = es[0]?.isIntersecting ?? true;
  });
  io.observe(container);

  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (disposed || !visible || document.hidden) return;
    const dt = now - last;
    if (low && dt < 30) return;
    last = now;

    if (opts.quality === undefined || opts.quality === "auto") {
      frames++;
      if (frames > 20 && dt > 48) slow++;
      if (!low && slow > 40) {
        low = true;
        applyQuality();
        build();
        if (mode === "fpv") crowdSet({ x: camera.position.x, z: camera.position.z }, hideR, 0);
        applyState();
        resize();
        slow = -9999;
      }
    }

    if (tween) {
      const k = Math.min(1, (now - tween.t0) / tween.dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      camera.position.lerpVectors(tween.fp, tween.tp, e);
      // lengkung ke atas supaya kamera tidak menyapu menembus tribun
      camera.position.y += Math.sin(Math.PI * e) * tween.fp.distanceTo(tween.tp) * 0.1;
      camera.quaternion.slerpQuaternions(tween.fq, tween.tq, e);
      camera.fov = tween.ff + (tween.tf - tween.ff) * e;
      camera.updateProjectionMatrix();
      if (mode === "to-fpv" && k > 0.5) envH?.setInside(true);
      else if (mode === "to-overview" && k > 0.3) envH?.setInside(false);
      if (crowdH && !low) {
        const ov = ovTarget === 0 ? 1 - e : e;
        if (Math.abs(ov - crowdOv) > 0.04) crowdSet(crowdEye, crowdHide, ov);
      }
      if (k >= 1) {
        const d = tween.done;
        tween = null;
        d();
      }
    } else if (mode === "fpv") {
      camera.quaternion.copy(eulerQ(fpv.yaw, fpv.pitch));
      if (Math.abs(camera.fov - fpv.fov) > 0.01) {
        camera.fov = fpv.fov;
        camera.updateProjectionMatrix();
      }
    } else if (mode === "overview") {
      controls.update();
      const b = layout.bounds;
      controls.target.x = Math.max(b.x0 * 0.4, Math.min(b.x1 * 0.4, controls.target.x));
      controls.target.z = Math.max(b.z0, Math.min(b.z1, controls.target.z));
    }

    const t = now / 1000;
    if (mode === "fpv" && !tween) crowdH?.animate(t);
    envH?.sky.position.copy(camera.position);
    const hueBase = (t * 0.045) % 1;
    wash.color.setHSL((0.07 + Math.sin(t * 0.6) * 0.04 + 1) % 1, 0.85, 0.58);
    wash.intensity = 820 + Math.sin(t * 2.3) * 120;
    for (const b of beams) {
      const bm = (b.g.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
      bm.color.setHSL((hueBase + b.i * 0.11) % 1, 0.75, 0.62);
      bm.opacity = 0.07 + Math.sin(t * 1.7 + b.i * 0.9) * 0.025;
      tmp.set(b.base.x + Math.sin(t * 0.55 + b.i * 1.3) * 20, b.base.y, b.base.z + Math.cos(t * 0.4 + b.i) * 10);
      b.g.lookAt(tmp);
    }
    for (const r of refs.values()) {
      const s = stateOf(r.zone.id);
      if (!s) continue;
      if (s.selected) {
        r.top.emissiveIntensity = 0.32 + Math.sin(t * 3) * 0.08;
        r.pin.position.y = r.anchor.y + 0.2 + Math.sin(t * 3.2) * 0.3;
        r.pin.rotation.y = t * 1.4;
      } else if (s.available && s.kuota > 0 && s.sisa / s.kuota <= 0.15) {
        r.top.emissiveIntensity = 0.06 + (Math.sin(t * 2.2 + r.phase) * 0.5 + 0.5) * 0.2;
      } else {
        r.top.emissiveIntensity = r.hover ? 0.2 : 0.05;
      }
    }

    if (mode === "overview" || mode === "to-overview") {
      const w = container.clientWidth;
      const h = container.clientHeight;
      const compact = w < 480;
      const placed: { x0: number; y0: number; x1: number; y1: number }[] = [];
      const ordered = [...refs.values()].sort((a, b) => Number(!!stateOf(b.zone.id)?.selected || b.hover) - Number(!!stateOf(a.zone.id)?.selected || a.hover) || b.area - a.area);
      for (const r of ordered) {
        const sel = !!stateOf(r.zone.id)?.selected;
        const detail = sel || r.hover || (!compact && refs.size <= 3);
        r.subEl.style.display = detail ? "block" : "none";
        r.label.style.zIndex = r.hover || sel ? "3" : "1";
        placeLabel(r.label, r.anchor, w, h, true);
        if (r.label.style.visibility === "hidden") continue;
        tmp.copy(r.anchor).project(camera);
        const px = Math.max(r.label.offsetWidth / 2 + 4, Math.min(w - r.label.offsetWidth / 2 - 4, ((tmp.x + 1) / 2) * w));
        const py = ((1 - tmp.y) / 2) * h;
        const hw = r.label.offsetWidth / 2 + 1;
        const hh = r.label.offsetHeight / 2 + 1;
        const bx = { x0: px - hw, y0: py - hh, x1: px + hw, y1: py + hh };
        const clash = placed.some((o) => bx.x0 < o.x1 && bx.x1 > o.x0 && bx.y0 < o.y1 && bx.y1 > o.y0);
        if (clash && !sel && !r.hover) r.label.style.visibility = "hidden";
        else placed.push(bx);
        for (const ex of r.extras) {
          placeLabel(ex.el, ex.anchor, w, h, true);
          if (ex.el.style.visibility === "hidden") continue;
          tmp.copy(ex.anchor).project(camera);
          const ew = ex.el.offsetWidth / 2 + 1;
          const eh = ex.el.offsetHeight / 2 + 1;
          const ex0 = Math.max(ex.el.offsetWidth / 2 + 4, Math.min(w - ex.el.offsetWidth / 2 - 4, ((tmp.x + 1) / 2) * w));
          const ey0 = ((1 - tmp.y) / 2) * h;
          const eb = { x0: ex0 - ew, y0: ey0 - eh, x1: ex0 + ew, y1: ey0 + eh };
          if (placed.some((o) => eb.x0 < o.x1 && eb.x1 > o.x0 && eb.y0 < o.y1 && eb.y1 > o.y0)) ex.el.style.visibility = "hidden";
          else placed.push(eb);
        }
      }
      for (const x of extra) {
        placeLabel(x.el, x.pos, w, h);
        x.el.style.visibility = "hidden"; // label gerbang/FOH disembunyikan agar tidak menimpa label zona
      }
    }

    renderer.render(scene, camera);
  };

  const onLost = (e: Event) => {
    e.preventDefault();
    handlers.onError?.("webgl-context-lost");
  };
  canvas.addEventListener("webglcontextlost", onLost);

  /* ---------------- api ---------------- */
  // Hanya bentuk layout + judul yang memicu build ulang. Angka tiket terjual tidak (crowd tidak terkait penjualan).
  const sigOf = (i: Scene3DInput) => i.layout.signature + "|" + i.title;

  const api: VenueSceneApi = {
    update(next) {
      input = next;
      const g = sigOf(next);
      if (g !== geomSig) {
        const first = geomSig === "";
        const regeo = true;
        geomSig = g;
        const wasFpv = mode === "fpv" || mode === "to-fpv";
        if (regeo && wasFpv) {
          mode = "overview";
          tween = null;
          backBtn.style.display = "none";
          zoneChip.style.display = "none";
          controls.enabled = true;
          setLabelsVisible(true);
        }
        build();
        if (first || (regeo && !wasFpv) || (regeo && wasFpv)) {
          resize();
          placeOverview();
        }
      }
      applyState();
    },
    enterZone(zoneId) {
      const zone = layout.zones.find((z) => z.id === zoneId);
      if (!zone) return;
      if (lastHit && lastHit.zoneId === zoneId) {
        enterAt(zoneId, lastHit.p.clone());
        return;
      }
      const [x, y, z] = seatPoint(layout, zone);
      enterAt(zoneId, new THREE.Vector3(x, y - 1.62, z));
    },
    focusZone(zoneId) {
      focusId = zoneId;
      if (!zoneId || lastHit?.zoneId !== zoneId) lastHit = null;
      applyState();
    },
    exit: exitFpv,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      clearTimeout(noteTimer);
      ro.disconnect();
      io.disconnect();
      controls.dispose();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
      canvas.removeEventListener("pointermove", onHover);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("webglcontextlost", onLost);
      disposeWorld();
      renderer.dispose();
      renderer.forceContextLoss();
      container.textContent = "";
    },
  };

  applyQuality();
  api.update(input);
  resize();
  placeOverview();
  raf = requestAnimationFrame(loop);
  handlers.onReady?.();
  return api;
}
