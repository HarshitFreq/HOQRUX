import React, { useEffect, useState, useCallback, memo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Haptics from '../utils/haptics';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { MediaItem } from '../services/types';
import { Top10Shelf } from './Top10Shelf';
import { DiscoveryShelvesSkeleton } from './HomeSkeletons';
import { HomeCategory } from './CategoryTabs';
import { optimizeTmdbImageUrl } from '../utils/imageUrl';
import {
  fetchHomeDiscovery,
  getCachedDiscovery,
  HomeDiscoveryData,
} from '../services/api/tmdbDiscovery';

function selectDailyPick(candidates: MediaItem[], excludeId?: string): MediaItem | undefined {
  if (!candidates.length) return undefined;
  const seen = new Set<string>();
  const unique = candidates.filter((item) => {
    if (!item?.id || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });

  const withoutLead = excludeId ? unique.filter((item) => item.id !== excludeId) : unique;
  const poolSource = withoutLead.length > 0 ? withoutLead : unique;

  // Prefer critically acclaimed titles with a backdrop image
  const acclaimed = poolSource.filter(
    (item) => (item.tmdbRating || 0) >= 7.4 && Boolean(item.backdropPath || item.posterPath)
  );
  const rated =
    acclaimed.length > 0
      ? acclaimed
      : [...poolSource].sort((a, b) => (b.tmdbRating || 0) - (a.tmdbRating || 0)).slice(0, 6);

  const daySeed = Math.floor(Date.now() / 86_400_000);
  return rated[daySeed % rated.length] || poolSource[0];
}

interface HomeDiscoveryProps {
  region?: string;
  category?: HomeCategory;
  onItemPress?: (item: MediaItem) => void;
  children?: React.ReactNode;
  afterTop10?: React.ReactNode;
}

export const HomeDiscovery: React.FC<HomeDiscoveryProps> = memo(({
  region = 'IN',
  category = 'all',
  onItemPress,
  children,
  afterTop10,
}) => {
  const { width: windowWidth } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && windowWidth >= 768;
  const numColumns = isDesktop ? (windowWidth >= 1100 ? 6 : 4) : 3;
  const gridGap = 10;
  const effectiveWidth = isDesktop ? Math.min(windowWidth, 1280) : windowWidth;
  const cardWidth = Math.floor(
    (effectiveWidth - 32 - gridGap * (numColumns - 1)) / numColumns
  );

  const [data, setData] = useState<HomeDiscoveryData | null>(() => getCachedDiscovery(region));
  const [isLoading, setIsLoading] = useState<boolean>(!data);

  const loadDiscovery = useCallback(
    async (forceRefresh = false) => {
      try {
        if (forceRefresh) {
          setIsLoading(true);
        }
        const result = await fetchHomeDiscovery({ region, forceRefresh });
        setData(result);
      } catch (err) {
        console.warn('Failed to load home discovery:', err);
      } finally {
        setIsLoading(false);
      }
    },
    [region]
  );

  useEffect(() => {
    loadDiscovery();
  }, [loadDiscovery]);

  const handleSelectTitle = useCallback(
    (item: MediaItem) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (onItemPress) {
        onItemPress(item);
      } else {
        router.push({
          pathname: '/title/[id]',
          params: { id: item.id },
        });
      }
    },
    [onItemPress]
  );

  if (isLoading && !data) {
    return (
      <View style={styles.container}>
        {children}
        <DiscoveryShelvesSkeleton />
        {afterTop10}
      </View>
    );
  }

  if (!data) return null;

  const {
    top10Today,
    trendingToday,
    popularMovies,
    topRatedSeries,
    upcomingReleases,
    trendingAnime,
  } = data;

  const activeTop10Items =
    category === 'movies'
      ? popularMovies.slice(0, 10)
      : category === 'tv'
      ? topRatedSeries.slice(0, 10)
      : category === 'anime'
      ? trendingAnime.slice(0, 10)
      : top10Today;

  const leadTop10Id = activeTop10Items[0]?.id;
  const featuredPick =
    category === 'movies'
      ? selectDailyPick([...popularMovies, ...upcomingReleases], leadTop10Id)
      : category === 'tv'
      ? selectDailyPick(
          [...topRatedSeries, ...trendingToday.filter((m) => m.type === 'tv')],
          leadTop10Id
        )
      : category === 'anime'
      ? selectDailyPick(trendingAnime, leadTop10Id)
      : selectDailyPick(
          [...topRatedSeries.slice(0, 8), ...popularMovies.slice(0, 8), ...trendingToday],
          leadTop10Id
        );

  const pickBackdrop = optimizeTmdbImageUrl(
    featuredPick?.backdropPath || featuredPick?.posterPath,
    'w500'
  );

  return (
    <View style={styles.container}>
      {/* 1. Personal Shelf Slot (Release Radar, Continue Watching) */}
      {children}

      {/* 2. Unified Top 10 Charts (Global / Regional + Streaming Platforms) */}
      <Top10Shelf
        items={activeTop10Items}
        category={category}
        posterWidth={cardWidth}
        onSelectTitle={handleSelectTitle}
      />

      {/* 3. Compact Today's Pick Card (below Top 10 Charts) */}
      {featuredPick && (
        <TouchableOpacity
          style={styles.featuredCard}
          activeOpacity={0.85}
          onPress={() => handleSelectTitle(featuredPick)}
        >
          <Image
            source={{ uri: pickBackdrop }}
            style={styles.featuredThumb}
            contentFit="cover"
            transition={150}
            cachePolicy="memory-disk"
          />
          <View style={styles.featuredInfo}>
            <Text style={styles.featuredKicker}>TODAY&apos;S PICK</Text>
            <Text style={styles.featuredTitle} numberOfLines={1}>
              {featuredPick.title}
            </Text>
            <Text style={styles.featuredMeta} numberOfLines={1}>
              {featuredPick.releaseYear}
              {featuredPick.genres?.[0] ? ` · ${featuredPick.genres[0]}` : ''}
              {featuredPick.tmdbRating ? ` · ★ ${featuredPick.tmdbRating.toFixed(1)}` : ''}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
        </TouchableOpacity>
      )}

      {/* 3b. Personal Shelf Slot Below Top 10 (More like...) */}
      {afterTop10}
    </View>
  );
});

HomeDiscovery.displayName = 'HomeDiscovery';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 10,
  },
  featuredCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 22,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    gap: 10,
  },
  featuredThumb: {
    width: 64,
    height: 40,
    borderRadius: 4,
    backgroundColor: colors.surfaceElevated,
  },
  featuredInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  featuredKicker: {
    fontFamily: typography.fontBold,
    fontSize: 8.5,
    color: colors.accent,
    letterSpacing: 1.0,
    marginBottom: 1,
    includeFontPadding: false,
  },
  featuredTitle: {
    fontFamily: typography.fontBold,
    fontSize: 13.5,
    color: colors.textPrimary,
    includeFontPadding: false,
  },
  featuredMeta: {
    fontFamily: typography.fontBody,
    fontSize: 10.5,
    color: colors.textSecondary,
    marginTop: 1,
  },
});
