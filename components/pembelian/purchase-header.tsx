import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Grain from '@/components/ui/grain';
import { BackPill, DText, Kicker } from '@/components/ui/brand';
import { Brand } from '@/constants/theme';
import { getImageUrl, type EventItem } from '@/utils/api';
import { formatHariTanggal, formatJamWib } from '@/utils/format';
import { kategoriLabel } from '@/utils/kategori';

const STEPS = ['Pilih tiket', 'Checkout', 'Bayar'];

/** Hero ringkas halaman pembelian: poster buram, tombol kembali, langkah 01-02-03, judul event. */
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

  return (
    <View style={styles.hero}>
      {poster ? <Image source={{ uri: poster }} contentFit="cover" blurRadius={22} style={[StyleSheet.absoluteFill, { opacity: 0.32 }]} /> : null}
      <LinearGradient colors={['rgba(31,41,55,0.55)', 'rgba(31,41,55,0.94)']} style={StyleSheet.absoluteFill} />
      <Grain />
      <SafeAreaView edges={['top']}>
        <View style={styles.inner}>
          <BackPill onPress={onBack} />
          <View style={styles.steps} accessibilityLabel={`Langkah pembelian, langkah ${step} dari 3`}>
            {STEPS.map((label, index) => {
              const n = index + 1;
              const done = n < step;
              const active = n === step;
              return (
                <View key={label} style={styles.step}>
                  <View style={[styles.stepNum, active && styles.stepNumActive, done && styles.stepNumDone]}>
                    {done ? (
                      <MaterialIcons name="check" size={14} color={Brand.ink} />
                    ) : (
                      <DText weight="extra" style={[styles.stepNumText, active && { color: Brand.ink }]}>{String(n).padStart(2, '0')}</DText>
                    )}
                  </View>
                  <Text numberOfLines={1} style={[styles.stepLabel, (active || done) && { color: '#FFFFFF' }]}>{label}</Text>
                </View>
              );
            })}
          </View>
          {event ? (
            <View style={{ marginTop: 22 }}>
              <Kicker>{kategoriLabel(event)}</Kicker>
              <DText style={styles.title} numberOfLines={3}>{event.nama_event}</DText>
              <View style={styles.metaRow}>
                <MaterialIcons name="event" size={16} color={Brand.gold} />
                <Text style={styles.metaText}>{formatHariTanggal(event.tanggal)}{jam ? ` · ${jam}` : ''}</Text>
              </View>
              <View style={styles.metaRow}>
                <MaterialIcons name="place" size={16} color={Brand.gold} />
                <Text style={styles.metaText}>{event.lokasi}</Text>
              </View>
            </View>
          ) : null}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: Brand.ink, overflow: 'hidden' },
  inner: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 26 },
  steps: { flexDirection: 'row', gap: 14, marginTop: 16 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1 },
  stepNum: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center' },
  stepNumActive: { backgroundColor: Brand.gold, borderColor: Brand.gold },
  stepNumDone: { backgroundColor: Brand.mint, borderColor: Brand.mint },
  stepNumText: { color: 'rgba(255,255,255,0.7)', fontSize: 14, lineHeight: 15 },
  stepLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 12.5, fontWeight: '600' },
  title: { marginTop: 8, color: '#FFFFFF', fontSize: 44, lineHeight: 41 },
  metaRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 10 },
  metaText: { flex: 1, color: 'rgba(255,255,255,0.88)', fontSize: 14, lineHeight: 19 },
});
