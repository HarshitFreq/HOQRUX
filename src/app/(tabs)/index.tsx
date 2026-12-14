import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from '../../utils/haptics';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { useTracking } from '../../context/TrackingContext';
import { MediaItem } from '../../services/types';
import { HomeDiscovery } from '../../components/HomeDiscovery';
import { PosterCard } from '../../components/PosterCard';
import { tmdbService } from '../../services/tmdb';
import { storageService } from '../../services/storage';
import { CategoryTabs, HomeCategory } from '../../components/CategoryTabs';
import { ContinueWatchingShelf } from '../../components/ContinueWatchingShelf';
import { airingCalendarService, AiringEpisode } from '../../services/airingCalendarService';
import { runAfterNextFrame } from '../../utils/defer';
import { AmbientBackground } from '../../components/AmbientBackground';

function isAnimeMedia(m?: MediaItem | null): boolean {
  if (!m) return false;
  if (m.type === 'anime') return true;
  if (
    m.id?.startsWith('anilist-') ||
    m.id?.startsWith('kitsu-') ||
    m.id?.startsWith('mal-') ||
    m.id?.startsWith('jikan-')
  ) {
    return true;
  }
  if (m.genres && m.genres.some((g) => /anim|manga/i.test(g))) {
    return true;
  }
  if (
    m.originalLanguage === 'ja' ||
    (m as any).originCountry?.includes('JP') ||
    (m as any).origin_country?.includes('JP')
  ) {
    return true;
  }
  if (
    /ghoul|naruto|titan|slayer|jujutsu|piece|bleach|hero academia|chainsaw|death note|haikyuu|hunter|evangelion|cowboy bebop|fullmetal|dragon ball|one punch|sword art|frieren|dandadan|solo leveling|marnie|ghibli|miyazaki|totoro/i.test(
      m.title
    )
  ) {
    return true;
  }
  return false;
}

export default function NowScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && windowWidth >= 768;
  const shelfPosterWidth = isDesktop
    ? Math.floor((Math.min(windowWidth, 1280) - 32 - 10 * ((windowWidth >= 1100 ? 6 : 4) - 1)) / (windowWidth >= 1100 ? 6 : 4))
    : Math.floor((windowWidth - 32 - 20) / 3);
  const {
    tracking,
    resolveMediaItem,
    refreshTracking,
    getShowProgress,
    watchlists,
  } = useTracking();
  const [selectedCategory, setSelectedCategory] = useState<HomeCategory>('all');
  const [radarEpisodes, setRadarEpisodes] = useState<AiringEpisode[]>([]);

  useEffect(() => {
    let active = true;
    storageService.getOnboardingCompleted().then((done) => {
      if (!active || done) return;
      if (Object.keys(tracking || {}).length > 0) {
        storageService.setOnboardingCompleted(true);
        return;
      }
      router.replace('/onboarding');
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [becauseYouLiked, setBecauseYouLiked] = useState<{
    seedTitle: string;
    items: MediaItem[];
  } | null>(null);
  const [seedIndex, setSeedIndex] = useState(0);

  const trackedTvIdsKey = useMemo(() => {
    return Object.entries(tracking || {})
      .filter(
        ([id, rec]) =>
          !id.startsWith('movie-') &&
          (rec?.status === 'watching' || rec?.status === 'plan_to_watch')
      )
      .map(([id]) => id)
      .sort()
      .join(',');
  }, [tracking]);

  const loadRadarEpisodes = useCallback(async () => {
    try {
      const ids = trackedTvIdsKey ? trackedTvIdsKey.split(',') : [];
      if (ids.length === 0) {
        await Promise.resolve();
        setRadarEpisodes([]);
        return;
      }
      const data = await airingCalendarService.getReleaseRadar(ids);
      setRadarEpisodes(data.myRadar.slice(0, 2));
    } catch {
      // Ignore
    }
  }, [trackedTvIdsKey]);

  useEffect(() => {
    let isMounted = true;
    const ids = trackedTvIdsKey ? trackedTvIdsKey.split(',') : [];
    if (ids.length === 0) {
      Promise.resolve().then(() => {
        if (isMounted) setRadarEpisodes([]);
      });
      return () => {
        isMounted = false;
      };
    }
    airingCalendarService
      .getReleaseRadar(ids)
      .then((data) => {
        if (isMounted) setRadarEpisodes(data.myRadar.slice(0, 2));
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [trackedTvIdsKey]);

  // Throttled live refresh on tab focus (at most once every 15 seconds to prevent render & network thrashing)
  const lastFocusTimeRef = useRef(0);
  useFocusEffect(
    useCallback(() => {
      const now = Date.now();
      if (now - lastFocusTimeRef.current > 15000) {
        lastFocusTimeRef.current = now;
        return runAfterNextFrame(() => {
          refreshTracking();
          loadRadarEpisodes();
        });
      }
    }, [refreshTracking, loadRadarEpisodes])
  );

  // Active and ongoing logged items (only ongoing series & want-to-watch movies; NO completed items)
  const activeAndLoggedItems = useMemo(() => {
    const titleActivityTimes = new Map<string, number>();

    // 1. Gather all active / ongoing tracking records (STRICTLY exclude completed)
    Object.values(tracking).forEach((tr) => {
      if (tr.status === 'completed') return;

      const item = resolveMediaItem(tr.titleId);
      if (!item) return;

      const isMovie = item.type === 'movie';

      if (isMovie) {
        // Movies: Show Want to watch (plan_to_watch or watching)
        if (tr.status === 'plan_to_watch' || tr.status === 'watching') {
          const time = tr.updatedAt ? new Date(tr.updatedAt).getTime() : 0;
          titleActivityTimes.set(item.id, Math.max(titleActivityTimes.get(item.id) || 0, time));
        }
      } else {
        // Series: Only show ongoing series that have active log or watching status and are NOT 100% completed
        const progress = getShowProgress(item);
        const isSeriesDone =
          progress.percentage === 100 ||
          (progress.totalCount > 0 && progress.watchedCount >= progress.totalCount);
        if (isSeriesDone) return;

        const hasWatchedEpisodes = Object.values(tr.watchedEpisodes || {}).some((e) => e.watched);
        if (tr.status === 'watching' || tr.status === 'plan_to_watch' || hasWatchedEpisodes) {
          const time = tr.updatedAt ? new Date(tr.updatedAt).getTime() : 0;
          titleActivityTimes.set(item.id, Math.max(titleActivityTimes.get(item.id) || 0, time));
        }
      }
    });

    // 2. Also check watchlists for "Watching" and "Want to Watch" titles (movies, series, anime)
    watchlists.forEach((wl) => {
      if (wl.id === 'list-completed') return;
      (wl.titleIds || []).forEach((tId) => {
        const item = resolveMediaItem(tId);
        if (item) {
          const tr = tracking[item.id] || tracking[tId] || tracking[tId.replace(/^(tv|movie|anime)-/, '')];
          if (tr?.status !== 'completed') {
            const time = tr?.updatedAt ? new Date(tr.updatedAt).getTime() : 1;
            titleActivityTimes.set(item.id, Math.max(titleActivityTimes.get(item.id) || 0, time));
          }
        }
      });
    });

    // 3. Sort title IDs by most recent activity timestamp descending
    const sortedTitleIds = Array.from(titleActivityTimes.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => id);

    // 4. Resolve MediaItem for each, strictly verifying uncompleted state
    const resolved = sortedTitleIds
      .map((id) => resolveMediaItem(id))
      .filter((item): item is MediaItem => {
        if (!item) return false;
        const tr = tracking[item.id] || tracking[item.id.replace(/^(tv|movie|anime)-/, '')];
        if (tr?.status === 'completed') return false;
        if (item.type !== 'movie') {
          const progress = getShowProgress(item);
          if (progress.percentage === 100) return false;
        }
        return true;
      });

    return resolved;
  }, [tracking, watchlists, resolveMediaItem, getShowProgress]);

  // Gather highest-rated or recently completed items for "More like..." shelf
  const seedCandidates = useMemo(() => {
    const candidates = Object.values(tracking || {})
      .filter((tr) => (tr.rating && tr.rating >= 4) || tr.status === 'completed')
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    const resolved: MediaItem[] = [];
    const seen = new Set<string>();
    for (const tr of candidates) {
      const item = resolveMediaItem(tr.titleId);
      if (item && item.tmdbId && !seen.has(item.id)) {
        seen.add(item.id);
        resolved.push(item);
      }
    }
    return resolved;
  }, [tracking, resolveMediaItem]);

  const seedRecommendationItem =
    seedCandidates.length > 0 ? seedCandidates[seedIndex % seedCandidates.length] : null;

  useEffect(() => {
    let active = true;
    if (!seedRecommendationItem || !seedRecommendationItem.tmdbId) {
      return;
    }
    const mediaType = seedRecommendationItem.type === 'movie' ? 'movie' : 'tv';
    tmdbService
      .getRecommendations(mediaType, seedRecommendationItem.tmdbId)
      .then((items) => {
        if (active && items.length > 0) {
          setBecauseYouLiked({
            seedTitle: seedRecommendationItem.title,
            items,
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [seedRecommendationItem]);

  // Filtered watching cards according to the active category segment tab
  const displayWatching = useMemo(() => {
    if (selectedCategory === 'movies') {
      return activeAndLoggedItems.filter((m) => m.type === 'movie' && !isAnimeMedia(m));
    }
    if (selectedCategory === 'tv') {
      return activeAndLoggedItems.filter((m) => m.type === 'tv' && !isAnimeMedia(m));
    }
    if (selectedCategory === 'anime') {
      return activeAndLoggedItems.filter((m) => isAnimeMedia(m));
    }
    return activeAndLoggedItems;
  }, [activeAndLoggedItems, selectedCategory]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <AmbientBackground />
      {/* Sticky Top Bar & Solid Pill Category Tabs (All, Cinema, Series, Anime) */}
      <CategoryTabs
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.contentContainer, isDesktop && styles.contentContainerDesktop]}
        showsVerticalScrollIndicator={false}
      >
        <HomeDiscovery
          region="IN"
          category={selectedCategory}
          onItemPress={(item) =>
            router.push({ pathname: '/title/[id]', params: { id: item.id } })
          }
          afterTop10={
            seedRecommendationItem &&
            becauseYouLiked &&
            becauseYouLiked.items.length > 0 &&
            selectedCategory === 'all' ? (
              <View style={styles.recShelfSection}>
                <View style={styles.recShelfHeader}>
                  <Text style={styles.recShelfTitle} numberOfLines={1}>
                    More like {becauseYouLiked.seedTitle}
                  </Text>
                  {seedCandidates.length > 1 && (
                    <TouchableOpacity
                      style={styles.recShuffleBtn}
                      activeOpacity={0.75}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setSeedIndex((prev) => prev + 1);
                      }}
                      accessibilityLabel="Switch recommendation seed"
                    >
                      <Ionicons name="shuffle-outline" size={14} color={colors.textSecondary} />
                    </TouchableOpacity>
                  )}
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.recScrollContent}
                  decelerationRate="fast"
                >
                  {becauseYouLiked.items
                    .filter((it) => Boolean(it.posterPath))
                    .map((item) => (
                      <PosterCard
                        key={item.id}
                        item={item}
                        width={shelfPosterWidth}
                        showProgress={false}
                        showBadges={false}
                        showTitle={true}
                        style={{ marginRight: 14, marginBottom: 0 }}
                      />
                    ))}
                </ScrollView>
              </View>
            ) : null
          }
        >
          {/* 1. Slim Release Radar (top of Now when upcoming episodes exist in your queue) */}
          {radarEpisodes.length > 0 && (
            <View style={styles.radarInlineSection}>
              {radarEpisodes.slice(0, 1).map((ep) => {
                const airDate = new Date(ep.airDate + 'T00:00:00');
                const day = airDate.getDate();
                const month = airDate.toLocaleString('en-US', { month: 'short' }).toUpperCase();
                return (
                  <TouchableOpacity
                    key={ep.id}
                    style={styles.scheduleItem}
                    activeOpacity={0.8}
                    onPress={() => {
                      Haptics.selectionAsync();
                      router.push({ pathname: '/title/[id]', params: { id: ep.showId } });
                    }}
                  >
                    <View style={styles.scheduleDatePill}>
                      <Text style={styles.scheduleDay}>{day}</Text>
                      <Text style={styles.scheduleMonth}>{month}</Text>
                    </View>
                    <View style={styles.scheduleInfo}>
                      <Text style={styles.scheduleTitle} numberOfLines={1}>
                        {ep.showTitle}
                      </Text>
                      <Text style={styles.scheduleSub} numberOfLines={1}>
                        {ep.network ? `${ep.network} · ` : ''}S
                        {ep.seasonNumber < 10 ? `0${ep.seasonNumber}` : ep.seasonNumber} E
                        {ep.episodeNumber < 10 ? `0${ep.episodeNumber}` : ep.episodeNumber}
                        {ep.episodeTitle ? ` · ${ep.episodeTitle}` : ''}
                      </Text>
                    </View>
                    <View style={styles.radarCountdownPill}>
                      <Text style={styles.radarCountdownLabel}>{ep.countdownLabel}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* 2. Continue Watching / Queue (hidden when empty) */}
          {displayWatching.length > 0 && (
            <ContinueWatchingShelf items={displayWatching} />
          )}
        </HomeDiscovery>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.void,
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: 96,
    paddingTop: 0,
  },
  contentContainerDesktop: {
    paddingBottom: 96,
    maxWidth: 1280,
    width: '100%',
    alignSelf: 'center',
  },
  emptySpotlightCard: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 14,
  },
  emptySpotlightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  emptyDot: {
    width: 6,
    height: 6,
    borderRadius: 8,
    backgroundColor: colors.accent,
    marginRight: 8,
  },
  emptySpotlightBadge: {
    fontFamily: typography.fontBold,
    fontSize: 9.5,
    color: colors.textMuted,
    letterSpacing: Platform.OS === 'ios' ? 1.2 : 0,
    includeFontPadding: false,
  },
  emptySpotlightTitle: {
    fontFamily: typography.fontBold,
    fontSize: 13,
    color: colors.textPrimary,
    letterSpacing: Platform.OS === 'ios' ? 0.5 : 0,
    marginBottom: 4,
    includeFontPadding: false,
  },
  emptySpotlightDesc: {
    fontFamily: typography.fontBody,
    fontSize: 10.5,
    color: colors.textMuted,
    lineHeight: 15,
    marginBottom: 14,
  },
  emptySpotlightAction: {
    borderWidth: 1,
    borderColor: colors.accent,
    backgroundColor: colors.void,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  emptySpotlightActionText: {
    fontFamily: typography.fontBold,
    fontSize: 9.5,
    color: colors.accent,
    letterSpacing: Platform.OS === 'ios' ? 1 : 0,
    includeFontPadding: false,
  },
  discoveryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 10,
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderHairline,
  },
  radarGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  radarDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: colors.accent,
    marginRight: 6,
  },
  radarTitle: {
    fontFamily: typography.fontBold,
    fontSize: 10.5,
    color: colors.textPrimary,
    letterSpacing: Platform.OS === 'ios' ? 1.2 : 0,
    includeFontPadding: false,
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginHorizontal: 16,
    marginTop: 6,
    marginBottom: 14,
    borderRadius: 8,
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
    paddingHorizontal: 2,
  },
  statVal: {
    fontFamily: typography.fontBlack,
    fontSize: 14,
    color: colors.textPrimary,
    letterSpacing: Platform.OS === 'ios' ? 0.5 : 0,
    includeFontPadding: false,
  },
  statLbl: {
    fontFamily: typography.fontBold,
    fontSize: 8,
    color: colors.textMuted,
    letterSpacing: Platform.OS === 'ios' ? 1 : 0,
    marginTop: 2,
    includeFontPadding: false,
  },
  statDivider: {
    width: 1,
    height: 18,
    backgroundColor: colors.border,
  },
  radarInlineSection: {
    marginBottom: 22,
  },
  scheduleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 10,
    marginHorizontal: 16,
    borderRadius: 14,
    gap: 10,
  },
  scheduleDatePill: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  scheduleDay: {
    fontFamily: typography.fontBrand,
    fontSize: 15,
    color: colors.textPrimary,
    includeFontPadding: false,
  },
  scheduleMonth: {
    fontFamily: typography.fontBold,
    fontSize: 7.5,
    color: colors.textSecondary,
    letterSpacing: Platform.OS === 'ios' ? 0.6 : 0,
    includeFontPadding: false,
  },
  scheduleInfo: {
    flex: 1,
  },
  scheduleTitle: {
    fontFamily: typography.fontBold,
    fontSize: 13.5,
    color: colors.textPrimary,
    marginBottom: 1.5,
  },
  scheduleSub: {
    fontFamily: typography.fontBody,
    fontSize: 11,
    color: colors.textMuted,
  },
  radarCountdownPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  radarCountdownLabel: {
    fontFamily: typography.fontSemiBold,
    fontSize: 10.5,
    color: colors.textSecondary,
    includeFontPadding: false,
  },
  radarBannerBox: {
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 8,
  },
  radarBannerLeft: {
    flex: 1,
    marginRight: 10,
  },
  radarBannerTitle: {
    fontFamily: typography.fontBold,
    fontSize: 10.5,
    color: colors.textPrimary,
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  radarBannerSub: {
    fontFamily: typography.fontBody,
    fontSize: 9.5,
    color: colors.textMuted,
  },
  radarBannerBtn: {
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderWidth: 1,
    borderColor: colors.accent,
    backgroundColor: colors.accentSubtle,
    borderRadius: 8,
  },
  radarBannerBtnText: {
    fontFamily: typography.fontBold,
    fontSize: 8.5,
    color: colors.accent,
    letterSpacing: 0.8,
    includeFontPadding: false,
  },
  recShelfSection: {
    marginTop: 0,
    marginBottom: 24,
  },
  recShelfHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 12,
    gap: 10,
  },
  recShelfTitle: {
    flex: 1,
    fontFamily: typography.fontBold,
    fontSize: 16,
    letterSpacing: -0.2,
    color: colors.textPrimary,
  },
  recShuffleBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recScrollContent: {
    paddingHorizontal: 16,
  },
});
