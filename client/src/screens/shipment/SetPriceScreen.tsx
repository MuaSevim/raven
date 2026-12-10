import React, { useCallback, useState } from 'react';
import { useExitWarning } from '../../hooks/useExitWarning';
import { View, Text, TouchableOpacity, TextInput, ScrollView, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Minus, Plus, DollarSign, Info, X } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { StepHeader, BottomButton } from '../../components/shipment/StepComponents';
import { useShipmentStore } from '../../store/useShipmentStore';
import { colors } from '../../theme';
import { CURRENCIES, getCurrencySymbol } from '../../utils/format';
import { priceRule, convertPrice, suggestPrice, toKg } from '../../utils/pricing';
import { styles } from './SetPriceScreen.styles';

export default function SetPriceScreen() {
  const navigation = useNavigation<any>();
  const { draft, setDraft, totalSteps } = useShipmentStore();

  const [currency, setCurrency] = useState(draft.currency);
  const { min: MIN_PRICE, max: MAX_PRICE, step: STEP } = priceRule(currency);
  const suggested = suggestPrice(toKg(draft.weight, draft.weightUnit), currency);
  const [price, setPrice] = useState(draft.price || suggested);
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);
  const [sliderWidth, setSliderWidth] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const sliderLeftRef = React.useRef(0);
  const sliderRef = React.useRef<React.ComponentRef<typeof View>>(null);

  const updatePriceFromPosition = useCallback((x: number) => {
    if (sliderWidth <= 0) return;
    const percent = Math.max(0, Math.min(1, x / sliderWidth));
    const raw = MIN_PRICE + percent * (MAX_PRICE - MIN_PRICE);
    const snapped = Math.round(raw / STEP) * STEP;
    setPrice(Math.max(MIN_PRICE, Math.min(MAX_PRICE, snapped)));
  }, [sliderWidth]);

  const handleSliderLayout = (e: any) => {
    setSliderWidth(e.nativeEvent.layout.width);
    // Measure absolute position on screen
    if (sliderRef.current) {
      sliderRef.current.measure((_x: number, _y: number, _w: number, _h: number, pageX: number) => {
        sliderLeftRef.current = pageX;
      });
    }
  };

  const handleSliderStart = (event: any) => {
    setIsDragging(true);
    const localX = event.nativeEvent.pageX - sliderLeftRef.current;
    updatePriceFromPosition(localX);
  };

  const handleSliderMove = (event: any) => {
    if (!isDragging) return;
    const localX = event.nativeEvent.pageX - sliderLeftRef.current;
    updatePriceFromPosition(localX);
  };

  const handleSliderEnd = () => {
    setIsDragging(false);
  };

  const canProceed = price >= MIN_PRICE;

  const incrementPrice = () => {
    setPrice(prev => Math.min(prev + STEP, MAX_PRICE));
  };

  const decrementPrice = () => {
    setPrice(prev => Math.max(prev - STEP, MIN_PRICE));
  };

  const handlePriceInput = (value: string) => {
    const numValue = parseInt(value.replace(/[^0-9]/g, ''), 10);
    if (!isNaN(numValue)) {
      setPrice(Math.min(Math.max(numValue, MIN_PRICE), MAX_PRICE));
    } else if (value === '') {
      setPrice(MIN_PRICE);
    }
  };

  const handleNext = () => {
    setDraft({
      price,
      currency,
    });
    navigation.navigate('ReviewShipment');
  };

  const handleBack = () => {
    navigation.goBack();
  };

  const { showExitAlert } = useExitWarning();

  const handleClose = () => {
    showExitAlert();
  };

  // Calculate progress percentage for the visual bar
  const progressPercent = ((price - MIN_PRICE) / (MAX_PRICE - MIN_PRICE)) * 100;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StepHeader
        title="Set Your Price"
        currentStep={4}
        totalSteps={totalSteps}
        onClose={handleClose}
        onBack={handleBack}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false} scrollEnabled={!isDragging}>
        <View style={styles.sectionHeader}>
          <DollarSign size={20} color={colors.textPrimary} strokeWidth={2} />
          <Text style={styles.sectionTitle}>How much will you pay?</Text>
        </View>

        <Text style={styles.hint}>
          Set the amount you're willing to pay for this delivery
        </Text>

        {price !== suggested && (
          <TouchableOpacity style={styles.suggestion} onPress={() => setPrice(suggested)}>
            <Text style={styles.suggestionText}>
              Suggested for your package: {getCurrencySymbol(currency)}{suggested}. Tap to use
            </Text>
          </TouchableOpacity>
        )}

        {/* Currency Selector */}
        <View style={{ zIndex: 10 }}>
          <TouchableOpacity
            style={styles.currencySelector}
            onPress={() => setShowCurrencyPicker(true)}
          >
            <Text style={styles.currencyLabel}>Currency</Text>
            <View style={styles.currencyValue}>
              <Text style={styles.currencyText}>{currency}</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Price Display */}
        {/* Price Display */}
        <View style={styles.priceDisplay}>
          <Text style={styles.priceSymbol}>{getCurrencySymbol(currency)}</Text>
          <TextInput
            style={styles.priceInput}
            value={price.toString()}
            onChangeText={handlePriceInput}
            keyboardType="number-pad"
            selectTextOnFocus
          // Removed pointerEvents="none" and editable={false} to allow typing
          />
        </View>

        {/* Price Slider */}
        <View style={styles.sliderContainer}>
          <TouchableOpacity
            onPress={decrementPrice}
            style={styles.sliderButton}
            disabled={price <= MIN_PRICE}
          >
            <Minus size={20} color={price <= MIN_PRICE ? colors.textDisabled : colors.textPrimary} strokeWidth={2} />
          </TouchableOpacity>

          <View
            ref={sliderRef}
            style={styles.sliderTouchArea}
            onLayout={handleSliderLayout}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderGrant={handleSliderStart}
            onResponderMove={handleSliderMove}
            onResponderRelease={handleSliderEnd}
            onResponderTerminate={handleSliderEnd}
          >
            <View style={styles.sliderTrack}>
              <View style={[styles.sliderFill, { width: `${progressPercent}%` }]} />
              <View style={[styles.sliderThumb, { left: `${progressPercent}%` }]} />
            </View>
          </View>

          <TouchableOpacity
            onPress={incrementPrice}
            style={styles.sliderButton}
            disabled={price >= MAX_PRICE}
          >
            <Plus size={20} color={price >= MAX_PRICE ? colors.textDisabled : colors.textPrimary} strokeWidth={2} />
          </TouchableOpacity>
        </View>

        <View style={styles.rangeLabels}>
          <Text style={styles.rangeLabel}>{getCurrencySymbol(currency)}{MIN_PRICE}</Text>
          <Text style={styles.rangeLabel}>{getCurrencySymbol(currency)}{MAX_PRICE}</Text>
        </View>

        <View style={styles.infoBox}>
          <Info size={16} color={colors.accent} />
          <Text style={styles.infoText}>
            The traveler receives the full {getCurrencySymbol(currency)}{price}, paid directly by you. Raven takes no fee.
            Higher offers get matched faster!
          </Text>
        </View>
      </ScrollView>

      <BottomButton
        label="Next"
        onPress={handleNext}
        disabled={!canProceed}
      />

      <Modal
        visible={showCurrencyPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCurrencyPicker(false)}
      >
        <View style={styles.currencyModalOverlay}>
          <View style={styles.currencyModalContent}>
            <View style={styles.currencyModalHeader}>
              <Text style={styles.currencyModalTitle}>Select currency</Text>
              <TouchableOpacity
                style={styles.currencyModalClose}
                onPress={() => setShowCurrencyPicker(false)}
              >
                <X size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {CURRENCIES.map((c) => (
                <TouchableOpacity
                  key={c.code}
                  style={[
                    styles.currencyOption,
                    currency === c.code && styles.currencyOptionSelected,
                  ]}
                  onPress={() => {
                    setPrice((p) => convertPrice(p, currency, c.code));
                    setCurrency(c.code);
                    setShowCurrencyPicker(false);
                  }}
                >
                  <Text style={styles.currencyOptionSymbol}>{c.symbol}</Text>
                  <Text style={styles.currencyOptionText}>{c.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
