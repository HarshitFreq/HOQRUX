import React, { memo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { feedback } from '../utils/feedback';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

export type HomeCategory = 'all' | 'movies' | 'tv' | 'anime';

interface CategoryTabsProps {
  selectedCategory: HomeCategory;
  onSelectCategory: (category: HomeCategory) => void;
}

const CATEGORIES: { id: HomeCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'movies', label: 'Films' },
  { id: 'tv', label: 'Series' },
  { id: 'anime', label: 'Anime' },
];

export const CategoryTabs: React.FC<CategoryTabsProps> = memo(({
  selectedCategory,
  onSelectCategory,
}) => {
  const { width: windowWidth } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && windowWidth >= 768;

  const handleTabPress = (cat: HomeCategory) => {
    feedback.toggle();
    onSelectCategory(cat);
  };

  return (
    <View style={styles.stickyHeaderContainer}>
      <View style={[styles.topRow, isDesktop && styles.desktopCenter]}>
        <Text
          style={styles.logoTitle}
          allowFontScaling={true}
          maxFontSizeMultiplier={1.25}
        >
          limon
        </Text>

        <View style={styles.rightActions}>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => {
              feedback.tap();
              router.push('/radar');
            }}
            activeOpacity={0.7}
            accessibilityLabel="Release Radar"
          >
            <Ionicons name="radio-outline" size={17} color={colors.accent} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => {
              feedback.tap();
              router.push('/(tabs)/search');
            }}
            activeOpacity={0.7}
            accessibilityLabel="Search"
          >
            <Ionicons name="search" size={17} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={[styles.tabsWrapper, isDesktop && styles.desktopCenter]}>
        <View style={styles.tabsRow}>
          {CATEGORIES.map((tab) => {
            const isActive = selectedCategory === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                activeOpacity={0.8}
                onPress={() => handleTabPress(tab.id)}
                style={[styles.tabItem, isActive && styles.tabItemActive]}
              >
                <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
});

CategoryTabs.displayName = 'CategoryTabs';

const styles = StyleSheet.create({
  stickyHeaderContainer: {
    backgroundColor: 'transparent',
    paddingTop: Platform.OS === 'web' ? ('max(env(safe-area-inset-top, 0px), 12px)' as any) : 6,
    zIndex: 50,
  },
  desktopCenter: {
    maxWidth: 1280,
    width: '100%',
    alignSelf: 'center',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  logoTitle: {
    fontFamily: typography.fontLogo,
    fontSize: 32,
    color: colors.brandAccent,
    letterSpacing: 0.4,
    includeFontPadding: false,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabsWrapper: {
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    padding: 3,
    gap: 2,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 999,
  },
  tabItemActive: {
    backgroundColor: colors.surfaceElevated,
  },
  tabText: {
    fontFamily: typography.fontMedium,
    fontSize: 12,
    color: colors.textMuted,
    includeFontPadding: false,
  },
  tabTextActive: {
    fontFamily: typography.fontBold,
    color: colors.textPrimary,
  },
});
