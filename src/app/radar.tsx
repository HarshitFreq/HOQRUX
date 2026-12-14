import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { feedback } from '../utils/feedback';
import { showAlert } from '../utils/alerts';
import { colors } from '../theme/colors';
import { AmbientBackground } from '../components/AmbientBackground';
import { typography } from '../theme/typography';
import { useTracking } from '../context/TrackingContext';
import {
  airingCalendarService,
  AiringEpisode,
  ReleaseRadarData,
} from '../services/airingCalendarService';
import {
  scheduleReleaseAlert,
  cancelReleaseAlert,
  getScheduledAlerts,
  isAutoSyncQueueEnabled,
  setAutoSyncQueueEnabled,
  syncQueueRadarAlerts,
} from '../services/notificationService';

export default function ReleaseRadarScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && windowWidth >= 768;
  const { tracking, spoilerFreeMode } = useTracking();
  const [radarData, setRadarData] = useState<ReleaseRadarData | null>(null);
  const [scheduledAlertIds, setScheduledAlertIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(true);

  const loadAlerts = useCallback(async () => {
    try {
      const alerts = await getScheduledAlerts();
      setScheduledAlertIds(new Set(Object.keys(alerts)));
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    getScheduledAlerts()
      .then((alerts) => {
        if (isMounted) setScheduledAlertIds(new Set(Object.keys(alerts)));
      })
      .catch(() => {});
    isAutoSyncQueueEnabled()
      .then((enabled) => {
        if (isMounted) setAutoSyncEnabled(enabled);
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  const trackedShowIds = useMemo(() => {
    return Object.entries(tracking || {})
      .filter(
        ([id, rec]) =>
          !id.startsWith('movie-') &&
          (rec?.status === 'watching' || rec?.status === 'plan_to_watch')
      )
      .map(([id]) => id);
  }, [tracking]);

  const runAutoSyncIfEnabled = useCallback(
    async (data: ReleaseRadarData | null) => {
      if (!data || !data.myRadar || data.myRadar.length === 0) return;
      const enabled = await isAutoSyncQueueEnabled();
      if (!enabled) return;

      const res = await syncQueueRadarAlerts(data.myRadar);
      if (res.newlyScheduled > 0) {
        await loadAlerts();
        setStatusBanner(`${res.newlyScheduled} new episode alerts scheduled`);
        setTimeout(() => setStatusBanner(null), 3000);
      }
    },
    [loadAlerts]
  );

  const loadRadar = useCallback(
    async (forceRefresh = false) => {
      try {
        if (forceRefresh) setIsRefreshing(true);
        const data = await airingCalendarService.getReleaseRadar(trackedShowIds, forceRefresh);
        setRadarData(data);
        runAutoSyncIfEnabled(data);
      } catch (e) {
        console.warn('Failed to load radar data:', e);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [trackedShowIds, runAutoSyncIfEnabled]
  );

  useEffect(() => {
    let isMounted = true;
    airingCalendarService
      .getReleaseRadar(trackedShowIds)
      .then((data) => {
        if (isMounted) {
          setRadarData(data);
          setIsLoading(false);
          runAutoSyncIfEnabled(data);
        }
      })
      .catch(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [trackedShowIds, runAutoSyncIfEnabled]);

  const handleToggleAutoSync = useCallback(async () => {
    feedback.toggle();
    const next = !autoSyncEnabled;
    setAutoSyncEnabled(next);
    await setAutoSyncQueueEnabled(next);

    if (next) {
      if (radarData?.myRadar?.length) {
        const res = await syncQueueRadarAlerts(radarData.myRadar);
        await loadAlerts();
        setStatusBanner(
          res.newlyScheduled > 0
            ? `${res.newlyScheduled} episode alerts scheduled`
            : `Auto-alerts on (${res.totalActive} active)`
        );
      } else {
        setStatusBanner('Auto-alerts enabled');
      }
      setTimeout(() => setStatusBanner(null), 3000);
    } else {
      setStatusBanner('Auto-alerts paused');
      setTimeout(() => setStatusBanner(null), 2500);
    }
  }, [autoSyncEnabled, radarData, loadAlerts]);

  const handleRefresh = useCallback(() => {
    feedback.tap();
    loadRadar(true);
    loadAlerts();
  }, [loadRadar, loadAlerts]);

  const handleToggleAlert = useCallback(
    async (episode: AiringEpisode) => {
      const isScheduled = scheduledAlertIds.has(String(episode.showId));
      if (isScheduled) {
        feedback.toggle();
        await cancelReleaseAlert(episode.showId);
        setScheduledAlertIds((prev) => {
          const next = new Set(prev);
          next.delete(String(episode.showId));
          return next;
        });
        setStatusBanner(`Alert removed for ${episode.showTitle}`);
        setTimeout(() => setStatusBanner(null), 2500);
      } else {
        feedback.success();
        const epInfo = `S${String(episode.seasonNumber).padStart(2, '0')}E${String(
          episode.episodeNumber
        ).padStart(2, '0')}: ${episode.episodeTitle || 'New Episode'}`;

        const notifId = await scheduleReleaseAlert({
          id: episode.showId,
          title: episode.showTitle,
          type: 'tv',
          releaseDate: episode.airDate,
          episodeInfo: epInfo,
        });

        if (notifId) {
          setScheduledAlertIds((prev) => new Set(prev).add(String(episode.showId)));
          setStatusBanner(`Alert set for ${episode.showTitle}`);
          setTimeout(() => setStatusBanner(null), 2500);
        } else {
          showAlert(
            'Notifications disabled',
            'Allow notifications to receive alerts when episodes air.'
          );
        }
      }
    },
    [scheduledAlertIds]
  );

  const myEpisodes = useMemo(() => radarData?.myRadar || [], [radarData]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <AmbientBackground />

      {/* Minimal Header */}
      <View style={[styles.header, isDesktop && styles.desktopCenter]}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => {
              feedback.tap();
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace('/(tabs)');
              }
            }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            activeOpacity={0.7}
          >
            <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.screenTitle}>Release Radar</Text>
        </View>

        <TouchableOpacity
          style={[styles.autoSyncBtn, autoSyncEnabled && styles.autoSyncBtnActive]}
          onPress={handleToggleAutoSync}
          activeOpacity={0.75}
        >
          <Ionicons
            name={autoSyncEnabled ? 'notifications' : 'notifications-off-outline'}
            size={12}
            color={autoSyncEnabled ? colors.textPrimary : colors.textMuted}
          />
          <Text style={[styles.autoSyncBtnText, autoSyncEnabled && styles.autoSyncBtnTextActive]}>
            Auto
          </Text>
        </TouchableOpacity>
      </View>

      {/* Subtle Toast Banner */}
      {statusBanner && (
        <View style={[styles.statusBannerRow, isDesktop && styles.desktopCenter]}>
          <Text style={styles.statusBannerText}>{statusBanner}</Text>
        </View>
      )}

      {/* Episode List (Strictly user's picked titles) */}
      {isLoading && !isRefreshing ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={colors.accent} />
        </View>
      ) : (
        <ScrollView
          style={styles.scrollList}
          contentContainerStyle={[styles.scrollContent, isDesktop && styles.desktopCenter]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={colors.accent}
              colors={[colors.accent]}
            />
          }
        >
          {myEpisodes.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyTitle}>No upcoming episodes</Text>
              <Text style={styles.emptySubtitle}>
                Shows you are watching or want to watch with announced air dates will appear here.
              </Text>
              <TouchableOpacity
                style={styles.emptyActionBtn}
                onPress={() => router.push('/(tabs)/search')}
                activeOpacity={0.8}
              >
                <Text style={styles.emptyActionBtnText}>Explore shows</Text>
              </TouchableOpacity>
            </View>
          ) : (
            myEpisodes.map((ep, index) => {
              const isAlertScheduled = scheduledAlertIds.has(String(ep.showId));
              const isLast = index === myEpisodes.length - 1;
              return (
                <TouchableOpacity
                  key={ep.id}
                  style={[styles.episodeRow, !isLast && styles.episodeRowBorder]}
                  activeOpacity={0.75}
                  onPress={() => {
                    feedback.tap();
                    router.push({
                      pathname: '/title/[id]',
                      params: { id: ep.showId },
                    });
                  }}
                >
                  <Image
                    source={{ uri: ep.showPoster }}
                    style={styles.poster}
                    contentFit="cover"
                    transition={150}
                    cachePolicy="memory-disk"
                  />

                  <View style={styles.rowInfo}>
                    <View style={styles.rowTitleLine}>
                      <Text style={styles.showTitle} numberOfLines={1}>
                        {ep.showTitle}
                      </Text>
                      <Text style={styles.countdownText}>{ep.countdownLabel}</Text>
                    </View>

                    <Text style={styles.episodeDesignation} numberOfLines={1}>
                      S{ep.seasonNumber < 10 ? `0${ep.seasonNumber}` : ep.seasonNumber} E
                      {ep.episodeNumber < 10 ? `0${ep.episodeNumber}` : ep.episodeNumber}
                      {!spoilerFreeMode && ep.episodeTitle ? ` · ${ep.episodeTitle}` : ''}
                    </Text>

                    <Text style={styles.airMetaText} numberOfLines={1}>
                      {ep.formattedDate}
                      {ep.network ? ` · ${ep.network}` : ''}
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={(e) => {
                      e.stopPropagation();
                      handleToggleAlert(ep);
                    }}
                    activeOpacity={0.7}
                    hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                  >
                    <Ionicons
                      name={isAlertScheduled ? 'notifications' : 'notifications-outline'}
                      size={16}
                      color={isAlertScheduled ? colors.textPrimary : colors.textMuted}
                    />
                  </TouchableOpacity>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.void,
  },
  desktopCenter: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'web' ? ('max(env(safe-area-inset-top, 0px), 14px)' as any) : 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderHairline,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    padding: 4,
    marginLeft: -4,
  },
  screenTitle: {
    fontFamily: typography.fontBold,
    fontSize: 18,
    color: colors.textPrimary,
    letterSpacing: -0.2,
  },
  autoSyncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  autoSyncBtnActive: {
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSubtle,
  },
  autoSyncBtnText: {
    fontFamily: typography.fontMedium,
    fontSize: 11.5,
    color: colors.textMuted,
  },
  autoSyncBtnTextActive: {
    fontFamily: typography.fontBold,
    color: colors.textPrimary,
  },
  statusBannerRow: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  statusBannerText: {
    fontFamily: typography.fontMedium,
    fontSize: 11.5,
    color: colors.textSecondary,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollList: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 40,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 72,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontFamily: typography.fontBold,
    fontSize: 14.5,
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontFamily: typography.fontBody,
    fontSize: 12.5,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyActionBtn: {
    marginTop: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyActionBtnText: {
    fontFamily: typography.fontBold,
    fontSize: 12,
    color: colors.textPrimary,
  },
  episodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  episodeRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderHairline,
  },
  poster: {
    width: 46,
    height: 68,
    borderRadius: 4,
    backgroundColor: colors.surfaceElevated,
  },
  rowInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  rowTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 2,
  },
  showTitle: {
    flex: 1,
    fontFamily: typography.fontBold,
    fontSize: 14,
    color: colors.textPrimary,
  },
  countdownText: {
    fontFamily: typography.fontMedium,
    fontSize: 11,
    color: colors.textSecondary,
  },
  episodeDesignation: {
    fontFamily: typography.fontMedium,
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  airMetaText: {
    fontFamily: typography.fontBody,
    fontSize: 11,
    color: colors.textMuted,
  },
  iconBtn: {
    padding: 4,
  },
});
