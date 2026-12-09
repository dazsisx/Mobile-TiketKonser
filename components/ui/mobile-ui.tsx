import { Image } from 'expo-image';
import { Kicker } from '@/components/ui/brand';
import { Link } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { Brand, Display } from '@/constants/theme';

const colors = {
  background: Brand.paper,
  card: Brand.surface,
  text: Brand.ink,
  muted: Brand.gray,
  border: Brand.line,
  teal: Brand.teal,
  amber: Brand.gold,
};

export function AppScreen({
  children,
  scroll = true,
  style,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  style?: object;
}) {
  const content = scroll ? (
    <ScrollView
      contentContainerStyle={[styles.screenContent, style]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.screenContent, styles.fill, style]}>
      {children}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {content}
    </SafeAreaView>
  );
}

/** Logo Lok-in (dari FE public/logo-lok-in-transparent.svg). `mark` = hanya penanda pin, untuk badge bulat. `size` = tinggi. */
export function BrandLogo({ size = 58, variant = 'full' }: { size?: number; variant?: 'full' | 'mark' }) {
  const mark = variant === 'mark';
  return (
    <Image
      accessibilityLabel="Lok-in"
      source={mark ? require('@/assets/images/logo-mark.png') : require('@/assets/images/logo-lok-in.png')}
      contentFit="contain"
      style={{ width: size * (mark ? 0.8 : 3.59), height: size }}
    />
  );
}

export function ScreenTitle({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <Animated.View
      entering={FadeInDown.springify().damping(18).stiffness(115)}
      style={styles.titleBlock}>
      {eyebrow ? <Kicker>{eyebrow}</Kicker> : null}
      <Text style={styles.title}>{title}</Text>
      <View style={styles.titleBar} />
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </Animated.View>
  );
}

export function Field({
  label,
  error,
  style: inputStyle,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={styles.fieldContainer}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        {...props}
        placeholderTextColor="#9CA3AF"
        style={[styles.field, props.multiline && styles.multiline, inputStyle]}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'outline' | 'danger';
}) {
  const isDisabled = disabled || loading;
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        accessibilityRole="button"
        disabled={isDisabled}
        onPress={onPress}
        // eslint-disable-next-line react-hooks/immutability
        onPressIn={() => { scale.value = withSpring(0.96, { damping: 13, stiffness: 170 }); }}
        // eslint-disable-next-line react-hooks/immutability
        onPressOut={() => { scale.value = withSpring(1, { damping: 13, stiffness: 170 }); }}
        style={[
          styles.button,
          variant === 'outline' && styles.buttonOutline,
          variant === 'danger' && styles.buttonDanger,
          isDisabled && styles.buttonDisabled,
        ]}>
        {loading ? (
          <ActivityIndicator color={variant === 'outline' ? colors.text : Brand.paper} />
        ) : (
          <Text style={[styles.buttonText, variant === 'outline' && styles.buttonOutlineText, variant === 'danger' && { color: Brand.danger }]}>
            {label}
          </Text>
        )}
      </Pressable>
    </Animated.View>
  );
}

export function InlineLink({
  label,
  href,
}: {
  label: string;
  href: '/(auth)/welcome' | '/(auth)/login' | '/(auth)/register' | '/(auth)/forgot-password' | '/legal/terms' | '/legal/privacy';
}) {
  return (
    <Link href={href} style={styles.link}>
      {label}
    </Link>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <Animated.View
      entering={FadeInDown.springify().damping(18).stiffness(130)}
      accessibilityRole="alert"
      style={styles.errorBanner}>
      <Text style={styles.errorBannerText}>{message}</Text>
    </Animated.View>
  );
}

export function LoadingState({ label = 'Memuat...' }: { label?: string }) {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={Brand.gold} size="large" />
      <Text style={styles.subtitle}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  screenContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 34,
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    flexGrow: 1,
  },
  fill: {
    justifyContent: 'center',
  },
  titleBlock: {
    marginBottom: 22,
  },
  title: {
    color: colors.text,
    fontFamily: Display.black,
    textTransform: 'uppercase',
    fontSize: 44,
    lineHeight: 42,
    marginTop: 8,
  },
  titleBar: { width: 44, height: 4, borderRadius: 4, marginTop: 9, backgroundColor: Brand.gold },
  subtitle: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 7,
  },
  fieldContainer: {
    gap: 7,
  },
  fieldLabel: {
    color: Brand.gray,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  field: {
    minHeight: 51,
    borderRadius: 13,
    paddingHorizontal: 14,
    color: colors.text,
    fontSize: 15,
    fontWeight: '500',
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: 'rgba(255,255,255,0.8)',
  },
  multiline: {
    minHeight: 100,
    paddingTop: 13,
    textAlignVertical: 'top',
  },
  errorText: {
    color: '#B42318',
    fontSize: 11,
  },
  button: {
    minHeight: 52,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: Brand.ink,
    backgroundColor: Brand.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  buttonText: {
    color: Brand.paper,
    fontSize: 15,
    fontWeight: '800',
  },
  buttonOutline: {
    backgroundColor: 'transparent',
    borderColor: Brand.line,
  },
  buttonOutlineText: {
    color: colors.text,
  },
  buttonDanger: {
    backgroundColor: Brand.dangerBg,
    borderColor: Brand.dangerLine,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  link: {
    color: colors.teal,
    fontSize: 13,
    fontWeight: '700',
  },
  errorBanner: {
    borderRadius: 13,
    borderColor: Brand.dangerLine,
    borderWidth: 1.5,
    backgroundColor: Brand.dangerBg,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  errorBannerText: {
    color: Brand.danger,
    fontSize: 13.5,
    lineHeight: 19,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    padding: 32,
  },
});
