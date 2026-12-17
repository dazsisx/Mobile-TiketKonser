import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Brand } from '@/constants/theme';

/**
 * Poster utuh tanpa terpotong: gambar asli ditampilkan `contain` di atas
 * latar dari poster yang sama (di-blur), jadi kotak selalu terisi penuh
 * walau rasio poster beda-beda (portrait / landscape / persegi).
 * Isi `style` dengan ukuran kotak (width/height/aspectRatio/radius).
 */
export default function PosterFit({
  uri,
  style,
  blur = 24,
  children,
}: {
  uri: string | null | undefined;
  style?: StyleProp<ViewStyle>;
  blur?: number;
  children?: React.ReactNode;
}) {
  return (
    <View style={[styles.box, style]}>
      {uri ? (
        <>
          <Image source={{ uri }} contentFit="cover" blurRadius={blur} cachePolicy="memory-disk" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, styles.shade]} />
          <Image source={{ uri }} contentFit="contain" contentPosition="center" transition={200} cachePolicy="memory-disk" style={StyleSheet.absoluteFill} />
        </>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden', backgroundColor: Brand.poster },
  shade: { backgroundColor: 'rgba(17,24,39,0.18)' },
});
