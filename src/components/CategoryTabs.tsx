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

      <View style={[styles.tabsRow, isDesktop && styles.desktopCenter]}>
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
  );
});

CategoryTabs.displayName = 'CategoryTabs';

const styles = StyleSheet.create({
  stickyHeaderContainer: {
    backgroundColor: colors.void,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderHairline,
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
    marginBottom: 8,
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
  tabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 20,
  },
  tabItem: {
    paddingVertical: 8,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabItemActive: {
    borderBottomColor: colors.accent,
  },
  tabText: {
    fontFamily: typography.fontBold,
    fontSize: 13,
    color: colors.textMuted,
    includeFontPadding: false,
  },
  tabTextActive: {
    color: colors.textPrimary,
  },
});
