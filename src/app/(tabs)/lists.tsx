import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from '../../utils/haptics';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { useTracking } from '../../context/TrackingContext';
import { MediaItem, Watchlist } from '../../services/types';
import { optimizeTmdbImageUrl } from '../../utils/imageUrl';
import { runAfterNextFrame } from '../../utils/defer';
import { AmbientBackground } from '../../components/AmbientBackground';

export default function ListsScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && windowWidth >= 768;
  const effectiveWidth = isDesktop ? Math.min(windowWidth, 1280) : windowWidth;
  const { watchlists, createWatchlist, resolveMediaItem, refreshTracking } = useTracking();
  const [modalVisible, setModalVisible] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListDesc, setNewListDesc] = useState('');

  const cardCalculatedWidth = useMemo(() => {
    if (!isDesktop) return effectiveWidth - 32;
    return Math.floor((effectiveWidth - 48) / 2);
  }, [isDesktop, effectiveWidth]);

  // 4 edge-to-edge posters inside the open row (32px screen margins + 24px for 3 gaps of 8px = 56px)
  const miniPosterWidth = useMemo(() => {
    if (isDesktop) {
      return Math.floor((cardCalculatedWidth - 24) / 4);
    }
    return Math.floor((windowWidth - 56) / 4);
  }, [isDesktop, cardCalculatedWidth, windowWidth]);
  const miniPosterHeight = useMemo(
    () => Math.floor(miniPosterWidth * 1.5),
    [miniPosterWidth]
  );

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

  const renderListRow = (list: Watchlist, isLast: boolean) => {
    const posterItems = list.titleIds
      .map((id) => resolveMediaItem(id))
      .filter((m): m is MediaItem => Boolean(m?.posterPath))
      .slice(0, 4);

    return (
      <TouchableOpacity
        key={list.id}
        activeOpacity={0.8}
        onPress={() => {
          Haptics.selectionAsync();
          router.push({ pathname: '/list/[id]', params: { id: list.id } });
        }}
        style={[
          styles.listRow,
          !isDesktop && !isLast && styles.listRowBorder,
          isDesktop && { width: cardCalculatedWidth },
        ]}
      >
        <View style={styles.rowHeader}>
          <Text style={styles.listTitle} numberOfLines={1}>
            {list.name}
          </Text>
          <View style={styles.rowMetaRight}>
            <Text style={styles.itemCountText}>
              {list.titleIds.length} {list.titleIds.length === 1 ? 'title' : 'titles'}
            </Text>
            <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
          </View>
        </View>

        {list.isCustom && list.description ? (
          <Text style={styles.listDesc} numberOfLines={2}>
            {list.description}
          </Text>
        ) : null}

        {posterItems.length > 0 && (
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
        )}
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
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Watchlists</Text>
          <TouchableOpacity
            style={styles.createButton}
            onPress={() => {
              Haptics.selectionAsync();
              setModalVisible(true);
            }}
            activeOpacity={0.8}
          >
            <Ionicons name="add" size={14} color={colors.textPrimary} />
            <Text style={styles.createButtonText}>New</Text>
          </TouchableOpacity>
        </View>

        <View style={isDesktop ? styles.cardsGridDesktop : undefined}>
          {watchlists.map((l, idx) => renderListRow(l, idx === watchlists.length - 1))}
        </View>
      </ScrollView>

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
            <Text style={styles.modalTitle}>New Watchlist</Text>

            <TextInput
              style={styles.modalInput}
              placeholder="List name"
              placeholderTextColor={colors.textMuted}
              value={newListName}
              onChangeText={setNewListName}
              autoFocus
            />

            <TextInput
              style={[styles.modalInput, styles.modalDescInput]}
              placeholder="Description (optional)"
              placeholderTextColor={colors.textMuted}
              value={newListDesc}
              onChangeText={setNewListDesc}
              multiline
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleCreateList}
                activeOpacity={0.8}
              >
                <Text style={styles.saveBtnText}>Create</Text>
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
    gap: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Platform.OS === 'web' ? ('max(env(safe-area-inset-top, 0px), 16px)' as any) : 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderHairline,
  },
  headerTitle: {
    fontFamily: typography.fontBold,
    fontSize: 22,
    color: colors.textPrimary,
    letterSpacing: -0.3,
    includeFontPadding: false,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
  },
  createButtonText: {
    fontFamily: typography.fontBold,
    fontSize: 12,
    color: colors.textPrimary,
    includeFontPadding: false,
  },
  listRow: {
    paddingVertical: 16,
  },
  listRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderHairline,
  },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  listTitle: {
    flex: 1,
    fontFamily: typography.fontBold,
    fontSize: 16,
    color: colors.textPrimary,
    letterSpacing: -0.1,
    marginRight: 10,
    includeFontPadding: false,
  },
  rowMetaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  itemCountText: {
    fontFamily: typography.fontMedium,
    fontSize: 12,
    color: colors.textMuted,
    includeFontPadding: false,
  },
  listDesc: {
    fontFamily: typography.fontBody,
    fontSize: 12.5,
    color: colors.textSecondary,
    marginTop: 4,
    lineHeight: 17,
  },
  posterRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  posterItem: {
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderHairline,
  },
  collagePoster: {
    width: '100%',
    height: '100%',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 5, 7, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: 18,
  },
  modalTitle: {
    fontFamily: typography.fontBold,
    color: colors.textPrimary,
    fontSize: 16,
    includeFontPadding: false,
    marginBottom: 14,
  },
  modalInput: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    color: colors.textPrimary,
    fontFamily: typography.fontMedium,
    fontSize: 13,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  modalDescInput: {
    height: 64,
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
    fontFamily: typography.fontMedium,
    color: colors.textMuted,
    fontSize: 12.5,
    includeFontPadding: false,
  },
  saveBtn: {
    backgroundColor: colors.textPrimary,
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  saveBtnText: {
    fontFamily: typography.fontBold,
    color: '#09090C',
    fontSize: 12.5,
    includeFontPadding: false,
  },
});
