import { useState, useEffect, useCallback } from "react";
import { View, Text, ScrollView, TouchableOpacity, FlatList, ActivityIndicator, RefreshControl, TextInput, Modal } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { Scale, Calendar, DollarSign, CheckCircle, MapPin, Navigation, ChevronDown, Search, X, Check, Package, Plus, AlertCircle, RefreshCw, ArrowLeft } from "lucide-react-native";
import { useAuthStore } from "../../store/useAuthStore";
import { api } from "../../utils/api";
import type { Shipment } from "../../types/api";
import { getAllCountries, getCitiesByCountry, Country } from "../../services/locationApi";
import { colors, spacing } from "../../theme";
import { normalizeText } from "../../utils/text";
import { FilterChip, ShipmentCard, ShipmentCardSkeleton } from './ShipmentCard';
import { styles } from './DeliveriesTab.styles';

type RouteModalType = "originCountry" | "originCity" | "destCountry" | "destCity" | null;

export default function DeliveriesTab() {
  const navigation = useNavigation<any>();
  const { user } = useAuthStore();

  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<string | null>(null);
  const [showRouteModal, setShowRouteModal] = useState(false);
  const [routeFilter, setRouteFilter] = useState({
    originCountry: "",
    originCity: "",
    destCountry: "",
    destCity: "",
  });
  const [routeDraft, setRouteDraft] = useState({
    originCountry: "",
    originCity: "",
    destCountry: "",
    destCity: "",
  });
  const [routeModalType, setRouteModalType] = useState<RouteModalType>(null);
  const [routeSearchQuery, setRouteSearchQuery] = useState("");
  const [routeCountries, setRouteCountries] = useState<Country[]>([]);
  const [routeCities, setRouteCities] = useState<string[]>([]);
  const [routeLoading, setRouteLoading] = useState(false);

  const fetchShipments = async (showRefresh = false) => {
    if (!user) return;

    // Only show full skeleton if we have no data yet
    if (showRefresh) setRefreshing(true);
    else if (shipments.length === 0) setLoading(true);

    setError(null);

    try {
      const response = await api.shipments.getAvailableShipments();
      const data = response.data || [];
      setShipments(data);
    } catch (err: Error | unknown) {
      console.error('Error fetching shipments:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to load shipments';
      setError(errorMessage);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Fetch on mount and when screen comes into focus (silently if data exists)
  useFocusEffect(
    useCallback(() => {
      fetchShipments();
    }, [user])
  );

  useEffect(() => {
    if (showRouteModal && routeCountries.length === 0) {
      loadRouteCountries();
    }
  }, [showRouteModal, routeCountries.length]);

  const handleAddDelivery = () => {
    navigation.navigate('SetRoute');
  };

  const handleShipmentPress = (shipmentId: string) => {
    navigation.navigate('ShipmentDetail', { shipmentId });
  };

  const handleRefresh = () => {
    fetchShipments(true);
  };

  const loadRouteCountries = async () => {
    setRouteLoading(true);
    try {
      const data = await getAllCountries();
      setRouteCountries(data);
    } catch (error) {
      console.error("Failed to load countries:", error);
    } finally {
      setRouteLoading(false);
    }
  };

  const loadRouteCities = async (country: string) => {
    setRouteLoading(true);
    setRouteCities([]);
    try {
      const data = await getCitiesByCountry(country);
      setRouteCities(data);
    } catch (error) {
      console.error("Failed to load cities:", error);
    } finally {
      setRouteLoading(false);
    }
  };

  const openRouteModal = (type: RouteModalType) => {
    setRouteModalType(type);
    setRouteSearchQuery("");

    if (type === "originCity" && routeDraft.originCountry) {
      loadRouteCities(routeDraft.originCountry);
    } else if (type === "destCity" && routeDraft.destCountry) {
      loadRouteCities(routeDraft.destCountry);
    }
  };

  const closeRouteModal = () => {
    setRouteModalType(null);
    setRouteSearchQuery("");
  };

  const handleRouteCountrySelect = (country: Country, isOrigin: boolean) => {
    if (isOrigin) {
      setRouteDraft((prev) => ({
        ...prev,
        originCountry: country.country,
        originCity: "",
      }));
      setRouteModalType("originCity");
      setRouteSearchQuery("");
      loadRouteCities(country.country);
      return;
    }

    setRouteDraft((prev) => ({
      ...prev,
      destCountry: country.country,
      destCity: "",
    }));
    setRouteModalType("destCity");
    setRouteSearchQuery("");
    loadRouteCities(country.country);
  };

  const handleRouteCitySelect = (city: string, isOrigin: boolean) => {
    if (isOrigin) {
      setRouteDraft((prev) => ({ ...prev, originCity: city }));
    } else {
      setRouteDraft((prev) => ({ ...prev, destCity: city }));
    }
    closeRouteModal();
  };

  const getRouteFilteredData = (): Array<Country | string> => {
    const query = normalizeText(routeSearchQuery);

    switch (routeModalType) {
      case "originCountry":
      case "destCountry":
        return routeCountries.filter((c) =>
          normalizeText(c.country).includes(query)
        );
      case "originCity":
      case "destCity":
        return routeCities.filter((c) =>
          normalizeText(c).includes(query)
        );
      default:
        return [];
    }
  };

  const renderRouteModalItem = ({ item }: { item: Country | string }) => {
    if (routeModalType === "originCountry" || routeModalType === "destCountry") {
      const country = item as Country;
      const isSelected = routeModalType === "originCountry"
        ? country.country === routeDraft.originCountry
        : country.country === routeDraft.destCountry;

      return (
        <TouchableOpacity
          style={[styles.modalItem, isSelected && styles.modalItemSelected]}
          onPress={() => handleRouteCountrySelect(country, routeModalType === "originCountry")}
        >
          <Text style={styles.modalItemText}>{country.country}</Text>
          {isSelected && <Check size={20} color={colors.textPrimary} />}
        </TouchableOpacity>
      );
    }

    if (routeModalType === "originCity" || routeModalType === "destCity") {
      const city = item as string;
      const isSelected = routeModalType === "originCity"
        ? city === routeDraft.originCity
        : city === routeDraft.destCity;

      return (
        <TouchableOpacity
          style={[styles.modalItem, isSelected && styles.modalItemSelected]}
          onPress={() => handleRouteCitySelect(city, routeModalType === "originCity")}
        >
          <Text style={styles.modalItemText}>{city}</Text>
          {isSelected && <Check size={20} color={colors.textPrimary} />}
        </TouchableOpacity>
      );
    }

    return null;
  };

  const getRouteModalTitle = () => {
    switch (routeModalType) {
      case "originCountry":
        return "Select Origin Country";
      case "originCity":
        return "Select Origin City";
      case "destCountry":
        return "Select Destination Country";
      case "destCity":
        return "Select Destination City";
      default:
        return "";
    }
  };

  const filters = [
    {
      id: "weight",
      label: "Weight",
      icon: <Scale size={16} color={activeFilter === "weight" ? colors.textInverse : colors.textPrimary} strokeWidth={1.5} />,
    },
    {
      id: "date",
      label: "Date",
      icon: <Calendar size={16} color={activeFilter === "date" ? colors.textInverse : colors.textPrimary} strokeWidth={1.5} />,
    },
    {
      id: "price",
      label: "Price",
      icon: <DollarSign size={16} color={activeFilter === "price" ? colors.textInverse : colors.textPrimary} strokeWidth={1.5} />,
    },
    {
      id: "status",
      label: "Status",
      icon: <CheckCircle size={16} color={activeFilter === "status" ? colors.textInverse : colors.textPrimary} strokeWidth={1.5} />,
    },
  ];

  const hasRouteFilter =
    Boolean(routeFilter.originCountry) ||
    Boolean(routeFilter.originCity) ||
    Boolean(routeFilter.destCountry) ||
    Boolean(routeFilter.destCity);

  const normalizedOriginCountry = routeFilter.originCountry.trim().toLowerCase();
  const normalizedOriginCity = routeFilter.originCity.trim().toLowerCase();
  const normalizedDestCountry = routeFilter.destCountry.trim().toLowerCase();
  const normalizedDestCity = routeFilter.destCity.trim().toLowerCase();

  const filteredShipments = [...shipments]
    .filter(s => s.status !== 'DELIVERED' && s.status !== 'CANCELLED' && s.status !== 'MATCHED')
    .filter(s => {
      if (normalizedOriginCountry) {
        const originCountry = s.originCountry?.toLowerCase() || '';
        if (!originCountry.includes(normalizedOriginCountry)) return false;
      }
      if (normalizedOriginCity) {
        const originCity = s.originCity?.toLowerCase() || '';
        if (!originCity.includes(normalizedOriginCity)) return false;
      }
      return true;
    })
    .filter(s => {
      if (normalizedDestCountry) {
        const destCountry = s.destCountry?.toLowerCase() || '';
        if (!destCountry.includes(normalizedDestCountry)) return false;
      }
      if (normalizedDestCity) {
        const destCity = s.destCity?.toLowerCase() || '';
        if (!destCity.includes(normalizedDestCity)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      switch (activeFilter) {
        case 'weight':
          return (b.weight || 0) - (a.weight || 0);
        case 'date':
          return new Date(a.dateStart || 0).getTime() - new Date(b.dateStart || 0).getTime();
        case 'price':
          return b.price - a.price;
        case 'status':
          return a.status.localeCompare(b.status);
        default:
          return 0;
      }
    });

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Shipments</Text>
        {shipments.length > 0 && (
          <TouchableOpacity style={styles.addButton} onPress={handleAddDelivery}>
            <Plus size={20} color={colors.textInverse} strokeWidth={2} />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.filterSection}>
        <Text style={styles.sectionLabel}>Filter options</Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersScroll}
        >
          <FilterChip
            label={
              hasRouteFilter && (routeFilter.originCity || routeFilter.originCountry)
                ? `${routeFilter.originCity || routeFilter.originCountry} → ${routeFilter.destCity || routeFilter.destCountry || '?'}`
                : "Route"
            }
            icon={
              <MapPin
                size={16}
                color={hasRouteFilter ? colors.textInverse : colors.textPrimary}
                strokeWidth={1.5}
              />
            }
            isActive={hasRouteFilter}
            onPress={() => {
              setRouteDraft(routeFilter);
              setShowRouteModal(true);
            }}
          />
          {filters.map((filter) => (
            <FilterChip
              key={filter.id}
              label={filter.label}
              icon={filter.icon}
              isActive={activeFilter === filter.id}
              onPress={() => setActiveFilter(activeFilter === filter.id ? null : filter.id)}
            />
          ))}
        </ScrollView>
      </View>

      {/* Section Header */}
      {filteredShipments.length > 0 && (
        <View style={styles.listHeader}>
          <Text style={styles.sectionLabel}>
            {filteredShipments.length} available shipment{filteredShipments.length !== 1 ? 's' : ''}
          </Text>
        </View>
      )}

      {/* Content */}
      {loading ? (
        <View style={styles.listContent}>
          {Array.from({ length: 4 }).map((_, index) => (
            <ShipmentCardSkeleton key={`shipment-skeleton-${index}`} />
          ))}
        </View>
      ) : error ? (
        <View style={styles.centerContainer}>
          <AlertCircle size={48} color={colors.error} />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => fetchShipments()}>
            <RefreshCw size={16} color={colors.textInverse} />
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : shipments.length === 0 ? (
        <View style={styles.centerContainer}>
          <Package size={48} color={colors.textTertiary} />
          <Text style={styles.emptyText}>No shipments available</Text>
          <Text style={styles.emptySubtext}>Be the first to post a delivery request!</Text>
          <TouchableOpacity style={styles.createButton} onPress={handleAddDelivery}>
            <Plus size={18} color={colors.textInverse} />
            <Text style={styles.createButtonText}>Create Shipment</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filteredShipments}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <ShipmentCard
              shipment={item}
              onPress={() => handleShipmentPress(item.id)}
            />
          )}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.textPrimary}
            />
          }
        />
      )}

      {/* Single unified route modal — no nesting */}
      <Modal
        visible={showRouteModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          if (routeModalType) {
            closeRouteModal();
          } else {
            setShowRouteModal(false);
          }
        }}
      >
        <SafeAreaView style={styles.routePickerContainer}>
          {routeModalType ? (
            /* ── Picker view (country or city list) ── */
            <>
              <View style={styles.routePickerHeader}>
                <TouchableOpacity onPress={closeRouteModal} style={{ padding: 4 }}>
                  <ArrowLeft size={22} color={colors.textPrimary} />
                </TouchableOpacity>
                <Text style={styles.routePickerTitle}>{getRouteModalTitle()}</Text>
                <View style={{ width: 30 }} />
              </View>

              <View style={styles.routePickerSearch}>
                <Search size={18} color={colors.textTertiary} />
                <TextInput
                  style={styles.routePickerInput}
                  placeholder="Search..."
                  placeholderTextColor={colors.textTertiary}
                  value={routeSearchQuery}
                  onChangeText={setRouteSearchQuery}
                  autoFocus
                />
                {routeSearchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setRouteSearchQuery("")}>
                    <X size={16} color={colors.textTertiary} />
                  </TouchableOpacity>
                )}
              </View>

              {routeLoading ? (
                <View style={styles.routePickerLoading}>
                  <ActivityIndicator size="large" color={colors.textPrimary} />
                </View>
              ) : (
                <FlatList
                  data={getRouteFilteredData()}
                  keyExtractor={(item, index) =>
                    typeof item === "string" ? `${item}-${index}` : item.iso2
                  }
                  renderItem={renderRouteModalItem}
                  keyboardShouldPersistTaps="handled"
                />
              )}
            </>
          ) : (
            /* ── Route form view ── */
            <>
              <View style={styles.routePickerHeader}>
                <Text style={styles.routePickerTitle}>Set the Route</Text>
                <TouchableOpacity onPress={() => setShowRouteModal(false)} style={{ padding: 4 }}>
                  <X size={20} color={colors.textPrimary} />
                </TouchableOpacity>
              </View>

              <ScrollView
                contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.xl }}
                showsVerticalScrollIndicator={false}
              >
                {/* Origin */}
                <View style={styles.routeSection}>
                  <View style={styles.routeSectionHeader}>
                    <MapPin size={18} color={colors.textPrimary} strokeWidth={2} />
                    <Text style={styles.routeSectionTitle}>From (Origin)</Text>
                  </View>

                  <TouchableOpacity
                    style={styles.selectField}
                    onPress={() => openRouteModal("originCountry")}
                  >
                    <Text style={routeDraft.originCountry ? styles.selectText : styles.selectPlaceholder}>
                      {routeDraft.originCountry || "Select country"}
                    </Text>
                    <ChevronDown size={18} color={colors.textSecondary} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.selectField, !routeDraft.originCountry && { opacity: 0.4 }]}
                    onPress={() => openRouteModal("originCity")}
                    disabled={!routeDraft.originCountry}
                  >
                    <Text style={routeDraft.originCity ? styles.selectText : styles.selectPlaceholder}>
                      {routeDraft.originCity || (routeDraft.originCountry ? "Select city" : "Select country first")}
                    </Text>
                    <ChevronDown size={18} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>

                {/* Destination */}
                <View style={styles.routeSection}>
                  <View style={styles.routeSectionHeader}>
                    <Navigation size={18} color={colors.textPrimary} strokeWidth={2} />
                    <Text style={styles.routeSectionTitle}>To (Destination)</Text>
                  </View>

                  <TouchableOpacity
                    style={styles.selectField}
                    onPress={() => openRouteModal("destCountry")}
                  >
                    <Text style={routeDraft.destCountry ? styles.selectText : styles.selectPlaceholder}>
                      {routeDraft.destCountry || "Select country"}
                    </Text>
                    <ChevronDown size={18} color={colors.textSecondary} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.selectField, !routeDraft.destCountry && { opacity: 0.4 }]}
                    onPress={() => openRouteModal("destCity")}
                    disabled={!routeDraft.destCountry}
                  >
                    <Text style={routeDraft.destCity ? styles.selectText : styles.selectPlaceholder}>
                      {routeDraft.destCity || (routeDraft.destCountry ? "Select city" : "Select country first")}
                    </Text>
                    <ChevronDown size={18} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
              </ScrollView>

              <View style={styles.routeModalActions}>
                <TouchableOpacity
                  style={[styles.routeModalButton, styles.routeModalClear]}
                  onPress={() => {
                    const empty = { originCountry: "", originCity: "", destCountry: "", destCity: "" };
                    setRouteFilter(empty);
                    setRouteDraft(empty);
                    setShowRouteModal(false);
                  }}
                >
                  <Text style={styles.routeModalClearText}>Clear</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.routeModalButton, styles.routeModalApply]}
                  onPress={() => {
                    setRouteFilter({
                      originCountry: routeDraft.originCountry.trim(),
                      originCity: routeDraft.originCity.trim(),
                      destCountry: routeDraft.destCountry.trim(),
                      destCity: routeDraft.destCity.trim(),
                    });
                    setShowRouteModal(false);
                  }}
                >
                  <Text style={styles.routeModalApplyText}>Apply</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

