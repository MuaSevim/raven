import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, ArrowRight } from 'lucide-react-native';
import { CommonActions, useNavigation, useRoute } from '@react-navigation/native';
import { colors, typography, spacing, borderRadius } from '../../theme';
import { getCurrencySymbol, formatDate } from '../../utils/format';
import { Button, ResultView } from '../../components/ui';

/** Shown once after publishing. Reads only the shipment the server returned, never the (cleared) draft. */
export default function DeliveryPostedScreen() {
  const navigation = useNavigation<any>();
  const shipment = useRoute<any>().params?.shipment;

  const done = () =>
    navigation.dispatch(CommonActions.reset({ index: 0, routes: [{ name: 'MainTabs', params: { screen: 'HomeTab' } }] }));

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <ResultView
        icon={<Check size={44} color={colors.textInverse} strokeWidth={2.5} />}
        title="Delivery posted"
        message="Travellers on this route can now offer to carry it. We will email you when someone does."
        actions={<Button title="Done" onPress={done} size="lg" />}
      >
        {shipment ? (
          <View style={styles.card}>
            <View style={styles.route}>
              <Text style={styles.city} numberOfLines={1}>{shipment.originCity}</Text>
              <ArrowRight size={16} color={colors.textTertiary} />
              <Text style={styles.city} numberOfLines={1}>{shipment.destCity}</Text>
            </View>
            <Text style={styles.meta}>
              {formatDate(shipment.dateStart)} – {formatDate(shipment.dateEnd)}
            </Text>
            <Text style={styles.price}>{getCurrencySymbol(shipment.currency)}{shipment.price}</Text>
          </View>
        ) : null}
      </ResultView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  card: { backgroundColor: colors.backgroundSecondary, borderRadius: borderRadius.xl, padding: spacing.lg, gap: spacing.xs, alignItems: 'center' },
  route: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  city: { flexShrink: 1, fontFamily: typography.fontFamily.semiBold, fontSize: typography.fontSize.lg, color: colors.textPrimary },
  meta: { fontFamily: typography.fontFamily.regular, fontSize: typography.fontSize.sm, color: colors.textSecondary },
  price: { fontFamily: typography.fontFamily.bold, fontSize: typography.fontSize['2xl'], color: colors.textPrimary, marginTop: spacing.xs },
});
