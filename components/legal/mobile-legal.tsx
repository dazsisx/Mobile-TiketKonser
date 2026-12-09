import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Link, useRouter } from 'expo-router';

import { BackPill } from '@/components/ui/brand';
import { AppScreen, ScreenTitle } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';

type LegalSection = {
  icon: keyof typeof MaterialIcons.glyphMap;
  title: string;
  summary: string;
  content: string | string[];
};

const sections: Record<'terms' | 'privacy', LegalSection[]> = {
  terms: [
    {
      icon: 'explore',
      title: 'Menggunakan DRStar',
      summary: 'Ketentuan dasar penggunaan platform.',
      content: 'DRStar membantu kamu menemukan informasi event dan memesan tiket secara online. Dengan menggunakan layanan ini, kamu dianggap telah membaca, memahami, dan menyetujui seluruh ketentuan yang berlaku, serta setuju menggunakan layanan secara bertanggung jawab dan sesuai peraturan yang berlaku.',
    },
    {
      icon: 'verified-user',
      title: 'Tanggung Jawab Pengguna',
      summary: 'Keakuratan data yang kamu berikan.',
      content: 'Kamu bertanggung jawab untuk memberikan informasi yang benar, lengkap, dan terbaru saat melakukan pendaftaran maupun pemesanan tiket. Data yang tidak akurat dapat memengaruhi proses pemesanan dan keabsahan tiket.',
    },
    {
      icon: 'confirmation-number',
      title: 'Pemesanan Tiket',
      summary: 'Ketentuan mengikuti penyelenggara event.',
      content: 'Setiap pemesanan yang berhasil dilakukan akan mengikuti ketentuan dari event atau penyelenggara terkait. Pastikan kembali informasi event, jadwal, lokasi, dan jumlah tiket sebelum menyelesaikan pemesanan, karena kesalahan input menjadi tanggung jawab pengguna.',
    },
    {
      icon: 'credit-card',
      title: 'Pembayaran',
      summary: 'Diproses melalui metode resmi DRStar.',
      content: 'Pembayaran tiket dilakukan melalui metode pembayaran yang tersedia di platform DRStar. Pesanan akan diproses setelah pembayaran berhasil dikonfirmasi sesuai dengan ketentuan yang berlaku.',
    },
    {
      icon: 'refresh',
      title: 'Pembatalan & Pengembalian Dana',
      summary: 'Kebijakan berbeda tiap event.',
      content: 'Kebijakan pembatalan dan pengembalian dana dapat berbeda pada setiap event. Kami menyarankan untuk membaca ketentuan event secara saksama sebelum melakukan pembelian tiket.',
    },
    {
      icon: 'security',
      title: 'Aktivitas Terlarang',
      summary: 'Batasan penggunaan layanan.',
      content: 'Pengguna dilarang menggunakan layanan DRStar untuk tindakan yang melanggar hukum, melakukan penipuan, menyalahgunakan sistem, atau mengganggu keamanan dan kenyamanan pengguna lain.',
    },
    {
      icon: 'update',
      title: 'Perubahan Ketentuan',
      summary: 'Pembaruan berkala oleh DRStar.',
      content: 'DRStar berhak mengubah atau memperbarui syarat dan ketentuan sewaktu-waktu. Perubahan akan berlaku sejak dipublikasikan pada website DRStar.',
    },
  ],
  privacy: [
    {
      icon: 'storage',
      title: 'Informasi yang Kami Kumpulkan',
      summary: 'Data yang diperlukan untuk layanan.',
      content: 'DRStar dapat mengumpulkan informasi seperti nama, alamat email, nomor telepon, serta data lain yang diperlukan untuk menyediakan layanan dan memproses pemesanan tiket.',
    },
    {
      icon: 'settings',
      title: 'Bagaimana Kami Menggunakan Informasi',
      summary: 'Untuk memproses dan meningkatkan layanan.',
      content: [
        'Memproses pemesanan tiket',
        'Menghubungi pengguna terkait pesanan atau event',
        'Memberikan informasi dan pembaruan layanan',
        'Meningkatkan kualitas layanan DRStar',
        'Menjaga keamanan sistem dan mencegah penyalahgunaan',
      ],
    },
    {
      icon: 'lock',
      title: 'Perlindungan Data',
      summary: 'Langkah keamanan yang kami terapkan.',
      content: 'Kami menerapkan langkah-langkah keamanan yang sesuai untuk melindungi data pribadi pengguna dari akses, penggunaan, atau penyebaran yang tidak sah.',
    },
    {
      icon: 'share',
      title: 'Berbagi Informasi',
      summary: 'Tidak dijual ke pihak ketiga.',
      content: 'DRStar tidak akan menjual atau menyebarkan informasi pribadi pengguna kepada pihak lain tanpa izin, kecuali diperlukan untuk proses layanan, pembayaran, penyelenggaraan event, atau diwajibkan oleh hukum.',
    },
    {
      icon: 'cookie',
      title: 'Cookie',
      summary: 'Meningkatkan pengalaman penggunaan.',
      content: 'Kami dapat menggunakan cookie atau teknologi serupa untuk meningkatkan pengalaman pengguna, memahami penggunaan website, dan membantu pengembangan layanan.',
    },
    {
      icon: 'verified-user',
      title: 'Hak Pengguna',
      summary: 'Akses atas data pribadimu.',
      content: 'Kamu dapat menghubungi tim DRStar kapan saja untuk menanyakan informasi mengenai data pribadi yang digunakan dalam layanan.',
    },
    {
      icon: 'update',
      title: 'Pembaruan Kebijakan',
      summary: 'Perubahan dipublikasikan secara terbuka.',
      content: 'Kebijakan Privasi ini dapat diperbarui sewaktu-waktu. Perubahan akan dipublikasikan melalui website DRStar. Dengan menggunakan layanan DRStar, kamu menyetujui pengumpulan dan penggunaan informasi sesuai kebijakan ini.',
    },
  ],
};

export default function MobileLegal({ variant }: { variant: 'terms' | 'privacy' }) {
  const router = useRouter();
  const [openIndex, setOpenIndex] = useState(0);
  const isTerms = variant === 'terms';

  return (
    <AppScreen>
      <View style={styles.back}>
        <BackPill dark={false} onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} />
      </View>
      <ScreenTitle
        eyebrow="Legalitas"
        title={isTerms ? 'Syarat & Ketentuan' : 'Kebijakan Privasi'}
        subtitle={
          isTerms
            ? 'Ketentuan penggunaan layanan DRStar sebelum memesan tiket.'
            : 'Bagaimana DRStar mengumpulkan, menggunakan, dan melindungi data pribadimu.'
        }
      />
      <View style={styles.switcher}>
        <Link href="/legal/terms" asChild>
          <Pressable style={StyleSheet.flatten([styles.switchItem, isTerms && styles.switchActive])}>
            <Text style={[styles.switchText, isTerms && styles.switchTextActive]}>Ketentuan</Text>
          </Pressable>
        </Link>
        <Link href="/legal/privacy" asChild>
          <Pressable style={StyleSheet.flatten([styles.switchItem, !isTerms && styles.switchActive])}>
            <Text style={[styles.switchText, !isTerms && styles.switchTextActive]}>Privasi</Text>
          </Pressable>
        </Link>
      </View>
      <View style={styles.list}>
        {sections[variant].map((section, index) => {
          const isOpen = openIndex === index;
          return (
            <View key={section.title} style={styles.section}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: isOpen }}
                onPress={() => setOpenIndex(isOpen ? -1 : index)}
                style={styles.sectionButton}>
                <View style={styles.iconBox}>
                  <MaterialIcons name={section.icon} size={19} color={Brand.gold} />
                </View>
                <View style={styles.sectionText}>
                  <Text style={styles.sectionTitle}>{index + 1}. {section.title}</Text>
                  <Text style={styles.summary}>{section.summary}</Text>
                </View>
                <MaterialIcons name={isOpen ? 'expand-less' : 'expand-more'} size={21} color="#6B7280" />
              </Pressable>
              {isOpen ? (
                <View style={styles.detail}>
                  {Array.isArray(section.content) ? section.content.map((item) => (
                    <View key={item} style={styles.bullet}>
                      <View style={styles.bulletDot} />
                      <Text style={styles.body}>{item}</Text>
                    </View>
                  )) : <Text style={styles.body}>{section.content}</Text>}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  back: { marginBottom: 18 },
  switcher: { flexDirection: 'row', gap: 9, marginTop: 4, marginBottom: 18 },
  switchItem: { borderWidth: 1.5, borderColor: Brand.line, borderRadius: 999, paddingHorizontal: 17, minHeight: 42, justifyContent: 'center', backgroundColor: '#FFFFFF' },
  switchActive: { backgroundColor: Brand.teal, borderColor: Brand.teal },
  switchText: { color: Brand.ink, fontSize: 13.5, fontWeight: '600' },
  switchTextActive: { color: '#FFFFFF' },
  list: { backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: Brand.line, borderRadius: 16, overflow: 'hidden' },
  section: { borderBottomWidth: 1, borderBottomColor: Brand.line },
  sectionButton: { minHeight: 72, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, gap: 12 },
  iconBox: { width: 38, height: 38, borderRadius: 10, backgroundColor: Brand.ink, alignItems: 'center', justifyContent: 'center' },
  sectionText: { flex: 1 },
  sectionTitle: { color: Brand.ink, fontSize: 15, fontWeight: '700' },
  summary: { color: Brand.gray, fontSize: 12.5, marginTop: 3 },
  detail: { paddingLeft: 64, paddingRight: 18, paddingBottom: 18, gap: 8 },
  body: { color: '#4B5563', fontSize: 14, lineHeight: 22, flexShrink: 1 },
  bullet: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  bulletDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Brand.gold, marginTop: 8 },
});
