import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  type ImageSourcePropType,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import AvatarPicker from '@/components/profile/avatar-picker';
import { DText, Kicker } from '@/components/ui/brand';
import { ErrorBanner, Field, LoadingState, PrimaryButton } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';
import { useTabBarSpace } from '@/hooks/use-tab-bar-space';
import { useAuth } from '@/contexts/AuthContext';
import { avatarUri, type AvatarPreset } from '@/utils/avatars';
import { fetchProfile, updateProfile, uploadAvatar } from '@/utils/api';

export default function ProfileScreen() {
  const bottomSpace = useTabBarSpace();
  const router = useRouter();
  const { user, updateUser, logout, showSplash, hideSplash } = useAuth();
  const [name, setName] = useState(user?.nama ?? '');
  const [phone, setPhone] = useState(user?.no_telepon ?? '');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pendingAvatar, setPendingAvatar] = useState<ImageSourcePropType | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmLogout, setConfirmLogout] = useState(false);

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    try {
      const profile = await fetchProfile();
      await updateUser(profile);
      setName(profile.nama);
      setPhone(profile.no_telepon ?? '');
      setError('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Profil gagal dimuat.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [updateUser]);

  useFocusEffect(useCallback(() => {
    void load();
  }, [load]));

  async function save() {
    setError('');
    setSuccess('');
    if (name.trim().length < 2) {
      setError('Nama minimal 2 karakter.');
      return;
    }
    setSaving(true);
    try {
      const updated = await updateProfile({ nama: name.trim(), no_telepon: phone.trim() });
      await updateUser(updated);
      setName(updated.nama);
      setPhone(updated.no_telepon ?? '');
      setSuccess('Informasi akun berhasil diperbarui.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Profil gagal diperbarui.');
    } finally {
      setSaving(false);
    }
  }

  async function pickAvatar(preset: AvatarPreset) {
    // Tampil langsung (optimistis); unggah ke server jalan di belakang.
    setError('');
    setPendingAvatar(preset.source);
    setPickerOpen(false);
    setAvatarLoading(true);
    try {
      await updateUser(await uploadAvatar(avatarUri(preset), `avatar-${preset.id}.png`, 'image/png'));
      setSuccess('Foto profil berhasil diperbarui.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Foto profil gagal diperbarui.');
    } finally {
      setPendingAvatar(null);
      setAvatarLoading(false);
    }
  }

  async function confirmSignOut() {
    try {
      showSplash('Keluar dari akun...');
      await logout();
      await new Promise((resolve) => setTimeout(resolve, 600));
      router.replace('/(auth)/welcome');
      setTimeout(() => hideSplash(), 400);
    } catch (caught) {
      hideSplash();
      setError(caught instanceof Error ? caught.message : 'Gagal keluar dari akun.');
      setConfirmLogout(false);
    }
  }

  if (loading) {
    return <SafeAreaView style={styles.safeArea}><LoadingState label="Memuat profil..." /></SafeAreaView>;
  }

  const initials = user?.nama.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() ?? 'DR';

  const menu = [
    { icon: 'lock-outline', title: 'Atur ulang kata sandi', subtitle: 'Verifikasi melalui email', onPress: () => router.push('/(auth)/forgot-password') },
    { icon: 'confirmation-number', title: 'Riwayat pembelian', subtitle: 'Lihat status pesanan dan tiket', onPress: () => router.push('/(tabs)/orders') },
  ] as const;
  const app = [
    { icon: 'description', title: 'Syarat & Ketentuan', onPress: () => router.push('/legal/terms') },
    { icon: 'shield', title: 'Kebijakan Privasi', onPress: () => router.push('/legal/privacy') },
  ] as const;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={Brand.gold} />}
        showsVerticalScrollIndicator={false}>
        {/* ===== hero gelap ===== */}
        <View style={styles.hero}>
          <View style={styles.heroInner}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Pilih avatar profil"
              disabled={avatarLoading}
              onPress={() => setPickerOpen(true)}
              style={styles.avatar}>
              {pendingAvatar ? (
                <Image source={pendingAvatar} contentFit="cover" style={styles.avatarImage} />
              ) : user?.avatar_url ? (
                <Image source={{ uri: user.avatar_url }} contentFit="cover" style={styles.avatarImage} />
              ) : (
                <DText style={styles.avatarInitials}>{initials}</DText>
              )}
              <View style={styles.cameraBadge}>
                <MaterialIcons name={avatarLoading ? 'hourglass-top' : 'edit'} size={14} color={Brand.ink} />
              </View>
            </Pressable>
            <View style={{ flex: 1 }}>
              <Kicker>Pelanggan Lok-in</Kicker>
              <DText numberOfLines={2} style={styles.name}>{user?.nama}</DText>
              <Text numberOfLines={1} style={styles.email}>{user?.email}</Text>
            </View>
          </View>
        </View>

        <View style={[styles.content, { paddingBottom: bottomSpace }]}>
          {error ? <ErrorBanner message={error} /> : null}
          {success ? (
            <View style={styles.success} accessibilityRole="alert">
              <MaterialIcons name="check-circle" size={18} color={Brand.teal} />
              <Text style={styles.successText}>{success}</Text>
            </View>
          ) : null}

          <View style={styles.section}>
            <SectionHead icon="person" title="Informasi dasar" />
            <View style={styles.sectionBody}>
              <Field label="Nama lengkap" value={name} onChangeText={setName} placeholder="Nama lengkap" autoComplete="name" />
              <Field label="Alamat email" value={user?.email ?? ''} editable={false} selectTextOnFocus={false} style={{ opacity: 0.65 }} />
              <Field label="Nomor telepon" value={phone} onChangeText={setPhone} placeholder="08xxxxxxxxxx" keyboardType="phone-pad" autoComplete="tel" />
              <PrimaryButton label="Simpan perubahan" onPress={() => void save()} loading={saving} />
            </View>
          </View>

          <View style={styles.section}>
            <SectionHead icon="verified-user" title="Keamanan" />
            <View style={styles.sectionBody}>
              {menu.map((item) => (
                <Pressable key={item.title} onPress={item.onPress} style={styles.menuRow}>
                  <View style={styles.menuIcon}><MaterialIcons name={item.icon} size={19} color={Brand.gold} /></View>
                  <View style={styles.menuCopy}>
                    <Text style={styles.menuTitle}>{item.title}</Text>
                    <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={22} color={Brand.grayLight} />
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <SectionHead icon="info-outline" title="Aplikasi" />
            <View style={styles.sectionBody}>
              {app.map((item) => (
                <Pressable key={item.title} onPress={item.onPress} style={styles.menuRow}>
                  <View style={styles.menuIcon}><MaterialIcons name={item.icon} size={19} color={Brand.gold} /></View>
                  <View style={styles.menuCopy}><Text style={styles.menuTitle}>{item.title}</Text></View>
                  <MaterialIcons name="chevron-right" size={22} color={Brand.grayLight} />
                </Pressable>
              ))}
            </View>
          </View>

          {confirmLogout ? (
            <View style={styles.confirmCard}>
              <View style={styles.confirmHeader}>
                <View style={styles.confirmIconWrap}>
                  <MaterialIcons name="logout" size={20} color={Brand.danger} />
                </View>
                <View style={{ flex: 1 }}>
                  <DText style={styles.confirmTitle}>Keluar dari akun ini?</DText>
                  <Text style={styles.confirmText}>Kamu perlu masuk lagi untuk melihat pesanan dan wishlist.</Text>
                </View>
              </View>
              <View style={styles.confirmActions}>
                <Pressable onPress={() => setConfirmLogout(false)} style={({ pressed }) => [styles.cancelButton, pressed && { opacity: 0.7 }]}>
                  <Text style={styles.cancelText}>Batal</Text>
                </Pressable>
                <Pressable onPress={() => void confirmSignOut()} style={({ pressed }) => [styles.confirmSignOutButton, pressed && { opacity: 0.85 }]}>
                  <MaterialIcons name="logout" size={16} color="#FFFFFF" />
                  <Text style={styles.confirmSignOutText}>Ya, Keluar</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable onPress={() => setConfirmLogout(true)} style={({ pressed }) => [styles.logoutButton, pressed && { opacity: 0.8 }]}>
              <MaterialIcons name="logout" size={18} color={Brand.danger} />
              <Text style={styles.logoutText}>Keluar dari akun</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
      <AvatarPicker visible={pickerOpen} onClose={() => setPickerOpen(false)} onPick={(preset) => void pickAvatar(preset)} />
    </SafeAreaView>
  );
}

function SectionHead({ icon, title }: { icon: React.ComponentProps<typeof MaterialIcons>['name']; title: string }) {
  return (
    <View style={styles.sectionHead}>
      <View style={styles.sectionIcon}><MaterialIcons name={icon} size={16} color={Brand.gold} /></View>
      <DText style={styles.sectionTitle}>{title}</DText>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Brand.ink },
  scroll: { flexGrow: 1, backgroundColor: Brand.paper },
  hero: { backgroundColor: Brand.ink, paddingBottom: 30 },
  heroInner: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 18, flexDirection: 'row', alignItems: 'center', gap: 16 },
  avatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 2, borderColor: Brand.gold, alignItems: 'center', justifyContent: 'center' },
  avatarImage: { width: '100%', height: '100%', borderRadius: 42 },
  avatarInitials: { color: Brand.gold, fontSize: 34 },
  cameraBadge: { position: 'absolute', right: -2, bottom: -2, width: 28, height: 28, borderRadius: 14, backgroundColor: Brand.gold, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: Brand.ink },
  name: { marginTop: 6, color: '#FFFFFF', fontSize: 34, lineHeight: 32 },
  email: { marginTop: 6, color: 'rgba(255,255,255,0.72)', fontSize: 13.5 },
  content: { width: '100%', maxWidth: 720, alignSelf: 'center', padding: 16, paddingBottom: 36, gap: 16 },
  success: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 13, borderRadius: 13, backgroundColor: '#ECFDF5', borderWidth: 1.5, borderColor: 'rgba(15,118,110,0.25)' },
  successText: { flex: 1, color: Brand.teal, fontSize: 13.5, fontWeight: '700' },
  section: { backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: Brand.line, borderRadius: 16, overflow: 'hidden' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1.5, borderBottomColor: Brand.line },
  sectionIcon: { width: 28, height: 28, borderRadius: 7, backgroundColor: Brand.ink, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { fontSize: 24, lineHeight: 26 },
  sectionBody: { padding: 16, gap: 14 },
  menuRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12 },
  menuIcon: { width: 38, height: 38, borderRadius: 10, backgroundColor: Brand.ink, alignItems: 'center', justifyContent: 'center' },
  menuCopy: { flex: 1 },
  menuTitle: { color: Brand.ink, fontSize: 14.5, fontWeight: '700' },
  menuSubtitle: { color: Brand.gray, fontSize: 12, marginTop: 2 },
  logoutButton: { minHeight: 52, borderWidth: 1.5, borderColor: Brand.dangerLine, backgroundColor: Brand.dangerBg, borderRadius: 999, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  logoutText: { color: Brand.danger, fontSize: 14.5, fontWeight: '800' },
  confirmCard: { padding: 16, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: Brand.dangerLine, borderRadius: 16, gap: 16 },
  confirmHeader: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  confirmIconWrap: { width: 40, height: 40, borderRadius: 20, backgroundColor: Brand.dangerBg, alignItems: 'center', justifyContent: 'center' },
  confirmTitle: { fontSize: 26, lineHeight: 26 },
  confirmText: { marginTop: 4, color: Brand.gray, fontSize: 13.5, lineHeight: 19 },
  confirmActions: { flexDirection: 'row', gap: 10 },
  cancelButton: { flex: 1, minHeight: 48, borderRadius: 999, borderWidth: 1.5, borderColor: Brand.line, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: Brand.ink, fontSize: 14.5, fontWeight: '700' },
  confirmSignOutButton: { flex: 1, minHeight: 48, borderRadius: 999, backgroundColor: Brand.danger, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center' },
  confirmSignOutText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '800' },
});
