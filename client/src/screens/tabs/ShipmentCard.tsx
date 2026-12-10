import { statusTone } from '../../theme/status';
import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Calendar, Package, FileText, Mail, Box, BadgeCheck } from "lucide-react-native";
import type { Shipment } from "../../types/api";
import { colors, borderRadius } from "../../theme";
import SkeletonLoader from "../../components/home/SkeletonLoader";
import { getCurrencySymbol, formatDate } from '../../utils/format';
import { styles } from './DeliveriesTab.styles';

// Filter chip component
interface FilterChipProps {
  label: string;
  icon: React.ReactNode;
  isActive?: boolean;
  onPress: () => void;
}

export function FilterChip({ label, icon, isActive, onPress }: FilterChipProps) {
  return (
    <TouchableOpacity
      style={[styles.filterChip, isActive && styles.filterChipActive]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {icon}
      <Text
        style={[styles.filterChipText, isActive && styles.filterChipTextActive]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

// Get icon for package type
function getTypeIcon(type: string) {
  switch (type?.toLowerCase()) {
    case "document":
      return <FileText size={14} color={colors.textSecondary} strokeWidth={1.5} />;
    case "envelope":
      return <Mail size={14} color={colors.textSecondary} strokeWidth={1.5} />;
    case "box":
      return <Box size={14} color={colors.textSecondary} strokeWidth={1.5} />;
    default:
      return <Package size={14} color={colors.textSecondary} strokeWidth={1.5} />;
  }
}

// Shipment card component
interface ShipmentCardProps {
  shipment: Shipment;
  onPress: () => void;
}

export function ShipmentCard({ shipment, onPress }: ShipmentCardProps) {
  const senderName = `${shipment.sender?.firstName || ''} ${shipment.sender?.lastName || ''}`.trim() || 'Unknown';
  const currencySymbol = getCurrencySymbol(shipment.currency);

  return (
    <TouchableOpacity
      style={styles.shipmentCard}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {/* Top Row: Route and Price */}
      <View style={styles.shipmentHeader}>
        <View style={styles.routeContainer}>
          <Text style={styles.routeText}>
            {shipment.originCity} → {shipment.destCity}
          </Text>
        </View>
        <Text style={styles.priceText}>{currencySymbol}{shipment.price}</Text>
      </View>

      {/* Sender info */}
      <View style={styles.travelerRow}>
        <Text style={styles.travelerName}>{senderName}</Text>
        {shipment.sender?.verificationStatus === 'verified' && (
          <BadgeCheck
            size={16}
            color={colors.textPrimary}
            fill={colors.background}
            strokeWidth={2}
          />
        )}
      </View>

      {/* Bottom Row: Date Range and Weight */}
      <View style={styles.shipmentDetails}>
        <View style={styles.weightContainer}>
          <Calendar size={14} color={colors.textSecondary} />
          <Text style={styles.weightText}>
            {formatDate(shipment.dateStart || new Date().toISOString())} - {formatDate(shipment.dateEnd || new Date().toISOString())}
          </Text>
        </View>
        <View style={styles.weightContainer}>
          {getTypeIcon(shipment.packageType || '')}
          <Text style={styles.weightText}>{shipment.weight} {shipment.weightUnit}</Text>
        </View>
      </View>

      {/* Status badge */}
      <View style={[styles.statusBadge, { backgroundColor: statusTone(shipment.status).bg }]}>
        <Text style={[styles.statusText, { color: statusTone(shipment.status).fg }]}>
          {shipment.status}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

export function ShipmentCardSkeleton() {
  return (
    <View style={styles.shipmentCard}>
      <View style={styles.shipmentHeader}>
        <SkeletonLoader width="60%" height={18} />
        <SkeletonLoader width={60} height={18} />
      </View>
      <View style={styles.travelerRow}>
        <SkeletonLoader width="40%" height={14} />
      </View>
      <View style={styles.shipmentDetails}>
        <SkeletonLoader width="45%" height={14} />
        <SkeletonLoader width="30%" height={14} />
      </View>
      <SkeletonLoader width={80} height={16} borderRadius={12} />
    </View>
  );
}
