import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Fragment } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Grain from '@/components/ui/grain';
import { DText } from '@/components/ui/brand';
import { Brand } from '@/constants/theme';
import { getImageUrl, type EventItem } from '@/utils/api';
import { formatJamWib, potongTanggal } from '@/utils/format';

const STEPS = ['Pilih tiket', 'Checkout', 'Bayar'];

/**
 * Header ringkas halaman pembelian untuk layar kecil: tombol kembali bulat + judul event (maks. 2 baris) + satu baris info,
 * lalu stepper tipis. Hanya langkah aktif yang menampilkan labelnya supaya muat satu baris.
 */
export default function PurchaseHeader({
  event,
  step,
  onBack,
}: {
  event: EventItem | null;
  step: 1 | 2 | 3;
  onBack: () => void;
}) {
  const poster = event ? getImageUrl(event.poster ?? event.image_url ?? event.banner) : null;
  const jam = event ? formatJamWib(event.tanggal) : '';
  const tgl = event ? potongTanggal(event.tanggal) : null;
  const info = event ? [tgl ? `${tgl.hari} ${tgl.bulan}` : '', jam.replace(' WIB', ''), event.lokasi].filter(Boolean).join(' · ') : '';

  return (
    <View style={styles.hero}>
      {poster ? <Image source={{ uri: poster }} contentFit="cover" blurRadius={22} style={[StyleSheet.absoluteFill, { opacity: 0.28 }]} /> : null}
      <LinearGradient colors={['rgba(31,41,55,0.55)', 'rgba(31,41,55,0.96)']} style={StyleSheet.absoluteFill} />
      <Grain />
      <SafeAreaView edges={['top']}>
        <View style={styles.inner}>
          <View style={styles.topRow}>
            <Pressable accessibilityRole="button" accessibilityLabel="Kembali" onPress={onBack} hitSlop={6} style={styles.back}>
              <MaterialIcons name="arrow-back" size={22} color="#FFFFFF" />
            </Pressable>
            <View style={{ flex: 1, minWidth: 0 }}>
              {event ? (
                <>
                  <DText numberOfLines={2} style={styles.title}>{event.nama_event}</DText>
                  <Text numberOfLines={1} style={styles.meta}>{info}</Text>
                </>
              ) : null}
            </View>
          </View>

          <View style={styles.steps} accessibilityLabel={`Langkah pembelian, langkah ${step} dari 3`}>
            {STEPS.map((label, index) => {
              const n = index + 1;
              const done = n < step;
              const active = n === step;
              return (
                <Fragment key={label}>
                  {index > 0 ? <View style={[styles.link, (done || active) && { backgroundColor: Brand.gold }]} /> : null}
                  <View style={styles.step}>
                    <View style={[styles.stepNum, active && styles.stepNumActive, done && styles.stepNumDone]}>
                      {done ? (
                        <MaterialIcons name="check" size={13} color={Brand.ink} />
                      ) : (
                        <DText weight="extra" style={[styles.stepNumText, active && { color: Brand.ink }]}>{n}</DText>
                      )}
                    </View>
                    {active ? <Text numberOfLines={1} style={[styles.stepLabel, { color: '#FFFFFF' }]}>{label}</Text> : null}
                  </View>
                </Fragment>
              );
            })}
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: Brand.ink, overflow: 'hidden' },
  inner: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  title: { color: '#FFFFFF', fontSize: 20, lineHeight: 21 },
  meta: { marginTop: 3, color: 'rgba(255,255,255,0.72)', fontSize: 12.5 },
  steps: { flexDirection: 'row', alignItems: 'center', marginTop: 14 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  link: { flex: 1, minWidth: 12, height: 2, borderRadius: 1, marginHorizontal: 8, backgroundColor: 'rgba(255,255,255,0.22)' },
  stepNum: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center' },
  stepNumActive: { backgroundColor: Brand.gold, borderColor: Brand.gold },
  stepNumDone: { backgroundColor: Brand.mint, borderColor: Brand.mint },
  stepNumText: { color: 'rgba(255,255,255,0.7)', fontSize: 13, lineHeight: 14 },
  stepLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 12.5, fontWeight: '700' },
});
