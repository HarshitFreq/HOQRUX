import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Platform,
  useWindowDimensions,
  Animated,
} from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from '../../utils/haptics';
import { feedback } from '../../utils/feedback';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { useTracking } from '../../context/TrackingContext';
import { tmdbService } from '../../services/tmdb';
import { mediaEngine } from '../../services/api/mediaEngine';
import { MediaItem, WatchStatus, CollectionInfo } from '../../services/types';
import { EpisodeItem } from '../../components/EpisodeItem';
import { RatingStars } from '../../components/RatingStars';
import { ShareCardModal } from '../../components/ShareCardModal';
import { TitleDetailSkeleton } from '../../components/TitleDetailSkeleton';
import { NativeTitleLogo } from '../../components/NativeTitleLogo';
import { getCanonicalMediaType, fetchTitleLogo } from '../../services/api/tmdbLogo';
import { FranchiseCollectionCard } from '../../components/FranchiseCollectionCard';
import { PosterCard } from '../../components/PosterCard';
import { trailerService } from '../../services/trailerService';
import { openInstagramReels } from '../../utils/instagramReels';
import { INITIAL_MEDIA_ITEMS } from '../../services/mockData';
import { isConcertFilm } from '../../utils/mediaClassification';
import { computeCountdown } from '../../services/airingCalendarService';
import { optimizeTmdbImageUrl, getHeroBackdropSize } from '../../utils/imageUrl';

export default function TitleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && windowWidth >= 768;
  const isIOS =
    Platform.OS === 'ios' ||
    (Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      /iPhone|iPad|iPod/i.test(navigator.userAgent || ''));
  const topNavPadding = Math.max(insets.top, isIOS ? 46 : 10);
  const [scrollY] = useState(() => new Animated.Value(0));
  const {
    getTrackingForTitle,
    setWatchStatus,
    setRating,
    setReview,
    toggleFavorite,
    incrementRewatch,
    spoilerFreeMode,
    markSeasonWatched,
    markEpisodesUpTo,
    getShowProgress,
    getEpisodeProgress,
    toggleEpisodeWatched,
    watchlists,
    toggleTitleInWatchlist,
    cacheMediaItem,
    resolveMediaItem,
  } = useTracking();

  const initialItem = useMemo(() => {
    if (!id) return null;
    return resolveMediaItem(id) || INITIAL_MEDIA_ITEMS.find((m) => m.id === id) || null;
  }, [id, resolveMediaItem]);

  const [item, setItem] = useState<MediaItem | null>(initialItem);
  const [isLoadingDetails, setIsLoadingDetails] = useState<boolean>(
    !initialItem || !initialItem.cast || initialItem.cast.length === 0
  );
  const [activeTab, setActiveTab] = useState<'overview' | 'episodes' | 'cast'>('overview');
  const [similarItems, setSimilarItems] = useState<MediaItem[]>([]);
  const [selectedSeasonNumber, setSelectedSeasonNumber] = useState(1);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isListModalOpen, setIsListModalOpen] = useState(false);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [batchSeasonNumber, setBatchSeasonNumber] = useState(1);
  const [batchEpisodeNumber, setBatchEpisodeNumber] = useState(1);
  const [reviewText, setReviewText] = useState('');
  const [isReviewEditing, setIsReviewEditing] = useState(false);
  const [fetchedCollection, setFetchedCollection] = useState<CollectionInfo | null>(null);

  const collection = item?.collection || fetchedCollection;

  useEffect(() => {
    let isMounted = true;
    if (item?.tmdbId) {
      const mType = item.type === 'movie' ? 'movie' : 'tv';
      tmdbService.getRecommendations(mType, item.tmdbId).then((recs) => {
        if (isMounted && recs.length > 0) {
          setSimilarItems(recs);
        }
      });
    }
    return () => {
      isMounted = false;
    };
  }, [item?.tmdbId, item?.type]);

  useEffect(() => {
    let isMounted = true;
    if (!item?.collection) {
      if (item?.belongs_to_collection?.id) {
        tmdbService.getCollection(item.belongs_to_collection.id).then((col) => {
          if (col && isMounted) {
            setFetchedCollection(col);
          }
        });
      } else if (item?.type === 'movie' && item.tmdbId) {
        tmdbService.getMediaDetails(`movie-${item.tmdbId}`).then((details) => {
          if (details?.collection && isMounted) {
            setFetchedCollection(details.collection);
          } else if (details?.belongs_to_collection?.id && isMounted) {
            tmdbService.getCollection(details.belongs_to_collection.id).then((col) => {
              if (col && isMounted) {
                setFetchedCollection(col);
              }
            });
          }
        });
      }
    }
    return () => {
      isMounted = false;
    };
  }, [item?.collection, item?.belongs_to_collection?.id, item?.type, item?.tmdbId]);

  useEffect(() => {
    let isMounted = true;
    async function loadItem() {
      if (!id) return;
      const initial = resolveMediaItem(id) || INITIAL_MEDIA_ITEMS.find((m) => m.id === id) || null;
      if (initial && isMounted) {
        setItem(initial);
        if (initial.seasons && initial.seasons.length > 0) {
          setSelectedSeasonNumber((prev) =>
            initial.seasons?.some((s) => s.seasonNumber === prev) ? prev : initial.seasons![0].seasonNumber
          );
        }
      }
      try {
        const enriched = await mediaEngine.getEnrichedDetails(id);
        if (enriched && isMounted) {
          // Prefetch backdrop, poster, and stylized title logo before hiding skeleton
          const backdropUri = optimizeTmdbImageUrl(
            enriched.backdropPath || enriched.posterPath,
            getHeroBackdropSize()
          );
          const preloadTasks: Promise<unknown>[] = [];
          if (backdropUri) preloadTasks.push(Image.prefetch(backdropUri).catch(() => false));
          if (enriched.posterPath) preloadTasks.push(Image.prefetch(enriched.posterPath).catch(() => false));
          preloadTasks.push(
            fetchTitleLogo(getCanonicalMediaType(enriched), enriched.tmdbId || enriched.id, {
              originalLanguage: enriched.originalLanguage,
              title: enriched.title,
            })
              .then((logoUrl) => (logoUrl ? Image.prefetch(logoUrl).catch(() => false) : false))
              .catch(() => false)
          );
          await Promise.race([
            Promise.all(preloadTasks),
            new Promise((resolve) => setTimeout(resolve, 1200)),
          ]);

          if (!isMounted) return;
          setItem(enriched);
          cacheMediaItem(enriched);
          if (enriched.seasons && enriched.seasons.length > 0) {
            setSelectedSeasonNumber((prev) =>
              enriched.seasons?.some((s) => s.seasonNumber === prev) ? prev : enriched.seasons![0].seasonNumber
            );
          }
        }
      } catch {
        // Keep initial item if enrichment fails
      } finally {
        if (isMounted) setIsLoadingDetails(false);
      }
    }
    loadItem();
    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const tracking = id ? getTrackingForTitle(id) : undefined;

  const startReviewEdit = () => {
    setReviewText(tracking?.review || '');
    setIsReviewEditing(true);
  };

  const isSeries = Boolean(
    item && (
      item.type === 'tv' ||
      (item.type === 'anime' && (Boolean(item.seasons && item.seasons.length > 0) || (item.totalEpisodes && item.totalEpisodes > 1))) ||
      (item.seasons && item.seasons.length > 0 && item.seasons.some((s) => s.episodes.length > 1))
    )
  );

  const nextUnwatchedEpisode = useMemo(() => {
    if (!item || !isSeries || !item.seasons) return null;
    for (const s of item.seasons) {
      for (const ep of s.episodes) {
        if (!getEpisodeProgress(item.id, ep.seasonNumber, ep.episodeNumber)) {
          return ep;
        }
      }
    }
    return null;
  }, [item, isSeries, getEpisodeProgress]);

  const batchSeasonObj = useMemo(() => {
    return item?.seasons?.find((s) => s.seasonNumber === batchSeasonNumber) || item?.seasons?.[0];
  }, [item, batchSeasonNumber]);

  const batchEpisodesList = useMemo(() => {
    return batchSeasonObj?.episodes || [];
  }, [batchSeasonObj]);

  const totalEpisodesToMark = useMemo(() => {
    if (!item?.seasons) return batchEpisodeNumber;
    let count = 0;
    for (const s of item.seasons) {
      if (s.seasonNumber < batchSeasonNumber) {
        count += s.episodes.length;
      } else if (s.seasonNumber === batchSeasonNumber) {
        count += Math.min(batchEpisodeNumber, s.episodes.length);
        break;
      }
    }
    return count;
  }, [item, batchSeasonNumber, batchEpisodeNumber]);

  // Automatically fetch live episode titles & thumbnails for the selected season (including Season 1)
  useEffect(() => {
    let isMounted = true;
    if (!item || !item.seasons) return;

    const targetSeason = item.seasons.find((s) => s.seasonNumber === selectedSeasonNumber);
    const hasPlaceholders =
      targetSeason &&
      targetSeason.episodes.some(
        (e) => !e.title || e.title === `Episode ${e.episodeNumber}` || !e.stillPath
      );
    const tmdbTvId =
      item.tmdbId ||
      item.externalIds?.tmdb ||
      (item.id.startsWith('tv-') ? item.id.replace('tv-', '') : undefined);

    if (hasPlaceholders && tmdbTvId) {
      tmdbService
        .getSeasonEpisodes(tmdbTvId, selectedSeasonNumber)
        .then((liveEpisodes) => {
          if (!isMounted || !liveEpisodes || liveEpisodes.length === 0) return;
          let nextCached: MediaItem | null = null;
          setItem((prev) => {
            if (!prev || !prev.seasons) return prev;
            const updatedSeasons = prev.seasons.map((s) =>
              s.seasonNumber === selectedSeasonNumber
                ? { ...s, episodes: liveEpisodes, episodeCount: liveEpisodes.length }
                : s
            );
            nextCached = { ...prev, seasons: updatedSeasons };
            return nextCached;
          });
          if (nextCached) {
            setTimeout(() => {
              if (isMounted && nextCached) {
                cacheMediaItem(nextCached);
              }
            }, 0);
          }
        })
        .catch(() => {});
    }

    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, item?.tmdbId, item?.seasons?.length, selectedSeasonNumber]);

  const handleSeasonSelect = (seasonNum: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedSeasonNumber(seasonNum);
  };

  if (!item || isLoadingDetails) {
    return <TitleDetailSkeleton />;
  }

  const selectedSeason = item.seasons?.find(
    (s) => s.seasonNumber === selectedSeasonNumber
  );

  const progress = isSeries ? getShowProgress(item) : null;

  const handleStatusChange = async (status: WatchStatus) => {
    feedback.success();
    if (item) await cacheMediaItem(item);
    setWatchStatus(item, status);
  };

  const handleRatingChange = (newRating: number) => {
    feedback.toggle();
    cacheMediaItem(item);
    setRating(item.id, newRating);
  };

  const handleSaveReview = () => {
    feedback.success();
    setReview(item.id, reviewText);
    setIsReviewEditing(false);
  };

  const handleToggleFavorite = () => {
    feedback.toggle();
    toggleFavorite(item.id);
  };

  const isEntireSeasonWatched = Boolean(
    selectedSeason &&
    selectedSeason.episodes.length > 0 &&
    selectedSeason.episodes.every((ep) =>
      getEpisodeProgress(item.id, ep.seasonNumber, ep.episodeNumber)
    )
  );

  const handleToggleCurrentSeasonWatched = () => {
    if (!selectedSeason) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    markSeasonWatched(item, selectedSeasonNumber, !isEntireSeasonWatched);
  };

  const handleConfirmBatchLog = async () => {
    if (!item) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await markEpisodesUpTo(item, batchSeasonNumber, batchEpisodeNumber, true);
    setIsBatchModalOpen(false);
  };

  const mediaTypeLabel = isSeries
    ? (item.type === 'anime' ? 'ANIME SERIES' : 'SERIES')
    : isConcertFilm(item)
    ? 'CONCERT FILM'
    : (item.type === 'anime' ? 'ANIME FILM' : 'FILM');

  const totalEpisodesCount = item.totalEpisodes || (item.seasons ? item.seasons.reduce((acc, s) => acc + s.episodes.length, 0) : 0);

  return (
    <View style={styles.container}>
      <Animated.ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}
      >
        {/* Backdrop Header with 60fps UI-Thread Parallax */}
        <View style={[styles.backdropContainer, isDesktop && styles.backdropContainerDesktop]}>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                transform: [
                  {
                    translateY: scrollY.interpolate({
                      inputRange: [-150, 0, 260],
                      outputRange: [-50, 0, 80],
                      extrapolate: 'clamp',
                    }),
                  },
                  {
                    scale: scrollY.interpolate({
                      inputRange: [-150, 0],
                      outputRange: [1.16, 1],
                      extrapolate: 'clamp',
                    }),
                  },
                ],
              },
            ]}
          >
            <Image
              source={{ uri: optimizeTmdbImageUrl(item.backdropPath || item.posterPath, getHeroBackdropSize()) }}
              style={styles.backdropImage}
              contentFit="cover"
              priority="high"
              transition={150}
              cachePolicy="memory-disk"
            />
          </Animated.View>
          {/* Top Status Bar Blend Gradient */}
          <LinearGradient
            colors={['rgba(10, 10, 13, 0.78)', 'rgba(10, 10, 13, 0.28)', 'transparent']}
            locations={[0, 0.5, 1]}
            style={styles.topBackdropGradient}
          />
          {/* Smooth Multi-Stop Bottom Fade Gradient */}
          <LinearGradient
            colors={['transparent', 'rgba(10, 10, 13, 0.32)', 'rgba(10, 10, 13, 0.8)', colors.void]}
            locations={[0, 0.35, 0.72, 1]}
            style={styles.backdropGradient}
          />

          {/* Floating Nav */}
          <View style={[styles.floatingNav, { paddingTop: topNavPadding }, isDesktop && styles.floatingNavDesktop]}>
            <TouchableOpacity
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace('/(tabs)');
                }
              }}
              style={styles.navIconButton}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="arrow-back" size={18} color={colors.textPrimary} />
            </TouchableOpacity>

            <View style={styles.navRightRow}>
              <TouchableOpacity
                onPress={handleToggleFavorite}
                style={[
                  styles.navIconButton,
                  tracking?.favorite && {
                    borderColor: colors.accentSoftBorder,
                    backgroundColor: colors.accentSoftBg,
                  },
                ]}
                activeOpacity={0.7}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons
                  name={tracking?.favorite ? 'heart' : 'heart-outline'}
                  size={18}
                  color={tracking?.favorite ? colors.accentSoft : colors.textPrimary}
                />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setIsShareModalOpen(true)}
                style={styles.navIconButton}
                activeOpacity={0.7}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="share-outline" size={18} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Hero Details */}
        <View style={[styles.heroSection, isDesktop && styles.heroSectionDesktop]}>
          <View style={styles.posterAndMetaRow}>
            <Image
              source={{ uri: item.posterPath }}
              style={styles.heroPoster}
              contentFit="cover"
              priority="high"
              transition={150}
              cachePolicy="memory-disk"
            />
            <View style={styles.heroMetaDetails}>
              {/* Overline Badge */}
              <View style={styles.formatTagRow}>
                <View style={styles.formatTag}>
                  <Text style={styles.formatTagText}>{mediaTypeLabel}</Text>
                </View>
                <Text style={styles.releaseYearText}>{item.releaseYear}</Text>
              </View>

              {/* Title / Logo */}
              <NativeTitleLogo
                mediaType={getCanonicalMediaType(item)}
                id={item.tmdbId || item.id}
                title={item.title}
                originalLanguage={item.originalLanguage}
              />

              {/* Specs & Ratings Micro-Row */}
              <View style={styles.specsInlineRow}>
                <Text style={styles.specsRuntime}>
                  {isSeries
                    ? `${totalEpisodesCount || 10} EPISODES`
                    : `${item.runtime || 120} MIN`}
                </Text>

                {item.imdbRating ? (
                  <View style={[styles.ratingBadge, styles.imdbBadge]}>
                    <Text style={styles.ratingBadgeText}>{item.imdbRating.toFixed(1)}</Text>
                    <Text style={styles.ratingBadgeLabel}>IMDB</Text>
                  </View>
                ) : null}
              </View>

              {/* Genre Tags */}
              <View style={styles.genresRow}>
                {item.genres.slice(0, 3).map((g) => (
                  <View key={g} style={styles.genreTag}>
                    <Text style={styles.genreTagText}>{g.toUpperCase()}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

          {/* Clean Minimal Action Strip */}
          <View style={styles.minimalActionStrip}>
            {/* Status Segmented Row */}
            <View style={styles.statusSegmentContainer}>
              {(['watching', 'plan_to_watch', 'completed'] as const).map((st, idx) => {
                const isActive = tracking?.status === st;
                const labels = {
                  watching: 'Watching',
                  plan_to_watch: 'Want to Watch',
                  completed: 'Completed',
                };
                return (
                  <TouchableOpacity
                    key={st}
                    activeOpacity={0.75}
                    onPress={() => handleStatusChange(st)}
                    style={[
                      styles.statusSegmentBtn,
                      idx < 2 && styles.statusSegmentDivider,
                      isActive && styles.statusSegmentBtnActive,
                    ]}
                  >
                    <Text style={[styles.statusSegmentText, isActive && styles.statusSegmentTextActive]}>
                      {labels[st]}
                    </Text>
                    {isActive && <View style={styles.statusActiveIndicator} />}
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Clean Rating Row */}
            <View style={styles.minimalRatingRow}>
              <Text style={styles.minimalRatingLabel}>
                {tracking?.rating ? `Rated ${tracking.rating.toFixed(1)} / 5` : 'Your rating'}
              </Text>
              <RatingStars
                rating={tracking?.rating || 0}
                size={18}
                interactive
                onRatingChange={handleRatingChange}
                showNumeric={false}
              />
            </View>

            {/* Evenly Spaced Full-Width Action Pills */}
            <View style={styles.minimalPillsGroup}>
              <TouchableOpacity
                style={styles.minimalPill}
                onPress={() => setIsListModalOpen(true)}
                activeOpacity={0.7}
              >
                <Ionicons name="bookmark-outline" size={13} color={colors.textSecondary} />
                <Text style={styles.minimalPillText}>List</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.minimalPill}
                onPress={() => trailerService.openTrailer(item)}
                activeOpacity={0.7}
              >
                <Ionicons name="play-outline" size={13} color={colors.textSecondary} />
                <Text style={styles.minimalPillText}>Trailer</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.minimalPill}
                onPress={() => openInstagramReels(item.title)}
                activeOpacity={0.7}
              >
                <Ionicons name="logo-instagram" size={12} color={colors.textSecondary} />
                <Text style={styles.minimalPillText}>Reels</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.minimalPill}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setIsShareModalOpen(true);
                }}
                activeOpacity={0.7}
              >
                <Ionicons name="share-outline" size={13} color={colors.textSecondary} />
                <Text style={styles.minimalPillText}>Share</Text>
              </TouchableOpacity>

              {tracking?.status === 'completed' && (
                <TouchableOpacity
                  style={[styles.minimalPill, (tracking.rewatchCount || 0) > 0 && styles.minimalPillActive]}
                  onPress={() => {
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                    incrementRewatch(item.id);
                  }}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name="refresh-outline"
                    size={13}
                    color={(tracking.rewatchCount || 0) > 0 ? colors.accent : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.minimalPillText,
                      (tracking.rewatchCount || 0) > 0 && { color: colors.accent },
                    ]}
                  >
                    {(tracking.rewatchCount || 0) > 0
                      ? `×${tracking.rewatchCount}`
                      : 'Rewatch'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Clean Section Tabs (Overview · Episodes · Cast) */}
          <View style={styles.seriesTabsContainer}>
            <TouchableOpacity
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setActiveTab('overview');
              }}
              style={[styles.seriesTabItem, activeTab === 'overview' && styles.seriesTabItemActive]}
              activeOpacity={0.8}
            >
              <Text style={[styles.seriesTabText, activeTab === 'overview' && styles.seriesTabTextActive]}>
                Overview
              </Text>
              {activeTab === 'overview' && <View style={styles.seriesTabLine} />}
            </TouchableOpacity>

            {isSeries && (
              <TouchableOpacity
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setActiveTab('episodes');
                }}
                style={[styles.seriesTabItem, activeTab === 'episodes' && styles.seriesTabItemActive]}
                activeOpacity={0.8}
              >
                <View style={styles.seriesTabWithCount}>
                  <Text style={[styles.seriesTabText, activeTab === 'episodes' && styles.seriesTabTextActive]}>
                    Episodes
                  </Text>
                  {progress ? (
                    <View style={styles.tabBadge}>
                      <Text style={styles.tabBadgeText}>
                        {progress.watchedCount}/{progress.totalCount}
                      </Text>
                    </View>
                  ) : null}
                </View>
                {activeTab === 'episodes' && <View style={styles.seriesTabLine} />}
              </TouchableOpacity>
            )}

            {item.cast && item.cast.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setActiveTab('cast');
                }}
                style={[styles.seriesTabItem, activeTab === 'cast' && styles.seriesTabItemActive]}
                activeOpacity={0.8}
              >
                <Text style={[styles.seriesTabText, activeTab === 'cast' && styles.seriesTabTextActive]}>
                  Cast
                </Text>
                {activeTab === 'cast' && <View style={styles.seriesTabLine} />}
              </TouchableOpacity>
            )}
          </View>

          {/* TAB 1: OVERVIEW CONTENT */}
          {activeTab === 'overview' && (
            <View>
              {/* Synopsis / Story */}
              {item.overview ? (
                <View style={styles.sectionContainer}>
                  <Text style={styles.overviewText}>{item.overview}</Text>
                </View>
              ) : null}

              {/* Where to Watch (only shown when streaming providers exist) */}
              {item.providers && item.providers.length > 0 ? (
                <View style={styles.sectionContainer}>
                  <Text style={styles.sectionHeaderTitle}>Where to Watch</Text>
                  <Text style={styles.overviewText}>
                    Available on {item.providers.map((prov) => prov.name).join(' · ')}
                  </Text>
                </View>
              ) : null}

              {/* Franchise & Collection Order (Chronological Timeline) */}
              {collection && (
                <FranchiseCollectionCard
                  collection={collection}
                  currentTmdbId={item.tmdbId}
                />
              )}

              {/* Personal Notes — tucked into a compact pill until written */}
              {isReviewEditing ? (
                <View style={styles.sectionContainer}>
                  <Text style={styles.sectionHeaderTitle}>Personal Notes</Text>
                  <View style={styles.reviewEditBox}>
                    <TextInput
                      style={styles.reviewInput}
                      placeholder="Write a quick note for yourself..."
                      placeholderTextColor={colors.textMuted}
                      value={reviewText}
                      onChangeText={setReviewText}
                      multiline
                    />
                    <View style={styles.reviewActions}>
                      <TouchableOpacity
                        onPress={() => setIsReviewEditing(false)}
                        style={styles.reviewCancelBtn}
                      >
                        <Text style={styles.reviewCancelText}>Discard</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={handleSaveReview}
                        style={styles.reviewSaveBtn}
                      >
                        <Text style={styles.reviewSaveText}>Save</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ) : tracking?.review ? (
                <View style={styles.sectionContainer}>
                  <View style={styles.reviewHeaderRow}>
                    <Text style={styles.sectionHeaderTitle}>Personal Notes</Text>
                    <TouchableOpacity onPress={startReviewEdit} activeOpacity={0.7}>
                      <Text style={styles.editReviewLink}>Edit</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.reviewDisplayBox}>
                    <Text style={styles.reviewDisplayText}>“{tracking.review}”</Text>
                  </View>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.collapsedNotePill}
                  onPress={startReviewEdit}
                  activeOpacity={0.75}
                >
                  <Ionicons name="create-outline" size={14} color={colors.textSecondary} style={{ marginRight: 6 }} />
                  <Text style={styles.collapsedNoteText}>+ Add a personal note</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* TAB 3: CAST & CHARACTERS */}
          {activeTab === 'cast' && item.cast && item.cast.length > 0 && (
            <View style={styles.sectionContainer}>
              <View style={styles.castWrapGrid}>
                {(() => {
                  const castCols = isDesktop ? 5 : 3;
                  const castGap = 10;
                  const castContainerW = (isDesktop ? Math.min(windowWidth, 1100) : windowWidth) - 32;
                  const castCardW = Math.floor((castContainerW - castGap * (castCols - 1)) / castCols);
                  const castPhotoH = Math.round(castCardW * 1.32);

                  return item.cast.map((c, i) => {
                    const initials = (c.name || '?')
                      .split(' ')
                      .filter(Boolean)
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join('')
                      .toUpperCase();

                    return (
                      <View key={`${c.name}-${i}`} style={[styles.castCardGrid, { width: castCardW }]}>
                        <View style={[styles.castPhotoWrapper, { width: castCardW, height: castPhotoH }]}>
                          {c.profilePath ? (
                            <Image
                              source={{ uri: c.profilePath }}
                              style={styles.castPhoto}
                              contentFit="cover"
                              transition={150}
                              cachePolicy="memory-disk"
                            />
                          ) : (
                            <View style={styles.castPhotoFallback}>
                              <Ionicons name="person" size={24} color={colors.textMuted} />
                              <Text style={styles.castInitials}>{initials}</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.actorName} numberOfLines={1}>
                          {c.name}
                        </Text>
                        {c.character ? (
                          <Text style={styles.characterName} numberOfLines={1}>
                            {c.character}
                          </Text>
                        ) : null}
                      </View>
                    );
                  });
                })()}
              </View>
            </View>
          )}

          {/* TAB 2: EPISODES CONTENT (Dedicated Series View) */}
          {isSeries && activeTab === 'episodes' && (
            <View style={styles.episodesTabContent}>
              {/* Overall Progress Tracker */}
              {progress && (
                <View style={styles.progressCard}>
                  <View style={styles.progressCardHeader}>
                    <Text style={styles.progressLabel}>SERIES PROGRESS</Text>
                    <Text style={styles.progressStats}>
                      {progress.watchedCount} of {progress.totalCount} ({progress.percentage}%)
                    </Text>
                  </View>
                  <View style={styles.fullProgressTrack}>
                    <View
                      style={[
                        styles.fullProgressFill,
                        { width: `${progress.percentage}%` },
                      ]}
                    />
                  </View>
                </View>
              )}

              {/* Quick Next Episode Logging Banner */}
              {/* Slim 1-Line Next Episode Bar */}
              {nextUnwatchedEpisode && (
                <View style={styles.nextUpCard}>
                  <View style={styles.nextUpLeft}>
                    <Text style={styles.nextUpTitle} numberOfLines={1}>
                      Next: S{nextUnwatchedEpisode.seasonNumber}·E
                      {nextUnwatchedEpisode.episodeNumber < 10
                        ? `0${nextUnwatchedEpisode.episodeNumber}`
                        : nextUnwatchedEpisode.episodeNumber}
                      {!spoilerFreeMode && nextUnwatchedEpisode.title
                        ? ` — ${nextUnwatchedEpisode.title}`
                        : ''}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.nextUpLogBtn}
                    onPress={() => {
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                      toggleEpisodeWatched(
                        item,
                        nextUnwatchedEpisode.seasonNumber,
                        nextUnwatchedEpisode.episodeNumber,
                        nextUnwatchedEpisode.title,
                        nextUnwatchedEpisode.runtime
                      );
                    }}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="checkmark" size={13} color={colors.textPrimary} />
                    <Text style={[styles.nextUpLogBtnText, { color: colors.textPrimary }]}>+1 Ep</Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Compact 1-Line Release Radar Strip */}
              {isSeries && item.nextEpisodeToAir && (() => {
                const nextEp = item.nextEpisodeToAir;
                const countdown = computeCountdown(nextEp.airDate);
                const dateLabel = new Date(nextEp.airDate + 'T00:00:00').toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                });
                const sStr = nextEp.seasonNumber < 10 ? `0${nextEp.seasonNumber}` : `${nextEp.seasonNumber}`;
                const eStr = nextEp.episodeNumber < 10 ? `0${nextEp.episodeNumber}` : `${nextEp.episodeNumber}`;
                return (
                  <TouchableOpacity
                    style={styles.compactRadarRow}
                    onPress={() => {
                      Haptics.selectionAsync();
                      router.push('/radar');
                    }}
                    activeOpacity={0.75}
                  >
                    <View style={styles.compactRadarLeft}>
                      <View style={styles.broadcastDot} />
                      <Text style={styles.compactRadarTitle} numberOfLines={1}>
                        Next S{sStr}·E{eStr}
                        {!spoilerFreeMode && nextEp.title ? ` · ${nextEp.title}` : ''}
                      </Text>
                    </View>
                    <View style={styles.compactRadarRight}>
                      <Text style={styles.compactRadarDate}>{dateLabel}</Text>
                      <Text style={[styles.compactRadarCountdown, { color: countdown.badgeColor }]}>
                        {countdown.countdownLabel}
                      </Text>
                      <Ionicons name="chevron-forward" size={12} color={colors.textMuted} />
                    </View>
                  </TouchableOpacity>
                );
              })()}

              {/* Season Selector Tabs */}
              {item.seasons && item.seasons.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.seasonsScrollRow}
                >
                  {item.seasons.map((s) => (
                    <TouchableOpacity
                      key={s.seasonNumber}
                      onPress={() => handleSeasonSelect(s.seasonNumber)}
                      style={[
                        styles.seasonTab,
                        selectedSeasonNumber === s.seasonNumber && styles.seasonTabActive,
                      ]}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.seasonTabText,
                          selectedSeasonNumber === s.seasonNumber && styles.seasonTabTextActive,
                        ]}
                      >
                        Season {s.seasonNumber}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}

              {/* Clean Season Toolbar */}
              <View style={styles.seasonActionBar}>
                <Text style={styles.seasonStatusText}>
                  Season {selectedSeasonNumber} · {selectedSeason?.episodes.length || 0} episodes
                </Text>
                <TouchableOpacity
                  onPress={handleToggleCurrentSeasonWatched}
                  style={[
                    styles.markSeasonBtn,
                    isEntireSeasonWatched && styles.markSeasonBtnClear,
                  ]}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={isEntireSeasonWatched ? 'close-circle-outline' : 'checkmark-done'}
                    size={11}
                    color={isEntireSeasonWatched ? colors.textMuted : colors.accent}
                  />
                  <Text
                    style={[
                      styles.markSeasonText,
                      isEntireSeasonWatched && styles.markSeasonTextClear,
                    ]}
                  >
                    {isEntireSeasonWatched ? 'Clear season' : 'Mark season watched'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Episode Checklist */}
              {selectedSeason?.episodes.map((ep) => (
                <EpisodeItem key={ep.id} episode={ep} mediaItem={item} />
              ))}
            </View>
          )}

          {/* Similar / More Like This Shelf at the very bottom */}
          {similarItems.length > 0 && (
            <View style={[styles.sectionContainer, { marginTop: 14 }]}>
              <Text style={styles.sectionHeaderTitle}>More like this</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingTop: 4 }}
              >
                {similarItems.map((sim) => (
                  <PosterCard
                    key={sim.id}
                    item={sim}
                    width={114}
                    showProgress={false}
                    style={{ marginRight: 10 }}
                  />
                ))}
              </ScrollView>
            </View>
          )}
        </View>
      </Animated.ScrollView>

      {/* Share Card Modal */}
      <ShareCardModal
        visible={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        mediaItem={item}
        tracking={tracking}
      />

      {/* Add To Watchlist Modal */}
      <Modal
        visible={isListModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsListModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>ADD TO WATCHLIST</Text>
              <TouchableOpacity
                onPress={() => setIsListModalOpen(false)}
                style={styles.modalCloseBtn}
              >
                <Ionicons name="close" size={18} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 300 }}>
              {watchlists.map((wl) => {
                const inList = wl.titleIds.includes(item.id);
                return (
                  <TouchableOpacity
                    key={wl.id}
                    onPress={async () => {
                      if (item) await cacheMediaItem(item);
                      toggleTitleInWatchlist(wl.id, item.id, item);
                    }}
                    style={styles.watchlistSelectItem}
                    activeOpacity={0.7}
                  >
                    <View style={styles.watchlistSelectLeft}>
                      <View
                        style={[
                          styles.watchlistDot,
                          {
                            backgroundColor:
                              wl.id === 'list-watching'
                                ? colors.accent
                                : wl.id === 'list-watchlist'
                                ? colors.textSecondary
                                : wl.id === 'list-completed'
                                ? colors.starYellow
                                : colors.accent,
                          },
                        ]}
                      />
                      <Text style={styles.watchlistSelectName}>{wl.name}</Text>
                    </View>
                    <Text style={[styles.watchlistStatusBadge, inList && styles.watchlistStatusActive]}>
                      {inList ? 'ADDED' : '+ ADD'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Batch Log Progress Modal */}
      <Modal
        visible={isBatchModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsBatchModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.batchModalCard}>
            <View style={styles.modalHeaderRow}>
              <View>
                <Text style={styles.batchModalOverline}>WATCHING PROGRESS</Text>
                <Text style={styles.modalTitle}>LOG UP TO EPISODE</Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsBatchModalOpen(false)}
                style={styles.modalCloseBtn}
              >
                <Ionicons name="close" size={18} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.batchModalInstructions}>
              Select the latest episode you have completed. All prior episodes and seasons will be marked as watched.
            </Text>

            {/* Season Selector */}
            <Text style={styles.batchSectionLabel}>1. SELECT SEASON</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.batchSeasonScroll}
            >
              {(item.seasons || []).map((s) => {
                const isSelected = s.seasonNumber === batchSeasonNumber;
                return (
                  <TouchableOpacity
                    key={`batch-s-${s.seasonNumber}`}
                    style={[
                      styles.batchSeasonTab,
                      isSelected && styles.batchSeasonTabActive,
                    ]}
                    onPress={() => {
                      setBatchSeasonNumber(s.seasonNumber);
                      setBatchEpisodeNumber(1);
                    }}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.batchSeasonTabText,
                        isSelected && styles.batchSeasonTabTextActive,
                      ]}
                    >
                      Season {s.seasonNumber}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Episode Selector */}
            <Text style={styles.batchSectionLabel}>2. SELECT EPISODE COMPLETED</Text>
            <ScrollView style={styles.batchEpisodesScroll} showsVerticalScrollIndicator={true}>
              <View style={styles.batchEpisodesGrid}>
                {batchEpisodesList.map((ep) => {
                  const isSelected = ep.episodeNumber === batchEpisodeNumber;
                  const epNumStr = ep.episodeNumber < 10 ? `0${ep.episodeNumber}` : `${ep.episodeNumber}`;
                  return (
                    <TouchableOpacity
                      key={`batch-ep-${ep.episodeNumber}`}
                      style={[
                        styles.batchEpisodePill,
                        isSelected && styles.batchEpisodePillActive,
                      ]}
                      onPress={() => setBatchEpisodeNumber(ep.episodeNumber)}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.batchEpisodePillText,
                          isSelected && styles.batchEpisodePillTextActive,
                        ]}
                      >
                        E{epNumStr}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            {/* Selected Episode Summary Preview */}
            <View style={styles.batchSelectionPreview}>
              <Text style={styles.batchSelectionTarget} numberOfLines={1}>
                S{batchSeasonNumber < 10 ? `0${batchSeasonNumber}` : batchSeasonNumber}:E{batchEpisodeNumber < 10 ? `0${batchEpisodeNumber}` : batchEpisodeNumber}
                {'  '}
                {batchEpisodesList.find(e => e.episodeNumber === batchEpisodeNumber)?.title || `Episode ${batchEpisodeNumber}`}
              </Text>
              <Text style={styles.batchSelectionMeta}>
                Marks {totalEpisodesToMark} episode{totalEpisodesToMark === 1 ? '' : 's'} as completed in your active log
              </Text>
            </View>

            {/* Confirm Actions */}
            <View style={styles.batchModalActions}>
              <TouchableOpacity
                onPress={() => setIsBatchModalOpen(false)}
                style={styles.batchCancelBtn}
                activeOpacity={0.7}
              >
                <Text style={styles.batchCancelText}>CANCEL</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleConfirmBatchLog}
                style={styles.batchConfirmBtn}
                activeOpacity={0.8}
              >
                <Ionicons name="checkmark-done" size={13} color={colors.textPrimary} />
                <Text style={styles.batchConfirmText}>
                  CONFIRM S{batchSeasonNumber}:E{batchEpisodeNumber < 10 ? `0${batchEpisodeNumber}` : batchEpisodeNumber}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.void,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.void,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    fontFamily: typography.fontMedium,
    color: colors.textMuted,
    fontSize: 12,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 120,
  },
  backdropContainer: {
    width: '100%',
    height: 260,
    position: 'relative',
    backgroundColor: colors.void,
    overflow: 'hidden',
  },
  backdropContainerDesktop: {
    height: 360,
  },
  backdropImage: {
    width: '100%',
    height: '100%',
  },
  topBackdropGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 110,
  },
  backdropGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 200,
  },
  floatingNav: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'web' ? ('max(env(safe-area-inset-top, 0px), 12px)' as any) : 8,
  },
  floatingNavDesktop: {
    maxWidth: 1100,
    width: '100%',
    alignSelf: 'center',
  },
  navIconButton: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: 'rgba(12, 12, 15, 0.62)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  navIconButtonActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSubtle,
  },
  navRightRow: {
    flexDirection: 'row',
    gap: 8,
  },
  heroSection: {
    paddingHorizontal: 16,
    marginTop: -38,
  },
  heroSectionDesktop: {
    maxWidth: 1100,
    width: '100%',
    alignSelf: 'center',
  },
  posterAndMetaRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 16,
  },
  heroPoster: {
    width: 108,
    height: 162,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderLight,
    backgroundColor: colors.surface,
  },
  heroMetaDetails: {
    flex: 1,
    marginLeft: 14,
    justifyContent: 'flex-end',
  },
  formatTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  formatTag: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  formatTagText: {
    fontFamily: typography.fontBlack,
    fontSize: 8.5,
    color: 'rgba(255, 255, 255, 0.78)',
    letterSpacing: Platform.OS === 'ios' ? 0.8 : 0,
    includeFontPadding: false,
  },
  releaseYearText: {
    fontFamily: typography.fontBold,
    fontSize: 9.5,
    color: colors.textMuted,
    letterSpacing: Platform.OS === 'ios' ? 0.8 : 0,
  },
  specsInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
    marginBottom: 8,
  },
  specsRuntime: {
    fontFamily: typography.fontBold,
    fontSize: 10,
    color: colors.textSecondary,
    letterSpacing: Platform.OS === 'ios' ? 0.5 : 0,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  imdbBadge: {
    borderColor: 'rgba(255, 215, 0, 0.3)',
  },
  ratingBadgeText: {
    fontFamily: typography.fontBold,
    fontSize: 10,
    color: colors.textPrimary,
    letterSpacing: Platform.OS === 'ios' ? 0.4 : 0,
  },
  ratingBadgeLabel: {
    fontFamily: typography.fontSemiBold,
    fontSize: 8,
    color: colors.textMuted,
    marginLeft: 3,
    letterSpacing: Platform.OS === 'ios' ? 0.5 : 0,
  },
  genresRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  genreTag: {
    backgroundColor: colors.surface,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  genreTagText: {
    fontFamily: typography.fontSemiBold,
    color: colors.textMuted,
    fontSize: 8.5,
    letterSpacing: Platform.OS === 'ios' ? 0.6 : 0,
    includeFontPadding: false,
  },
  minimalActionStrip: {
    marginBottom: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    overflow: 'hidden',
  },
  minimalRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  minimalRatingLabel: {
    fontFamily: typography.fontMedium,
    fontSize: 12,
    color: colors.textSecondary,
  },
  minimalPillsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderTopWidth: 1,
    borderTopColor: colors.borderHairline,
  },
  minimalPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 4,
    backgroundColor: 'transparent',
  },
  minimalPillActive: {
    backgroundColor: 'transparent',
  },
  minimalPillText: {
    fontFamily: typography.fontMedium,
    fontSize: 11,
    color: colors.textSecondary,
  },
  actionHubCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    marginBottom: 16,
    overflow: 'hidden',
  },
  statusSegmentContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: '#09090C',
  },
  statusSegmentBtn: {
    flex: 1,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  statusSegmentDivider: {
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  statusSegmentBtnActive: {
    backgroundColor: colors.surfaceElevated,
  },
  statusSegmentText: {
    fontFamily: typography.fontBold,
    color: colors.textMuted,
    fontSize: 9.5,
    letterSpacing: Platform.OS === 'ios' ? 0.8 : 0,
    includeFontPadding: false,
  },
  statusSegmentTextActive: {
    color: colors.textPrimary,
  },
  statusActiveIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
  },
  actionBody: {
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 10,
  },
  ratingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  ratingInfo: {
    justifyContent: 'center',
  },
  ratingLabel: {
    fontFamily: typography.fontBold,
    fontSize: 8.5,
    color: colors.textMuted,
    letterSpacing: Platform.OS === 'ios' ? 1.2 : 0,
    marginBottom: 2,
    includeFontPadding: false,
  },
  ratingValueText: {
    fontFamily: typography.fontBold,
    fontSize: 10,
    color: colors.textPrimary,
  },
  actionPillsRow: {
    flexDirection: 'row',
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
  },
  actionPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceElevated,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  actionPillActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSubtle,
  },
  actionPillText: {
    fontFamily: typography.fontBold,
    color: colors.textSecondary,
    fontSize: 8.5,
    letterSpacing: Platform.OS === 'ios' ? 0.5 : 0,
    includeFontPadding: false,
  },
  seriesTabsContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    marginBottom: 16,
  },
  seriesTabItem: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  seriesTabItemActive: {
    // Active styling handled by text and underline
  },
  seriesTabWithCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  seriesTabText: {
    fontFamily: typography.fontBold,
    fontSize: 11,
    color: colors.textMuted,
    letterSpacing: Platform.OS === 'ios' ? 1.2 : 0,
    includeFontPadding: false,
  },
  seriesTabTextActive: {
    color: colors.textPrimary,
  },
  tabBadge: {
    backgroundColor: colors.accentSubtle,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  tabBadgeText: {
    fontFamily: typography.fontBold,
    fontSize: 8,
    color: colors.accent,
  },
  seriesTabLine: {
    position: 'absolute',
    bottom: -1,
    left: 12,
    right: 12,
    height: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
  },
  collapsedNotePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingVertical: 7,
    paddingHorizontal: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    marginBottom: 20,
  },
  collapsedNoteText: {
    fontFamily: typography.fontMedium,
    fontSize: 11.5,
    color: colors.textSecondary,
  },
  castWrapGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 10,
    rowGap: 16,
  },
  castCardGrid: {
    alignItems: 'flex-start',
  },
  similarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 10,
  },
  episodesTabContent: {
    marginTop: 2,
  },
  progressCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  progressCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  progressLabel: {
    fontFamily: typography.fontBold,
    fontSize: 9,
    color: colors.textMuted,
    letterSpacing: Platform.OS === 'ios' ? 1 : 0,
    includeFontPadding: false,
  },
  progressStats: {
    fontFamily: typography.fontBold,
    color: colors.accent,
    fontSize: 10,
  },
  fullProgressTrack: {
    height: 3,
    backgroundColor: colors.border,
    borderRadius: 1.5,
    overflow: 'hidden',
  },
  fullProgressFill: {
    height: '100%',
    backgroundColor: colors.accentSoft,
  },
  nextUpCard: {
    backgroundColor: '#0F0F14',
    borderWidth: 1,
    borderColor: colors.accentBorder,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  nextUpThumbContainer: {
    width: 66,
    height: 42,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.accentBorder,
    marginRight: 10,
    backgroundColor: colors.surfaceElevated,
  },
  nextUpThumbImage: {
    width: '100%',
    height: '100%',
  },
  nextUpLeft: {
    flex: 1,
    paddingRight: 8,
  },
  nextUpTag: {
    alignSelf: 'flex-start',
    backgroundColor: colors.accentSubtle,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 8,
    marginBottom: 3,
  },
  nextUpTagText: {
    color: colors.accent,
    fontSize: 7.5,
    fontWeight: '900',
    fontFamily: typography.fontBlack,
    letterSpacing: Platform.OS === 'ios' ? 0.8 : 0,
    includeFontPadding: false,
  },
  nextUpTitle: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
    fontFamily: typography.fontBold,
  },
  nextUpMeta: {
    color: colors.textMuted,
    fontSize: 9.5,
    fontFamily: typography.fontMedium,
  },
  nextUpLogBtn: {
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: colors.accentSoftBorder,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
    gap: 4,
  },
  nextUpLogBtnText: {
    color: colors.textPrimary,
    fontSize: 9.5,
    fontWeight: '900',
    fontFamily: typography.fontBlack,
    letterSpacing: Platform.OS === 'ios' ? 0.6 : 0,
    includeFontPadding: false,
  },
  upcomingBroadcastCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  upcomingBroadcastTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  broadcastLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  compactRadarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginBottom: 12,
    gap: 10,
  },
  compactRadarLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  compactRadarTitle: {
    flex: 1,
    fontFamily: typography.fontBold,
    fontSize: 12,
    color: colors.textPrimary,
  },
  compactRadarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  compactRadarDate: {
    fontFamily: typography.fontMedium,
    fontSize: 11,
    color: colors.textMuted,
  },
  compactRadarCountdown: {
    fontFamily: typography.fontBold,
    fontSize: 10,
    letterSpacing: 0.4,
  },
  broadcastDot: {
    width: 6,
    height: 6,
    borderRadius: 8,
    backgroundColor: colors.accent,
  },
  broadcastLabel: {
    fontFamily: typography.fontBold,
    fontSize: 9,
    color: colors.accent,
    letterSpacing: Platform.OS === 'ios' ? 1.2 : 0,
    includeFontPadding: false,
  },
  broadcastNetworkPill: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: 8,
  },
  broadcastNetworkText: {
    fontFamily: typography.fontBold,
    fontSize: 8,
    color: colors.textPrimary,
    letterSpacing: 0.5,
    includeFontPadding: false,
  },
  broadcastDetailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  broadcastInfoCol: {
    flex: 1,
    marginRight: 10,
  },
  broadcastEpisodeText: {
    fontFamily: typography.fontBold,
    fontSize: 12.5,
    color: colors.textPrimary,
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  broadcastDateText: {
    fontFamily: typography.fontMedium,
    fontSize: 10,
    color: colors.textMuted,
  },
  broadcastCountdownPill: {
    paddingVertical: 3,
    paddingHorizontal: 7,
    borderWidth: 1,
    borderRadius: 8,
  },
  broadcastCountdownText: {
    fontFamily: typography.fontBold,
    fontSize: 9,
    letterSpacing: 0.5,
    includeFontPadding: false,
  },
  broadcastRadarLink: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.borderHairline,
    alignItems: 'flex-start',
  },
  broadcastRadarLinkText: {
    fontFamily: typography.fontBold,
    fontSize: 8.5,
    color: colors.accent,
    letterSpacing: 0.8,
    includeFontPadding: false,
  },
  seasonsScrollRow: {
    gap: 6,
    paddingBottom: 10,
  },
  seasonTab: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  seasonTabActive: {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.accent,
  },
  seasonTabText: {
    fontFamily: typography.fontSemiBold,
    color: colors.textMuted,
    fontSize: 10,
    letterSpacing: Platform.OS === 'ios' ? 0.5 : 0,
    includeFontPadding: false,
  },
  seasonTabTextActive: {
    color: colors.textPrimary,
  },
  seasonActionBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    marginTop: 4,
  },
  seasonStatusText: {
    fontFamily: typography.fontMedium,
    color: colors.textMuted,
    fontSize: 10.5,
  },
  seasonActionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  batchLogTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.accentSubtle,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  batchLogTriggerText: {
    fontFamily: typography.fontBold,
    color: colors.accent,
    fontSize: 8.5,
    letterSpacing: Platform.OS === 'ios' ? 0.5 : 0,
    includeFontPadding: false,
  },
  markSeasonBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: colors.accentSubtle,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  markSeasonBtnClear: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  markSeasonText: {
    fontFamily: typography.fontBold,
    color: colors.accent,
    fontSize: 10,
    includeFontPadding: false,
  },
  markSeasonTextClear: {
    color: colors.textSecondary,
  },
  sectionContainer: {
    marginBottom: 16,
    marginTop: 4,
  },
  sectionHeaderTitle: {
    fontFamily: typography.fontBold,
    fontSize: 10,
    color: colors.textSecondary,
    letterSpacing: Platform.OS === 'ios' ? 1.5 : 0,
    includeFontPadding: false,
    marginBottom: 8,
  },
  overviewText: {
    fontFamily: typography.fontBody,
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 20,
    letterSpacing: Platform.OS === 'ios' ? 0.1 : 0,
    includeFontPadding: false,
  },
  reviewHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  editReviewLink: {
    fontFamily: typography.fontBold,
    color: colors.accent,
    fontSize: 9,
    letterSpacing: Platform.OS === 'ios' ? 1 : 0,
    includeFontPadding: false,
  },
  reviewEditBox: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  },
  reviewInput: {
    fontFamily: typography.fontBody,
    color: colors.textPrimary,
    fontSize: 12,
    height: 70,
    textAlignVertical: 'top',
  },
  reviewActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 8,
  },
  reviewCancelBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  reviewCancelText: {
    fontFamily: typography.fontSemiBold,
    color: colors.textMuted,
    fontSize: 10,
  },
  reviewSaveBtn: {
    backgroundColor: colors.accent,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  reviewSaveText: {
    fontFamily: typography.fontBold,
    color: '#050507',
    fontSize: 10,
  },
  reviewDisplayBox: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    borderLeftWidth: 2,
    borderLeftColor: colors.accent,
  },
  reviewDisplayText: {
    fontFamily: typography.fontBody,
    color: colors.textPrimary,
    fontSize: 12,
    lineHeight: 18,
  },
  emptyReviewPrompt: {
    fontFamily: typography.fontBody,
    color: colors.textMuted,
    fontSize: 11,
    fontStyle: 'italic',
  },
  castHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  castCountBadge: {
    fontFamily: typography.fontBold,
    fontSize: 9.5,
    color: colors.textMuted,
    letterSpacing: 1,
  },
  castScrollContainer: {
    flexDirection: 'row',
    paddingRight: 16,
    gap: 10,
  },
  castCard: {
    width: 82,
  },
  castPhotoWrapper: {
    width: 82,
    height: 110,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceHighlight,
    overflow: 'hidden',
    marginBottom: 6,
  },
  castPhoto: {
    width: '100%',
    height: '100%',
  },
  castPhotoFallback: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
  },
  castInitials: {
    fontFamily: typography.fontBold,
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 4,
  },
  actorName: {
    fontFamily: typography.fontBold,
    color: colors.textPrimary,
    fontSize: 10.5,
    lineHeight: 13,
  },
  characterName: {
    fontFamily: typography.fontMedium,
    color: colors.textMuted,
    fontSize: 9.5,
    lineHeight: 12,
    marginTop: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: 16,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: 10,
  },
  modalTitle: {
    fontFamily: typography.fontBlack,
    color: colors.textPrimary,
    fontSize: 11,
    letterSpacing: Platform.OS === 'ios' ? 1.5 : 0,
    includeFontPadding: false,
  },
  modalCloseBtn: {
    padding: 4,
  },
  watchlistSelectItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  watchlistSelectLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  watchlistDot: {
    width: 6,
    height: 6,
  },
  watchlistSelectName: {
    fontFamily: typography.fontBold,
    color: colors.textPrimary,
    fontSize: 12,
  },
  watchlistStatusBadge: {
    fontFamily: typography.fontBold,
    fontSize: 10,
    color: colors.textMuted,
  },
  watchlistStatusActive: {
    color: colors.accent,
  },
  batchModalCard: {
    width: '100%',
    backgroundColor: '#0A0A0E',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: 16,
  },
  batchModalOverline: {
    fontFamily: typography.fontBold,
    color: colors.accent,
    fontSize: 9,
    letterSpacing: Platform.OS === 'ios' ? 1 : 0,
    includeFontPadding: false,
    marginBottom: 2,
  },
  batchModalInstructions: {
    fontFamily: typography.fontBody,
    color: colors.textSecondary,
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 14,
  },
  batchSectionLabel: {
    fontFamily: typography.fontBold,
    color: colors.textMuted,
    fontSize: 9,
    letterSpacing: Platform.OS === 'ios' ? 0.8 : 0,
    includeFontPadding: false,
    marginBottom: 6,
  },
  batchSeasonScroll: {
    gap: 6,
    marginBottom: 14,
  },
  batchSeasonTab: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  batchSeasonTabActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  batchSeasonTabText: {
    fontFamily: typography.fontSemiBold,
    color: colors.textMuted,
    fontSize: 10,
  },
  batchSeasonTabTextActive: {
    color: colors.textPrimary,
    fontFamily: typography.fontBold,
  },
  batchEpisodesScroll: {
    maxHeight: 140,
    marginBottom: 12,
  },
  batchEpisodesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingVertical: 2,
  },
  batchEpisodePill: {
    width: 44,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  batchEpisodePillActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  batchEpisodePillText: {
    fontFamily: typography.fontBold,
    color: colors.textSecondary,
    fontSize: 10,
  },
  batchEpisodePillTextActive: {
    color: colors.textPrimary,
  },
  batchSelectionPreview: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    borderRadius: 8,
    marginBottom: 14,
  },
  batchSelectionTarget: {
    fontFamily: typography.fontBold,
    color: colors.textPrimary,
    fontSize: 12,
    marginBottom: 3,
  },
  batchSelectionMeta: {
    fontFamily: typography.fontBody,
    color: colors.textMuted,
    fontSize: 10,
  },
  batchModalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  batchCancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  batchCancelText: {
    fontFamily: typography.fontBold,
    color: colors.textMuted,
    fontSize: 10,
    letterSpacing: Platform.OS === 'ios' ? 0.6 : 0,
    includeFontPadding: false,
  },
  batchConfirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.accent,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 5,
  },
  batchConfirmText: {
    fontFamily: typography.fontBlack,
    color: colors.textPrimary,
    fontSize: 10,
    letterSpacing: Platform.OS === 'ios' ? 0.6 : 0,
    includeFontPadding: false,
  },
});
