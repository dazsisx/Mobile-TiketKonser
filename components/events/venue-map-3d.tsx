import { createElement, useCallback, useEffect, useImperativeHandle, useRef, useState, type ComponentRef, type Ref } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { VENUE3D_HTML } from '@/assets/venue3d/venue3d-html';
import type { Scene3DInput } from '@/utils/venueGenerator';

/**
 * Venue 3D (three.js) di dalam WebView. Scene-nya file yang sama dengan website
 * (utils/venue3d/scene.ts, dibundel offline ke assets/venue3d). Komponen ini hanya
 * jembatan: kirim data zona ke WebView dan teruskan kejadian pilih zona / masuk / keluar first-person.
 */
type FromWeb =
  | { type: 'boot' }
  | { type: 'ready' }
  | { type: 'pick'; zoneId: string | null }
  | { type: 'enter'; zoneId: string }
  | { type: 'overview' }
  | { type: 'nogl' }
  | { type: 'error'; message: string };

export type VenueMap3DHandle = {
  enterZone: (zoneId: string) => void;
  /** Sorot zona di denah tanpa masuk first-person (null = batal). */
  focusZone: (zoneId: string | null) => void;
  exit: () => void;
};

export default function VenueMap3D({
  input,
  onPickZone,
  onEnterZone,
  onOverview,
  onUnsupported,
  onReady,
  height = 400,
  ref,
}: {
  input: Scene3DInput;
  /** Zona diketuk di denah (null = ketukan di luar zona). Belum first-person. */
  onPickZone: (zoneId: string | null) => void;
  onEnterZone: (zoneId: string) => void;
  onOverview: () => void;
  /** Dipanggil kalau WebGL tidak ada / scene gagal dimuat. */
  onUnsupported: () => void;
  /** Dipanggil sekali saat scene 3D selesai dibuat dan siap menerima perintah (mis. focusZone). */
  onReady?: () => void;
  height?: number;
  ref?: Ref<VenueMap3DHandle>;
}) {
  const webRef = useRef<ComponentRef<typeof WebView>>(null);
  const [frame, setFrame] = useState<HTMLIFrameElement | null>(null);
  const bootedRef = useRef(false);
  const inputRef = useRef(input);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    inputRef.current = input;
  }, [input]);

  const send = useCallback(
    (msg: object) => {
      const text = JSON.stringify(msg);
      if (Platform.OS === 'web') frame?.contentWindow?.postMessage(text, '*');
      else webRef.current?.injectJavaScript(`window.__v3d && window.__v3d(${JSON.stringify(text)}); true;`);
    },
    [frame],
  );

  useImperativeHandle(
    ref,
    () => ({
      enterZone: (zoneId) => send({ type: 'enter', zoneId }),
      focusZone: (zoneId) => send({ type: 'focus', zoneId }),
      exit: () => send({ type: 'exit' }),
    }),
    [send],
  );

  const handle = useCallback(
    (msg: FromWeb) => {
      if (msg.type === 'boot') {
        bootedRef.current = true;
        send({ type: 'update', input: inputRef.current });
      } else if (msg.type === 'ready') {
        setReady(true);
        onReady?.();
      } else if (msg.type === 'pick') onPickZone(msg.zoneId);
      else if (msg.type === 'enter') onEnterZone(msg.zoneId);
      else if (msg.type === 'overview') onOverview();
      else if (msg.type === 'nogl' || msg.type === 'error') onUnsupported();
    },
    [onPickZone, onEnterZone, onOverview, onUnsupported, onReady, send],
  );

  // data baru (stok, pilihan) -> kirim ulang
  useEffect(() => {
    if (bootedRef.current) send({ type: 'update', input });
  }, [input, send]);

  // web (hanya untuk pratinjau Expo web): pesan datang dari iframe
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onMsg = (e: MessageEvent) => {
      if (e.source !== frame?.contentWindow || typeof e.data !== 'string') return;
      try {
        handle(JSON.parse(e.data));
      } catch {}
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [handle, frame]);

  // kalau 20 detik belum siap, anggap gagal
  useEffect(() => {
    const t = setTimeout(() => {
      if (!ready) onUnsupported();
    }, 20000);
    return () => clearTimeout(t);
  }, [ready, onUnsupported]);

  return (
    <View style={[styles.box, { height }]}>
      {Platform.OS === 'web' ? (
        createElement('iframe', {
          ref: setFrame,
          srcDoc: VENUE3D_HTML,
          title: 'Venue 3D',
          style: { border: 0, width: '100%', height: '100%', display: 'block' },
        })
      ) : (
        <WebView
          ref={webRef}
          originWhitelist={['*']}
          source={{ html: VENUE3D_HTML }}
          onMessage={(e: WebViewMessageEvent) => {
            try {
              handle(JSON.parse(e.nativeEvent.data));
            } catch {}
          }}
          onError={onUnsupported}
          javaScriptEnabled
          domStorageEnabled={false}
          scrollEnabled={false}
          bounces={false}
          overScrollMode="never"
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          androidLayerType="hardware"
          setSupportMultipleWindows={false}
          allowsInlineMediaPlayback
          onShouldStartLoadWithRequest={(r: { url: string }) => r.url === 'about:blank' || r.url.startsWith('data:')}
          style={styles.web}
        />
      )}
      {!ready ? (
        <View style={styles.loading} pointerEvents="none">
          <ActivityIndicator color="#F59E0B" />
          <Text style={styles.loadingText}>Menyusun venue 3D…</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', borderRadius: 16, overflow: 'hidden', backgroundColor: '#1c2227' },
  web: { flex: 1, backgroundColor: '#1c2227' },
  loading: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#1c2227' },
  loadingText: { color: 'rgba(255,248,234,0.8)', fontSize: 12.5 },
});