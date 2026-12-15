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
import { arcPoint, arcRowAt, arcRowHeight, seatPoint, type GenLayout, type GenZone, type Scene3DInput, type ZoneState } from "../venueGenerator";

export type SceneHandlers = {
  /** Kamera mulai menuju first-person di zona ini. */
  onEnterZone?: (zoneId: string) => void;
  /** Kamera mulai kembali ke overview. */
  onOverview?: () => void;
  onReady?: () => void;
  onError?: (message: string) => void;
};
export type VenueSceneApi = {
  update: (input: Scene3DInput) => void;
  enterZone: (zoneId: string) => void;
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

type Cand = { x: number; y: number; z: number };

function zoneGeometry(layout: GenLayout, zone: GenZone) {
  const tread: number[] = [];
  const riser: number[] = [];
  const ring = layout.ring;
  for (const p of zone.parts) {
    if (p.type === "rect") {
      const { x0, x1, z0, z1, y } = p;
      quad(tread, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]);
      quad(riser, [x0, 0, z0], [x1, 0, z0], [x1, y, z0], [x0, y, z0]);
      quad(riser, [x0, 0, z1], [x1, 0, z1], [x1, y, z1], [x0, y, z1]);
      quad(riser, [x0, 0, z0], [x0, 0, z1], [x0, y, z1], [x0, y, z0]);
      quad(riser, [x1, 0, z0], [x1, 0, z1], [x1, y, z1], [x1, y, z0]);
      continue;
    }
    const K = Math.max(4, Math.ceil((p.t1 - p.t0) / 0.05));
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
        quad(tread, [ax, h, az], [bx, h, bz], [cx, h, cz], [dx, h, dz]);
        quad(riser, [ax, hp, az], [bx, hp, bz], [bx, h, bz], [ax, h, az]);
        if (r === p.rows - 1) quad(riser, [dx, 0, dz], [cx, 0, cz], [cx, h, cz], [dx, h, dz]);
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
  geo.setAttribute("position", new THREE.Float32BufferAttribute([...tread, ...riser], 3));
  geo.addGroup(0, tread.length / 3, 0);
  geo.addGroup(tread.length / 3, riser.length / 3, 1);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Titik anchor label (di atas bagian pertama zona) dan posisi tengah. */
function zoneAnchor(layout: GenLayout, zone: GenZone): V3 {
  const p = zone.parts[0];
  if (p.type === "rect") return [(p.x0 + p.x1) / 2, p.y + 1.4, (p.z0 + p.z1) / 2];
  const sm = (p.s0 + p.s1) / 2;
  const tm = (p.t0 + p.t1) / 2;
  const [x, z] = arcPoint(layout.ring, tm, sm);
  return [x, arcRowHeight(p, arcRowAt(p, sm)) + 1.6, z];
}

/** Kandidat posisi penonton: berdiri (lantai) atau satu per baris tribun. */
function crowdCandidates(layout: GenLayout, zone: GenZone, seed: number): Cand[] {
  const out: Cand[] = [];
  const rnd = rng(seed);
  for (const p of zone.parts) {
    if (p.type === "rect") {
      const step = 0.85;
      for (let x = p.x0 + 0.7; x <= p.x1 - 0.7; x += step) {
        for (let z = p.z0 + 0.7; z <= p.z1 - 0.7; z += step) {
          out.push({ x: x + (rnd() - 0.5) * 0.4, y: p.y, z: z + (rnd() - 0.5) * 0.4 });
        }
      }
      continue;
    }
    const K = Math.max(8, Math.ceil((p.t1 - p.t0) / 0.02));
    for (let r = 0; r < p.rows; r++) {
      const sm = p.s0 + ((p.s1 - p.s0) * (r + 0.55)) / p.rows;
      const h = arcRowHeight(p, r);
      const pts: [number, number][] = [];
      let len = 0;
      const cum: number[] = [0];
      for (let k = 0; k <= K; k++) {
        pts.push(arcPoint(layout.ring, p.t0 + ((p.t1 - p.t0) * k) / K, sm));
        if (k > 0) {
          len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
          cum.push(len);
        }
      }
      const n = Math.floor(len / 1.0);
      let k = 0;
      for (let i = 0; i < n; i++) {
        const target = ((i + 0.5) / n) * len;
        while (k < cum.length - 2 && cum[k + 1] < target) k++;
        const f = (target - cum[k]) / Math.max(1e-6, cum[k + 1] - cum[k]);
        out.push({ x: pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, y: h, z: pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f });
      }
    }
  }
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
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
  container.style.background = "#0b1211";
  container.style.userSelect = "none";
  (container.style as CSSStyleDeclaration & { webkitUserSelect?: string }).webkitUserSelect = "none";

  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;outline:none;touch-action:none";
  container.appendChild(canvas);

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

  const scene = new THREE.Scene();
  const BG = new THREE.Color("#0b1211");
  scene.background = BG;
  scene.fog = new THREE.Fog(BG, 190, 420);

  const OVERVIEW_FOV = 30;
  const FPV_FOV = 68;
  const camera = new THREE.PerspectiveCamera(OVERVIEW_FOV, 1, 0.3, 700);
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

  scene.add(new THREE.HemisphereLight(0xdfe7ff, 0x2a3d37, 1.6));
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
  let people: { x: number; y: number; z: number; m: THREE.Matrix4 }[] = [];
  let bodies: THREE.InstancedMesh | null = null;
  let heads: THREE.InstancedMesh | null = null;
  let geomSig = "";
  let crowdSig = "";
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
    people = [];
    bodies = null;
    heads = null;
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
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), std("#16221f", { roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    world.add(ground);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(bw.x1 - bw.x0, bw.z1 - bw.z0), std("#182623", { roughness: 0.95 }));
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
      const g = new THREE.CylinderGeometry(5.4, 0.1, len, 14, 1, true);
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
    L.zones.forEach((zone, zi) => {
      const geo = zoneGeometry(L, zone);
      const top = std(zone.fill, { emissive: zone.fill, emissiveIntensity: 0.14, roughness: 0.78 });
      const side = std(new THREE.Color(zone.fill).multiplyScalar(0.42), { roughness: 0.9 });
      const mesh = new THREE.Mesh(geo, [top, side]);
      mesh.castShadow = !low;
      mesh.receiveShadow = true;
      mesh.userData.zoneId = zone.id;
      world.add(mesh);
      pickables.push(mesh);
      const [ax, ay, az] = zoneAnchor(L, zone);
      const anchor = new THREE.Vector3(ax, ay, az);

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
      const nameEl = el("div", "font-weight:800;font-size:10px;letter-spacing:.06em;color:#fff", zone.label.toUpperCase());
      const subEl = el("div", "font-weight:600;font-size:9px;color:rgba(255,248,234,.82)");
      const badge = el("div", "position:absolute;right:-8px;top:-9px;min-width:19px;height:19px;border-radius:10px;background:#F59E0B;color:#1F2937;font-weight:800;font-size:11px;display:none;align-items:center;justify-content:center;padding:0 5px;box-sizing:border-box");
      label.append(nameEl, subEl, badge);
      labelsLayer.appendChild(label);
      let area = 0;
      for (const p of zone.parts) area += p.type === "rect" ? (p.x1 - p.x0) * (p.z1 - p.z0) : (p.t1 - p.t0) * (p.s1 - p.s0);
      refs.set(zone.id, { zone, mesh, top, side, anchor, label, nameEl, subEl, badgeEl: badge, pin, area, phase: zi * 1.7 });
    });

    /* ----- penonton: terisi sebanding dengan tiket terjual ----- */
    const budget = low ? 600 : 2200;
    const perZone: { c: Cand[]; fill: number; zone: GenZone }[] = [];
    let want = 0;
    L.zones.forEach((zone, zi) => {
      const stt = input.states.find((s) => s.id === zone.id);
      const sold = stt && stt.kuota > 0 ? Math.min(1, stt.terjual / stt.kuota) : 0;
      const c = crowdCandidates(L, zone, zi * 977 + 13);
      perZone.push({ c, fill: sold, zone });
      want += c.length * sold;
    });
    const k = want > budget ? budget / want : 1;
    const picked: { x: number; y: number; z: number; zone: GenZone }[] = [];
    for (const pz of perZone) for (const c of pz.c.slice(0, Math.round(pz.c.length * pz.fill * k))) picked.push({ ...c, zone: pz.zone });
    if (picked.length) {
      const bodyG = new THREE.CylinderGeometry(0.19, 0.24, 1.15, 6);
      bodyG.translate(0, 0.62, 0);
      const headG = new THREE.IcosahedronGeometry(0.16, 0);
      headG.translate(0, 1.45, 0);
      bodies = new THREE.InstancedMesh(bodyG, std("#ffffff", { roughness: 0.95 }), picked.length);
      heads = new THREE.InstancedMesh(headG, std("#ffffff", { roughness: 0.9 }), picked.length);
      const rnd = rng(99);
      const col = new THREE.Color();
      const skin = [new THREE.Color("#e6c4a0"), new THREE.Color("#c99973"), new THREE.Color("#8d5b3d")];
      picked.forEach((p, i) => {
        const s = 0.9 + rnd() * 0.2;
        const m = new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28), new THREE.Vector3(s, s, s));
        people.push({ x: p.x, y: p.y, z: p.z, m });
        bodies!.setMatrixAt(i, m);
        heads!.setMatrixAt(i, m);
        col.set(p.zone.fill).lerp(new THREE.Color(0x222a30), 0.5 + rnd() * 0.3);
        bodies!.setColorAt(i, col);
        heads!.setColorAt(i, skin[Math.floor(rnd() * skin.length)]);
      });
      bodies.frustumCulled = false;
      heads.frustumCulled = false;
      world.add(bodies, heads);
    }
  }

  /* ---------------- status dinamis ---------------- */
  const grey = new THREE.Color("#8a929c");
  function applyState() {
    for (const s of input.states) {
      const r = refs.get(s.id);
      if (!r) continue;
      const base = new THREE.Color(r.zone.fill);
      if (!s.available) base.lerp(grey, 0.72).multiplyScalar(0.62);
      r.top.color.copy(base);
      r.top.emissive.copy(s.available ? new THREE.Color(r.zone.fill) : new THREE.Color("#000000"));
      r.top.emissiveIntensity = s.selected ? 0.5 : 0.14;
      r.side.color.copy(new THREE.Color(s.available ? r.zone.fill : "#6b7280").multiplyScalar(0.42));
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
    const R = Math.hypot(halfW, halfD) * (camera.aspect < 1.25 ? 0.8 : 0.58);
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
  function setNearbyHidden(cx: number, cz: number, radius: number) {
    if (!bodies || !heads) return;
    const m = new THREE.Matrix4();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    people.forEach((p, i) => {
      const near = radius > 0 && Math.hypot(p.x - cx, p.z - cz) < radius;
      m.copy(near ? zero : p.m);
      bodies!.setMatrixAt(i, m);
      heads!.setMatrixAt(i, m);
    });
    bodies.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
  }

  function enterAt(zoneId: string, eyeIn: THREE.Vector3) {
    const r = refs.get(zoneId);
    if (!r) return;
    // jangan taruh kamera di dalam meja FOH
    const eye = eyeIn.clone();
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
      eye.set(sx, sy, sz);
      a = aim(eye, look);
    }
    fpv.yaw0 = a.yaw;
    fpv.yaw = a.yaw;
    fpv.pitch = Math.max(-0.2, Math.min(0.35, a.pitch));
    fpv.fov = FPV_FOV;
    mode = "to-fpv";
    setLabelsVisible(false);
    for (const x of refs.values()) x.pin.visible = false;
    zoneChip.textContent = r.zone.label;
    backBtn.style.display = "block";
    zoneChip.style.display = "block";
    flashNote(FPV_NOTE, 6000);
    setNearbyHidden(0, 0, 0);
    startTween(eye, eulerQ(fpv.yaw, fpv.pitch), FPV_FOV, 1100, () => {
      mode = "fpv";
      setNearbyHidden(eye.x, eye.z, 3.2);
    });
    handlers.onEnterZone?.(zoneId);
  }

  function exitFpv() {
    if (mode !== "fpv" && mode !== "to-fpv") return;
    mode = "to-overview";
    backBtn.style.display = "none";
    zoneChip.style.display = "none";
    setNearbyHidden(0, 0, 0);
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
    if (!id || !hit) return;
    enterAt(id, new THREE.Vector3(hit.point.x, hit.point.y + 1.62, hit.point.z));
  };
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
        applyState();
        resize();
        slow = -9999;
      }
    }

    if (tween) {
      const k = Math.min(1, (now - tween.t0) / tween.dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      camera.position.lerpVectors(tween.fp, tween.tp, e);
      camera.quaternion.slerpQuaternions(tween.fq, tween.tq, e);
      camera.fov = tween.ff + (tween.tf - tween.ff) * e;
      camera.updateProjectionMatrix();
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
    for (const b of beams) {
      tmp.set(b.base.x + Math.sin(t * 0.55 + b.i * 1.3) * 20, b.base.y, b.base.z + Math.cos(t * 0.4 + b.i) * 10);
      b.g.lookAt(tmp);
    }
    for (const r of refs.values()) {
      const s = stateOf(r.zone.id);
      if (!s) continue;
      if (s.selected) {
        r.top.emissiveIntensity = 0.5 + Math.sin(t * 3) * 0.12;
        r.pin.position.y = r.anchor.y + 0.2 + Math.sin(t * 3.2) * 0.3;
        r.pin.rotation.y = t * 1.4;
      } else if (s.available && s.kuota > 0 && s.sisa / s.kuota <= 0.15) {
        r.top.emissiveIntensity = 0.2 + (Math.sin(t * 2.2 + r.phase) * 0.5 + 0.5) * 0.28;
      }
    }

    if (mode === "overview" || mode === "to-overview") {
      const w = container.clientWidth;
      const h = container.clientHeight;
      const compact = w < 480;
      const placed: { x0: number; y0: number; x1: number; y1: number }[] = [];
      const ordered = [...refs.values()].sort((a, b) => Number(!!stateOf(b.zone.id)?.selected) - Number(!!stateOf(a.zone.id)?.selected) || b.area - a.area);
      for (const r of ordered) {
        const sel = !!stateOf(r.zone.id)?.selected;
        r.subEl.style.display = compact && !sel ? "none" : "block";
        placeLabel(r.label, r.anchor, w, h, true);
        if (r.label.style.visibility === "hidden") continue;
        tmp.copy(r.anchor).project(camera);
        const px = Math.max(r.label.offsetWidth / 2 + 4, Math.min(w - r.label.offsetWidth / 2 - 4, ((tmp.x + 1) / 2) * w));
        const py = ((1 - tmp.y) / 2) * h;
        const hw = r.label.offsetWidth / 2 + 1;
        const hh = r.label.offsetHeight / 2 + 1;
        const bx = { x0: px - hw, y0: py - hh, x1: px + hw, y1: py + hh };
        const clash = placed.some((o) => bx.x0 < o.x1 && bx.x1 > o.x0 && bx.y0 < o.y1 && bx.y1 > o.y0);
        if (clash && !sel) r.label.style.visibility = "hidden";
        else placed.push(bx);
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
  const sigOf = (i: Scene3DInput) => [i.layout.signature + "|" + i.title, i.states.map((s) => `${s.id}:${s.terjual}/${s.kuota}`).join(";")] as const;

  const api: VenueSceneApi = {
    update(next) {
      input = next;
      const [g, c] = sigOf(next);
      if (g !== geomSig || c !== crowdSig) {
        const first = geomSig === "";
        const regeo = g !== geomSig;
        geomSig = g;
        crowdSig = c;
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
        if (!regeo && mode === "fpv") setNearbyHidden(camera.position.x, camera.position.z, 3.2);
      }
      applyState();
    },
    enterZone(zoneId) {
      const zone = layout.zones.find((z) => z.id === zoneId);
      if (!zone) return;
      const [x, y, z] = seatPoint(layout, zone);
      enterAt(zoneId, new THREE.Vector3(x, y, z));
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
