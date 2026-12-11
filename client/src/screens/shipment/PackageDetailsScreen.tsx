import { useState } from 'react';
import { useExitWarning } from '../../hooks/useExitWarning';
import { View, Text, ScrollView, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Package } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { StepHeader, BottomButton } from '../../components/shipment/StepComponents';
import { useShipmentStore } from '../../store/useShipmentStore';
import { colors, spacing } from '../../theme';
import { styles } from './PackageDetailsScreen.styles';

import { ChipGroup, PhotoInput } from '../../components/ui';

type WeightUnit = 'kg' | 'lb' | 'g';

const QUICK_WEIGHTS: Record<WeightUnit, number[]> = {
  kg: [0.5, 1, 2, 5, 10],
  lb: [1, 2, 5, 10, 20],
  g: [250, 500, 1000, 2000],
};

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

        <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
          <ChipGroup options={WEIGHT_UNITS} value={weightUnit} onChange={setWeightUnit} />
          <ChipGroup
            options={QUICK_WEIGHTS[weightUnit].map((w) => ({ value: w, label: `${w} ${weightUnit}` }))}
            value={weightValue}
            onChange={(w) => setWeight(String(w))}
          />
        </View>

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

        <PhotoInput uri={imageUri} onChange={setImageUri} title="Add package photo" />
      </ScrollView>

      <BottomButton
        label="Next"
        onPress={handleNext}
        disabled={!canProceed}
      />
    </SafeAreaView>
  );
}
