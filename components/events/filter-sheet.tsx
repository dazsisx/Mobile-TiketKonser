import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandButton, DText } from '@/components/ui/brand';
import { Brand } from '@/constants/theme';
import { DATE_PRESETS, DEFAULT_FILTERS, SORT_KEYS, SORT_LABEL, monthOptions, type JelajahFilters } from '@/utils/jelajah';
import { kotaPilihan } from '@/utils/kota';
import type { EventItem } from '@/utils/api';

const PRICE_PRESETS: { label: string; min: number | null; max: number | null }[] = [
  { label: 'Semua harga', min: null, max: null },
  { label: 'Di bawah Rp250 rb', min: null, max: 250_000 },
  { label: 'Rp250 rb – 500 rb', min: 250_000, max: 500_000 },
  { label: 'Rp500 rb – 1 jt', min: 500_000, max: 1_000_000 },
  { label: 'Di atas Rp1 jt', min: 1_000_000, max: null },
];

const digits = (text: string) => text.replace(/\D/g, '').slice(0, 9);
const toNumber = (text: string) => (text ? Number(text) : null);

function Chip({ label, selected, muted, onPress }: { label: string; selected: boolean; muted?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipOn]}>
      <Text style={[styles.chipText, muted && !selected && { color: Brand.grayLight }, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.group}>
      <Text style={styles.groupTitle}>{title.toUpperCase()}</Text>
      {children}
    </View>
  );
}

/**
 * Bottom sheet filter Jelajah. Perubahan dikumpulkan dulu di draf dan baru berlaku saat "Terapkan",
 * supaya daftar di belakang tidak berkedip tiap chip disentuh.
 */
export default function FilterSheet({
  visible,
  events,
  value,
  onApply,
  onClose,
}: {
  visible: boolean;
  events: EventItem[];
  value: JelajahFilters;
  onApply: (next: JelajahFilters) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState(value);
  const [minText, setMinText] = useState('');
  const [maxText, setMaxText] = useState('');
  const kota = useMemo(() => kotaPilihan(events), [events]);
  const months = useMemo(() => monthOptions(), []);

  // Muat ulang draf setiap sheet dibuka (render-time sync, tanpa effect).
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setDraft(value);
      setMinText(value.hargaMin === null ? '' : String(value.hargaMin));
      setMaxText(value.hargaMax === null ? '' : String(value.hargaMax));
    }
  }

  function setPrice(min: number | null, max: number | null) {
    setDraft((d) => ({ ...d, hargaMin: min, hargaMax: max }));
    setMinText(min === null ? '' : String(min));
    setMaxText(max === null ? '' : String(max));
  }

  function changeCustom(nextMin: string, nextMax: string) {
    setMinText(nextMin);
    setMaxText(nextMax);
    setDraft((d) => ({ ...d, hargaMin: toNumber(nextMin), hargaMax: toNumber(nextMax) }));
  }

  const min = draft.hargaMin;
  const max = draft.hargaMax;
  const rangeInvalid = min !== null && max !== null && min > max;

  function reset() {
    setDraft({ ...DEFAULT_FILTERS, genre: draft.genre });
    setMinText('');
    setMaxText('');
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <Pressable accessibilityLabel="Tutup filter" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 14) }]}>
          <View style={styles.handle} />
          <View style={styles.head}>
            <DText style={styles.title}>Filter & urutkan</DText>
            <Pressable accessibilityRole="button" accessibilityLabel="Tutup" hitSlop={10} onPress={onClose}>
              <MaterialIcons name="close" size={22} color={Brand.ink} />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
            <Group title="Urutkan">
              <View style={styles.wrap}>
                {SORT_KEYS.map((key) => (
                  <Chip key={key} label={SORT_LABEL[key]} selected={draft.sort === key} onPress={() => setDraft((d) => ({ ...d, sort: key }))} />
                ))}
              </View>
            </Group>

            <Group title="Kota">
              <View style={styles.wrap}>
                <Chip label="Semua kota" selected={draft.kota === null} onPress={() => setDraft((d) => ({ ...d, kota: null }))} />
                {kota.map((option) => (
                  <Chip
                    key={option.slug}
                    label={option.label}
                    muted={!option.ada}
                    selected={draft.kota === option.slug}
                    onPress={() => setDraft((d) => ({ ...d, kota: option.slug }))}
                  />
                ))}
              </View>
              <Text style={styles.hint}>Kota yang tampil pudar belum punya acara saat ini.</Text>
            </Group>

            <Group title="Tanggal acara">
              <View style={styles.wrap}>
                {DATE_PRESETS.map((preset) => (
                  <Chip key={preset.key} label={preset.label} selected={draft.tanggal === preset.key} onPress={() => setDraft((d) => ({ ...d, tanggal: preset.key }))} />
                ))}
              </View>
              <View style={[styles.wrap, { marginTop: 8 }]}>
                {months.map((month) => (
                  <Chip key={month.key} label={month.label} selected={draft.tanggal === month.key} onPress={() => setDraft((d) => ({ ...d, tanggal: month.key }))} />
                ))}
              </View>
            </Group>

            <Group title="Rentang harga tiket">
              <View style={styles.wrap}>
                {PRICE_PRESETS.map((preset) => (
                  <Chip key={preset.label} label={preset.label} selected={min === preset.min && max === preset.max} onPress={() => setPrice(preset.min, preset.max)} />
                ))}
              </View>
              <View style={styles.priceRow}>
                <View style={styles.priceField}>
                  <Text style={styles.prefix}>Rp</Text>
                  <TextInput
                    accessibilityLabel="Harga minimum"
                    keyboardType="number-pad"
                    value={minText}
                    onChangeText={(text) => changeCustom(digits(text), maxText)}
                    placeholder="Min"
                    placeholderTextColor={Brand.grayLight}
                    style={styles.priceInput}
                  />
                </View>
                <Text style={styles.dash}>–</Text>
                <View style={styles.priceField}>
                  <Text style={styles.prefix}>Rp</Text>
                  <TextInput
                    accessibilityLabel="Harga maksimum"
                    keyboardType="number-pad"
                    value={maxText}
                    onChangeText={(text) => changeCustom(minText, digits(text))}
                    placeholder="Maks"
                    placeholderTextColor={Brand.grayLight}
                    style={styles.priceInput}
                  />
                </View>
              </View>
              {rangeInvalid ? <Text style={styles.error}>Harga minimum tidak boleh lebih besar dari maksimum.</Text> : null}
              <Text style={styles.hint}>Acara tampil jika ada kelas tiket dengan harga dalam rentang ini.</Text>
            </Group>
          </ScrollView>

          <View style={styles.actions}>
            <BrandButton tone="ghost" label="Reset" icon="restart-alt" trailing={false} onPress={reset} style={{ flex: 1 }} />
            <BrandButton
              label="Terapkan"
              icon="check"
              disabled={rangeInvalid}
              onPress={() => onApply(draft)}
              style={{ flex: 1.4 }}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(17,24,39,0.5)' },
  sheet: { maxHeight: '88%', backgroundColor: Brand.paper, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingTop: 8, width: '100%', maxWidth: 720, alignSelf: 'center' },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: Brand.line, marginBottom: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  title: { fontSize: 30, lineHeight: 32 },
  group: { marginTop: 16 },
  groupTitle: { color: Brand.gray, fontSize: 11, fontWeight: '700', letterSpacing: 1.6, marginBottom: 9 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 38, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: Brand.line },
  chipOn: { backgroundColor: Brand.teal, borderColor: Brand.teal },
  chipText: { color: Brand.ink, fontSize: 13.5, fontWeight: '600' },
  chipTextOn: { color: '#FFFFFF' },
  hint: { color: Brand.gray, fontSize: 12, marginTop: 8 },
  error: { color: Brand.danger, fontSize: 12.5, marginTop: 8 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  priceField: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 46, paddingHorizontal: 12, gap: 6, borderRadius: 13, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: '#FFFFFF' },
  prefix: { color: Brand.gray, fontSize: 13.5, fontWeight: '700' },
  priceInput: { flex: 1, color: Brand.ink, fontSize: 15, fontWeight: '600', paddingVertical: 0 },
  dash: { color: Brand.gray, fontSize: 16 },
  actions: { flexDirection: 'row', gap: 10, paddingTop: 12 },
});
