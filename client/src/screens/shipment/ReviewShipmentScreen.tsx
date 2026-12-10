import React, { useEffect, useState } from "react";
import { useExitWarning } from '../../hooks/useExitWarning';
import { View, Text, ScrollView, TouchableOpacity, Image, ActivityIndicator, Alert, Animated } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MapPin, Plane, Package, Calendar, DollarSign, User, Phone, Check, Edit3, ChevronRight } from "lucide-react-native";
import { useNavigation } from "@react-navigation/native";
import { StepHeader } from "../../components/shipment/StepComponents";
import { useShipmentStore } from "../../store/useShipmentStore";
import { useAuthStore } from "../../store/useAuthStore";
import { api } from "../../utils/api";
import { uploadShipmentImage } from "../../services/storage";
import { colors } from "../../theme";
import { getCurrencySymbol } from '../../utils/format';
import { styles } from './ReviewShipmentScreen.styles';

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatDate(date: Date | null): string {
  if (!date) return "Not set";
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

interface ReviewSectionProps {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  onEdit?: () => void;
}

function ReviewSection({ icon, title, children, onEdit }: ReviewSectionProps) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionIconTitle}>
          {icon}
          <Text style={styles.sectionTitle}>{title}</Text>
        </View>
        {onEdit && (
          <TouchableOpacity onPress={onEdit} style={styles.editBtn}>
            <Edit3 size={16} color={colors.textSecondary} />
          </TouchableOpacity>
        )}
      </View>
      {children}
    </View>
  );
}

export default function ReviewShipmentScreen() {
  const navigation = useNavigation<any>();
  const { draft, resetDraft, totalSteps } = useShipmentStore();
  const { user } = useAuthStore();

  const [loading, setLoading] = useState(false);
  const [uploadProgress] = useState(new Animated.Value(0));
  const [verificationStatus, setVerificationStatus] = useState<string | null>(null);
  // Sender contact comes from the profile, so there is nothing to type here
  const [contact, setContact] = useState({ name: "", phone: "", phoneCode: "" });

  const fetchVerification = async () => {
    if (!user) return null;
    try {
      const data = await api.auth.me();
      const status = data?.verificationStatus || null;
      setVerificationStatus(status);
      if (data) {
        setContact({
          name: `${data.firstName ?? ""} ${data.lastName ?? ""}`.trim(),
          phone: data.phone ?? "",
          phoneCode: data.phoneCode ?? "",
        });
      }
      return status;
    } catch {
      setVerificationStatus(null);
      return null;
    }
  };

  useEffect(() => {
    fetchVerification();
  }, [user?.uid]);

  const ensureVerified = async () => {
    if (verificationStatus === 'verified') return true;
    const status = await fetchVerification();
    if (status !== 'verified') {
      Alert.alert('Verification required', 'Please verify your account before creating a delivery.');
      navigation.navigate('AccountStatus');
      return false;
    }
    return true;
  };

  const handlePublish = async () => {
    if (!user) {
      Alert.alert("Error", "You must be logged in to create a shipment");
      return;
    }

    const ok = await ensureVerified();
    if (!ok) return;

    const weightValue = parseFloat(draft.weight);
    const validationErrors: string[] = [];
    if (
      !draft.originCountry ||
      !draft.originCity ||
      !draft.destCountry ||
      !draft.destCity
    ) {
      validationErrors.push("route");
    }
    if (!draft.content || !Number.isFinite(weightValue) || weightValue < 0.1) {
      validationErrors.push("package details");
    }
    if (!draft.dateStart || !draft.dateEnd) {
      validationErrors.push("delivery window");
    } else if (draft.dateEnd < draft.dateStart) {
      validationErrors.push("delivery window (end before start)");
    }
    if (!draft.price || draft.price < 1) {
      validationErrors.push("price");
    }
    if (!contact.name || !contact.phone) {
      validationErrors.push("a name and phone number in your profile");
    }
    if (validationErrors.length > 0) {
      Alert.alert(
        "Missing information",
        `Please review: ${validationErrors.join(", ")}.`,
      );
      return;
    }

    setLoading(true);

    uploadProgress.setValue(0);

    try {
      const shipmentId = `ship_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      let uploadedImageUrl = draft.packageImageUrl;
      if (!uploadedImageUrl && draft.packageImageUri) {
        uploadedImageUrl = await uploadShipmentImage(
          shipmentId,
          draft.packageImageUri,
          (percent) => uploadProgress.setValue(percent),
        );
      } else {
        uploadProgress.setValue(100);
      }

      const shipmentData = {
        id: shipmentId,
        // Route
        originCountry: draft.originCountry,
        originCity: draft.originCity,
        destCountry: draft.destCountry,
        destCity: draft.destCity,

        // Package
        weight: weightValue,
        weightUnit: draft.weightUnit,
        content: draft.content,
        imageUrl: uploadedImageUrl,

        // Dates
        dateStart: draft.dateStart ? draft.dateStart.toISOString() : new Date().toISOString(),
        dateEnd: draft.dateEnd ? draft.dateEnd.toISOString() : new Date().toISOString(),

        // Pricing
        price: draft.price,
        currency: draft.currency,

        // Contact
        senderFullName: contact.name,
        senderPhone: contact.phone,
        senderPhoneCode: contact.phoneCode,
      };

      const createdShipment = await api.shipments.create(shipmentData);
      resetDraft();

      // Navigate to success screen
      navigation.navigate("DeliveryPosted", { shipment: createdShipment });
    } catch (error: any) {
      console.error("Error creating shipment:", error);
      Alert.alert(
        "Error",
        error.message || "Failed to publish shipment. Please try again.",
      );
    } finally {
      setLoading(false);
      uploadProgress.setValue(0);
    }
  };

  const handleBack = () => {
    navigation.goBack();
  };

  const { showExitAlert } = useExitWarning();

  const handleClose = () => {
    showExitAlert();
  };

  const navigateToStep = (screen: string) => {
    navigation.navigate(screen);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <View style={styles.loadingContent}>
          <View style={styles.loadingAnimation}>
            <ActivityIndicator size="large" color={colors.textPrimary} />
            <View style={styles.loadingCircle}>
              <Plane size={32} color={colors.textPrimary} strokeWidth={1.5} />
            </View>
          </View>

          <Text style={styles.loadingTitle}>Publishing your shipment...</Text>
          <Text style={styles.loadingSubtitle}>
            Your delivery request is being posted
          </Text>

          <View style={styles.progressContainer}>
            <Animated.View
              style={[
                styles.progressBar,
                {
                  width: uploadProgress.interpolate({
                    inputRange: [0, 100],
                    outputRange: ["0%", "100%"],
                  }),
                },
              ]}
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <StepHeader
        title="Review & Publish"
        currentStep={5}
        totalSteps={totalSteps}
        onClose={handleClose}
        onBack={handleBack}
      />

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.pageTitle}>Review your shipment details</Text>
        <Text style={styles.pageHint}>
          Make sure everything looks correct before publishing
        </Text>

        {/* Route Section */}
        <ReviewSection
          icon={<MapPin size={20} color={colors.textPrimary} strokeWidth={2} />}
          title="Route"
          onEdit={() => navigateToStep("SetRoute")}
        >
          <View style={styles.routeItem}>
            <Text style={styles.routeLabel}>From</Text>
            <Text style={styles.routeValue}>
              {draft.originCity}, {draft.originCountry}
            </Text>
          </View>
          <View style={styles.routeDivider}>
            <ChevronRight size={16} color={colors.textTertiary} />
          </View>
          <View style={styles.routeItem}>
            <Text style={styles.routeLabel}>To</Text>
            <Text style={styles.routeValue}>
              {draft.destCity}, {draft.destCountry}
            </Text>
          </View>
        </ReviewSection>

        {/* Package */}
        <ReviewSection
          icon={
            <Package size={20} color={colors.textPrimary} strokeWidth={2} />
          }
          title="Package"
          onEdit={() => navigateToStep("PackageDetails")}
        >
          <View style={styles.packageRow}>
            {draft.packageImageUri && (
              <Image
                source={{ uri: draft.packageImageUri }}
                style={styles.packageImage}
              />
            )}
            <View style={styles.packageInfo}>
              <Text style={styles.packageWeight}>
                {draft.weight} {draft.weightUnit}
              </Text>
              <Text style={styles.packageContent} numberOfLines={2}>
                {draft.content}
              </Text>
            </View>
          </View>
        </ReviewSection>

        {/* Delivery Window */}
        <ReviewSection
          icon={
            <Calendar size={20} color={colors.textPrimary} strokeWidth={2} />
          }
          title="Delivery Window"
          onEdit={() => navigateToStep("DeliveryWindow")}
        >
          <View style={styles.dateRow}>
            <View style={styles.dateItem}>
              <Text style={styles.dateLabel}>From</Text>
              <Text style={styles.dateValue}>
                {formatDate(draft.dateStart)}
              </Text>
            </View>
            <View style={styles.dateDivider} />
            <View style={styles.dateItem}>
              <Text style={styles.dateLabel}>To</Text>
              <Text style={styles.dateValue}>{formatDate(draft.dateEnd)}</Text>
            </View>
          </View>
        </ReviewSection>

        {/* Price */}
        <ReviewSection
          icon={
            <DollarSign size={20} color={colors.textPrimary} strokeWidth={2} />
          }
          title="Your Offer"
          onEdit={() => navigateToStep("SetPrice")}
        >
          <Text style={styles.priceValue}>
            {getCurrencySymbol(draft.currency)}
            {draft.price}
          </Text>
          <Text style={styles.priceNote}>
            Paid directly to the traveler. Raven takes no fee.
          </Text>
        </ReviewSection>

        {/* Contact */}
        <ReviewSection
          icon={<User size={20} color={colors.textPrimary} strokeWidth={2} />}
          title="Your Contact"
          onEdit={() => navigation.navigate("Profile")}
        >
          <View style={styles.contactItem}>
            <User size={16} color={colors.textSecondary} />
            <Text style={styles.contactText}>{contact.name || "Add your name in Profile"}</Text>
          </View>
          <View style={styles.contactItem}>
            <Phone size={16} color={colors.textSecondary} />
            <Text style={styles.contactText}>
              {contact.phone ? `${contact.phoneCode} ${contact.phone}` : "Add your phone in Profile"}
            </Text>
          </View>
        </ReviewSection>
      </ScrollView>

      <View style={styles.bottomContainer}>
        <TouchableOpacity
          style={styles.publishButton}
          onPress={handlePublish}
          activeOpacity={0.8}
        >
          <Check size={20} color={colors.textInverse} strokeWidth={2} />
          <Text style={styles.publishButtonText}>Publish Shipment</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
