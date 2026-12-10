import { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { ArrowLeft, Banknote, Package, Star, Calendar } from 'lucide-react-native';
import { useAuthStore } from '../store/useAuthStore';
import { colors } from '../theme';
import { api } from '../utils/api';
import { styles } from './EarningsScreen.styles';
import Loader from '../components/ui/Loader';
const { width } = Dimensions.get('window');

// =============================================================================
// TYPES
// =============================================================================

interface EarningsData {
    totalEarnings: number;
    totalDeliveries: number;
    averageRating: number;
    monthlyEarnings: { month: string; amount: number }[];
    recentDeliveries: {
        id: string;
        route: string;
        amount: number;
        date: string;
        status: string;
    }[];
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default function EarningsScreen() {
    const navigation = useNavigation<any>();
    const { user } = useAuthStore();
    const [loading, setLoading] = useState(true);
    const [earnings, setEarnings] = useState<EarningsData | null>(null);
    const [selectedPeriod, setSelectedPeriod] = useState<'week' | 'month' | 'year'>('month');

    useEffect(() => {
        fetchEarnings();
    }, []);

    const fetchEarnings = async () => {
        try {
            const deliveriesRes = await api.shipments.getMyDeliveries();
            const deliveries = deliveriesRes.data || [];

            // Calculate total earnings from completed deliveries
            const completedDeliveries = deliveries.filter(d => d.status === 'COMPLETED' || d.status === 'DELIVERED');
            
            const totalDeliveries = completedDeliveries.length;
            const totalEarnings = completedDeliveries.reduce((sum, d) => sum + (d.price || 0), 0);
            
            // Generate monthly earnings data based on deliveries
            const monthlyMap: Record<string, number> = {};
            completedDeliveries.forEach(d => {
                const date = new Date(d.updatedAt || d.createdAt);
                const month = date.toLocaleString('default', { month: 'short' });
                monthlyMap[month] = (monthlyMap[month] || 0) + (d.price || 0);
            });

            // Convert to array
            let monthlyEarnings = Object.entries(monthlyMap).map(([month, amount]) => ({ month, amount }));
            if (monthlyEarnings.length === 0) {
                // Default empty data
                const currentMonth = new Date().toLocaleString('default', { month: 'short' });
                monthlyEarnings = [{ month: currentMonth, amount: 0 }];
            }

            // Get recent deliveries
            const recentDeliveries = completedDeliveries.slice(0, 5).map(d => ({
                id: d.id,
                route: `${d.originCity || 'Unknown'} → ${d.destCity || 'Unknown'}`,
                amount: d.price || 0,
                date: new Date(d.updatedAt || d.createdAt).toLocaleDateString(),
                status: d.status,
            }));

            setEarnings({
                totalEarnings,
                totalDeliveries,
                averageRating: 5.0,
                monthlyEarnings,
                recentDeliveries,
            });
        } catch (error) {
            console.error('Failed to fetch earnings:', error);
            setEarnings({
                totalEarnings: 0,
                totalDeliveries: 0,
                averageRating: 0,
                monthlyEarnings: [{ month: new Date().toLocaleString('default', { month: 'short' }), amount: 0 }],
                recentDeliveries: [],
            });
        } finally {
            setLoading(false);
        }
    };

    const maxEarning = earnings ? Math.max(...earnings.monthlyEarnings.map(e => e.amount)) : 0;

    if (loading) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.loadingContainer}>
                    <Loader size="large" color={colors.textPrimary} />
                </View>
            </SafeAreaView>
        );
    }

    if (!earnings) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                        <ArrowLeft size={24} color={colors.textPrimary} />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>Earnings</Text>
                    <View style={{ width: 40 }} />
                </View>
                <View style={styles.errorContainer}>
                    <Text style={styles.errorText}>No earnings data available</Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                    <ArrowLeft size={24} color={colors.textPrimary} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Statistics</Text>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
                {/* Total Earnings Card */}
                <View style={styles.totalCard}>
                    <View style={styles.totalHeader}>
                        <Text style={styles.totalLabel}>Total Earnings</Text>
                        {/* <View style={styles.trendBadge}>
                            <TrendingUp size={14} color={colors.success} />
                            <Text style={styles.trendText}>+12%</Text>
                        </View> */}
                    </View>
                    <Text style={styles.totalAmount}>${earnings.totalEarnings.toFixed(2)}</Text>
                    <Text style={styles.totalSubtext}>Across {earnings.totalDeliveries} deliveries</Text>
                </View>

                {/* Stats Grid */}
                <View style={styles.statsGrid}>
                    <View style={styles.statCard}>
                        <View style={styles.statIconContainer}>
                            <Package size={20} color={colors.textPrimary} />
                        </View>
                        <Text style={styles.statValue}>{earnings.totalDeliveries}</Text>
                        <Text style={styles.statLabel}>Deliveries</Text>
                    </View>

                    <View style={styles.statCard}>
                        <View style={styles.statIconContainer}>
                            <Star size={20} color={colors.warning} />
                        </View>
                        <Text style={styles.statValue}>{earnings.averageRating.toFixed(1)}</Text>
                        <Text style={styles.statLabel}>Avg Rating</Text>
                    </View>

                    <View style={styles.statCard}>
                        <View style={styles.statIconContainer}>
                            <Banknote size={20} color={colors.success} />
                        </View>
                        <Text style={styles.statValue}>${(earnings.totalEarnings / earnings.totalDeliveries).toFixed(0)}</Text>
                        <Text style={styles.statLabel}>Per Delivery</Text>
                    </View>
                </View>

                {/* Period Selector */}
                <View style={styles.periodSelector}>
                    {(['week', 'month', 'year'] as const).map((period) => (
                        <TouchableOpacity
                            key={period}
                            style={[styles.periodButton, selectedPeriod === period && styles.periodButtonActive]}
                            onPress={() => setSelectedPeriod(period)}
                        >
                            <Text style={[styles.periodButtonText, selectedPeriod === period && styles.periodButtonTextActive]}>
                                {period.charAt(0).toUpperCase() + period.slice(1)}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* Earnings Chart */}
                <View style={styles.chartCard}>
                    <Text style={styles.chartTitle}>Monthly Earnings</Text>
                    <View style={styles.chart}>
                        {earnings.monthlyEarnings.map((item, index) => {
                            const barHeight = (item.amount / maxEarning) * 150;
                            return (
                                <View key={index} style={styles.chartBar}>
                                    <View style={styles.barContainer}>
                                        <Text style={styles.barValue}>${item.amount}</Text>
                                        <View style={[styles.bar, { height: barHeight }]} />
                                    </View>
                                    <Text style={styles.barLabel}>{item.month}</Text>
                                </View>
                            );
                        })}
                    </View>
                </View>

                {/* Recent Deliveries */}
                <View style={styles.recentCard}>
                    <Text style={styles.recentTitle}>Recent Deliveries</Text>
                    {earnings.recentDeliveries.map((delivery) => (
                        <View key={delivery.id} style={styles.deliveryItem}>
                            <View style={styles.deliveryInfo}>
                                <Text style={styles.deliveryRoute}>{delivery.route}</Text>
                                <Text style={styles.deliveryDate}>{delivery.date}</Text>
                            </View>
                            <View style={styles.deliveryRight}>
                                <Text style={styles.deliveryAmount}>${delivery.amount.toFixed(2)}</Text>
                                <View style={styles.deliveryStatus}>
                                    <Text style={styles.deliveryStatusText}>{delivery.status}</Text>
                                </View>
                            </View>
                        </View>
                    ))}
                </View>

                {/* Platform Fee Info */}
                <View style={styles.infoCard}>
                    <Calendar size={20} color={colors.textSecondary} />
                    <View style={styles.infoText}>
                        <Text style={styles.infoTitle}>No platform fee</Text>
                        <Text style={styles.infoSubtext}>Senders pay you directly. Raven takes nothing during the pilot.</Text>
                    </View>
                </View>

                <View style={styles.bottomPadding} />
            </ScrollView>
        </SafeAreaView>
    );
}
