import React, { useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { theme } from '../../utils/theme';

const mockReviews = [
  { id: 1, name: 'Amit', rating: 5, comment: 'Great food and fast delivery!', date: '2 days ago', orderTag: 'Verified Order' },
  { id: 2, name: 'Priya', rating: 4, comment: 'Tasty food, but delivery was a bit late.', date: '5 days ago', orderTag: 'Verified Order' },
  { id: 3, name: 'Rahul', rating: 5, comment: 'Excellent service and delicious meals.', date: '1 week ago', orderTag: 'Verified Order' },
];

const ReviewsRatingsScreen = ({ navigation }) => {
  const summary = useMemo(() => {
    const total = mockReviews.length;
    const sum = mockReviews.reduce((acc, r) => acc + r.rating, 0);
    const avg = total ? (sum / total).toFixed(1) : '0.0';
    const distribution = [5, 4, 3, 2, 1].map((star) => {
      const count = mockReviews.filter((r) => r.rating === star).length;
      const pct = total ? Math.round((count / total) * 100) : 0;
      return { star, count, pct };
    });
    return { total, avg, distribution };
  }, []);

  const getBadgeColors = (rating) => {
    if (rating >= 4) return { bg: theme.colors.partnerReadyLight, text: theme.colors.partnerReady };
    if (rating === 3) return { bg: theme.colors.partnerPendingLight, text: theme.colors.partnerPending };
    return { bg: theme.colors.partnerDangerLight, text: theme.colors.partnerDanger };
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation?.goBack()}
          style={styles.backBtn}
          activeOpacity={0.75}
        >
          <MaterialIcons name="arrow-back" size={22} color={theme.colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Reviews & Ratings</Text>
          <Text style={styles.headerSub}>Customer feedback for your kitchen</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Star Rating Distribution Card */}
        <View style={styles.summaryCard}>
          <View style={styles.scoreCol}>
            <Text style={styles.avgScore}>{summary.avg}</Text>
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <MaterialIcons
                  key={star}
                  name={star <= Math.round(Number(summary.avg)) ? 'star' : 'star-border'}
                  size={15}
                  color={theme.colors.star}
                />
              ))}
            </View>
            <Text style={styles.totalLabel}>{summary.total} reviews</Text>
          </View>

          <View style={styles.dividerV} />

          <View style={styles.barsCol}>
            {summary.distribution.map((row) => (
              <View key={row.star} style={styles.barRow}>
                <Text style={styles.starNum}>{row.star}</Text>
                <MaterialIcons name="star" size={12} color={theme.colors.textTertiary} />
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        width: `${row.pct}%`,
                        backgroundColor:
                          row.star >= 4
                            ? theme.colors.partnerReady
                            : row.star === 3
                            ? theme.colors.partnerPending
                            : theme.colors.partnerDanger,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.barCount}>{row.count}</Text>
              </View>
            ))}
          </View>
        </View>

        <Text style={styles.sectionTitle}>Recent Feedback</Text>

        {mockReviews.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <MaterialIcons name="rate-review" size={32} color={theme.colors.partnerPrimaryDark} />
            </View>
            <Text style={styles.emptyTitle}>No reviews yet</Text>
            <Text style={styles.emptySub}>Customer ratings will show up here after deliveries.</Text>
          </View>
        ) : (
          mockReviews.map((review) => {
            const badge = getBadgeColors(review.rating);
            return (
              <View key={review.id} style={styles.card}>
                <View style={styles.row}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{review.name.charAt(0).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>{review.name}</Text>
                    <Text style={styles.meta}>
                      {review.orderTag} • {review.date}
                    </Text>
                  </View>
                  <View style={[styles.ratingPill, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.ratingPillText, { color: badge.text }]}>
                      {review.rating}.0
                    </Text>
                    <MaterialIcons name="star" size={13} color={badge.text} />
                  </View>
                </View>
                <Text style={styles.comment}>{review.comment}</Text>
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.partnerCanvas,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.partnerBorder,
    gap: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: theme.colors.partnerCanvas,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: theme.colors.text,
  },
  headerSub: {
    fontSize: 12.5,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
  },
  summaryCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    padding: 18,
    marginBottom: 20,
    ...theme.shadow.sm,
  },
  scoreCol: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingRight: 16,
    minWidth: 96,
  },
  avgScore: {
    fontSize: 36,
    fontWeight: '900',
    color: theme.colors.text,
    fontVariant: ['tabular-nums'],
  },
  starsRow: {
    flexDirection: 'row',
    marginTop: 4,
    marginBottom: 6,
  },
  totalLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  dividerV: {
    width: 1,
    backgroundColor: theme.colors.partnerBorder,
    marginRight: 16,
  },
  barsCol: {
    flex: 1,
    justifyContent: 'center',
    gap: 6,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  starNum: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    width: 10,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  barTrack: {
    flex: 1,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#EEF1F4',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
  },
  barCount: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.textTertiary,
    width: 16,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: theme.colors.text,
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    padding: 16,
    marginBottom: 12,
    ...theme.shadow.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    gap: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.partnerPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '800',
    color: theme.colors.partnerPrimaryDark,
  },
  name: {
    fontSize: 15,
    fontWeight: '800',
    color: theme.colors.text,
  },
  meta: {
    fontSize: 12,
    color: theme.colors.textTertiary,
    marginTop: 1,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  ratingPillText: {
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  comment: {
    fontSize: 14,
    lineHeight: 20,
    color: theme.colors.textSecondary,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.partnerBorder,
    padding: 32,
    alignItems: 'center',
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: theme.colors.partnerPrimaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: theme.colors.text,
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    textAlign: 'center',
  },
});

export default ReviewsRatingsScreen;
