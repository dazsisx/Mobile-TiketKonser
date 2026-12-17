import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import type { ComponentRef, Ref } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { DText, Perforation, StatusBadge } from '@/components/ui/brand';
import { Brand } from '@/constants/theme';

export type ETicketData = {
  eventName: string;
  dateText: string;
  timeText: string;
  venue: string;
  className: string;
  nomor: number;
  total: number;
  bookingCode: string;
  qrUri: string | null;
  status: 'aktif' | 'terpakai' | 'batal';
};

/**
 * Kartu e-ticket gaya tiket fisik. Bagian yang dibungkus `captureRef` inilah
 * yang disimpan ke galeri, jadi isinya lengkap: event, jadwal, QR, kode booking.
 */
export default function ETicketCard({ data, captureRef, width }: { data: ETicketData; captureRef?: Ref<ComponentRef<typeof View>>; width: number }) {
  const active = data.status === 'aktif';
  return (
    <View ref={captureRef} collapsable={false} style={[styles.capture, { width }]}>
      <View style={styles.ticket}>
        <View style={styles.top}>
          <View style={styles.topRow}>
            <Text style={styles.kicker}>E-TICKET</Text>
            <Text style={styles.count}>{`${data.nomor} / ${data.total}`}</Text>
          </View>
          <DText numberOfLines={3} style={styles.title}>{data.eventName}</DText>
          <View style={styles.meta}>
            <MaterialIcons name="event" size={15} color={Brand.gold} />
            <Text style={styles.metaText}>{[data.dateText, data.timeText].filter(Boolean).join(' · ')}</Text>
          </View>
          <View style={styles.meta}>
            <MaterialIcons name="place" size={15} color={Brand.gold} />
            <Text numberOfLines={2} style={[styles.metaText, { flex: 1 }]}>{data.venue}</Text>
          </View>
        </View>

        <Perforation hole={Brand.paper} />

        <View style={styles.qrArea}>
          {active && data.qrUri ? (
            <View style={styles.qrBox}>
              <Image source={{ uri: data.qrUri }} contentFit="contain" style={{ width: '100%', height: '100%' }} accessibilityLabel={`QR tiket ${data.nomor} dari ${data.total}`} />
            </View>
          ) : (
            <View style={[styles.qrBox, styles.qrOff]}>
              <MaterialIcons name={data.status === 'terpakai' ? 'task-alt' : 'block'} size={44} color={Brand.gray} />
              <Text style={styles.offText}>{data.status === 'terpakai' ? 'Tiket sudah dipakai' : 'Tiket tidak berlaku'}</Text>
            </View>
          )}
          <Text style={styles.hint}>Tunjukkan QR ini ke petugas saat masuk</Text>
        </View>

        <View style={styles.footer}>
          <View style={{ flex: 1 }}>
            <Text style={styles.fLabel}>KELAS</Text>
            <DText numberOfLines={1} style={styles.fValue}>{data.className}</DText>
          </View>
          <View style={{ flex: 1.2 }}>
            <Text style={styles.fLabel}>KODE BOOKING</Text>
            <DText numberOfLines={1} style={styles.fValue}>{data.bookingCode}</DText>
          </View>
          <StatusBadge tone={active ? 'ok' : data.status === 'terpakai' ? 'off' : 'bad'} label={active ? 'Aktif' : data.status === 'terpakai' ? 'Terpakai' : 'Batal'} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  capture: { padding: 12, backgroundColor: Brand.paper },
  ticket: { borderRadius: 20, backgroundColor: Brand.authPaper, borderWidth: 1.5, borderColor: Brand.line },
  top: { padding: 18, paddingBottom: 20, gap: 8, backgroundColor: Brand.ink, borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kicker: { color: Brand.gold, fontSize: 11, fontWeight: '800', letterSpacing: 2.2 },
  count: { color: 'rgba(255,255,255,0.75)', fontSize: 12, fontWeight: '700' },
  title: { color: '#FFFFFF', fontSize: 28, lineHeight: 28, marginBottom: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  metaText: { color: 'rgba(255,255,255,0.88)', fontSize: 13, fontWeight: '600' },
  qrArea: { alignItems: 'center', paddingTop: 22, paddingBottom: 16, paddingHorizontal: 18 },
  qrBox: { width: 220, height: 220, padding: 10, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: Brand.line },
  qrOff: { alignItems: 'center', justifyContent: 'center', gap: 8 },
  offText: { color: Brand.gray, fontSize: 13, fontWeight: '700', textAlign: 'center' },
  hint: { marginTop: 12, color: Brand.gray, fontSize: 12.5 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingVertical: 14, borderTopWidth: 1.5, borderTopColor: Brand.line, borderStyle: 'dashed' },
  fLabel: { color: Brand.gray, fontSize: 9.5, fontWeight: '800', letterSpacing: 1.4 },
  fValue: { marginTop: 1, fontSize: 19, lineHeight: 21, color: Brand.authPaperInk },
});
