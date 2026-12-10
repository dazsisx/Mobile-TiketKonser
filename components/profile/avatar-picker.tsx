import { Image } from 'expo-image';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DText, Kicker } from '@/components/ui/brand';
import { Brand } from '@/constants/theme';
import { AVATAR_PRESETS, type AvatarPreset } from '@/utils/avatars';

/** Bottom sheet pilihan avatar: 3 cowok + 3 cewek dengan tampilan berbeda. */
export default function AvatarPicker({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (preset: AvatarPreset) => void;
}) {
  const insets = useSafeAreaInsets();
  const groups: { title: string; gender: AvatarPreset['gender'] }[] = [
    { title: 'Cowok', gender: 'cowok' },
    { title: 'Cewek', gender: 'cewek' },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Tutup pilihan avatar" />
      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
        <View style={styles.grabber} />
        <View style={styles.head}>
          <View style={{ flex: 1 }}>
            <Kicker>Foto profil</Kicker>
            <DText style={styles.title}>Pilih avatar</DText>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Tutup" hitSlop={10} onPress={onClose} style={styles.close}>
            <MaterialIcons name="close" size={20} color={Brand.ink} />
          </Pressable>
        </View>

        {groups.map((group) => (
          <View key={group.gender} style={styles.group}>
            <Text style={styles.groupTitle}>{group.title.toUpperCase()}</Text>
            <View style={styles.row}>
              {AVATAR_PRESETS.filter((p) => p.gender === group.gender).map((preset) => {
                return (
                  <Pressable
                    key={preset.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Pakai avatar ${preset.gender} ${preset.id.slice(-1)}`}
                    onPress={() => onPick(preset)}
                    style={({ pressed }) => [styles.item, pressed && { transform: [{ scale: 0.94 }] }]}>
                    <View style={styles.imageWrap}>
                      <Image source={preset.source} contentFit="cover" style={styles.image} />
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(17,24,39,0.55)' },
  sheet: { backgroundColor: Brand.paper, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 18, paddingTop: 10, width: '100%', maxWidth: 720, alignSelf: 'center' },
  grabber: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, backgroundColor: Brand.line, marginBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  title: { fontSize: 32, lineHeight: 32, marginTop: 4 },
  close: { width: 38, height: 38, borderRadius: 19, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  group: { marginTop: 14 },
  groupTitle: { color: Brand.gray, fontSize: 11.5, fontWeight: '700', letterSpacing: 1.6, marginBottom: 10 },
  row: { flexDirection: 'row', gap: 12 },
  item: { flex: 1, alignItems: 'center' },
  imageWrap: { width: '100%', aspectRatio: 1, borderRadius: 999, overflow: 'hidden', borderWidth: 3, borderColor: '#FFFFFF', backgroundColor: Brand.poster },
  image: { width: '100%', height: '100%' },
});
