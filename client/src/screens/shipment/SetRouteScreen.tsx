import { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { MapPin, Plane, ChevronDown } from 'lucide-react-native';
import { colors, typography, spacing, borderRadius } from '../../theme';
import { useShipmentStore } from '../../store/useShipmentStore';
import { StepHeader, BottomButton } from '../../components/shipment';
import { PlaceSheet } from '../../components/ui';
import { useExitWarning } from '../../hooks/useExitWarning';

type End = 'origin' | 'dest';

function Field({ label, icon, city, country, onPress }: { label: string; icon: React.ReactNode; city: string; country: string; onPress: () => void }) {
  return (
    <View style={styles.block}>
      <View style={styles.labelRow}>
        {icon}
        <Text style={styles.label}>{label}</Text>
      </View>
      <TouchableOpacity style={styles.field} onPress={onPress} activeOpacity={0.8}>
        <View style={{ flex: 1 }}>
          <Text style={city ? styles.value : styles.placeholder}>{city || 'Search a city'}</Text>
          {city ? <Text style={styles.country}>{country}</Text> : null}
        </View>
        <ChevronDown size={20} color={colors.textTertiary} />
      </TouchableOpacity>
    </View>
  );
}

export default function SetRouteScreen() {
  const navigation = useNavigation<any>();
  const { draft, setDraft, totalSteps } = useShipmentStore();
  const { showExitAlert } = useExitWarning();
  const [picker, setPicker] = useState<End | null>(null);

  const canProceed = Boolean(draft.originCity && draft.destCity);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StepHeader title="Set the route" currentStep={1} totalSteps={totalSteps} onClose={showExitAlert} onBack={showExitAlert} />

      <View style={styles.body}>
        <Field
          label="From"
          icon={<MapPin size={20} color={colors.textPrimary} />}
          city={draft.originCity}
          country={draft.originCountry}
          onPress={() => setPicker('origin')}
        />
        <Field
          label="To"
          icon={<Plane size={20} color={colors.textPrimary} />}
          city={draft.destCity}
          country={draft.destCountry}
          onPress={() => setPicker('dest')}
        />
      </View>

      <BottomButton label="Next" onPress={() => navigation.navigate('PackageDetails')} disabled={!canProceed} />

      <PlaceSheet
        visible={picker !== null}
        title={picker === 'origin' ? 'Leaving from' : 'Going to'}
        cityOnly
        onClose={() => setPicker(null)}
        onSelect={(p) =>
          setDraft(
            picker === 'origin'
              ? { originCountry: p.country, originCity: p.city }
              : { destCountry: p.country, destCity: p.city },
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.xl },
  block: { gap: spacing.sm },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.lg, color: colors.textPrimary },
  field: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.backgroundSecondary, borderRadius: borderRadius.xl, paddingHorizontal: spacing.md, paddingVertical: spacing.md, minHeight: 64 },
  value: { fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.lg, color: colors.textPrimary },
  country: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textSecondary },
  placeholder: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.lg, color: colors.placeholder },
});
