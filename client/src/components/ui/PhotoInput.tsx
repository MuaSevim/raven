import { useEffect, useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Camera, X, ImagePlus } from 'lucide-react-native';
import { colors, typography, spacing, borderRadius } from '../../theme';
import { toLocalJpeg, toPreviewDataUri } from '../../utils/image';
import { Alert } from './Dialog';

interface PhotoInputProps {
  /** Local file uri of the chosen photo (what gets uploaded), or null. */
  uri: string | null;
  onChange: (uri: string | null) => void;
  title?: string;
  hint?: string;
  /** Width / height of the box. */
  aspect?: number;
  /** Let the picker crop (4:3). Off for documents so nothing is cut away. */
  crop?: boolean;
}

/** One photo field for the whole app: empty box → choose source → real preview with Change / Remove. */
export default function PhotoInput({ uri, onChange, title = 'Add a photo', hint = 'Take a photo or choose from your gallery', aspect = 4 / 3, crop = true }: PhotoInputProps) {
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!uri) {
      setPreview(null);
      return;
    }
    setBusy(true);
    toPreviewDataUri(uri)
      .then((p) => !cancelled && setPreview(p))
      .catch(() => !cancelled && setPreview(uri))
      .finally(() => !cancelled && setBusy(false));
    return () => {
      cancelled = true;
    };
  }, [uri]);

  const handle = async (result: ImagePicker.ImagePickerResult) => {
    if (result.canceled || !result.assets[0]) return;
    setBusy(true);
    try {
      onChange(await toLocalJpeg(result.assets[0].uri));
    } catch {
      Alert.alert('Could not use this photo', 'Please try another one.');
      setBusy(false);
    }
  };

  const options = { mediaTypes: ['images'] as ImagePicker.MediaType[], allowsEditing: crop, aspect: [4, 3] as [number, number], quality: 0.8 };

  const fromLibrary = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert('Permission needed', 'Please allow photo access in Settings.');
    await handle(await ImagePicker.launchImageLibraryAsync(options));
  };
  const fromCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return Alert.alert('Permission needed', 'Please allow camera access in Settings.');
    await handle(await ImagePicker.launchCameraAsync(options));
  };

  const choose = () =>
    Alert.alert('Add photo', undefined, [
      { text: 'Take photo', onPress: () => setTimeout(fromCamera, 350) },
      { text: 'Choose from library', onPress: () => setTimeout(fromLibrary, 350) },
      { text: 'Cancel', style: 'cancel' },
    ]);

  if (!uri) {
    return (
      <TouchableOpacity style={[styles.box, styles.empty, { aspectRatio: aspect }]} onPress={choose} activeOpacity={0.8}>
        <View style={styles.iconWrap}>
          <ImagePlus size={26} color={colors.textPrimary} strokeWidth={1.6} />
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.hint}>{hint}</Text>
      </TouchableOpacity>
    );
  }

  return (
    <View style={[styles.box, { aspectRatio: aspect }]}>
      {preview ? <Image source={{ uri: preview }} style={styles.image} resizeMode="cover" /> : null}
      {busy || !preview ? (
        <View style={styles.busy}>
          <ActivityIndicator color={colors.textPrimary} />
        </View>
      ) : null}
      <TouchableOpacity style={styles.remove} onPress={() => onChange(null)} hitSlop={8}>
        <X size={18} color={colors.textInverse} />
      </TouchableOpacity>
      <TouchableOpacity style={styles.change} onPress={choose} activeOpacity={0.85}>
        <Camera size={16} color={colors.textPrimary} />
        <Text style={styles.changeText}>Change</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', borderRadius: borderRadius.xl, overflow: 'hidden', backgroundColor: colors.backgroundSecondary },
  empty: { alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border },
  iconWrap: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  title: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.base, color: colors.textPrimary },
  hint: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textSecondary, textAlign: 'center', paddingHorizontal: spacing.lg },
  image: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  busy: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.6)' },
  remove: { position: 'absolute', top: spacing.sm, right: spacing.sm, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', justifyContent: 'center' },
  change: { position: 'absolute', bottom: spacing.sm, right: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, backgroundColor: colors.background, paddingHorizontal: spacing.md, height: 36, borderRadius: borderRadius.full },
  changeText: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.sm, color: colors.textPrimary },
});
