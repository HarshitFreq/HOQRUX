import React, { useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  Platform,
  useWindowDimensions,
  KeyboardAvoidingView,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import * as Haptics from '../../utils/haptics';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { useTracking } from '../../context/TrackingContext';
import { Watchlist, MediaItem } from '../../services/types';
import { optimizeTmdbImageUrl } from '../../utils/imageUrl';
import { runAfterNextFrame } from '../../utils/defer';
import { AmbientBackground } from '../../components/AmbientBackground';

export default function ListsScreen() {
  const { watchlists, createWatchlist, resolveMediaItem, refreshTracking } = useTracking();
  const { width: windowWidth } = useWindowDimensions();
  const [modalVisible, setModalVisible] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListDesc, setNewListDesc] = useState('');

  const isWeb = Platform.OS === 'web';
  const effectiveWidth = useMemo(() => {
    return isWeb ? Math.min(windowWidth, 1280) : windowWidth;
  }, [isWeb, windowWidth]);
  const isDesktop = isWeb && windowWidth >= 768;

  // In 2-column desktop grid, card width is (effectiveWidth - 32px screen padding - 16px gap) / 2
  const cardCalculatedWidth = useMemo(() => {
    if (isDesktop) {
      return Math.floor((effectiveWidth - 48) / 2);
    }
    return effectiveWidth - 32;
  }, [isDesktop, effectiveWidth]);

  // 4 posters spanning the width of the card (Letterboxd-style 4-poster collage)
  // Mobile: 32px screen padding + 32px card padding + 2px border + 18px gaps = 84px
  const miniPosterWidth = useMemo(() => {
    if (isDesktop) {
      return Math.floor((cardCalculatedWidth - 52) / 4);
    }
    return Math.floor((windowWidth - 84) / 4);
  }, [isDesktop, cardCalculatedWidth, windowWidth]);
  const miniPosterHeight = useMemo(
    () => Math.floor(miniPosterWidth * 1.5),
    [miniPosterWidth]
  );

  // Auto-refresh when screen gains focus (throttled to at most once per 15s)
  const lastFocusTimeRef = useRef(0);
  useFocusEffect(
    useCallback(() => {
      const now = Date.now();
      if (now - lastFocusTimeRef.current > 15000) {
        lastFocusTimeRef.current = now;
        return runAfterNextFrame(() => {
          refreshTracking();
        });
      }
    }, [refreshTracking])
  );

  const handleCreateList = async () => {
    if (!newListName.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await createWatchlist(newListName.trim(), newListDesc.trim(), colors.accent);
    setNewListName('');
    setNewListDesc('');
    setModalVisible(false);
  };

  const renderListCard = (list: Watchlist) => {
    const posterItems = list.titleIds
      .map((id) => resolveMediaItem(id))
      .filter((m): m is MediaItem => Boolean(m))
      .slice(0, 4);

    const hasBody = posterItems.length > 0 || Boolean(list.isCustom && list.description);

    return (
      <TouchableOpacity
        key={list.id}
        activeOpacity={0.8}
        onPress={() => router.push({ pathname: '/list/[id]', params: { id: list.id } })}
        style={[styles.listCard, isDesktop && { width: cardCalculatedWidth, marginBottom: 0 }]}
      >
        <View style={[styles.cardHeader, hasBody && styles.cardHeaderWithBody]}>
          <View style={styles.titleWithDot}>
            <Text style={styles.listTitle} numberOfLines={1}>
              {list.name}
            </Text>
          </View>
          <Text style={styles.itemCountBadge}>
            {list.titleIds.length} {list.titleIds.length === 1 ? 'title' : 'titles'}
          </Text>
        </View>

        {list.isCustom && list.description ? (
          <Text style={styles.listDesc} numberOfLines={2}>
            {list.description}
          </Text>
        ) : null}

        {/* 4-Poster Collage Strip */}
        {posterItems.length > 0 ? (
          <View style={styles.posterRow}>
            {posterItems.map((item, idx) => (
              <View
                key={`${item.id}-${idx}`}
                style={[
                  styles.posterItem,
                  { width: miniPosterWidth, height: miniPosterHeight },
                ]}
              >
                <Image
                  source={{ uri: optimizeTmdbImageUrl(item.posterPath, 'w342') }}
                  style={styles.collagePoster}
                  contentFit="cover"
                  transition={150}
                  cachePolicy="memory-disk"
                />
              </View>
            ))}
          </View>
        ) : null}
      </TouchableOpacity>
    );
  };

  const isIOS =
    Platform.OS === 'ios' ||
    (Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      /iPhone|iPad|iPod/i.test(navigator.userAgent || ''));

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <AmbientBackground />
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.contentContainer,
          isDesktop && styles.contentContainerDesktop,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Minimal Clean Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Watchlists</Text>
          <TouchableOpacity
            style={styles.createButton}
            onPress={() => setModalVisible(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.createButtonText}>+ New</Text>
          </TouchableOpacity>
        </View>

        {/* System Lists */}
        <View style={isDesktop ? styles.cardsGridDesktop : undefined}>
          {watchlists.filter((l) => !l.isCustom).map((l) => renderListCard(l))}
        </View>

        {/* Custom Lists */}
        {watchlists.some((l) => l.isCustom) && (
          <View style={isDesktop ? styles.cardsGridDesktop : undefined}>
            {watchlists.filter((l) => l.isCustom).map((l) => renderListCard(l))}
          </View>
        )}
      </ScrollView>

      {/* Create Modal (Outside ScrollView to prevent touch responder conflicts on Android) */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={isIOS ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>NEW WATCHLIST</Text>

            <TextInput
              style={styles.modalInput}
              placeholder="List title (e.g. Noir, Weekend Binge)"
              placeholderTextColor={colors.textMuted}
              value={newListName}
              onChangeText={setNewListName}
              autoFocus
            />

            <TextInput
              style={[styles.modalInput, styles.modalDescInput]}
              placeholder="Optional description"
              placeholderTextColor={colors.textMuted}
              value={newListDesc}
              onChangeText={setNewListDesc}
              multiline
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                style={styles.cancelBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.cancelBtnText}>CANCEL</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleCreateList}
                style={styles.saveBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.saveBtnText}>CREATE</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
    paddingHorizontal: 16,
    paddingBottom: Platform.OS === 'web' ? 84 : 24,
  },
  contentContainerDesktop: {
    paddingBottom: 96,
    maxWidth: 1280,
    width: '100%',
    alignSelf: 'center',
  },
  cardsGridDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingTop: Platform.OS === 'web' ? ('max(env(safe-area-inset-top, 0px), 14px)' as any) : 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    marginBottom: 14,
  },
  headerTitle: {
    fontFamily: typography.fontBold,
    fontSize: 18,
    color: colors.textPrimary,
    letterSpacing: -0.2,
    includeFontPadding: false,
  },
  createButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
  },
  createButtonText: {
    fontFamily: typography.fontBold,
    fontSize: 11.5,
    color: colors.textPrimary,
    includeFontPadding: false,
  },
  listCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    borderRadius: 10,
    padding: 16,
    marginBottom: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardHeaderWithBody: {
    marginBottom: 8,
  },
  titleWithDot: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
  },
  listTitle: {
    fontFamily: typography.fontBold,
    fontSize: 15,
    color: colors.textPrimary,
    includeFontPadding: false,
  },
  itemCountBadge: {
    fontFamily: typography.fontMedium,
    fontSize: 11.5,
    color: colors.textMuted,
    includeFontPadding: false,
  },
  listDesc: {
    fontFamily: typography.fontBody,
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 10,
    lineHeight: 17,
  },
  posterRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  posterItem: {
    borderRadius: 4,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderHairline,
  },
  collagePoster: {
    width: '100%',
    height: '100%',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 5, 7, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
  },
  modalTitle: {
    fontFamily: typography.fontBlack,
    color: colors.textPrimary,
    fontSize: 13,
    letterSpacing: Platform.OS === 'ios' ? 1.5 : 0,
    includeFontPadding: false,
    marginBottom: 14,
  },
  modalInput: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    color: colors.textPrimary,
    fontFamily: typography.fontMedium,
    fontSize: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  modalDescInput: {
    height: 60,
    textAlignVertical: 'top',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  cancelBtnText: {
    fontFamily: typography.fontBold,
    color: colors.textMuted,
    fontSize: 11,
    letterSpacing: Platform.OS === 'ios' ? 1 : 0,
    includeFontPadding: false,
  },
  saveBtn: {
    backgroundColor: colors.textPrimary,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  saveBtnText: {
    fontFamily: typography.fontBlack,
    color: '#050507',
    fontSize: 11,
    letterSpacing: Platform.OS === 'ios' ? 1 : 0,
    includeFontPadding: false,
  },
});
