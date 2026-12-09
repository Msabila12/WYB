import * as ImagePicker from 'expo-image-picker';
import { Linking } from 'react-native';

export const callPhone = (phone: string) => Linking.openURL(`tel:+${phone.replace(/^\+/, '')}`).catch(() => {});

export async function pickImage(): Promise<string | null> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9, allowsEditing: true, aspect: [4, 3] });
  return res.canceled ? null : res.assets[0]?.uri ?? null;
}
