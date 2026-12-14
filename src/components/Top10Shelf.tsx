/**
 * Top10Shelf Component
 * 
 * Implements:
 * 1. Top 10 horizontal shelf for /trending/all/day.
 * 2. Giant Rank Numerals (1–10) overlapping the bottom-left edge of each poster,
 *    styled strictly in the user's custom Asimovian font (typography.fontBrand).
 * 3. All other numbers (rating badges, release years, counts) and text remain
 *    strictly in Satoshi typography.
 * 4. Crisp w342 vertical posters with theme borders (colors.border).
 */

import React, { memo, useCallback, useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  Modal,
  ActivityIndicator,
  LayoutAnimation,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Haptics from '../utils/haptics';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { MediaItem } from '../services/types';
import { useTracking } from '../context/TrackingContext';
import { useQuickActions } from '../context/QuickActionContext';
import { storageService } from '../services/storage';
import { tmdbService } from '../services/tmdb';
import {
  streamingPlatformService,
  StreamingPlatformId,
  StreamingPlatformRow,
} from '../services/streamingPlatformService';

const CHART_PLATFORMS: { id: 'all' | StreamingPlatformId; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'netflix', label: 'Netflix' },
  { id: 'prime', label: 'Prime' },
  { id: 'jiohotstar', label: 'JioHotstar' },
  { id: 'crunchyroll', label: 'Crunchyroll' },
];

const TOP10_REGIONS: { code: string; label: string }[] = [
  { code: 'GLOBAL', label: 'Global' },
  { code: 'IN', label: 'India' },
  { code: 'US', label: 'USA' },
  { code: 'GB', label: 'UK' },
  { code: 'JP', label: 'Japan' },
  { code: 'KR', label: 'South Korea' },
  { code: 'FR', label: 'France' },
];

interface Top10ShelfProps {
  items: MediaItem[];
  category?: 'all' | 'movies' | 'tv' | 'anime';
  posterWidth?: number;
  onSelectTitle?: (item: MediaItem) => void;
}

export const Top10Shelf: React.FC<Top10ShelfProps> = memo(({
  items,
  category = 'all',
  posterWidth = 116,
  onSelectTitle,
}) => {
  const posterHeight = Math.round(posterWidth * 1.5);
  const { cacheMediaItem } = useTracking();
  const { openQuickActions } = useQuickActions();
  const [selectedRegion, setSelectedRegion] = useState<string>('GLOBAL');
  const [selectedPlatform, setSelectedPlatform] = useState<'all' | StreamingPlatformId>('all');
  const [platformRows, setPlatformRows] = useState<StreamingPlatformRow[]>([]);
  const [regionalItems, setRegionalItems] = useState<MediaItem[] | null>(null);
  const [isLoadingRegion, setIsLoadingRegion] = useState(false);
  const [isLoadingPlatform, setIsLoadingPlatform] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isPlatformPickerOpen, setIsPlatformPickerOpen] = useState(false);

  useEffect(() => {
    storageService.getTop10Region().then((saved) => {
      if (saved) setSelectedRegion(saved);
    });
  }, []);

  useEffect(() => {
    let active = true;
    if (selectedRegion === 'GLOBAL') {
      setRegionalItems(null);
      setIsLoadingRegion(false);
      return;
    }
    setIsLoadingRegion(true);
    tmdbService
      .getRegionalTop10(selectedRegion, category)
      .then((res) => {
        if (active) {
          setRegionalItems(res.length > 0 ? res : null);
          setIsLoadingRegion(false);
        }
      })
      .catch(() => {
        if (active) setIsLoadingRegion(false);
      });
    return () => {
      active = false;
    };
  }, [selectedRegion, category]);

  useEffect(() => {
    let active = true;
    if (selectedPlatform === 'all') {
      setIsLoadingPlatform(false);
      return;
    }
    const regionCode = selectedRegion === 'GLOBAL' ? 'IN' : selectedRegion;
    setIsLoadingPlatform(true);
    streamingPlatformService
      .fetchPlatformRows({ region: regionCode })
      .then((rows) => {
        if (active) {
          setPlatformRows(rows);
          setIsLoadingPlatform(false);
        }
      })
      .catch(() => {
        if (active) setIsLoadingPlatform(false);
      });
    return () => {
      active = false;
    };
  }, [selectedPlatform, selectedRegion]);

  const handleSelectPlatform = useCallback((id: 'all' | StreamingPlatformId) => {
    Haptics.selectionAsync();
    if (Platform.OS !== 'web') {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
    setSelectedPlatform(id);
    setIsPlatformPickerOpen(false);
  }, []);

  const handleSelectRegion = useCallback((code: string) => {
    Haptics.selectionAsync();
    setSelectedRegion(code);
    setIsPickerOpen(false);
    storageService.setTop10Region(code);
  }, []);

  const activePlatformItems =
    selectedPlatform !== 'all'
      ? platformRows.find((r) => r.id === selectedPlatform)?.items ?? null
      : null;

  const top10 = (
    activePlatformItems && activePlatformItems.length > 0
      ? activePlatformItems
      : selectedRegion !== 'GLOBAL' && regionalItems
      ? regionalItems
      : items
  ).slice(0, 10);
  const activeRegionLabel =
    TOP10_REGIONS.find((r) => r.code === selectedRegion)?.label || 'Global';
  const activePlatformLabel =
    CHART_PLATFORMS.find((p) => p.id === selectedPlatform)?.label || 'All';
  const isChartLoading = isLoadingRegion || isLoadingPlatform;

  const handlePress = useCallback(
    (item: MediaItem) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      cacheMediaItem(item);
      if (onSelectTitle) {
        onSelectTitle(item);
      } else {
        router.push({
          pathname: '/title/[id]',
          params: { id: item.id },
        });
      }
    },
    [onSelectTitle, cacheMediaItem]
  );

  if (!top10 || top10.length === 0) return null;

  return (
    <View style={styles.sectionContainer}>
      <View style={styles.sectionHeader}>
        <Text
          style={styles.sectionTitle}
          allowFontScaling={true}
          maxFontSizeMultiplier={1.25}
        >
          Top 10
        </Text>
        <View style={styles.headerControls}>
          {isChartLoading ? (
            <ActivityIndicator size="small" color={colors.accent} />
          ) : null}
          <TouchableOpacity
            style={[styles.badgePill, selectedPlatform !== 'all' && styles.badgePillActive]}
            onPress={() => {
              Haptics.selectionAsync();
              setIsPlatformPickerOpen(true);
            }}
            activeOpacity={0.75}
          >
            <Text
              style={[styles.badgeText, selectedPlatform !== 'all' && styles.badgeTextActive]}
              allowFontScaling={true}
              maxFontSizeMultiplier={1.2}
            >
              {selectedPlatform === 'all' ? 'Platform' : activePlatformLabel} ▾
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.badgePill, selectedRegion !== 'GLOBAL' && styles.badgePillActive]}
            onPress={() => {
              Haptics.selectionAsync();
              setIsPickerOpen(true);
            }}
            activeOpacity={0.75}
          >
            <Text
              style={[styles.badgeText, selectedRegion !== 'GLOBAL' && styles.badgeTextActive]}
              allowFontScaling={true}
              maxFontSizeMultiplier={1.2}
            >
              {activeRegionLabel} ▾
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.shelfScrollContent}
        decelerationRate="fast"
      >
        {top10.map((item, index) => {
          const rank = index + 1;
          const isNumberOne = rank === 1;

          const posterUri = item.posterPath
            ? item.posterPath.replace(/\/t\/p\/(w\d+|original)\//, '/t/p/w342/')
            : item.posterPath;

          return (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.85}
              onPress={() => handlePress(item)}
              onLongPress={() => openQuickActions(item)}
              delayLongPress={320}
              style={[styles.cardContainer, { width: posterWidth }]}
            >
              <View style={[styles.posterWrapper, { width: posterWidth, height: posterHeight }]}>
                {/* Poster Image */}
                {posterUri ? (
                  <Image
                    source={{ uri: posterUri }}
                    style={styles.posterImage}
                    contentFit="cover"
                    transition={150}
                    priority="high"
                    cachePolicy="memory-disk"
                    recyclingKey={posterUri}
                  />
                ) : (
                  <View style={styles.posterPlaceholder}>
                    <Text
                      style={styles.placeholderText}
                      allowFontScaling={true}
                      maxFontSizeMultiplier={1.25}
                    >
                      {item.title ? item.title.slice(0, 2).toUpperCase() : 'HQ'}
                    </Text>
                  </View>
                )}
              </View>

              {/* Editorial Rank + Title & Metadata */}
              <View style={styles.metaRow}>
                <Text
                  style={[styles.rankIndex, isNumberOne && styles.rankIndexOne]}
                  allowFontScaling={true}
                  maxFontSizeMultiplier={1.2}
                >
                  {rank}
                </Text>
                <View style={styles.metaTextCol}>
                  <Text
                    style={styles.titleText}
                    numberOfLines={1}
                    allowFontScaling={true}
                    maxFontSizeMultiplier={1.25}
                  >
                    {item.title}
                  </Text>
                  <Text
                    style={styles.subText}
                    allowFontScaling={true}
                    maxFontSizeMultiplier={1.25}
                  >
                    {item.releaseYear} · {item.type === 'tv' ? 'Series' : 'Film'}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Minimal Region Switcher Modal */}
      <Modal
        visible={isPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsPickerOpen(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setIsPickerOpen(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
            style={styles.modalSheet}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Top 10 Region</Text>
              <TouchableOpacity
                onPress={() => setIsPickerOpen(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <View style={styles.regionList}>
              {TOP10_REGIONS.map((reg) => {
                const isActive = selectedRegion === reg.code;
                return (
                  <TouchableOpacity
                    key={reg.code}
                    style={[styles.regionRow, isActive && styles.regionRowActive]}
                    onPress={() => handleSelectRegion(reg.code)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.regionLabel, isActive && styles.regionLabelActive]}>
                      {reg.label}
                    </Text>
                    {isActive && (
                      <Ionicons name="checkmark" size={15} color={colors.accent} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Minimal Platform Switcher Modal */}
      <Modal
        visible={isPlatformPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsPlatformPickerOpen(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setIsPlatformPickerOpen(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
            style={styles.modalSheet}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Streaming Platform</Text>
              <TouchableOpacity
                onPress={() => setIsPlatformPickerOpen(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <View style={styles.regionList}>
              {CHART_PLATFORMS.map((p) => {
                const isActive = selectedPlatform === p.id;
                return (
                  <TouchableOpacity
                    key={p.id}
                    style={[styles.regionRow, isActive && styles.regionRowActive]}
                    onPress={() => handleSelectPlatform(p.id)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.regionLabel, isActive && styles.regionLabelActive]}>
                      {p.id === 'all' ? 'All Platforms' : p.label}
                    </Text>
                    {isActive && (
                      <Ionicons name="checkmark" size={15} color={colors.accent} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
});

Top10Shelf.displayName = 'Top10Shelf';

const styles = StyleSheet.create({
  sectionContainer: {
    marginBottom: 22,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingHorizontal: 16,
  },
  headerControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontFamily: typography.fontBold,
    fontSize: 16,
    letterSpacing: -0.2,
    color: colors.textPrimary,
    includeFontPadding: false,
  },
  badgePill: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: 999,
  },
  badgePillActive: {
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSubtle,
  },
  badgeText: {
    fontFamily: typography.fontBold,
    fontSize: 10,
    color: colors.textSecondary,
    includeFontPadding: false,
  },
  badgeTextActive: {
    color: colors.accent,
  },
  shelfScrollContent: {
    paddingHorizontal: 16,
  },
  cardContainer: {
    width: 116,
    marginRight: 14,
  },
  posterWrapper: {
    width: 116,
    height: 174,
    borderRadius: 12,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  posterImage: {
    width: '100%',
    height: '100%',
  },
  posterPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: {
    fontFamily: typography.fontBold,
    fontSize: 16,
    color: colors.textMuted,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 8,
    paddingHorizontal: 2,
  },
  rankIndex: {
    fontFamily: typography.fontBrand,
    fontSize: 20,
    lineHeight: 22,
    color: colors.textSecondary,
    includeFontPadding: false,
  },
  rankIndexOne: {
    color: colors.brandAccent,
  },
  metaTextCol: {
    flex: 1,
  },
  titleText: {
    fontFamily: typography.fontSemiBold,
    fontSize: 11.5,
    color: colors.textPrimary,
    includeFontPadding: false,
  },
  subText: {
    fontFamily: typography.fontBody,
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 1.5,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 5, 7, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalSheet: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    padding: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    fontFamily: typography.fontBlack,
    fontSize: 15,
    color: colors.textPrimary,
  },
  regionList: {
    gap: 6,
  },
  regionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  regionRowActive: {
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSubtle,
  },
  regionLabel: {
    fontFamily: typography.fontMedium,
    fontSize: 13,
    color: colors.textSecondary,
  },
  regionLabelActive: {
    fontFamily: typography.fontBold,
    color: colors.textPrimary,
  },
});
