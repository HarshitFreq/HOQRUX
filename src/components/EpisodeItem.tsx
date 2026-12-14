import React, { useState, memo, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { feedback } from '../utils/feedback';
import { confirmAction } from '../utils/alerts';
import { Episode, MediaItem } from '../services/types';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { useTracking } from '../context/TrackingContext';

interface EpisodeItemProps {
  episode: Episode;
  mediaItem: MediaItem;
}

export const EpisodeItem: React.FC<EpisodeItemProps> = memo(({ episode, mediaItem }) => {
  const { getEpisodeProgress, toggleEpisodeWatched, markEpisodesUpTo, spoilerFreeMode } = useTracking();
  const [expanded, setExpanded] = useState(false);

  const isWatched = getEpisodeProgress(
    mediaItem.id,
    episode.seasonNumber,
    episode.episodeNumber
  );
  const hideSpoilers = spoilerFreeMode && !isWatched && !expanded;

  const handleToggle = useCallback(() => {
    if (!isWatched) {
      feedback.success();
      // Log this episode and all prior unwatched episodes up to here in one tap
      markEpisodesUpTo(mediaItem, episode.seasonNumber, episode.episodeNumber, true);
    } else {
      feedback.toggle();
      toggleEpisodeWatched(
        mediaItem,
        episode.seasonNumber,
        episode.episodeNumber,
        episode.title,
        episode.runtime
      );
    }
  }, [isWatched, mediaItem, episode, markEpisodesUpTo, toggleEpisodeWatched]);

  const epNumStr = episode.episodeNumber < 10 ? `0${episode.episodeNumber}` : `${episode.episodeNumber}`;

  const handleLongPress = useCallback(() => {
    feedback.warning();
    confirmAction({
      title: 'Batch Log Episodes',
      message: `Mark all episodes up to Season ${episode.seasonNumber}, Episode ${epNumStr} as watched?`,
      confirmText: 'Mark Watched Up To Here',
      onConfirm: () => {
        feedback.success();
        markEpisodesUpTo(mediaItem, episode.seasonNumber, episode.episodeNumber, true);
      },
    });
  }, [epNumStr, markEpisodesUpTo, mediaItem, episode]);

  const thumbUri = episode.stillPath || mediaItem.backdropPath || mediaItem.posterPath;

  return (
    <View style={styles.container}>
      {/* Episode Details (Tap to expand synopsis, Long press for batch log) */}
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() => setExpanded(!expanded)}
        onLongPress={handleLongPress}
        delayLongPress={450}
        style={styles.content}
      >
        <View style={styles.topLine}>
          <Text style={[styles.episodeIndex, isWatched && styles.episodeIndexWatched]}>
            {epNumStr}
          </Text>
          <View style={styles.titleBlock}>
            <Text
              style={[styles.title, isWatched && styles.titleWatched]}
              numberOfLines={expanded ? undefined : 1}
            >
              {hideSpoilers ? `Episode ${epNumStr}` : episode.title}
            </Text>
            <Text style={styles.metaText}>
              {episode.runtime || 45}m
              {episode.airDate ? ` · ${episode.airDate}` : ''}
            </Text>
          </View>
        </View>

        {expanded && (
          <View style={styles.expandedBody}>
            {thumbUri && !hideSpoilers && (
              <Image
                source={{ uri: thumbUri }}
                style={styles.expandedThumb}
                contentFit="cover"
                transition={150}
                cachePolicy="memory-disk"
              />
            )}
            {hideSpoilers ? (
              <Text style={styles.overview}>Spoiler-free mode enabled</Text>
            ) : episode.overview ? (
              <Text style={styles.overview}>{episode.overview}</Text>
            ) : null}

            <TouchableOpacity
              style={styles.batchLogBtn}
              onPress={() => {
                feedback.success();
                markEpisodesUpTo(mediaItem, episode.seasonNumber, episode.episodeNumber, true);
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="play-forward-outline" size={12} color={colors.accentSoft} />
              <Text style={styles.batchLogBtnText}>
                Mark watched up to E{epNumStr}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </TouchableOpacity>

      {/* Right Quick Checkmark Toggle */}
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={handleToggle}
        hitSlop={{ top: 12, bottom: 12, left: 10, right: 12 }}
        style={[styles.checkCircle, isWatched && styles.checkCircleDone]}
      >
        <Ionicons
          name="checkmark"
          size={13}
          color={isWatched ? colors.textPrimary : colors.textMuted}
        />
      </TouchableOpacity>
    </View>
  );
});

EpisodeItem.displayName = 'EpisodeItem';

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderHairline,
  },
  content: {
    flex: 1,
    paddingRight: 10,
  },
  topLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  titleBlock: {
    flex: 1,
  },
  episodeIndex: {
    color: colors.accentSoft,
    fontSize: 15,
    fontFamily: typography.fontBrand,
    width: 26,
    includeFontPadding: false,
  },
  episodeIndexWatched: {
    color: colors.textMuted,
  },
  metaText: {
    color: colors.textMuted,
    fontSize: 11,
    fontFamily: typography.fontBody,
    marginTop: 2,
  },
  expandedBody: {
    marginTop: 10,
    paddingLeft: 36,
  },
  expandedThumb: {
    width: '100%',
    height: 140,
    borderRadius: 4,
    backgroundColor: colors.surfaceElevated,
    marginBottom: 8,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    fontFamily: typography.fontBold,
    marginBottom: 2,
    letterSpacing: -0.2,
  },
  titleWatched: {
    color: colors.textSecondary,
  },
  overview: {
    color: colors.textMuted,
    fontSize: 11,
    fontFamily: typography.fontBody,
    lineHeight: 15,
    marginTop: 2,
  },
  checkCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.borderLight,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  checkCircleDone: {
    backgroundColor: colors.accentMuted,
    borderColor: colors.accentSoft,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  actionBtnLog: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderColor: colors.borderLight,
  },
  actionBtnDone: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  actionBtnText: {
    fontSize: 9,
    fontWeight: '800',
    fontFamily: typography.fontBold,
    letterSpacing: Platform.OS === 'ios' ? 0.6 : 0,
    includeFontPadding: false,
    marginLeft: 3,
  },
  actionTextLog: {
    color: colors.textSecondary,
  },
  actionTextDone: {
    color: colors.textPrimary,
  },
  expandedFooter: {
    marginTop: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  batchLogBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.accentSoftBg,
    borderWidth: 1,
    borderColor: colors.accentSoftBorder,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 5,
  },
  batchLogBtnText: {
    color: colors.accentSoft,
    fontSize: 9,
    fontWeight: '800',
    fontFamily: typography.fontBold,
    letterSpacing: Platform.OS === 'ios' ? 0.6 : 0,
    includeFontPadding: false,
  },
});
