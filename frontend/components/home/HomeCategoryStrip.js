import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { theme } from '../../utils/theme';

const BRAND = theme.colors.primary || '#FC8019';

const QUICK_FILTERS = [
  { id: 'fast', label: 'Fast Delivery', icon: 'bolt', color: '#15803D' },
  { id: 'rating4', label: 'Rating 4.0+', icon: 'star', color: '#D97706' },
  { id: 'offers', label: 'Offers', icon: 'local-offer', color: '#2563EB' },
  { id: 'min100', label: 'Under ₹100', icon: 'currency-rupee', color: '#7C3AED' },
];

const HomeCategoryStrip = ({
  categories,
  selectedStory,
  selectedCategory,
  activeFilter,
  onClearCategory,
  onSelectCategory,
  onToggleFilter,
}) => (
  <>
    {/* What's on your mind? Circular Categories */}
    <View style={st.catSection}>
      <View style={st.sectionRow}>
        <Text style={st.sectionHeading}>What's on your mind?</Text>
        {(selectedStory || selectedCategory) && (
          <TouchableOpacity onPress={onClearCategory}>
            <Text style={st.clearLink}>Show all</Text>
          </TouchableOpacity>
        )}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={st.catList}
      >
        {categories.map((item) => {
          const filterVal = item.filter || item.name;
          const isAll = item.name === 'All';
          const active =
            (isAll && !selectedStory && !selectedCategory) ||
            (!isAll && selectedStory === filterVal);
          return (
            <TouchableOpacity
              key={item.id || item.name}
              style={st.catItem}
              activeOpacity={0.8}
              onPress={() => onSelectCategory(isAll, filterVal, active)}
            >
              <View style={[st.catCircle, active && st.catCircleActive]}>
                <Image
                  source={{ uri: item.image }}
                  style={st.catImg}
                  contentFit="cover"
                  transition={180}
                  cachePolicy="memory-disk"
                />
              </View>
              <Text style={[st.catLabel, active && st.catLabelActive]} numberOfLines={1}>
                {item.name}
              </Text>
              {active && <View style={st.catActiveBar} />}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>

    {/* Quick Filter Chips */}
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={st.filterScroll}
    >
      {QUICK_FILTERS.map((f) => {
        const active = activeFilter === f.id;
        return (
          <TouchableOpacity
            key={f.id}
            style={[st.filterChip, active && st.filterChipActive]}
            activeOpacity={0.82}
            onPress={() => onToggleFilter(active ? null : f.id)}
          >
            <MaterialIcons
              name={f.icon}
              size={14}
              color={active ? '#FFFFFF' : f.color}
            />
            <Text style={[st.filterChipText, active && st.filterChipTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  </>
);

const st = StyleSheet.create({
  catSection: {
    marginBottom: 8,
  },
  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  sectionHeading: {
    fontSize: 17.5,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  clearLink: {
    fontSize: 12.5,
    fontWeight: '800',
    color: BRAND,
  },
  catList: {
    paddingHorizontal: 14,
    gap: 14,
    paddingBottom: 6,
  },
  catItem: {
    alignItems: 'center',
    width: 72,
  },
  catCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    overflow: 'hidden',
    backgroundColor: '#F6F7F9',
    borderWidth: 2,
    borderColor: '#F0F2F5',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  catCircleActive: {
    borderColor: BRAND,
  },
  catImg: {
    width: '100%',
    height: '100%',
  },
  catLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#334155',
    marginTop: 7,
    textAlign: 'center',
  },
  catLabelActive: {
    color: BRAND,
    fontWeight: '900',
  },
  catActiveBar: {
    width: 20,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: BRAND,
    marginTop: 4,
  },
  filterScroll: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  filterChipActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E293B',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
});

export default HomeCategoryStrip;
