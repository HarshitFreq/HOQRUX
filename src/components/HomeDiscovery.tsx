import React, { useEffect, useState, useCallback, memo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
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
  getPersistedDiscovery,
  HomeDiscoveryData,
} from '../services/api/tmdbDiscovery';

function selectDailyPicks(
  candidates: MediaItem[],
  excludeId?: string,
  maxCount = 5
): MediaItem[] {
  if (!candidates.length) return [];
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
      : [...poolSource].sort((a, b) => (b.tmdbRating || 0) - (a.tmdbRating || 0)).slice(0, 8);

  if (rated.length === 0) return poolSource.slice(0, maxCount);

  const daySeed = Math.floor(Date.now() / 86_400_000);
  const start = daySeed % rated.length;
  const rotated = [...rated.slice(start), ...rated.slice(0, start)];
  return rotated.slice(0, maxCount);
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
  const [pickIndex, setPickIndex] = useState(0);
  const hasDataRef = React.useRef(Boolean(data));
  const heroScrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    setPickIndex(0);
    heroScrollRef.current?.scrollTo({ x: 0, animated: false });
  }, [category]);

  const loadDiscovery = useCallback(
    async (forceRefresh = false) => {
      try {
        if (forceRefresh) {
          setIsLoading(true);
        } else if (!hasDataRef.current) {
          const persisted = await getPersistedDiscovery(region);
          if (persisted) {
            hasDataRef.current = true;
            setData(persisted);
            setIsLoading(false);
          }
        }
        const result = await fetchHomeDiscovery({ region, forceRefresh });
        hasDataRef.current = true;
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

  const nextPickUrl = React.useMemo(() => {
    if (!data) return '';
    const pool =
      category === 'movies'
        ? data.popularMovies
        : category === 'tv'
        ? data.topRatedSeries
        : category === 'anime'
        ? data.trendingAnime
        : [...data.topRatedSeries.slice(0, 8), ...data.popularMovies.slice(0, 8)];
    const picks = selectDailyPicks(pool, data.top10Today[0]?.id);
    if (picks.length <= 1) return '';
    const nextItem = picks[(pickIndex + 1) % picks.length];
    return optimizeTmdbImageUrl(nextItem?.backdropPath || nextItem?.posterPath, 'w780') || '';
  }, [data, category, pickIndex]);

  useEffect(() => {
    if (nextPickUrl) {
      Image.prefetch(nextPickUrl).catch(() => {});
    }
  }, [nextPickUrl]);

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
  const dailyPicks =
    category === 'movies'
      ? selectDailyPicks([...popularMovies, ...upcomingReleases], leadTop10Id)
      : category === 'tv'
      ? selectDailyPicks(
          [...topRatedSeries, ...trendingToday.filter((m) => m.type === 'tv')],
          leadTop10Id
        )
      : category === 'anime'
      ? selectDailyPicks(trendingAnime, leadTop10Id)
      : selectDailyPicks(
          [...topRatedSeries.slice(0, 8), ...popularMovies.slice(0, 8), ...trendingToday],
          leadTop10Id
        );

  const activePickIndex = dailyPicks.length > 0 ? pickIndex % dailyPicks.length : 0;

  return (
    <View style={styles.container}>
      {/* 1. Swipeable Editorial Hero Spotlight (Daily Pick) */}
      {dailyPicks.length > 0 && (
        <ScrollView
          ref={heroScrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          style={styles.heroPager}
          onMomentumScrollEnd={(e) => {
            const x = e.nativeEvent.contentOffset.x;
            const idx = Math.max(0, Math.min(dailyPicks.length - 1, Math.round(x / effectiveWidth)));
            if (idx !== activePickIndex) {
              Haptics.selectionAsync();
              setPickIndex(idx);
            }
          }}
        >
          {dailyPicks.map((item, idx) => {
            const itemBackdrop = optimizeTmdbImageUrl(
              item.backdropPath || item.posterPath,
              'w780'
            );
            return (
              <View key={item.id} style={{ width: effectiveWidth, paddingHorizontal: 16 }}>
                <TouchableOpacity
                  style={[styles.heroCard, { height: isDesktop ? 280 : 204 }]}
                  activeOpacity={0.88}
                  onPress={() => handleSelectTitle(item)}
                >
                  <Image
                    source={{ uri: itemBackdrop }}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                    transition={200}
                    cachePolicy="memory-disk"
                  />
                  <LinearGradient
                    colors={['rgba(9, 9, 12, 0.14)', 'rgba(9, 9, 12, 0.48)', 'rgba(9, 9, 12, 0.96)']}
                    locations={[0, 0.45, 1]}
                    style={StyleSheet.absoluteFill}
                  />
                  <View style={styles.heroTopRow}>
                    <View style={styles.heroBadge}>
                      <View style={styles.heroBadgeDot} />
                      <Text style={styles.heroBadgeText}>DAILY PICK</Text>
                    </View>
                    {dailyPicks.length > 1 && (
                      <TouchableOpacity
                        style={styles.heroSwitchPill}
                        activeOpacity={0.75}
                        onPress={(e) => {
                          e.stopPropagation();
                          Haptics.selectionAsync();
                          const next = (idx + 1) % dailyPicks.length;
                          setPickIndex(next);
                          heroScrollRef.current?.scrollTo({
                            x: next * effectiveWidth,
                            animated: true,
                          });
                        }}
                        accessibilityLabel="Next daily pick"
                      >
                        <Text style={styles.heroSwitchText}>
                          {idx + 1}/{dailyPicks.length}
                        </Text>
                        <Ionicons name="chevron-forward" size={12} color={colors.textPrimary} />
                      </TouchableOpacity>
                    )}
                  </View>
                  <View style={styles.heroBottom}>
                    <View style={styles.heroTextCol}>
                      <Text style={styles.heroTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={styles.heroMeta} numberOfLines={1}>
                        {item.releaseYear}
                        {item.genres?.[0] ? ` · ${item.genres[0]}` : ''}
                        {item.tmdbRating ? ` · ★ ${item.tmdbRating.toFixed(1)}` : ''}
                      </Text>
                      {item.overview ? (
                        <Text style={styles.heroOverview} numberOfLines={2}>
                          {item.overview}
                        </Text>
                      ) : null}
                    </View>
                    <View style={styles.heroArrowBtn}>
                      <Ionicons name="arrow-forward" size={15} color={colors.textPrimary} />
                    </View>
                  </View>
                </TouchableOpacity>
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* 2. Personal Shelf Slot (Release Radar, Up Next Queue) */}
      {children}

      {/* 3. Unified Top 10 Charts (Global / Regional + Streaming Platforms) */}
      <Top10Shelf
        items={activeTop10Items}
        category={category}
        posterWidth={cardWidth}
        onSelectTitle={handleSelectTitle}
      />

      {/* 4. Personal Shelf Slot Below Top 10 (More like...) */}
      {afterTop10}
    </View>
  );
});

HomeDiscovery.displayName = 'HomeDiscovery';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 6,
  },
  heroPager: {
    marginBottom: 22,
  },
  heroCard: {
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'space-between',
    padding: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(9, 9, 12, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 6,
  },
  heroBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.brandAccent,
  },
  heroBadgeText: {
    fontFamily: typography.fontBold,
    fontSize: 9.5,
    color: colors.textPrimary,
    letterSpacing: 1,
    includeFontPadding: false,
  },
  heroSwitchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(9, 9, 12, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 5,
  },
  heroSwitchText: {
    fontFamily: typography.fontBold,
    fontSize: 10,
    color: colors.textSecondary,
    includeFontPadding: false,
  },
  heroBottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
  },
  heroTextCol: {
    flex: 1,
  },
  heroTitle: {
    fontFamily: typography.fontBold,
    fontSize: 19,
    letterSpacing: -0.3,
    color: colors.textPrimary,
    includeFontPadding: false,
  },
  heroMeta: {
    fontFamily: typography.fontMedium,
    fontSize: 11.5,
    color: colors.textSecondary,
    marginTop: 3,
  },
  heroOverview: {
    fontFamily: typography.fontBody,
    fontSize: 11.5,
    color: colors.textMuted,
    lineHeight: 15.5,
    marginTop: 5,
  },
  heroArrowBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
