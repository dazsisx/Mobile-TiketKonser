import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewNavigation } from 'react-native-webview';

import { Brand } from '@/constants/theme';

/** Skema yang boleh dimuat langsung di dalam WebView. Skema lain (gojek://, shopeeapp://, intent://, dst.) dibuka lewat aplikasinya. */
const IN_WEBVIEW = /^(https?:|about:|data:|blob:)/i;
/** Tanda Snap mengembalikan hasil pembayaran (halaman selesai/finish membawa parameter ini). */
const RETURN_HINT = /[?&](transaction_status|status_code)=/i;

/**
 * Halaman pilihan metode pembayaran Midtrans (Snap) yang tampil di dalam halaman pesanan,
 * tanpa pindah ke browser. Memakai `payment_url` yang sudah dikirim backend; tidak ada perubahan kontrak API.
 * Status pembayaran tetap ditentukan backend (polling di halaman pesanan).
 */
export default function SnapEmbed({ uri, onReturn, height = 640 }: { uri: string; onReturn: () => void; height?: number }) {
  const [nonce, setNonce] = useState(0);
  const [failed, setFailed] = useState(false);

  function handleRequest(request: { url: string }) {
    if (IN_WEBVIEW.test(request.url)) return true;
    // Aplikasi e-wallet / bank: serahkan ke sistem. Jika aplikasinya tidak ada, abaikan tanpa merusak halaman.
    Linking.openURL(request.url).catch(() => {});
    return false;
  }

  function handleNavigation(nav: WebViewNavigation) {
    if (RETURN_HINT.test(nav.url)) onReturn();
  }

  if (failed) {
    return (
      <View style={[styles.box, styles.center, { height: 200 }]}>
        <MaterialIcons name="wifi-off" size={26} color={Brand.gray} />
        <Text style={styles.failText}>Halaman metode pembayaran gagal dimuat.</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setFailed(false);
            setNonce((value) => value + 1);
          }}
          style={styles.retry}>
          <Text style={styles.retryText}>Muat ulang</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.box, { height }]}>
      <WebView
        key={nonce}
        source={{ uri }}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        setSupportMultipleWindows={false}
        nestedScrollEnabled
        startInLoadingState
        renderLoading={() => (
          <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: Brand.surface }]}>
            <ActivityIndicator color={Brand.gold} />
            <Text style={styles.failText}>Memuat metode pembayaran…</Text>
          </View>
        )}
        onShouldStartLoadWithRequest={handleRequest}
        onNavigationStateChange={handleNavigation}
        onError={() => setFailed(true)}
        onHttpError={(event) => {
          if (event.nativeEvent.statusCode >= 500) setFailed(true);
        }}
        style={{ backgroundColor: Brand.surface }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.surface },
  center: { alignItems: 'center', justifyContent: 'center', gap: 10 },
  failText: { color: Brand.gray, fontSize: 13, textAlign: 'center' },
  retry: { paddingVertical: 10, paddingHorizontal: 18, borderRadius: 10, backgroundColor: Brand.gold },
  retryText: { color: Brand.ink, fontSize: 14, fontWeight: '800' },
});
