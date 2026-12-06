import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { DateChip, DText, Perforation } from '@/components/ui/brand';
import { Brand } from '@/constants/theme';

/**
 * Kartu tiket krem (kartu poster di wishlist & riwayat FE): poster di atas dengan chip tanggal,
 * isi di tengah, sobekan putus-putus, lalu bagian "stub" (kelas / total / aksi).
 * `hole` = warna latar halaman supaya lubang sobekan menyatu.
 */
export default function PaperTicket({
  posterUrl,
  title,
  dateIso,
  overlay,
  hole,
  main,
  stub,
  index = 0,
  busy = false,
}: {
  posterUrl: string | null;
  title: string;
  dateIso?: string;
  overlay?: ReactNode;
  hole: string;
  main: ReactNode;
  stub: ReactNode;
  index?: number;
  busy?: boolean;
}) {
  return (
    <Animated.View
      entering={FadeInDown.delay(Math.min(index, 5) * 80).springify().damping(18).stiffness(110)}
      style={[styles.ticket, busy && { opacity: 0.55 }]}
      pointerEvents={busy ? 'none' : 'auto'}>
      <View style={styles.poster}>
        {posterUrl ? (
          <Image source={{ uri: posterUrl }} contentFit="cover" transition={250} style={StyleSheet.absoluteFill} />
        ) : (
          <View style={styles.posterEmpty}>
            <DText numberOfLines={3} style={styles.posterEmptyText}>{title}</DText>
          </View>
        )}
        {dateIso ? <DateChip iso={dateIso} style={{ position: 'absolute', left: 12, top: 12 }} /> : null}
        {overlay}
      </View>
      <View style={styles.main}>{main}</View>
      <Perforation hole={hole} />
      <View style={styles.stub}>{stub}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  ticket: { borderRadius: 18, backgroundColor: Brand.authPaper, overflow: 'visible', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 12 }, elevation: 6 },
  poster: { height: 176, borderTopLeftRadius: 18, borderTopRightRadius: 18, overflow: 'hidden', backgroundColor: Brand.gold },
  posterEmpty: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end', padding: 14 },
  posterEmptyText: { fontSize: 34, lineHeight: 31, color: Brand.ink },
  main: { padding: 16, paddingBottom: 18 },
  stub: { padding: 16, paddingTop: 18 },
});
