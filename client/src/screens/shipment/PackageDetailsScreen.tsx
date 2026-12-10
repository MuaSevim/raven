import { useState } from 'react';
import { useExitWarning } from '../../hooks/useExitWarning';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Image, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronDown, Upload, Camera, X, Package } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { StepHeader, BottomButton } from '../../components/shipment/StepComponents';
import { useShipmentStore } from '../../store/useShipmentStore';
import { colors } from '../../theme';
import { styles } from './PackageDetailsScreen.styles';

type WeightUnit = 'kg' | 'lb' | 'g';

const WEIGHT_UNITS: { value: WeightUnit; label: string }[] = [
  { value: 'kg', label: 'Kilograms (kg)' },
  { value: 'lb', label: 'Pounds (lb)' },
  { value: 'g', label: 'Grams (g)' },
];

export default function PackageDetailsScreen() {
  const navigation = useNavigation<any>();
  const { draft, setDraft, totalSteps } = useShipmentStore();

  const [weight, setWeight] = useState(draft.weight);
  const [weightUnit, setWeightUnit] = useState<WeightUnit>(draft.weightUnit);
  const [content, setContent] = useState(draft.content);
  const [imageUri, setImageUri] = useState<string | null>(draft.packageImageUri);
  const [showUnitPicker, setShowUnitPicker] = useState(false);

  const weightValue = parseFloat(weight);
  const canProceed =
    Number.isFinite(weightValue) &&
    weightValue >= 0.1 &&
    weightValue <= 50 &&
    content.length > 0 &&
    imageUri !== null;

  const handleWeightChange = (value: string) => {
    // Allow only numbers and one decimal point
    const sanitized = value.replace(/[^0-9.,]/g, '').replace(',', '.');
    // Ensure only one decimal point
    const parts = sanitized.split('.');
    if (parts.length > 2) return;
    setWeight(sanitized);
  };

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please grant camera roll permissions to upload images.');
      return;
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.4, // Pre-compress at pick time; storage.ts compresses again
      });

      if (!result.canceled && result.assets[0]) {
        setImageUri(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image. Please try again.');
    }
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please grant camera permissions to take photos.');
      return;
    }

    try {
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.4, // Pre-compress at capture time; storage.ts compresses again
      });

      if (!result.canceled && result.assets[0]) {
        setImageUri(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error taking photo:', error);
      Alert.alert('Error', 'Failed to open camera. Please try again.');
    }
  };

  const showImageOptions = () => {
    // Use Alert.alert on all platforms - it works reliably
    Alert.alert(
      'Add Package Photo',
      'Choose how you want to add the photo',
      [
        { text: 'Take Photo', onPress: () => setTimeout(takePhoto, 100) },
        { text: 'Choose from Library', onPress: () => setTimeout(pickImage, 100) },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const removeImage = () => {
    setImageUri(null);
  };

  const handleNext = () => {
    setDraft({
      weight,
      weightUnit,
      content,
      packageImageUri: imageUri,
      packageImageUrl: null,
    });
    navigation.navigate('DeliveryWindow');
  };

  const handleBack = () => {
    navigation.goBack();
  };

  const { showExitAlert } = useExitWarning();

  const handleClose = () => {
    showExitAlert();
  };

  const getUnitLabel = () => {
    return WEIGHT_UNITS.find(u => u.value === weightUnit)?.label || 'kg';
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StepHeader
        title="Package Details"
        currentStep={2}
        totalSteps={totalSteps}
        onClose={handleClose}
        onBack={handleBack}
      />

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Weight Section */}
        <View style={styles.sectionHeader}>
          <Package size={20} color={colors.textPrimary} strokeWidth={2} />
          <Text style={styles.sectionTitle}>Package Weight</Text>
        </View>

        <View style={styles.weightRow}>
          <View style={styles.weightInputContainer}>
            <TextInput
              style={styles.weightInput}
              value={weight}
              onChangeText={handleWeightChange}
              keyboardType="decimal-pad"
              placeholder="1.25"
              placeholderTextColor={colors.placeholder}
            />
          </View>

          <TouchableOpacity
            style={styles.unitSelector}
            onPress={() => setShowUnitPicker(!showUnitPicker)}
          >
            <Text style={styles.unitText}>{weightUnit}</Text>
            <ChevronDown size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {showUnitPicker && (
          <View style={styles.unitPicker}>
            {WEIGHT_UNITS.map((unit) => (
              <TouchableOpacity
                key={unit.value}
                style={[
                  styles.unitOption,
                  weightUnit === unit.value && styles.unitOptionSelected,
                ]}
                onPress={() => {
                  setWeightUnit(unit.value);
                  setShowUnitPicker(false);
                }}
              >
                <Text style={[
                  styles.unitOptionText,
                  weightUnit === unit.value && styles.unitOptionTextSelected,
                ]}>
                  {unit.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Content Section */}
        <Text style={styles.label}>Package Contents</Text>
        <Text style={styles.labelHint}>Describe what's inside the package</Text>

        <TextInput
          style={styles.contentInput}
          value={content}
          onChangeText={setContent}
          placeholder="e.g., Electronics, Documents, Clothing..."
          placeholderTextColor={colors.placeholder}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />

        <Text style={styles.disclaimer}>
          ⚠️ Raven is not responsible for illegal items. Please review airport and
          international shipping <Text style={styles.link}>policies</Text>.
        </Text>

        {/* Image Upload Section */}
        <Text style={styles.label}>Package Photo</Text>
        <Text style={styles.labelHint}>Required - helps travelers identify your package</Text>

        {imageUri ? (
          <View style={styles.imagePreviewContainer}>
            <Image source={{ uri: imageUri }} style={styles.imagePreview} />
            <TouchableOpacity style={styles.removeImageBtn} onPress={removeImage}>
              <X size={20} color={colors.textInverse} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.changeImageBtn} onPress={showImageOptions}>
              <Camera size={16} color={colors.textPrimary} />
              <Text style={styles.changeImageText}>Change</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={styles.uploadContainer} onPress={showImageOptions}>
            <View style={styles.uploadIconContainer}>
              <Upload size={28} color={colors.textPrimary} strokeWidth={1.5} />
            </View>
            <Text style={styles.uploadTitle}>Upload Photo</Text>
            <Text style={styles.uploadSubtitle}>
              Take a photo or choose from your gallery
            </Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      <BottomButton
        label="Next"
        onPress={handleNext}
        disabled={!canProceed}
      />
    </SafeAreaView>
  );
}
