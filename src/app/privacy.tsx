import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

export default function PrivacyScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && windowWidth >= 768;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          isDesktop && styles.scrollContentDesktop,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.container, isDesktop && styles.containerDesktop]}>
          <View style={styles.topRow}>
            <Text style={styles.brandLogo}>HOQRUX</Text>
            <TouchableOpacity
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace('/welcome');
                }
              }}
              style={styles.backBtn}
              activeOpacity={0.75}
            >
              <Text style={styles.backBtnText}>← Back</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.title}>Privacy Policy</Text>
          <Text style={styles.updated}>Last updated: December 2026</Text>

          <View style={styles.section}>
            <Text style={styles.heading}>1. Data We Store</Text>
            <Text style={styles.body}>
              Hoqrux is local-first. Your watchlists, episode progress, star ratings, and personal notes are stored locally on your device. If you choose to create an account, your email address and tracking records are synced securely to Supabase so your data stays available across devices.
            </Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.heading}>2. No Ads or Trackers</Text>
            <Text style={styles.body}>
              Hoqrux does not contain third-party advertisements, behavioral tracking SDKs, or analytics brokers. We never sell or share your personal viewing history.
            </Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.heading}>3. Third-Party Metadata</Text>
            <Text style={styles.body}>
              Movie and TV artwork, descriptions, and schedules are fetched from The Movie Database (TMDB) and AniList APIs. Hoqrux uses the TMDB API but is not endorsed or certified by TMDB.
            </Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.heading}>4. Notifications</Text>
            <Text style={styles.body}>
              If you enable Release Radar reminders, local notifications are scheduled on your device to alert you when tracked episodes air. You can turn this off anytime in Profile → Settings.
            </Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.heading}>5. Deleting Your Data</Text>
            <Text style={styles.body}>
              You can clear your local watch history or permanently delete your account and all synced cloud data at any time from Profile → Settings.
            </Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.heading}>6. Contact</Text>
            <Text style={styles.body}>
              Hoqrux is published by Larryplanet Labs. Questions or deletion requests can be sent to larryplanetlabs@gmail.com.
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.void,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingVertical: 28,
    paddingHorizontal: 24,
  },
  scrollContentDesktop: {
    paddingVertical: 56,
  },
  container: {
    width: '100%',
  },
  containerDesktop: {
    maxWidth: 640,
    alignSelf: 'center',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 28,
  },
  brandLogo: {
    fontFamily: typography.fontBrand,
    fontSize: 22,
    color: colors.accent,
    letterSpacing: Platform.OS === 'ios' ? 2 : 0,
  },
  backBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 3,
    backgroundColor: colors.surface,
  },
  backBtnText: {
    fontFamily: typography.fontBold,
    fontSize: 11,
    color: colors.textSecondary,
  },
  title: {
    fontFamily: typography.fontBlack,
    fontSize: 28,
    color: colors.textPrimary,
    marginBottom: 6,
  },
  updated: {
    fontFamily: typography.fontMedium,
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: 28,
  },
  section: {
    marginBottom: 22,
  },
  heading: {
    fontFamily: typography.fontBold,
    fontSize: 14,
    color: colors.textPrimary,
    marginBottom: 6,
  },
  body: {
    fontFamily: typography.fontBody,
    fontSize: 13.5,
    lineHeight: 21,
    color: colors.textSecondary,
  },
});
