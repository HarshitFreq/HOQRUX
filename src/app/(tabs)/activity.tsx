import React, { useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  Switch,
  Modal,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import * as Haptics from '../../utils/haptics';
import { feedback } from '../../utils/feedback';
import {
  isNotificationsEnabled,
  setNotificationsEnabled,
} from '../../services/notificationService';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { confirmAction, showAlert } from '../../utils/alerts';
import { useTracking } from '../../context/TrackingContext';
import { useAuth } from '../../context/AuthContext';
import { AccountModal } from '../../components/AccountModal';
import { LegalAboutModal } from '../../components/LegalAboutModal';
import { AppIconPicker } from '../../components/AppIconPicker';
import { AmbientBackground } from '../../components/AmbientBackground';
import { optimizeTmdbImageUrl } from '../../utils/imageUrl';
import { runAfterNextFrame } from '../../utils/defer';

export default function ActivityScreen() {
  const { user, isAuthenticated, signOut, deleteAccount } = useAuth();
  const { width: windowWidth } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && windowWidth >= 768;
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [isLegalModalOpen, setIsLegalModalOpen] = useState(false);

  const {
    tracking,
    watchlists,
    history,
    stats,
    clearHistory,
    removeHistoryItem,
    resolveMediaItem,
    refreshTracking,
    spoilerFreeMode,
    toggleSpoilerFreeMode,
  } = useTracking();
  const [activeSheet, setActiveSheet] = useState<'history' | 'stats' | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [notificationsActive, setNotificationsActive] = useState(true);
  const [hapticsActive, setHapticsActive] = useState(feedback.isHapticsEnabled());

  const lastFocusTimeRef = useRef(0);
  useFocusEffect(
    useCallback(() => {
      const now = Date.now();
      if (now - lastFocusTimeRef.current > 15000) {
        lastFocusTimeRef.current = now;
        return runAfterNextFrame(() => {
          refreshTracking();
          isNotificationsEnabled().then(setNotificationsActive);
          setHapticsActive(feedback.isHapticsEnabled());
        });
      }
    }, [refreshTracking])
  );

  const openSheet = useCallback((next: 'history' | 'stats') => {
    feedback.toggle();
    setActiveSheet(next);
  }, []);

  const handleToggleNotifications = async () => {
    const next = !notificationsActive;
    setNotificationsActive(next);
    await setNotificationsEnabled(next);
    feedback.toggle();
  };

  const handleToggleHaptics = async () => {
    const next = !hapticsActive;
    setHapticsActive(next);
    await feedback.setHapticsEnabled(next);
    feedback.toggle();
  };

  const handleSignOut = () => {
    confirmAction({
      title: 'SIGN OUT',
      message: 'Your watchlists and viewing history remain safely in your account. You can sign back in anytime to restore them.',
      confirmText: 'SIGN OUT',
      destructive: true,
      onConfirm: async () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        await signOut();
        await refreshTracking();
      },
    });
  };

  const handleDeleteAccount = () => {
    confirmAction({
      title: 'DELETE ACCOUNT & PURGE DATA',
      message: 'This action permanently erases your account, custom watchlists, ratings, and viewing history from both your device and cloud servers. This cannot be undone.',
      confirmText: 'PERMANENTLY DELETE',
      destructive: true,
      onConfirm: async () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        const res = await deleteAccount();
        if (res.success) {
          await refreshTracking();
          showAlert('ACCOUNT PURGED', 'Your account and tracking data have been permanently deleted.');
        } else {
          showAlert('ERROR', res.error || 'Failed to delete account.');
        }
      },
    });
  };

  const handleClearHistory = () => {
    confirmAction({
      title: 'CLEAR VIEWING LOG',
      message: 'Are you sure you want to clear your viewing history log?',
      confirmText: 'CLEAR LOG',
      destructive: true,
      onConfirm: async () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        await clearHistory();
      },
    });
  };

  const handleRemoveItem = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    removeHistoryItem(id);
  };

  const formatDiaryDay = (iso: string) => {
    try {
      const d = new Date(iso);
      return {
        day: d.toLocaleDateString('en-GB', { day: '2-digit' }),
        month: d.toLocaleDateString('en-GB', { month: 'short' }).toUpperCase(),
      };
    } catch {
      return { day: '--', month: 'LOG' };
    }
  };

  // Top 4 Favorite / Highest-Rated titles for the Cinephile Favorites strip
  const favoriteTitles = useMemo(() => {
    return Object.values(tracking || {})
      .filter((tr) => tr.favorite || (tr.rating ?? 0) > 0)
      .sort((a, b) => {
        if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
        return (b.rating ?? 0) - (a.rating ?? 0);
      })
      .map((tr) => ({
        record: tr,
        media: resolveMediaItem(tr.titleId),
      }))
      .filter((x): x is { record: NonNullable<typeof x.record>; media: NonNullable<typeof x.media> } =>
        Boolean(x.media?.posterPath)
      )
      .slice(0, 4);
  }, [tracking, resolveMediaItem]);

  const trackedCount = Object.keys(tracking || {}).length;
  const listCount = watchlists?.length || 0;
  const logCount = history?.length || 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <AmbientBackground />
      <View style={[styles.container, isDesktop && styles.containerDesktop]}>
        {/* Editorial Profile Header */}
        <View style={styles.profileTopHeader}>
          <View style={styles.profileIdentityLeft}>
            <Text style={styles.profileName} numberOfLines={1}>
              {(isAuthenticated ? user.username || 'user' : 'guest').toLowerCase()}
            </Text>
            {!isAuthenticated && (
              <TouchableOpacity
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setIsAccountModalOpen(true);
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.profileEmailAction} numberOfLines={1}>
                  Sign in to sync your library ›
                </Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.headerActionsRight}>
            {isAuthenticated && (
              <TouchableOpacity
                onPress={handleSignOut}
                style={styles.headerIconBtn}
                activeOpacity={0.7}
                accessibilityLabel="Sign out"
              >
                <Ionicons name="log-out-outline" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={() => {
                Haptics.selectionAsync();
                setIsSettingsOpen(true);
              }}
              style={styles.headerIconBtn}
              activeOpacity={0.7}
              accessibilityLabel="Settings"
            >
              <Ionicons name="settings-outline" size={18} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Compact Open Metrics Strip */}
        <View style={styles.metricsBar}>
          <TouchableOpacity
            style={styles.metricItem}
            onPress={() => openSheet('stats')}
            activeOpacity={0.7}
          >
            <Text style={styles.metricVal}>{stats.totalHoursWatched}h</Text>
            <Text style={styles.metricLbl}>Watched</Text>
          </TouchableOpacity>
          <View style={styles.metricDivider} />
          <TouchableOpacity
            style={styles.metricItem}
            onPress={() => router.push('/(tabs)')}
            activeOpacity={0.7}
          >
            <Text style={styles.metricVal}>{trackedCount}</Text>
            <Text style={styles.metricLbl}>Tracked</Text>
          </TouchableOpacity>
          <View style={styles.metricDivider} />
          <TouchableOpacity
            style={styles.metricItem}
            onPress={() => router.push('/(tabs)/lists')}
            activeOpacity={0.7}
          >
            <Text style={styles.metricVal}>{listCount}</Text>
            <Text style={styles.metricLbl}>Lists</Text>
          </TouchableOpacity>
          <View style={styles.metricDivider} />
          <TouchableOpacity
            style={styles.metricItem}
            onPress={() => openSheet('history')}
            activeOpacity={0.7}
          >
            <Text style={styles.metricVal}>{logCount}</Text>
            <Text style={styles.metricLbl}>Diary</Text>
          </TouchableOpacity>
        </View>

        {/* Vertical Profile Navigation Buttons */}
        <View style={styles.profileMenuCard}>
          <TouchableOpacity
            style={styles.profileMenuRow}
            onPress={() => openSheet('history')}
            activeOpacity={0.7}
          >
            <View style={styles.profileMenuLeft}>
              <Ionicons name="book-outline" size={17} color={colors.textSecondary} />
              <View>
                <Text style={styles.profileMenuTitle}>Diary</Text>
                <Text style={styles.profileMenuSub}>
                  {logCount} {logCount === 1 ? 'entry' : 'entries'} logged
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.profileMenuRow, styles.settingRowBorder]}
            onPress={() => openSheet('stats')}
            activeOpacity={0.7}
          >
            <View style={styles.profileMenuLeft}>
              <Ionicons name="stats-chart-outline" size={17} color={colors.textSecondary} />
              <View>
                <Text style={styles.profileMenuTitle}>Stats</Text>
                <Text style={styles.profileMenuSub}>
                  {stats.totalHoursWatched}h watched · {favoriteTitles.length} favorites
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Diary & Stats Sheet Modal */}
        <Modal
          visible={activeSheet !== null}
          animationType="slide"
          transparent={false}
          onRequestClose={() => setActiveSheet(null)}
        >
          <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
            <AmbientBackground />
            <View style={[styles.container, isDesktop && styles.containerDesktop]}>
              <View style={styles.settingsModalHeader}>
                <TouchableOpacity
                  onPress={() => {
                    Haptics.selectionAsync();
                    setActiveSheet(null);
                  }}
                  style={styles.settingsBackBtn}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  activeOpacity={0.7}
                >
                  <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
                </TouchableOpacity>
                <Text style={styles.settingsModalTitle}>
                  {activeSheet === 'stats' ? 'Stats' : 'Diary'}
                </Text>
              </View>

              {activeSheet === 'history' && (
          history.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={[styles.emptyTitle, { marginBottom: 14 }]}>Your Watch Diary is empty</Text>
              <TouchableOpacity
                style={styles.emptyExploreBtn}
                activeOpacity={0.8}
                onPress={() => router.push('/(tabs)/search')}
              >
                <Text style={styles.emptyExploreBtnText}>Explore titles</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <FlatList
              data={history}
              keyExtractor={(entry) => entry.id}
              style={styles.scrollList}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              initialNumToRender={10}
              maxToRenderPerBatch={10}
              windowSize={5}
              removeClippedSubviews={Platform.OS === 'android'}
              renderItem={({ item: entry, index: idx }) => {
                const itemRef = entry?.titleId ? resolveMediaItem(entry.titleId) : undefined;
                const rawPosterUri = itemRef?.posterPath || entry?.posterPath || '';
                const posterUri = optimizeTmdbImageUrl(rawPosterUri, 'w185');
                const dateObj = formatDiaryDay(entry.watchedAt);
                const record = tracking[entry.titleId];
                const userNote = record?.review?.trim();
                const isLast = idx === history.length - 1;

                return (
                  <View
                    style={[
                      styles.diaryRow,
                      !isLast && styles.diaryRowBorder,
                    ]}
                  >
                    <View style={styles.diaryDateCol}>
                      <Text style={styles.diaryDay}>{dateObj.day}</Text>
                      <Text style={styles.diaryMonth}>{dateObj.month}</Text>
                    </View>

                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() =>
                        router.push({ pathname: '/title/[id]', params: { id: entry.titleId } })
                      }
                      style={styles.posterWrapper}
                    >
                      <Image
                        source={{ uri: posterUri }}
                        style={styles.historyPoster}
                        contentFit="cover"
                        transition={150}
                        cachePolicy="memory-disk"
                        recyclingKey={posterUri}
                      />
                    </TouchableOpacity>

                    <View style={styles.historyInfo}>
                      <TouchableOpacity
                        onPress={() =>
                          router.push({ pathname: '/title/[id]', params: { id: entry.titleId } })
                        }
                        activeOpacity={0.75}
                      >
                        <Text style={styles.historyTitle} numberOfLines={1}>
                          {entry.titleName}
                        </Text>
                        {entry.mediaType === 'tv' && entry.seasonNumber ? (
                          <Text style={styles.historyEpisode} numberOfLines={1}>
                            S{entry.seasonNumber} · E{entry.episodeNumber}{' '}
                            {entry.episodeTitle ? `— ${entry.episodeTitle}` : ''}
                          </Text>
                        ) : (
                          <Text style={styles.historyEpisode}>Film watched</Text>
                        )}
                      </TouchableOpacity>

                      {userNote ? (
                        <Text style={styles.diaryNoteQuote} numberOfLines={2}>
                          &ldquo;{userNote}&rdquo;
                        </Text>
                      ) : null}

                      <View style={styles.historyBottomRow}>
                        <View style={styles.historyTagGroup}>
                          {record?.rating ? (
                            <View style={styles.userRatingPill}>
                              <Text style={styles.userRatingPillText}>
                                ★ {record.rating.toFixed(1)}
                              </Text>
                            </View>
                          ) : (
                            <Text style={styles.formatTag}>
                              {entry.mediaType === 'tv' ? 'SERIES' : 'FILM'}
                            </Text>
                          )}
                        </View>
                        <TouchableOpacity
                          onPress={() => handleRemoveItem(entry.id)}
                          style={styles.deleteIconBtn}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Ionicons name="trash-outline" size={14} color={colors.textMuted} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              }}
            />
          )
        )}

        {/* Segment 2: Minimal Viewing Ledger & Habits */}
        {activeSheet === 'stats' && (
          <ScrollView
            style={styles.scrollList}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* 0. Favorite Films Strip (Top 4 Rated, Zero Box) */}
            <View style={styles.statsSection}>
              <View style={styles.minimalSectionHeader}>
                <Text style={styles.minimalSectionTitle}>Favorites</Text>
              </View>
              <View style={styles.favoritesGrid}>
                {[0, 1, 2, 3].map((slot) => {
                  const fav = favoriteTitles[slot];
                  if (fav) {
                    return (
                      <TouchableOpacity
                        key={fav.media.id}
                        style={styles.favoriteSlot}
                        activeOpacity={0.8}
                        onPress={() =>
                          router.push({ pathname: '/title/[id]', params: { id: fav.media.id } })
                        }
                      >
                        <Image
                          source={{ uri: fav.media.posterPath }}
                          style={styles.favoritePoster}
                          contentFit="cover"
                          transition={150}
                          cachePolicy="memory-disk"
                        />
                        <View style={styles.favRatingBadge}>
                          <Text style={styles.favRatingText}>★ {fav.record.rating?.toFixed(1)}</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  }
                  return (
                    <TouchableOpacity
                      key={`empty-${slot}`}
                      style={[styles.favoriteSlot, styles.favoriteSlotEmpty]}
                      activeOpacity={0.7}
                      onPress={() => router.push('/(tabs)/search')}
                    >
                      <Ionicons name="add" size={18} color={colors.textMuted} />
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* 1. Open Hero Time & Volume Ledger (Zero Box) */}
            <View style={styles.statsSection}>
              <View style={styles.heroTimeContainer}>
                <View style={styles.heroTimeRow}>
                  <Text style={styles.heroTimeValue}>{stats.totalHoursWatched}</Text>
                  <Text style={styles.heroTimeUnit}>hours watched</Text>
                </View>
              </View>

              <View style={styles.volumeGridRow}>
                <View style={styles.volumeCol}>
                  <Text style={styles.volumeNumber}>{stats.totalEpisodesWatched}</Text>
                  <Text style={styles.volumeLabel}>Episodes</Text>
                </View>
                <View style={styles.volumeDivider} />
                <View style={styles.volumeCol}>
                  <Text style={styles.volumeNumber}>{stats.totalMoviesWatched}</Text>
                  <Text style={styles.volumeLabel}>Films</Text>
                </View>
                <View style={styles.volumeDivider} />
                <View style={styles.volumeCol}>
                  <Text style={styles.volumeNumber}>{trackedCount}</Text>
                  <Text style={styles.volumeLabel}>Archive</Text>
                </View>
              </View>
            </View>

            {/* 2. Top Genres (Zero Box) */}
            {stats.topGenres.length > 0 && (
              <View style={styles.statsSection}>
                <View style={styles.minimalSectionHeader}>
                  <Text style={styles.minimalSectionTitle}>Top Genres</Text>
                </View>

                <View style={styles.genreListWrap}>
                  {stats.topGenres.map((g, idx) => (
                    <View key={g.genre} style={styles.genreItemRow}>
                      <View style={styles.genreHeaderRow}>
                        <Text style={styles.genreNameText}>{g.genre}</Text>
                        <Text style={styles.genrePctText}>{g.percentage}%</Text>
                      </View>
                      <View style={styles.genreBarTrack}>
                        <View
                          style={[
                            styles.genreBarFill,
                            {
                              width: `${g.percentage}%`,
                              backgroundColor:
                                idx === 0
                                  ? colors.accent
                                  : idx === 1
                                  ? colors.textPrimary
                                  : colors.borderLight,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            )}

          </ScrollView>
        )}
            </View>
          </SafeAreaView>
        </Modal>

        {/* Settings Modal Sheet (opened via top-right gear icon) */}
        <Modal
          visible={isSettingsOpen}
          animationType="slide"
          transparent={false}
          onRequestClose={() => setIsSettingsOpen(false)}
        >
          <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
            <AmbientBackground />
            <View style={[styles.container, isDesktop && styles.containerDesktop]}>
              <View style={styles.settingsModalHeader}>
                <TouchableOpacity
                  onPress={() => {
                    Haptics.selectionAsync();
                    setIsSettingsOpen(false);
                  }}
                  style={styles.settingsBackBtn}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  activeOpacity={0.7}
                >
                  <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
                </TouchableOpacity>
                <Text style={styles.settingsModalTitle}>Settings</Text>
              </View>

              <ScrollView
                style={styles.scrollList}
                contentContainerStyle={styles.settingsScrollContent}
                showsVerticalScrollIndicator={false}
              >
            {/* Appearance */}
            <Text style={styles.settingsSectionLabel}>Appearance</Text>
            <AppIconPicker />

            {/* Preferences */}
            <Text style={styles.settingsSectionLabel}>Preferences</Text>
            <View style={styles.settingsGroupCard}>
              <View style={styles.settingRow}>
                <View style={styles.settingRowLeft}>
                  <Ionicons name="notifications-outline" size={16} color={colors.textSecondary} />
                  <View style={styles.settingRowText}>
                    <Text style={styles.settingRowTitle}>Release Radar</Text>
                    <Text style={styles.settingRowSub}>Episode air-date alerts</Text>
                  </View>
                </View>
                <Switch
                  value={notificationsActive}
                  onValueChange={handleToggleNotifications}
                  trackColor={{ false: colors.surfaceElevated, true: colors.accentBorder }}
                  thumbColor={notificationsActive ? colors.textPrimary : colors.textMuted}
                />
              </View>

              <View style={[styles.settingRow, styles.settingRowBorder]}>
                <View style={styles.settingRowLeft}>
                  <Ionicons name="eye-off-outline" size={16} color={colors.textSecondary} />
                  <View style={styles.settingRowText}>
                    <Text style={styles.settingRowTitle}>Spoiler-Free Mode</Text>
                    <Text style={styles.settingRowSub}>Hide unwatched episode details</Text>
                  </View>
                </View>
                <Switch
                  value={spoilerFreeMode}
                  onValueChange={() => {
                    Haptics.selectionAsync();
                    toggleSpoilerFreeMode();
                  }}
                  trackColor={{ false: colors.surfaceElevated, true: colors.accentBorder }}
                  thumbColor={spoilerFreeMode ? colors.textPrimary : colors.textMuted}
                />
              </View>

              <View style={[styles.settingRow, styles.settingRowBorder]}>
                <View style={styles.settingRowLeft}>
                  <Ionicons name="hardware-chip-outline" size={16} color={colors.textSecondary} />
                  <View style={styles.settingRowText}>
                    <Text style={styles.settingRowTitle}>Haptic Feedback</Text>
                    <Text style={styles.settingRowSub}>Tactile taps and sliders</Text>
                  </View>
                </View>
                <Switch
                  value={hapticsActive}
                  onValueChange={handleToggleHaptics}
                  trackColor={{ false: colors.surfaceElevated, true: colors.accentBorder }}
                  thumbColor={hapticsActive ? colors.textPrimary : colors.textMuted}
                />
              </View>
            </View>

            {/* About & Data */}
            <Text style={styles.settingsSectionLabel}>About & Data</Text>
            <View style={styles.settingsGroupCard}>
              <TouchableOpacity
                style={styles.settingRow}
                onPress={() => {
                  feedback.tap();
                  setIsLegalModalOpen(true);
                }}
                activeOpacity={0.7}
              >
                <View style={styles.settingRowLeft}>
                  <Ionicons name="document-text-outline" size={16} color={colors.textSecondary} />
                  <Text style={styles.settingRowTitle}>Legal & Privacy</Text>
                </View>
                <Ionicons name="chevron-forward" size={15} color={colors.textMuted} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.settingRow, styles.settingRowBorder]}
                onPress={handleClearHistory}
                activeOpacity={0.7}
              >
                <View style={styles.settingRowLeft}>
                  <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
                  <Text style={styles.settingRowTitle}>Clear Watch History</Text>
                </View>
                <Ionicons name="chevron-forward" size={15} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
              </ScrollView>
            </View>
          </SafeAreaView>
        </Modal>
      </View>

      <AccountModal
        visible={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
      />

      <LegalAboutModal
        visible={isLegalModalOpen}
        onClose={() => setIsLegalModalOpen(false)}
        isAuthenticated={isAuthenticated}
        onDeleteAccount={handleDeleteAccount}
        onClearHistory={handleClearHistory}
      />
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
    paddingHorizontal: 16,
  },
  containerDesktop: {
    maxWidth: 960,
    width: '100%',
    alignSelf: 'center',
  },
  profileTopHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Platform.OS === 'web' ? ('max(env(safe-area-inset-top, 0px), 16px)' as any) : 14,
    paddingBottom: 14,
  },
  profileIdentityLeft: {
    flex: 1,
    paddingRight: 12,
  },
  profileName: {
    fontFamily: typography.fontLogo,
    fontSize: 30,
    color: colors.brandAccent,
    letterSpacing: 0.4,
    includeFontPadding: false,
  },
  profileEmailAction: {
    fontFamily: typography.fontMedium,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 3,
  },
  headerActionsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    marginBottom: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.borderHairline,
  },
  metricItem: {
    flex: 1,
    alignItems: 'center',
  },
  metricVal: {
    fontFamily: typography.fontBrand,
    fontSize: 18,
    color: colors.textPrimary,
    includeFontPadding: false,
  },
  metricLbl: {
    fontFamily: typography.fontMedium,
    fontSize: 10,
    color: colors.textMuted,
    includeFontPadding: false,
    marginTop: 2,
  },
  metricDivider: {
    width: 1,
    height: 20,
    backgroundColor: colors.borderHairline,
  },
  settingsModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: Platform.OS === 'web' ? ('max(env(safe-area-inset-top, 0px), 14px)' as any) : 10,
    paddingBottom: 14,
  },
  settingsBackBtn: {
    padding: 4,
    marginLeft: -4,
  },
  settingsModalTitle: {
    fontFamily: typography.fontBold,
    fontSize: 18,
    color: colors.textPrimary,
    letterSpacing: -0.2,
  },
  profileMenuCard: {
    marginTop: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    overflow: 'hidden',
  },
  profileMenuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  profileMenuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  profileMenuTitle: {
    fontFamily: typography.fontBold,
    fontSize: 14,
    color: colors.textPrimary,
    includeFontPadding: false,
  },
  profileMenuSub: {
    fontFamily: typography.fontBody,
    fontSize: 11.5,
    color: colors.textMuted,
    marginTop: 2,
  },

  logSubHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  logSubHeaderText: {
    fontFamily: typography.fontBold,
    fontSize: 9,
    color: colors.textMuted,
    letterSpacing: Platform.OS === 'ios' ? 1.5 : 0,
    includeFontPadding: false,
  },
  clearLogsLink: {
    fontFamily: typography.fontBold,
    fontSize: 9,
    color: colors.accent,
    letterSpacing: Platform.OS === 'ios' ? 1 : 0,
    includeFontPadding: false,
  },

  scrollList: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: Platform.OS === 'web' ? 84 : 24,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontFamily: typography.fontBlack,
    color: colors.textPrimary,
    fontSize: 12,
    letterSpacing: Platform.OS === 'ios' ? 1 : 0,
    includeFontPadding: false,
    marginBottom: 4,
  },
  emptySubtitle: {
    fontFamily: typography.fontBody,
    color: colors.textMuted,
    fontSize: 11,
    textAlign: 'center',
    maxWidth: 260,
    marginBottom: 16,
  },
  emptyExploreBtn: {
    borderWidth: 1,
    borderColor: colors.accent,
    backgroundColor: colors.surface,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  emptyExploreBtnText: {
    fontFamily: typography.fontBold,
    fontSize: 9.5,
    color: colors.accent,
    letterSpacing: Platform.OS === 'ios' ? 1 : 0,
    includeFontPadding: false,
  },
  historyCard: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
  },
  diaryRow: {
    flexDirection: 'row',
    paddingVertical: 12,
    alignItems: 'flex-start',
  },
  diaryRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderHairline,
  },
  diaryDateCol: {
    width: 38,
    alignItems: 'center',
    paddingTop: 4,
    marginRight: 10,
  },
  diaryDay: {
    fontFamily: typography.fontBrand,
    fontSize: 18,
    color: colors.textPrimary,
    includeFontPadding: false,
  },
  diaryMonth: {
    fontFamily: typography.fontBold,
    fontSize: 9,
    color: colors.textMuted,
    letterSpacing: 0.8,
    marginTop: 1,
    includeFontPadding: false,
  },
  diaryNoteQuote: {
    fontFamily: typography.fontBody,
    fontSize: 11.5,
    color: colors.textSecondary,
    fontStyle: 'italic',
    marginTop: 4,
    lineHeight: 16,
  },
  favoritesGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  favoriteSlot: {
    flex: 1,
    aspectRatio: 2 / 3,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    position: 'relative',
  },
  favoriteSlotEmpty: {
    borderStyle: 'dashed',
    borderColor: colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  favoritePoster: {
    width: '100%',
    height: '100%',
  },
  favRatingBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: 'rgba(5, 5, 7, 0.88)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  favRatingText: {
    fontFamily: typography.fontBold,
    fontSize: 9,
    color: colors.starYellow,
    includeFontPadding: false,
  },
  posterWrapper: {
    marginRight: 12,
  },
  historyPoster: {
    width: 46,
    height: 69,
    borderRadius: 6,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderHairline,
  },
  historyInfo: {
    flex: 1,
    justifyContent: 'space-between',
  },
  historyTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyTagGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  userRatingPill: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    backgroundColor: 'rgba(234, 179, 8, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(234, 179, 8, 0.3)',
    borderRadius: 8,
  },
  userRatingPillText: {
    fontFamily: typography.fontBold,
    fontSize: 8.5,
    color: colors.starYellow,
    includeFontPadding: false,
  },
  formatTag: {
    fontFamily: typography.fontBold,
    fontSize: 9,
    color: colors.accent,
    letterSpacing: Platform.OS === 'ios' ? 1 : 0,
    includeFontPadding: false,
  },
  historyDate: {
    fontFamily: typography.fontMedium,
    color: colors.textMuted,
    fontSize: 9,
    letterSpacing: Platform.OS === 'ios' ? 0.5 : 0,
    includeFontPadding: false,
  },
  historyTitle: {
    fontFamily: typography.fontBlack,
    fontSize: 14,
    color: colors.textPrimary,
    letterSpacing: -0.2,
    includeFontPadding: false,
    marginTop: 2,
  },
  historyEpisode: {
    fontFamily: typography.fontMedium,
    fontSize: 11,
    color: colors.textSecondary,
    includeFontPadding: false,
    marginTop: 2,
  },
  historyBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 4,
  },
  deleteIconBtn: {
    padding: 4,
  },
  statsSection: {
    marginBottom: 24,
  },
  heroTimeContainer: {
    paddingVertical: 8,
    alignItems: 'center',
    marginBottom: 14,
  },
  heroTimeRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  heroTimeValue: {
    fontFamily: typography.fontBrand,
    fontSize: 44,
    color: colors.textPrimary,
    includeFontPadding: false,
  },
  heroTimeUnit: {
    fontFamily: typography.fontMedium,
    fontSize: 13,
    color: colors.textSecondary,
    includeFontPadding: false,
  },
  volumeGridRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.borderHairline,
  },
  volumeCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  volumeNumber: {
    fontFamily: typography.fontBrand,
    fontSize: 20,
    color: colors.textPrimary,
    includeFontPadding: false,
    marginBottom: 2,
  },
  volumeLabel: {
    fontFamily: typography.fontMedium,
    fontSize: 10.5,
    color: colors.textMuted,
    includeFontPadding: false,
  },
  volumeDivider: {
    width: 1,
    height: 22,
    backgroundColor: colors.borderHairline,
  },
  minimalSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 7,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderHairline,
  },
  minimalSectionTitle: {
    fontFamily: typography.fontBold,
    fontSize: 14.5,
    color: colors.textPrimary,
    letterSpacing: -0.1,
    includeFontPadding: false,
  },
  ratioBarTrack: {
    height: 6,
    backgroundColor: colors.surfaceElevated,
    borderRadius: 1,
    flexDirection: 'row',
    overflow: 'hidden',
    marginBottom: 12,
  },
  ratioBarFill: {
    height: '100%',
  },
  ratioLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 6,
    height: 6,
    borderRadius: 1,
  },
  legendText: {
    fontFamily: typography.fontBold,
    fontSize: 9,
    color: colors.textSecondary,
    letterSpacing: 0.6,
    includeFontPadding: false,
  },
  genreListWrap: {
    gap: 10,
  },
  genreItemRow: {
    marginBottom: 2,
  },
  genreHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  genreNameText: {
    fontFamily: typography.fontBold,
    fontSize: 10,
    color: colors.textPrimary,
    letterSpacing: Platform.OS === 'ios' ? 0.8 : 0,
    includeFontPadding: false,
  },
  genrePctText: {
    fontFamily: typography.fontBold,
    fontSize: 9.5,
    color: colors.textMuted,
    includeFontPadding: false,
  },
  genreBarTrack: {
    height: 3,
    backgroundColor: colors.surfaceElevated,
    borderRadius: 1,
    overflow: 'hidden',
  },
  genreBarFill: {
    height: '100%',
  },
  settingsScrollContent: {
    paddingBottom: Platform.OS === 'web' ? 84 : 28,
    gap: 12,
  },
  settingsSectionLabel: {
    fontFamily: typography.fontBold,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 6,
    marginBottom: -4,
    includeFontPadding: false,
  },
  settingsGroupCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  settingRowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.borderHairline,
  },
  settingRowLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  settingRowText: {
    flex: 1,
  },
  settingRowTitle: {
    fontFamily: typography.fontBold,
    fontSize: 13,
    color: colors.textPrimary,
    includeFontPadding: false,
  },
  settingRowSub: {
    fontFamily: typography.fontBody,
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
});
