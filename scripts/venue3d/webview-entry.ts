/**
 * Titik masuk bundel WebView untuk denah 3D. Dibangun jadi HTML satu file oleh
 * scripts/venue3d/build.mjs (hasilnya assets/venue3d/venue3d-html.ts).
 *
 * Protokol pesan (JSON string):
 *   app -> web : { type: 'update', input: Scene3DInput } | { type: 'enter', zoneId } | { type: 'focus', zoneId: string | null } | { type: 'exit' }
 *   web -> app : { type: 'boot' } | { type: 'ready' } | { type: 'pick', zoneId: string | null } | { type: 'enter', zoneId } | { type: 'overview' } | { type: 'nogl' } | { type: 'error', message }
 *   'pick' = zona diketuk di denah (disorot, belum first-person); 'enter' = kamera masuk first-person.
 */
import { createVenueScene, webglAvailable, type VenueSceneApi } from '../../utils/venue3d/scene';
import type { Scene3DInput } from '../../utils/venueGenerator';

type Incoming = { type: 'update'; input: Scene3DInput } | { type: 'enter'; zoneId: string } | { type: 'focus'; zoneId: string | null } | { type: 'exit' };

const w = window as unknown as {
  ReactNativeWebView?: { postMessage: (s: string) => void };
  __v3d?: (raw: unknown) => void;
};

function post(msg: Record<string, unknown>) {
  const text = JSON.stringify(msg);
  if (w.ReactNativeWebView) w.ReactNativeWebView.postMessage(text);
  else if (window.parent && window.parent !== window) window.parent.postMessage(text, '*');
}

const root = document.getElementById('root') as HTMLElement;
let api: VenueSceneApi | null = null;
let dead = false;

function handle(raw: unknown) {
  if (dead) return;
  let msg: Incoming;
  try {
    msg = typeof raw === 'string' ? JSON.parse(raw) : (raw as Incoming);
  } catch {
    return;
  }
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'update') {
    if (!api) {
      if (!webglAvailable()) {
        dead = true;
        post({ type: 'nogl' });
        return;
      }
      try {
        api = createVenueScene(
          root,
          msg.input,
          {
            onPickZone: (zoneId) => post({ type: 'pick', zoneId }),
            onEnterZone: (zoneId) => post({ type: 'enter', zoneId }),
            onOverview: () => post({ type: 'overview' }),
            onError: (message) => post({ type: 'error', message }),
          },
          { quality: 'auto' },
        );
        post({ type: 'ready' });
      } catch {
        dead = true;
        post({ type: 'nogl' });
      }
    } else api.update(msg.input);
  } else if (msg.type === 'enter') api?.enterZone(msg.zoneId);
  else if (msg.type === 'focus') api?.focusZone(msg.zoneId);
  else if (msg.type === 'exit') api?.exit();
}

w.__v3d = handle;
window.addEventListener('message', (e) => handle(e.data));
document.addEventListener('message', (e) => handle((e as MessageEvent).data));
post({ type: 'boot' });
