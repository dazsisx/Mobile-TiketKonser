import { createElement, useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { VENUE3D_HTML } from '@/assets/venue3d/venue3d-html';
import type { Scene3DInput } from '@/utils/venueMapping';

/**
 * Denah 3D (three.js) di dalam WebView. Scene-nya file yang sama dengan website
 * (utils/venue3d/scene.ts, dibundel offline ke assets/venue3d). Komponen ini hanya
 * jembatan: kirim data zona ke WebView, terima ketukan zona.
 */
type FromWeb =
  | { type: 'boot' }
  | { type: 'ready' }
  | { type: 'pick'; zoneId: string; tierId: number | null }
  | { type: 'nogl' }
  | { type: 'error'; message: string };

export default function VenueMap3D({
  input,
  onPick,
  onUnsupported,
  height = 380,
}: {
  input: Scene3DInput;
  onPick: (tierId: number | null) => void;
  /** Dipanggil kalau WebGL tidak ada / scene gagal dimuat, supaya pemanggil jatuh ke denah 2D. */
  onUnsupported: () => void;
  height?: number;
}) {
  const webRef = useRef<ComponentRef<typeof WebView>>(null);
  const [frame, setFrame] = useState<HTMLIFrameElement | null>(null);
  const bootedRef = useRef(false);
  const inputRef = useRef(input);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    inputRef.current = input;
  }, [input]);

  const send = useCallback((msg: object) => {
    const text = JSON.stringify(msg);
    if (Platform.OS === 'web') frame?.contentWindow?.postMessage(text, '*');
    else webRef.current?.injectJavaScript(`window.__v3d && window.__v3d(${JSON.stringify(text)}); true;`);
  }, [frame]);

  const handle = useCallback(
    (msg: FromWeb) => {
      if (msg.type === 'boot') {
        bootedRef.current = true;
        send({ type: 'update', input: inputRef.current });
      } else if (msg.type === 'ready') setReady(true);
      else if (msg.type === 'pick') onPick(msg.tierId);
      else if (msg.type === 'nogl' || msg.type === 'error') onUnsupported();
    },
    [onPick, onUnsupported, send],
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

  // kalau 15 detik belum siap, anggap gagal
  useEffect(() => {
    const t = setTimeout(() => {
      if (!ready) onUnsupported();
    }, 15000);
    return () => clearTimeout(t);
  }, [ready, onUnsupported]);

  return (
    <View style={[styles.box, { height }]}>
      {Platform.OS === 'web' ? (
        createElement('iframe', {
          ref: setFrame,
          srcDoc: VENUE3D_HTML,
          title: 'Denah 3D',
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
          <Text style={styles.loadingText}>Memuat denah 3D…</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', borderRadius: 16, overflow: 'hidden', backgroundColor: '#0b1211' },
  web: { flex: 1, backgroundColor: '#0b1211' },
  loading: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#0b1211' },
  loadingText: { color: 'rgba(255,248,234,0.8)', fontSize: 12.5 },
});
