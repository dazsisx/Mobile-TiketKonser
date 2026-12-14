/**
 * Denah venue 3D (three.js), semi-realistis low-poly.
 *
 * Satu file ini dipakai website (di-import langsung) dan mobile (di-bundle jadi
 * HTML untuk WebView, lihat scripts/venue3d). Isinya TIDAK bergantung pada
 * React / React Native: input berupa JSON (Scene3DInput dari utils/venueMapping),
 * output berupa callback saat zona diketuk.
 *
 * Bentuk 3D dibuat dari path SVG denah yang sama dengan denah 2D, jadi denah
 * 2D dan 3D selalu cocok untuk preset mana pun maupun denah otomatis.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Scene3DInput, Zone3DInput, ZoneRole } from "../venueMapping";

export type ViewName = "reset" | "top" | "stage";
export type SceneHandlers = {
  onPick?: (zoneId: string, tierId: number | null) => void;
  onReady?: () => void;
  onError?: (message: string) => void;
};
export type VenueSceneApi = {
  update: (input: Scene3DInput) => void;
  setView: (view: ViewName) => void;
  dispose: () => void;
};
export type SceneOptions = { quality?: "auto" | "high" | "low" };

const S = 0.1; // 1 unit denah = 0.1 unit dunia
type P2 = [number, number];

/* ------------------------------------------------------------------ */
/* Geometri 2D                                                         */
/* ------------------------------------------------------------------ */

/** Parse path SVG (M L Q Z huruf besar) jadi poligon-poligon (satuan denah). */
export function parsePath(d: string): P2[][] {
  const tokens = d.match(/[MLQZmlqz]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  const polys: P2[][] = [];
  let cur: P2[] = [];
  let i = 0;
  let cmd = "";
  const num = () => parseFloat(tokens[i++]);
  const close = () => {
    if (cur.length > 2) polys.push(cur);
    cur = [];
  };
  while (i < tokens.length) {
    const t = tokens[i];
    if (/[A-Za-z]/.test(t)) {
      cmd = t.toUpperCase();
      i++;
      if (cmd === "Z") close();
      continue;
    }
    if (cmd === "M") {
      close();
      cur.push([num(), num()]);
      cmd = "L";
    } else if (cmd === "L") {
      cur.push([num(), num()]);
    } else if (cmd === "Q") {
      const [cx, cy, x, y] = [num(), num(), num(), num()];
      const [x0, y0] = cur[cur.length - 1] ?? [x, y];
      for (let s = 1; s <= 8; s++) {
        const k = s / 8;
        const a = (1 - k) * (1 - k);
        const b = 2 * (1 - k) * k;
        const c = k * k;
        cur.push([a * x0 + b * cx + c * x, a * y0 + b * cy + c * y]);
      }
    } else {
      i++;
    }
  }
  close();
  return polys;
}

const polyArea = (p: P2[]) => {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i];
    const [x2, y2] = p[(i + 1) % p.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a) / 2;
};

function polyCentroid(p: P2[]): P2 {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i];
    const [x2, y2] = p[(i + 1) % p.length];
    const f = x1 * y2 - x2 * y1;
    a += f;
    cx += (x1 + x2) * f;
    cy += (y1 + y2) * f;
  }
  if (Math.abs(a) < 1e-6) return p[0];
  return [cx / (3 * a), cy / (3 * a)];
}

function inside(p: P2[], x: number, y: number) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i];
    const [xj, yj] = p[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function bbox(polys: P2[][]) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of polys) for (const [x, y] of p) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1 };
}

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

/* ------------------------------------------------------------------ */
/* Model tinggi zona                                                   */
/* ------------------------------------------------------------------ */

type Terrain = { base: number; slope: number; ux: number; uz: number; ref: number };

const BASE: Record<ZoneRole, number> = { front: 0.35, floor: 0.22, lounge: 1.0, side: 0.6, back: 1.3 };
const RISE: Record<ZoneRole, number> = { front: 0, floor: 0, lounge: 0, side: 3.4, back: 2.4 };

/** Tribun miring: naik ke arah menjauhi panggung / ke sisi luar. */
function terrainFor(zone: Zone3DInput, polys: P2[][], cx: number): Terrain {
  const base = BASE[zone.role];
  const rise = RISE[zone.role];
  const bb = bbox(polys);
  const wx0 = (bb.x0 - cx) * S;
  const wx1 = (bb.x1 - cx) * S;
  const wz0 = bb.y0 * S;
  const wz1 = bb.y1 * S;
  let ux = 0;
  let uz = 1;
  if (zone.role === "side") {
    const mid = (wx0 + wx1) / 2;
    if (Math.abs(mid) > 9) {
      ux = Math.sign(mid);
      uz = 0;
    }
  }
  if (rise === 0) return { base, slope: 0, ux, uz, ref: 0 };
  const corners: P2[] = [[wx0, wz0], [wx1, wz0], [wx0, wz1], [wx1, wz1]];
  const proj = corners.map(([x, z]) => x * ux + z * uz);
  const ref = Math.min(...proj);
  const span = Math.max(4, Math.max(...proj) - ref);
  return { base, slope: rise / span, ux, uz, ref };
}

const heightAt = (t: Terrain, wx: number, wz: number) => t.base + Math.max(0, t.slope * (wx * t.ux + wz * t.uz - t.ref));

/* ------------------------------------------------------------------ */
/* Tekstur                                                             */
/* ------------------------------------------------------------------ */

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  draw(g);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function stepsTexture() {
  return canvasTex(8, 64, (g) => {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 8, 64);
    g.fillStyle = "#b9b9b9";
    g.fillRect(0, 44, 8, 20); // alur tiap baris tribun
    g.fillStyle = "#e6e6e6";
    g.fillRect(0, 36, 8, 8);
  });
}

function ledTexture(title: string) {
  return canvasTex(1024, 384, (g) => {
    const gr = g.createLinearGradient(0, 0, 1024, 384);
    gr.addColorStop(0, "#0f3d38");
    gr.addColorStop(0.55, "#1b6b60");
    gr.addColorStop(1, "#f59e0b");
    g.fillStyle = gr;
    g.fillRect(0, 0, 1024, 384);
    g.globalAlpha = 0.16;
    g.fillStyle = "#fff";
    for (let i = 0; i < 12; i++) g.fillRect(i * 96 + 20, 0, 34, 384);
    g.globalAlpha = 1;
    for (let y = 0; y < 384; y += 6) {
      g.fillStyle = "rgba(0,0,0,0.16)";
      g.fillRect(0, y, 1024, 2);
    }
    const raw = (title || "LIVE IN CONCERT").toUpperCase();
    const text = raw.length > 26 ? `${raw.slice(0, 25).trimEnd()}…` : raw;
    let size = 112;
    g.font = `800 ${size}px system-ui, "Segoe UI", Arial, sans-serif`;
    while (g.measureText(text).width > 900 && size > 40) {
      size -= 6;
      g.font = `800 ${size}px system-ui, "Segoe UI", Arial, sans-serif`;
    }
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = "rgba(0,0,0,0.45)";
    g.shadowBlur = 18;
    g.fillStyle = "#fff8ea";
    g.fillText(text, 512, 176);
    g.shadowBlur = 0;
    g.font = "700 30px system-ui, Arial, sans-serif";
    g.fillStyle = "rgba(255,248,234,0.8)";
    g.fillText("L I V E   I N   C O N C E R T", 512, 292);
  });
}

function glowTexture() {
  return canvasTex(256, 256, (g) => {
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, "rgba(255,200,120,0.55)");
    r.addColorStop(0.5, "rgba(255,160,90,0.16)");
    r.addColorStop(1, "rgba(255,160,90,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
  });
}

/* ------------------------------------------------------------------ */
/* DOM kecil: label, tombol tampilan, petunjuk                          */
/* ------------------------------------------------------------------ */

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

type ZoneRef = {
  zone: Zone3DInput;
  meshes: THREE.Mesh[];
  top: THREE.MeshStandardMaterial;
  anchor: THREE.Vector3;
  label: HTMLDivElement | null;
  nameEl: HTMLDivElement | null;
  subEl: HTMLDivElement | null;
  badgeEl: HTMLDivElement | null;
  pin: THREE.Group;
  outline: THREE.LineLoop[];
  phase: number;
  area: number;
};

export function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */

export function createVenueScene(container: HTMLElement, initial: Scene3DInput, handlers: SceneHandlers = {}, opts: SceneOptions = {}): VenueSceneApi {
  let input = initial;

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
  canvas.style.cssText = "display:block;width:100%;height:100%;outline:none";
  container.appendChild(canvas);

  const applyQuality = () => {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : 2));
    renderer.shadowMap.enabled = !low;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    if (sun) sun.castShadow = !low;
    for (const m of materials) m.needsUpdate = true;
  };
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;

  const scene = new THREE.Scene();
  const BG = new THREE.Color("#0b1211");
  scene.background = BG;
  scene.fog = new THREE.Fog(BG, 140, 300);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 600);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.rotateSpeed = 0.7;
  controls.zoomSpeed = 0.9;
  controls.screenSpacePanning = false;
  controls.minPolarAngle = 0.12;
  controls.maxPolarAngle = Math.PI * 0.43;
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

  // cahaya
  scene.add(new THREE.HemisphereLight(0xdfe7ff, 0x2a3d37, 1.7));
  const sun: THREE.DirectionalLight = new THREE.DirectionalLight(0xfff1d6, 1.35);
  sun.position.set(24, 70, 70);
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0004;
  sun.shadow.radius = 4;
  scene.add(sun);
  scene.add(sun.target);
  const wash = new THREE.PointLight(0xffa24a, 900, 120, 1.6);
  scene.add(wash);

  const materials = new Set<THREE.Material>();
  const track = <M extends THREE.Material>(m: M) => {
    materials.add(m);
    return m;
  };

  let world = new THREE.Group();
  scene.add(world);
  const refs = new Map<string, ZoneRef>();
  const pickables: THREE.Object3D[] = [];
  const labelsLayer = el("div", "position:absolute;inset:0;pointer-events:none;overflow:hidden");
  container.appendChild(labelsLayer);
  let beams: { g: THREE.Group; base: THREE.Vector3; i: number }[] = [];
  let geomSig = "";
  let crowdSig = "";
  let center = new THREE.Vector3();
  let radius = 80;
  let stageFront = 0;
  let stageCenterX = 0;

  /* ---------------- HUD ---------------- */
  const hud = el("div", "position:absolute;left:10px;bottom:10px;display:flex;gap:6px;pointer-events:auto;font:600 12px system-ui,-apple-system,'Segoe UI',Arial,sans-serif");
  const mkBtn = (text: string, view: ViewName) => {
    const b = el("button", "all:unset;box-sizing:border-box;cursor:pointer;padding:7px 11px;border-radius:999px;background:rgba(15,23,22,.78);color:#fff8ea;border:1px solid rgba(255,248,234,.22);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);letter-spacing:.02em", text);
    b.setAttribute("type", "button");
    b.addEventListener("click", () => api.setView(view));
    return b;
  };
  hud.append(mkBtn("Panggung", "stage"), mkBtn("Atas", "top"), mkBtn("Reset", "reset"));
  container.appendChild(hud);
  const hint = el("div", "position:absolute;right:10px;top:10px;padding:6px 10px;border-radius:999px;background:rgba(15,23,22,.72);color:rgba(255,248,234,.85);font:500 11px system-ui,-apple-system,'Segoe UI',Arial,sans-serif;pointer-events:none;transition:opacity .6s", "Geser: putar · Cubit: zoom");
  container.appendChild(hint);
  const hideHint = () => {
    hint.style.opacity = "0";
  };
  controls.addEventListener("start", hideHint);
  setTimeout(hideHint, 6000);

  /* ---------------- bangun dunia ---------------- */
  function disposeWorld() {
    scene.remove(world);
    world.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      const list = Array.isArray(mat) ? mat : mat ? [mat] : [];
      for (const x of list) {
        const mm = x as THREE.MeshStandardMaterial;
        mm.map?.dispose();
        x.dispose();
        materials.delete(x);
      }
    });
    labelsLayer.textContent = "";
    refs.clear();
    pickables.length = 0;
    beams = [];
  }

  const std = (color: THREE.ColorRepresentation, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => track(new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05, ...o, color }));

  function box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, cast = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h / 2, z);
    m.castShadow = cast && !low;
    m.receiveShadow = true;
    return m;
  }

  function extrude(poly: P2[], cx: number, topY: number, shape: (wx: number, wz: number) => number, mats: THREE.Material[]) {
    const pts = poly.map(([x, y]) => new THREE.Vector2((x - cx) * S, -y * S));
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: topY, bevelEnabled: false, steps: 1 });
    geo.rotateX(-Math.PI / 2); // shape (x, -z) -> dunia (x, z); extrude naik ke +y
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > topY / 2) pos.setY(i, shape(pos.getX(i), pos.getZ(i)));
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return new THREE.Mesh(geo, mats);
  }

  function build() {
    disposeWorld();
    world = new THREE.Group();
    scene.add(world);

    const L = input.layout;
    const cx = L.width / 2;
    const zonesPolys = input.zones.map((z) => parsePath(z.d));
    const stagePolys = parsePath(L.stage.d);
    const allBB = bbox([...zonesPolys.flat(), ...stagePolys]);
    const wz0 = allBB.y0 * S;
    const wz1 = Math.max(allBB.y1, L.height) * S;
    center = new THREE.Vector3(0, 0, (wz0 + wz1) / 2 + 3);
    radius = Math.max(((allBB.x1 - allBB.x0) * S) / 1.6, (wz1 - wz0) * 0.75, 40);

    // lantai
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), std("#16221f", { roughness: 1 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    world.add(floor);
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry((allBB.x1 - allBB.x0) * S + 16, (wz1 - wz0) + 14),
      std("#1c2c28", { roughness: 0.95 }),
    );
    plate.rotation.x = -Math.PI / 2;
    plate.position.set(0, 0.01, (wz0 + wz1) / 2);
    plate.receiveShadow = true;
    world.add(plate);

    // panggung
    const stageH = 1.9;
    const sbb = bbox(stagePolys);
    const sx0 = (sbb.x0 - cx) * S;
    const sx1 = (sbb.x1 - cx) * S;
    const sz0 = sbb.y0 * S;
    const sz1 = sbb.y1 * S;
    stageFront = sz1;
    stageCenterX = (sx0 + sx1) / 2;
    const stageTop = std("#1a2128", { roughness: 0.55, metalness: 0.35 });
    const stageSide = std("#0e1318", { roughness: 0.7, metalness: 0.2 });
    for (const poly of stagePolys) {
      const m = extrude(poly, cx, stageH, () => stageH, [stageTop, stageSide]);
      m.castShadow = !low;
      m.receiveShadow = true;
      world.add(m);
    }
    // strip LED di tepi depan panggung
    const edge = new THREE.Mesh(new THREE.BoxGeometry(sx1 - sx0 - 2, 0.16, 0.16), new THREE.MeshBasicMaterial({ color: 0xffc46b }));
    edge.position.set(stageCenterX, stageH + 0.08, sz1 - 0.2);
    world.add(edge);

    // layar LED
    const ledW = Math.max(14, (sx1 - sx0) * 0.78);
    const ledH = ledW * 0.34;
    const led = new THREE.Mesh(new THREE.PlaneGeometry(ledW, ledH), new THREE.MeshBasicMaterial({ map: ledTexture(input.title), toneMapped: false }));
    led.position.set(stageCenterX, stageH + 0.6 + ledH / 2, sz0 + 0.7);
    world.add(led);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(ledW + 0.5, ledH + 0.5, 0.3), std("#0a0e11", { roughness: 0.4, metalness: 0.5 }));
    frame.position.set(led.position.x, led.position.y, led.position.z - 0.25);
    world.add(frame);

    // truss + lampu
    const trussY = stageH + ledH + 2.4;
    const trussMat = std("#2b333c", { roughness: 0.35, metalness: 0.8 });
    const trussZ = sz1 - 2.4;
    world.add(box(sx1 - sx0 + 1, 0.45, 0.45, trussMat, stageCenterX, trussY, trussZ));
    for (const sx of [sx0 + 0.4, sx1 - 0.4]) world.add(box(0.4, trussY - stageH, 0.4, trussMat, sx, stageH, trussZ));
    const colors = [0xffd27a, 0x5fe0c9, 0xff7aa8, 0xffd27a, 0x7aa8ff, 0x5fe0c9];
    const nLights = low ? 4 : 6;
    for (let i = 0; i < nLights; i++) {
      const lx = sx0 + ((i + 0.5) / nLights) * (sx1 - sx0);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.5, 8), std("#11161b", { metalness: 0.6 }));
      head.position.set(lx, trussY - 0.5, trussZ + 0.3);
      world.add(head);
      if (!low || i % 2 === 0) {
        const len = 52;
        const g = new THREE.CylinderGeometry(4.2, 0.08, len, 14, 1, true);
        g.translate(0, len / 2, 0);
        g.rotateX(Math.PI / 2);
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: colors[i % colors.length], transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
        const grp = new THREE.Group();
        grp.position.copy(head.position);
        grp.add(m);
        world.add(grp);
        beams.push({ g: grp, base: new THREE.Vector3(lx, 0.4, trussZ + 36 + (i % 2) * 8), i });
      }
    }
    wash.position.set(stageCenterX, stageH + 7, sz1 + 6);
    wash.distance = 150;
    const glow = new THREE.Mesh(new THREE.PlaneGeometry((sx1 - sx0) * 2.1, 52), new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(stageCenterX, 0.05, sz1 + 22);
    world.add(glow);

    // menara speaker (blok tinggi di sisi panggung) + blok lain
    const speakerMat = std("#10151a", { roughness: 0.6, metalness: 0.3 });
    for (const r of L.stage.blocks ?? []) {
      if (r.h < 20) continue;
      world.add(box(r.w * S, 7, r.h * S * 0.8, speakerMat, (r.x + r.w / 2 - cx) * S, 0, (r.y + r.h / 2) * S));
    }
    const deskMat = std("#1f2933", { roughness: 0.6, metalness: 0.25 });
    for (const r of L.blocks ?? []) {
      const bx = (r.x + r.w / 2 - cx) * S;
      const bz = (r.y + r.h / 2) * S;
      if (r.label) {
        world.add(box(r.w * S, 1.5, r.h * S, deskMat, bx, 0, bz));
        const lab = el("div", "position:absolute;transform:translate(-50%,-50%);padding:2px 6px;border-radius:5px;background:rgba(15,23,22,.78);color:#e5e7eb;font:700 9px system-ui,Arial,sans-serif;letter-spacing:.12em;white-space:nowrap;will-change:transform", r.label.text);
        labelsLayer.appendChild(lab);
        extra.push({ el: lab, pos: new THREE.Vector3(bx, 2.6, bz) });
      } else {
        world.add(box(r.w * S, stageH - 0.8, r.h * S, stageTop, bx, 0, bz));
      }
    }

    // gerbang
    const gateMat = std("#cbd5e1", { roughness: 0.5, metalness: 0.3, emissive: "#94a3b8", emissiveIntensity: 0.15 });
    for (const gt of L.gates) {
      const gx = (gt.x + 44 - cx) * S;
      const gz = (gt.y + 10) * S;
      world.add(box(0.5, 3.6, 0.5, gateMat, gx - 3, 0, gz));
      world.add(box(0.5, 3.6, 0.5, gateMat, gx + 3, 0, gz));
      world.add(box(6.5, 0.6, 0.7, gateMat, gx, 3.6, gz));
      const lab = el("div", "position:absolute;transform:translate(-50%,-50%);padding:2px 7px;border-radius:999px;background:rgba(255,255,255,.9);color:#374151;font:700 9px system-ui,Arial,sans-serif;letter-spacing:.14em;white-space:nowrap;will-change:transform", gt.text);
      labelsLayer.appendChild(lab);
      extra.push({ el: lab, pos: new THREE.Vector3(gx, 5.2, gz) });
    }

    // zona
    const stripe = stepsTexture();
    stripe.wrapS = stripe.wrapT = THREE.RepeatWrapping;
    const crowdItems: { poly: P2[]; zone: Zone3DInput; terrain: Terrain; seed: number }[] = [];
    input.zones.forEach((zone, zi) => {
      const polys = zonesPolys[zi];
      if (!polys.length) return;
      const mapped = zone.tierId !== null;
      const terrain = terrainFor(zone, polys, cx);
      const topY = terrain.base + (RISE[zone.role] ? RISE[zone.role] + 0.2 : 0.01);
      const rows = zone.role === "side" || zone.role === "back" || zone.role === "lounge";
      const map = rows ? stripe.clone() : null;
      if (map) {
        map.needsUpdate = true;
        map.center.set(0, 0);
        map.rotation = Math.atan2(-terrain.ux, -terrain.uz);
        map.repeat.set(1, 1);
      }
      const top = std(zone.fill, { map, emissive: zone.fill, emissiveIntensity: 0.14, roughness: 0.78 });
      const side = std(new THREE.Color(zone.fill).multiplyScalar(0.38), { roughness: 0.9 });
      const ref: ZoneRef = { zone, meshes: [], top, anchor: new THREE.Vector3(), label: null, nameEl: null, subEl: null, badgeEl: null, pin: new THREE.Group(), outline: [], phase: zi * 1.7, area: polys.reduce((a, q) => a + polyArea(q), 0) };
      let big: P2[] = polys[0];
      for (const poly of polys) {
        if (polyArea(poly) > polyArea(big)) big = poly;
        const m = extrude(poly, cx, topY, (wx, wz) => heightAt(terrain, wx, wz), [top, side]);
        m.castShadow = !low;
        m.receiveShadow = true;
        m.userData.zoneId = zone.id;
        world.add(m);
        ref.meshes.push(m);
        if (mapped) pickables.push(m);
        crowdItems.push({ poly, zone, terrain, seed: zi * 131 + polys.indexOf(poly) });
        // garis tepi atas
        const line = new THREE.LineLoop(
          new THREE.BufferGeometry().setFromPoints(poly.map(([x, y]) => new THREE.Vector3((x - cx) * S, heightAt(terrain, (x - cx) * S, y * S) + 0.03, y * S))),
          new THREE.LineBasicMaterial({ color: 0xfff1c9, transparent: true, opacity: 0, fog: false }),
        );
        world.add(line);
        ref.outline.push(line);
      }
      const [ax, ay] = polyCentroid(big);
      const awx = (ax - cx) * S;
      const awz = ay * S;
      ref.anchor.set(awx, heightAt(terrain, awx, awz) + 0.5, awz);

      // penanda terpilih: pin emas melayang
      const pinMat = new THREE.MeshBasicMaterial({ color: 0xffc46b, fog: false });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.7, 10), pinMat);
      cone.rotation.x = Math.PI;
      cone.position.y = 0.85;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), pinMat);
      ball.position.y = 2.2;
      ref.pin.add(cone, ball);
      ref.pin.position.set(awx, ref.anchor.y + 0.2, awz);
      ref.pin.visible = false;
      world.add(ref.pin);

      if (mapped) {
        const lab = el("div", "position:absolute;left:0;top:0;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:1px;padding:3px 7px 4px;border-radius:9px;background:rgba(12,18,17,.74);border:1.5px solid rgba(255,255,255,.18);white-space:nowrap;font-family:system-ui,-apple-system,'Segoe UI',Arial,sans-serif;will-change:transform;line-height:1.15");
        const nameEl = el("div", "font-weight:800;font-size:10px;letter-spacing:.06em;color:#fff", zone.name.toUpperCase());
        const subEl = el("div", "font-weight:600;font-size:9px;color:rgba(255,248,234,.82)");
        const badge = el("div", "position:absolute;right:-8px;top:-9px;min-width:19px;height:19px;border-radius:10px;background:#F59E0B;color:#1F2937;font-weight:800;font-size:11px;display:none;align-items:center;justify-content:center;padding:0 5px;box-sizing:border-box");
        lab.append(nameEl, subEl, badge);
        labelsLayer.appendChild(lab);
        ref.label = lab;
        ref.nameEl = nameEl;
        ref.subEl = subEl;
        ref.badgeEl = badge;
      }
      refs.set(zone.id, ref);
    });

    // penonton: diisi sebanding dengan tiket terjual
    const budget = low ? 450 : 1500;
    type Cand = { x: number; z: number; y: number; zone: Zone3DInput };
    const perZone: { cands: Cand[]; fill: number; seats: boolean }[] = [];
    let want = 0;
    for (const it of crowdItems) {
      const z = it.zone;
      if (z.tierId === null) continue;
      const sold = z.kuota > 0 ? Math.min(1, z.terjual / z.kuota) : 0;
      const standing = z.role === "front" || z.role === "floor";
      const step = standing ? 0.72 : 0.9;
      const bb = bbox([it.poly]);
      const rnd = rng(it.seed + 7);
      const cands: Cand[] = [];
      for (let gx = bb.x0 * S - cx * S; gx <= bb.x1 * S - cx * S; gx += step) {
        for (let gz = bb.y0 * S; gz <= bb.y1 * S; gz += step) {
          const jx = gx + (rnd() - 0.5) * step * 0.5;
          const jz = gz + (rnd() - 0.5) * step * 0.5;
          if (!inside(it.poly, jx / S + cx, jz / S)) continue;
          // jarak aman dari tepi
          const m = 0.45 / S;
          if (!inside(it.poly, jx / S + cx + m, jz / S) || !inside(it.poly, jx / S + cx - m, jz / S) || !inside(it.poly, jx / S + cx, jz / S + m) || !inside(it.poly, jx / S + cx, jz / S - m)) continue;
          cands.push({ x: jx, z: jz, y: heightAt(it.terrain, jx, jz), zone: z });
        }
      }
      for (let i = cands.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [cands[i], cands[j]] = [cands[j], cands[i]];
      }
      perZone.push({ cands, fill: sold, seats: !standing });
      want += cands.length * sold;
    }
    const k = want > budget ? budget / want : 1;
    const people: Cand[] = [];
    for (const pz of perZone) people.push(...pz.cands.slice(0, Math.round(pz.cands.length * pz.fill * k)));
    if (people.length) {
      const bodyG = new THREE.CylinderGeometry(0.17, 0.22, 0.55, 5);
      bodyG.translate(0, 0.3, 0);
      const headG = new THREE.IcosahedronGeometry(0.15, 0);
      headG.translate(0, 0.78, 0);
      const bodies = new THREE.InstancedMesh(bodyG, std("#ffffff", { roughness: 0.95 }), people.length);
      const heads = new THREE.InstancedMesh(headG, std("#e8c9a8", { roughness: 0.9 }), people.length);
      const m4 = new THREE.Matrix4();
      const col = new THREE.Color();
      const rnd = rng(99);
      people.forEach((p, i) => {
        const s = 0.85 + rnd() * 0.3;
        m4.compose(new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28), new THREE.Vector3(s, s, s));
        bodies.setMatrixAt(i, m4);
        heads.setMatrixAt(i, m4);
        col.set(p.zone.fill).lerp(new THREE.Color(0x222a30), 0.55 + rnd() * 0.25);
        bodies.setColorAt(i, col);
      });
      bodies.castShadow = false;
      heads.castShadow = false;
      bodies.frustumCulled = false;
      heads.frustumCulled = false;
      world.add(bodies, heads);
    }
  }

  const extra: { el: HTMLElement; pos: THREE.Vector3 }[] = [];

  /* ---------------- status dinamis ---------------- */
  const grey = new THREE.Color("#8a929c");
  function applyState() {
    for (const z of input.zones) {
      const r = refs.get(z.id);
      if (!r) continue;
      r.zone = z;
      const mapped = z.tierId !== null;
      const base = new THREE.Color(z.fill);
      if (!mapped) base.set("#2a3330");
      else if (!z.available) base.lerp(grey, 0.72).multiplyScalar(0.62);
      r.top.color.copy(base);
      r.top.emissive.copy(mapped && z.available ? new THREE.Color(z.fill) : new THREE.Color("#000000"));
      r.top.emissiveIntensity = z.selected ? 0.55 : 0.14;
      r.pin.visible = z.selected;
      for (const l of r.outline) (l.material as THREE.LineBasicMaterial).opacity = z.selected ? 1 : 0;
      if (r.label && r.nameEl && r.subEl && r.badgeEl) {
        r.nameEl.textContent = z.name.toUpperCase();
        r.subEl.textContent = !z.available ? (input.saleOpen ? "HABIS" : "DITUTUP") : `${rp(z.price)} · sisa ${z.sisa}`;
        r.label.style.opacity = z.available ? "1" : "0.7";
        r.label.style.borderColor = z.selected ? "#F59E0B" : "rgba(255,255,255,.18)";
        r.label.style.background = z.selected ? "rgba(60,38,4,.86)" : "rgba(12,18,17,.74)";
        r.badgeEl.style.display = z.selected && z.qty > 0 ? "flex" : "none";
        r.badgeEl.textContent = String(z.qty);
      }
    }
  }

  /* ---------------- kamera ---------------- */
  type Tween = { t0: number; dur: number; fromPos: THREE.Vector3; toPos: THREE.Vector3; fromTar: THREE.Vector3; toTar: THREE.Vector3 };
  let tween: Tween | null = null;
  const sph = (phi: number, theta: number, r: number, tar: THREE.Vector3) => new THREE.Vector3(tar.x + r * Math.sin(phi) * Math.sin(theta), tar.y + r * Math.cos(phi), tar.z + r * Math.sin(phi) * Math.cos(theta));
  function fitDistance() {
    const aspect = Math.max(0.5, camera.aspect);
    const vf = (camera.fov * Math.PI) / 180;
    const hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
    return (radius / Math.sin(Math.min(vf, hf) / 2)) * (aspect < 1.3 ? 0.82 : 0.68);
  }
  function goTo(pos: THREE.Vector3, tar: THREE.Vector3, dur = 650) {
    tween = { t0: performance.now(), dur, fromPos: camera.position.clone(), toPos: pos, fromTar: controls.target.clone(), toTar: tar };
  }
  function view(name: ViewName, immediate = false) {
    const d = fitDistance();
    let pos: THREE.Vector3;
    let tar = center.clone();
    if (name === "top") {
      pos = sph(0.14, 0, d * 1.02, tar);
    } else if (name === "stage") {
      tar = new THREE.Vector3(stageCenterX, 3, stageFront + 28);
      pos = new THREE.Vector3(stageCenterX, 7.5, stageFront - 3);
    } else {
      pos = sph(camera.aspect < 1 ? 0.66 : 0.8, 0, d, tar);
    }
    if (immediate) {
      camera.position.copy(pos);
      controls.target.copy(tar);
      controls.update();
    } else goTo(pos, tar);
  }
  function focusOn(zoneId: string) {
    const r = refs.get(zoneId);
    if (!r) return;
    const tar = new THREE.Vector3(r.anchor.x * 0.6 + center.x * 0.4, 0, r.anchor.z * 0.6 + center.z * 0.4);
    const off = camera.position.clone().sub(controls.target);
    goTo(tar.clone().add(off.multiplyScalar(0.82)), tar, 550);
  }
  controls.minDistance = 14;

  /* ---------------- ketuk zona ---------------- */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let down: { x: number; y: number; t: number } | null = null;
  const onDown = (e: PointerEvent) => {
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
  };
  const onUp = (e: PointerEvent) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const dt = performance.now() - down.t;
    down = null;
    if (moved > 7 || dt > 500) return;
    const rect = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables, false)[0];
    const id = hit?.object.userData.zoneId as string | undefined;
    if (!id) return;
    const z = refs.get(id)?.zone;
    handlers.onPick?.(id, z?.tierId ?? null);
    if (z?.available) focusOn(id);
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);

  /* ---------------- ukuran & loop ---------------- */
  const resize = () => {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  const tmp = new THREE.Vector3();
  const placeLabel = (e: HTMLElement, p: THREE.Vector3, w: number, h: number, dy = 0) => {
    tmp.copy(p).project(camera);
    const vis = tmp.z < 1 && tmp.z > -1;
    e.style.visibility = vis ? "visible" : "hidden";
    if (vis) e.style.transform = `translate(-50%,-50%) translate(${((tmp.x + 1) / 2) * w}px, ${((1 - tmp.y) / 2) * h + dy}px)`;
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
    if (low && dt < 30) return; // 30 fps di perangkat lemah
    last = now;

    // turunkan kualitas otomatis kalau terus lambat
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
      const e = 1 - Math.pow(1 - k, 3);
      camera.position.lerpVectors(tween.fromPos, tween.toPos, e);
      controls.target.lerpVectors(tween.fromTar, tween.toTar, e);
      if (k >= 1) tween = null;
    }
    controls.update();
    // jaga target tetap di area venue
    controls.target.x = Math.max(-60, Math.min(60, controls.target.x));
    controls.target.z = Math.max(center.z - 50, Math.min(center.z + 50, controls.target.z));
    controls.maxDistance = fitDistance() * 1.5;

    const t = now / 1000;
    for (const b of beams) {
      const sx = Math.sin(t * 0.55 + b.i * 1.3) * 16;
      const sz = Math.cos(t * 0.4 + b.i) * 8;
      tmp.set(b.base.x + sx, b.base.y, b.base.z + sz);
      b.g.lookAt(tmp);
    }
    for (const r of refs.values()) {
      const z = r.zone;
      if (z.selected) {
        r.top.emissiveIntensity = 0.5 + Math.sin(t * 3) * 0.12;
        r.pin.position.y = r.anchor.y + 0.2 + Math.sin(t * 3.2) * 0.25;
        r.pin.rotation.y = t * 1.4;
      } else if (z.available && z.kuota > 0 && z.sisa / z.kuota <= 0.15) {
        r.top.emissiveIntensity = 0.2 + (Math.sin(t * 2.2 + r.phase) * 0.5 + 0.5) * 0.28;
      }
    }

    const w = container.clientWidth;
    const h = container.clientHeight;
    const compact = w < 480; // layar kecil: nama saja, harga ada di daftar kelas
    const placed: { x0: number; y0: number; x1: number; y1: number }[] = [];
    const ordered = [...refs.values()].filter((r) => r.label).sort((a, b) => Number(b.zone.selected) - Number(a.zone.selected) || b.area - a.area);
    for (const r of ordered) {
      const lab = r.label!;
      if (r.subEl) r.subEl.style.display = compact && !r.zone.selected ? "none" : "block";
      placeLabel(lab, r.anchor, w, h);
      if (lab.style.visibility === "hidden") continue;
      tmp.copy(r.anchor).project(camera);
      const cxp = ((tmp.x + 1) / 2) * w;
      const cyp = ((1 - tmp.y) / 2) * h;
      const hw = lab.offsetWidth / 2 + 1;
      const hh = lab.offsetHeight / 2 + 1;
      const hit = (b: { x0: number; y0: number; x1: number; y1: number }) => placed.some((o) => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0);
      let chosen: { x0: number; y0: number; x1: number; y1: number; dy: number } | null = null;
      for (const dy of compact ? [0] : [0, -hh * 2, hh * 2]) {
        const b = { x0: cxp - hw, y0: cyp + dy - hh, x1: cxp + hw, y1: cyp + dy + hh, dy };
        if (b.y0 < 0 || b.y1 > h) continue;
        if (!hit(b)) {
          chosen = b;
          break;
        }
      }
      if (!chosen && r.zone.selected) chosen = { x0: cxp - hw, y0: cyp - hh, x1: cxp + hw, y1: cyp + hh, dy: 0 };
      if (!chosen) {
        lab.style.visibility = "hidden";
        continue;
      }
      placeLabel(lab, r.anchor, w, h, chosen.dy);
      placed.push(chosen);
    }
    for (const x of extra) placeLabel(x.el, x.pos, w, h);

    renderer.render(scene, camera);
  };

  const onLost = (e: Event) => {
    e.preventDefault();
    handlers.onError?.("webgl-context-lost");
  };
  canvas.addEventListener("webglcontextlost", onLost);

  /* ---------------- api ---------------- */
  const sigOf = (i: Scene3DInput) => {
    const g = `${i.layout.key}|${i.layout.height}|${i.title}|${i.zones.map((z) => `${z.id}:${z.d}:${z.role}:${z.fill}:${z.tierId}`).join(";")}`;
    const c = i.zones.map((z) => `${z.id}:${z.terjual}/${z.kuota}`).join(";");
    return [g, c] as const;
  };

  const api: VenueSceneApi = {
    update(next) {
      input = next;
      const [g, c] = sigOf(next);
      const rebuilt = g !== geomSig || c !== crowdSig;
      if (rebuilt) {
        const first = geomSig === "";
        const regeo = g !== geomSig;
        geomSig = g;
        crowdSig = c;
        extra.length = 0;
        build();
        if (first || regeo) {
          resize();
          view("reset", true);
        }
      }
      applyState();
    },
    setView: (v) => view(v),
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      controls.dispose();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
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
  view("reset", true);
  raf = requestAnimationFrame(loop);
  handlers.onReady?.();
  return api;
}
