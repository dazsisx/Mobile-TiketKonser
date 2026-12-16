import { Image } from 'react-native';

export type AvatarPreset = {
  id: string;
  gender: 'cowok' | 'cewek';
  /** Hasil require() gambar lokal (id aset). */
  source: number;
};

/** 6 avatar bawaan (3 cowok, 3 cewek). Dipilih langsung di profil, tanpa perlu foto dari galeri. */
export const AVATAR_PRESETS: AvatarPreset[] = [
  { id: 'cowo-1', gender: 'cowok', source: require('@/assets/images/avatars/cowo-1.png') },
  { id: 'cowo-2', gender: 'cowok', source: require('@/assets/images/avatars/cowo-2.png') },
  { id: 'cowo-3', gender: 'cowok', source: require('@/assets/images/avatars/cowo-3.png') },
  { id: 'cewe-1', gender: 'cewek', source: require('@/assets/images/avatars/cewe-1.png') },
  { id: 'cewe-2', gender: 'cewek', source: require('@/assets/images/avatars/cewe-2.png') },
  { id: 'cewe-3', gender: 'cewek', source: require('@/assets/images/avatars/cewe-3.png') },
];

/** Alamat file avatar bawaan (dev: dari Metro, rilis: file lokal) untuk diunggah ke backend. */
export function avatarUri(preset: AvatarPreset) {
  return Image.resolveAssetSource(preset.source)?.uri ?? '';
}
