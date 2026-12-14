import React from 'react';
import { View, TouchableOpacity, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { colors } from '../theme/colors';
import { ShimmerBox } from './HomeSkeletons';

export function TitleDetailSkeleton() {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && windowWidth >= 768;
  const isIOS =
    Platform.OS === 'ios' ||
    (Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      /iPhone|iPad|iPod/i.test(navigator.userAgent || ''));
  const topNavPadding = Math.max(insets.top, isIOS ? 46 : 10);

  return (
    <View style={styles.container}>
      {/* Backdrop Placeholder */}
      <View style={[styles.backdrop, isDesktop && styles.backdropDesktop]}>
        <LinearGradient
          colors={['transparent', 'rgba(10, 10, 13, 0.35)', 'rgba(10, 10, 13, 0.82)', colors.void]}
          locations={[0, 0.35, 0.72, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.floatingNav, { paddingTop: topNavPadding }, isDesktop && styles.desktopCenter]}>
          <TouchableOpacity
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace('/(tabs)');
              }
            }}
            style={styles.backBtn}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="arrow-back" size={18} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Hero Section Placeholder */}
      <View style={[styles.content, isDesktop && styles.desktopCenter]}>
        <View style={styles.heroRow}>
          <ShimmerBox width={108} height={162} borderRadius={2} />
          <View style={styles.heroMeta}>
            <View style={styles.metaTagRow}>
              <ShimmerBox width={52} height={16} borderRadius={2} />
              <ShimmerBox width={36} height={14} borderRadius={2} />
            </View>
            <ShimmerBox width="85%" height={28} borderRadius={3} style={{ marginTop: 10 }} />
            <ShimmerBox width="55%" height={14} borderRadius={2} style={{ marginTop: 10 }} />
            <View style={[styles.metaTagRow, { marginTop: 10 }]}>
              <ShimmerBox width={58} height={18} borderRadius={2} />
              <ShimmerBox width={66} height={18} borderRadius={2} />
              <ShimmerBox width={50} height={18} borderRadius={2} />
            </View>
          </View>
        </View>

        {/* Action Strip Placeholder */}
        <View style={styles.actionStrip}>
          <View style={styles.ratingRow}>
            <ShimmerBox width={90} height={14} borderRadius={2} />
            <ShimmerBox width={120} height={20} borderRadius={2} />
          </View>
          <View style={styles.pillsRow}>
            <ShimmerBox width="23%" height={32} borderRadius={4} />
            <ShimmerBox width="23%" height={32} borderRadius={4} />
            <ShimmerBox width="23%" height={32} borderRadius={4} />
            <ShimmerBox width="23%" height={32} borderRadius={4} />
          </View>
        </View>

        {/* Tabs & Overview Placeholder */}
        <View style={styles.tabsRow}>
          <ShimmerBox width={74} height={14} borderRadius={2} />
          <ShimmerBox width={70} height={14} borderRadius={2} />
          <ShimmerBox width={48} height={14} borderRadius={2} />
        </View>

        <ShimmerBox width="100%" height={13} borderRadius={2} style={{ marginTop: 16 }} />
        <ShimmerBox width="92%" height={13} borderRadius={2} style={{ marginTop: 9 }} />
        <ShimmerBox width="68%" height={13} borderRadius={2} style={{ marginTop: 9 }} />

        <ShimmerBox width={120} height={14} borderRadius={2} style={{ marginTop: 28 }} />
        <View style={[styles.pillsRow, { marginTop: 12, justifyContent: 'flex-start', gap: 10 }]}>
          <ShimmerBox width={104} height={38} borderRadius={4} />
          <ShimmerBox width={104} height={38} borderRadius={4} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.void,
  },
  backdrop: {
    height: 250,
    backgroundColor: colors.surface,
    width: '100%',
  },
  backdropDesktop: {
    height: 340,
  },
  floatingNav: {
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'web' ? ('max(env(safe-area-inset-top, 0px), 12px)' as any) : 8,
  },
  desktopCenter: {
    maxWidth: 1100,
    width: '100%',
    alignSelf: 'center',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: 'rgba(12, 12, 15, 0.62)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  content: {
    paddingHorizontal: 16,
    marginTop: -38,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 18,
  },
  heroMeta: {
    flex: 1,
    marginLeft: 14,
  },
  metaTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionStrip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 4,
    padding: 12,
    marginBottom: 18,
  },
  ratingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  pillsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 24,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
});
