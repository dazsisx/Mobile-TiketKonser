import { Image, StyleSheet, View } from 'react-native';

/** Tekstur grain halus seperti hero di website (noise fraktal opacity rendah). */
export default function Grain({ opacity = 0.07 }: { opacity?: number }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={StyleSheet.absoluteFill}>
      <Image source={require('@/assets/images/grain.png')} resizeMode="repeat" style={[StyleSheet.absoluteFill, { opacity }]} />
    </View>
  );
}
