import React, { createContext, useContext, useState, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Haptics from '../utils/haptics';
import { MediaItem, WatchStatus } from '../services/types';
import { useTracking } from './TrackingContext';
import { RatingStars } from '../components/RatingStars';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

interface QuickActionContextType {
  openQuickActions: (item: MediaItem) => void;
}

const QuickActionContext = createContext<QuickActionContextType | undefined>(undefined);

export const QuickActionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeItem, setActiveItem] = useState<MediaItem | null>(null);
  const {
    getTrackingForTitle,
    setWatchStatus,
    setRating,
    watchlists,
    toggleTitleInWatchlist,
    cacheMediaItem,
  } = useTracking();

  const openQuickActions = useCallback(
    (item: MediaItem) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      cacheMediaItem(item);
      setActiveItem(item);
    },
    [cacheMediaItem]
  );

  const close = useCallback(() => {
    setActiveItem(null);
  }, []);

  const tracking = activeItem ? getTrackingForTitle(activeItem.id) : undefined;
  const customLists = watchlists.filter((l) => l.isCustom);

  return (
    <QuickActionContext.Provider value={{ openQuickActions }}>
      {children}

      <Modal
        visible={Boolean(activeItem)}
        transparent
        animationType="fade"
        onRequestClose={close}
      >
        <TouchableOpacity
          style={styles.overlay}
          activeOpacity={1}
          onPress={close}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
            style={styles.sheet}
          >
            {activeItem && (
              <>
                {/* Item Header */}
                <View style={styles.header}>
                  {activeItem.posterPath ? (
                    <Image
                      source={{ uri: activeItem.posterPath }}
                      style={styles.poster}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                    />
                  ) : null}
                  <View style={styles.headerMeta}>
                    <Text style={styles.title} numberOfLines={2}>
                      {activeItem.title}
                    </Text>
                    <Text style={styles.subtitle}>
                      {activeItem.releaseYear} ·{' '}
                      {activeItem.type === 'tv'
                        ? 'Series'
                        : activeItem.type === 'anime'
                        ? 'Anime'
                        : 'Film'}
                      {activeItem.imdbRating ? ` · ★ ${activeItem.imdbRating.toFixed(1)} IMDb` : ''}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={close}
                    style={styles.closeBtn}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Ionicons name="close" size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>

                {/* Status Selector */}
                <Text style={styles.sectionLabel}>Status</Text>
                <View style={styles.statusRow}>
                  {(['watching', 'plan_to_watch', 'completed'] as WatchStatus[]).map((st) => {
                    const isActive = tracking?.status === st;
                    const labels: Record<string, string> = {
                      watching: 'Watching',
                      plan_to_watch: 'Want to Watch',
                      completed: 'Completed',
                    };
                    return (
                      <TouchableOpacity
                        key={st}
                        style={[styles.statusBtn, isActive && styles.statusBtnActive]}
                        activeOpacity={0.75}
                        onPress={() => {
                          Haptics.selectionAsync();
                          setWatchStatus(activeItem, st);
                        }}
                      >
                        <Text
                          style={[
                            styles.statusBtnText,
                            isActive && styles.statusBtnTextActive,
                          ]}
                        >
                          {labels[st]}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Quick Rating */}
                <View style={styles.ratingBox}>
                  <Text style={styles.sectionLabel}>Your rating</Text>
                  <RatingStars
                    rating={tracking?.rating || 0}
                    size={22}
                    interactive
                    onRatingChange={(r) => {
                      Haptics.selectionAsync();
                      setRating(activeItem.id, r);
                    }}
                    showNumeric={false}
                  />
                </View>

                {/* Custom Lists (if any exist) */}
                {customLists.length > 0 && (
                  <View style={styles.listsSection}>
                    <Text style={styles.sectionLabel}>Add to list</Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.listsScroll}
                    >
                      {customLists.map((list) => {
                        const inList = list.titleIds.includes(activeItem.id);
                        return (
                          <TouchableOpacity
                            key={list.id}
                            style={[styles.listChip, inList && styles.listChipActive]}
                            onPress={() => {
                              Haptics.selectionAsync();
                              toggleTitleInWatchlist(list.id, activeItem.id, activeItem);
                            }}
                            activeOpacity={0.75}
                          >
                            <Ionicons
                              name={inList ? 'checkmark' : 'add'}
                              size={12}
                              color={inList ? colors.accent : colors.textSecondary}
                              style={{ marginRight: 4 }}
                            />
                            <Text
                              style={[
                                styles.listChipText,
                                inList && styles.listChipTextActive,
                              ]}
                            >
                              {list.name}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}

                {/* Open Full Details */}
                <TouchableOpacity
                  style={styles.openDetailBtn}
                  activeOpacity={0.8}
                  onPress={() => {
                    const id = activeItem.id;
                    close();
                    router.push({ pathname: '/title/[id]', params: { id } });
                  }}
                >
                  <Text style={styles.openDetailText}>Open details →</Text>
                </TouchableOpacity>
              </>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </QuickActionContext.Provider>
  );
};

export const useQuickActions = () => {
  const ctx = useContext(QuickActionContext);
  if (!ctx) {
    return {
      openQuickActions: () => {},
    };
  }
  return ctx;
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 5, 7, 0.82)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.borderLight,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    padding: 18,
    paddingBottom: Platform.OS === 'ios' ? 32 : 22,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  poster: {
    width: 40,
    height: 60,
    borderRadius: 2,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 12,
  },
  headerMeta: {
    flex: 1,
  },
  title: {
    fontFamily: typography.fontBlack,
    fontSize: 15,
    color: colors.textPrimary,
    marginBottom: 3,
  },
  subtitle: {
    fontFamily: typography.fontMedium,
    fontSize: 11,
    color: colors.textSecondary,
  },
  closeBtn: {
    padding: 4,
  },
  sectionLabel: {
    fontFamily: typography.fontBold,
    fontSize: 11,
    color: colors.textMuted,
    marginBottom: 8,
  },
  statusRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  statusBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 2,
  },
  statusBtnActive: {
    borderColor: colors.accent,
    backgroundColor: 'rgba(255, 42, 42, 0.12)',
  },
  statusBtnText: {
    fontFamily: typography.fontBold,
    fontSize: 11,
    color: colors.textSecondary,
  },
  statusBtnTextActive: {
    color: colors.accent,
  },
  ratingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 2,
    marginBottom: 14,
  },
  listsSection: {
    marginBottom: 14,
  },
  listsScroll: {
    gap: 8,
  },
  listChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 2,
  },
  listChipActive: {
    borderColor: colors.accent,
    backgroundColor: 'rgba(255, 42, 42, 0.1)',
  },
  listChipText: {
    fontFamily: typography.fontMedium,
    fontSize: 11,
    color: colors.textSecondary,
  },
  listChipTextActive: {
    color: colors.textPrimary,
  },
  openDetailBtn: {
    paddingVertical: 11,
    alignItems: 'center',
    backgroundColor: colors.surfaceHighlight,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: 2,
  },
  openDetailText: {
    fontFamily: typography.fontBold,
    fontSize: 12,
    color: colors.textPrimary,
  },
});
