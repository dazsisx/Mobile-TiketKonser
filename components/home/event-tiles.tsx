import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DateChip, DText } from '@/components/ui/brand';
import { Brand } from '@/constants/theme';
import { formatRupiah, getImageUrl, type EventItem } from '@/utils/api';
import { formatHariTanggal, rentangHarga } from '@/utils/format';

type FavoriteProps = {
  favorite?: boolean;
  favoriteBusy?: boolean;
  onFavorite?: () => void;
};

function Heart({ favorite, favoriteBusy, onFavorite, size = 30 }: FavoriteProps & { size?: number }) {
  if (!onFavorite) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={favorite ? 'Hapus dari wishlist' : 'Simpan ke wishlist'}
      disabled={favoriteBusy}
      hitSlop={6}
      onPress={onFavorite}
      style={[styles.heart, { width: size, height: size, borderRadius: size / 2 }, favoriteBusy && { opacity: 0.5 }]}>
      <MaterialIcons name={favorite ? 'favorite' : 'favorite-border'} size={Math.round(size * 0.6)} color={favorite ? '#E11D48' : Brand.ink} />
    </Pressable>
  );
}

function Price({ event, size = 20 }: { event: EventItem; size?: number }) {
  const range = rentangHarga(event);
  return (
    <View style={styles.priceRow}>
      <Text style={styles.priceLabel}>MULAI</Text>
      <DText style={{ fontSize: size, lineHeight: size + 2 }}>{range ? formatRupiah(range.min) : 'Belum tersedia'}</DText>
    </View>
  );
}

/**
 * Kartu untuk rail horizontal: poster 4:3 bersudut membulat, chip tanggal di kiri atas,
 * hati di kanan atas, nomor peringkat (opsional) di kiri bawah.
 */
export function RailCard({
  event,
  width,
  rank,
  onPress,
  ...favorite
}: FavoriteProps & { event: EventItem; width: number; rank?: number; onPress: () => void }) {
  const url = getImageUrl(event.poster ?? event.image_url ?? event.banner);
  const closed = event.status === 'ditutup';
  return (
    <View style={{ width }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Lihat detail ${event.nama_event}`} onPress={onPress}>
        <View style={styles.poster}>
          {url ? (
            <Image source={{ uri: url }} contentFit="cover" transition={250} style={StyleSheet.absoluteFill} />
          ) : (
            <View style={styles.posterEmpty}>
              <DText numberOfLines={3} style={styles.posterEmptyText}>{event.nama_event}</DText>
            </View>
          )}
          <DateChip iso={event.tanggal} style={{ position: 'absolute', left: 8, top: 8 }} />
          {rank !== undefined ? (
            <View style={styles.rank}>
              <DText style={styles.rankText}>{String(rank).padStart(2, '0')}</DText>
            </View>
          ) : null}
          {closed ? (
            <View style={styles.closed}>
              <Text style={styles.closedText}>DITUTUP</Text>
            </View>
          ) : null}
        </View>
        <Text numberOfLines={2} style={styles.railTitle}>{event.nama_event}</Text>
        <View style={styles.metaRow}>
          <MaterialIcons name="place" size={12} color={Brand.gray} />
          <Text numberOfLines={1} style={styles.metaText}>{event.lokasi}</Text>
        </View>
        <Price event={event} />
      </Pressable>
      <View style={styles.railHeart} pointerEvents="box-none">
        <Heart {...favorite} />
      </View>
    </View>
  );
}

/** Baris kompak untuk daftar vertikal: poster kecil di kiri, info di kanan. */
export function ListRow({
  event,
  onPress,
  ...favorite
}: FavoriteProps & { event: EventItem; onPress: () => void }) {
  const url = getImageUrl(event.poster ?? event.image_url ?? event.banner);
  const closed = event.status === 'ditutup';
  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Lihat detail ${event.nama_event}`} onPress={onPress} style={styles.row}>
        <View style={styles.thumb}>
          {url ? (
            <Image source={{ uri: url }} contentFit="cover" transition={250} style={StyleSheet.absoluteFill} />
          ) : (
            <View style={styles.posterEmpty}>
              <MaterialIcons name="confirmation-number" size={26} color="rgba(31,41,55,0.45)" />
            </View>
          )}
        </View>
        <View style={styles.rowInfo}>
          <Text numberOfLines={2} style={[styles.rowTitle, favorite.onFavorite ? { paddingRight: 30 } : null]}>{event.nama_event}</Text>
          <View style={styles.metaRow}>
            <MaterialIcons name="event" size={13} color={Brand.gray} />
            <Text numberOfLines={1} style={styles.metaText}>{formatHariTanggal(event.tanggal)}</Text>
          </View>
          <View style={styles.metaRow}>
            <MaterialIcons name="place" size={13} color={Brand.gray} />
            <Text numberOfLines={1} style={styles.metaText}>{event.lokasi}</Text>
          </View>
          <View style={styles.rowBottom}>
            <Price event={event} size={19} />
            {closed ? (
              <View style={styles.closedInline}>
                <Text style={styles.closedText}>DITUTUP</Text>
              </View>
            ) : null}
          </View>
        </View>
      </Pressable>
      <View style={styles.rowHeart} pointerEvents="box-none">
        <Heart {...favorite} size={28} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heart: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.94)' },
  priceRow: { marginTop: 6, flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  priceLabel: { fontSize: 10, fontWeight: '600', letterSpacing: 1.1, color: Brand.gray },
  poster: { aspectRatio: 4 / 3, borderRadius: 14, overflow: 'hidden', backgroundColor: Brand.poster },
  posterEmpty: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: 10 },
  posterEmptyText: { fontSize: 22, lineHeight: 22, textAlign: 'center', color: 'rgba(31,41,55,0.7)' },
  rank: { position: 'absolute', left: 8, bottom: 8, minWidth: 34, paddingHorizontal: 8, paddingTop: 2, borderRadius: 8, backgroundColor: Brand.ink, alignItems: 'center' },
  rankText: { fontSize: 22, lineHeight: 26, color: Brand.gold },
  closed: { position: 'absolute', right: 8, bottom: 8, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: Brand.ink },
  closedInline: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 5, backgroundColor: Brand.ink },
  closedText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '700', letterSpacing: 1.1 },
  railTitle: { marginTop: 10, minHeight: 36, fontSize: 14, lineHeight: 18, fontWeight: '700', color: Brand.ink },
  metaRow: { marginTop: 4, flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { flex: 1, fontSize: 12, color: Brand.gray },
  railHeart: { position: 'absolute', right: 8, top: 8 },
  row: {
    flexDirection: 'row',
    gap: 12,
    padding: 10,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Brand.border,
  },
  thumb: { width: 92, height: 92, borderRadius: 12, overflow: 'hidden', backgroundColor: Brand.poster },
  rowInfo: { flex: 1, minWidth: 0, justifyContent: 'center' },
  rowTitle: { fontSize: 15, lineHeight: 19, fontWeight: '700', color: Brand.ink },
  rowBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowHeart: { position: 'absolute', right: 10, top: 10 },
});
