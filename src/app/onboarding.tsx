import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Haptics from '../utils/haptics';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { storageService } from '../services/storage';
import { useTracking } from '../context/TrackingContext';
import { useAuth } from '../context/AuthContext';
import { AccountModal } from '../components/AccountModal';

const REGIONS = [
  { code: 'IN', label: 'India' },
  { code: 'US', label: 'United States' },
  { code: 'GB', label: 'United Kingdom' },
  { code: 'JP', label: 'Japan' },
  { code: 'KR', label: 'South Korea' },
  { code: 'FR', label: 'France' },
  { code: 'GLOBAL', label: 'Global' },
];

export default function OnboardingScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && windowWidth >= 768;
  const { spoilerFreeMode, toggleSpoilerFreeMode } = useTracking();
  const { isAuthenticated } = useAuth();

  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [selectedRegion, setSelectedRegion] = useState('IN');
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);

  useEffect(() => {
    storageService.getTop10Region().then((saved) => {
      if (saved && saved !== 'GLOBAL') {
        setSelectedRegion(saved);
      }
    });
  }, []);

  const finishOnboarding = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await storageService.setTop10Region(selectedRegion);
    await storageService.setOnboardingCompleted(true);
    router.replace('/(tabs)');
  };

  // If user signs in via AccountModal during Step 3, automatically enter the app
  useEffect(() => {
    if (isAuthenticated && step === 2 && isAccountModalOpen) {
      storageService.setTop10Region(selectedRegion).then(() => {
        storageService.setOnboardingCompleted(true).then(() => {
          router.replace('/(tabs)');
        });
      });
    }
  }, [isAuthenticated, step, isAccountModalOpen, selectedRegion]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <View style={[styles.container, isDesktop && styles.containerDesktop]}>
        {/* Top Bar: Progress Dots + Skip */}
        <View style={styles.topBar}>
          <View style={styles.dotsRow}>
            {[0, 1, 2].map((idx) => (
              <View
                key={idx}
                style={[styles.dot, step === idx && styles.dotActive]}
              />
            ))}
          </View>

          <TouchableOpacity
            onPress={finishOnboarding}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            activeOpacity={0.7}
          >
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        </View>

        {/* Step Content */}
        <ScrollView
          style={styles.bodyScroll}
          contentContainerStyle={styles.bodyContent}
          showsVerticalScrollIndicator={false}
        >
          {step === 0 && (
            <View style={styles.stepWrap}>
              <Text style={styles.brandLogo}>HOQRUX</Text>
              <Text style={styles.headline}>
                Track what you watch.{'\n'}Find what to watch next.
              </Text>
              <Text style={styles.subtitle}>
                A quiet, pitch-black notebook for movies, series, and anime.
              </Text>

              <View style={styles.pointsList}>
                <View style={styles.pointRow}>
                  <Ionicons name="checkmark-circle-outline" size={17} color={colors.accent} />
                  <Text style={styles.pointText}>
                    Tap any episode to log progress up to that point
                  </Text>
                </View>
                <View style={styles.pointRow}>
                  <Ionicons name="star-outline" size={17} color={colors.accent} />
                  <Text style={styles.pointText}>
                    IMDb ratings, streaming links, and release countdowns
                  </Text>
                </View>
                <View style={styles.pointRow}>
                  <Ionicons name="eye-off-outline" size={17} color={colors.accent} />
                  <Text style={styles.pointText}>
                    Zero ads, zero social feeds, and optional spoiler protection
                  </Text>
                </View>
              </View>
            </View>
          )}

          {step === 1 && (
            <View style={styles.stepWrap}>
              <Text style={styles.stepKicker}>Preferences</Text>
              <Text style={styles.headline}>Where are you watching?</Text>
              <Text style={styles.subtitle}>
                Used to show accurate Top 10 lists and Where to Watch links in your region.
              </Text>

              <View style={styles.regionGrid}>
                {REGIONS.map((reg) => {
                  const active = selectedRegion === reg.code;
                  return (
                    <TouchableOpacity
                      key={reg.code}
                      style={[styles.regionChip, active && styles.regionChipActive]}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setSelectedRegion(reg.code);
                      }}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.regionChipText, active && styles.regionChipTextActive]}>
                        {reg.label}
                      </Text>
                      {active && (
                        <Ionicons name="checkmark" size={14} color={colors.accent} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Spoiler-Free Toggle */}
              <TouchableOpacity
                style={[styles.spoilerCard, spoilerFreeMode && styles.spoilerCardActive]}
                onPress={() => {
                  Haptics.selectionAsync();
                  toggleSpoilerFreeMode();
                }}
                activeOpacity={0.8}
              >
                <View style={styles.spoilerLeft}>
                  <Text style={styles.spoilerTitle}>Spoiler-Free Mode</Text>
                  <Text style={styles.spoilerSub}>
                    Hide unwatched episode titles and thumbnails
                  </Text>
                </View>
                <View style={[styles.togglePill, spoilerFreeMode && styles.togglePillActive]}>
                  <Text style={[styles.togglePillText, spoilerFreeMode && styles.togglePillTextActive]}>
                    {spoilerFreeMode ? 'ON' : 'OFF'}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          )}

          {step === 2 && (
            <View style={styles.stepWrap}>
              <Text style={styles.stepKicker}>Sync & Backup</Text>
              <Text style={styles.headline}>Keep your lists everywhere.</Text>
              <Text style={styles.subtitle}>
                Sign in to sync your watchlists and episode progress across devices, or start right away as a guest — everything saves locally either way.
              </Text>

              <View style={styles.authChoices}>
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setIsAccountModalOpen(true);
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={styles.primaryBtnText}>Sign In / Create Account</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={finishOnboarding}
                  activeOpacity={0.8}
                >
                  <Text style={styles.secondaryBtnText}>Continue as Guest →</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>

        {/* Bottom Navigation Button (Steps 0 & 1) */}
        {step < 2 && (
          <View style={styles.footer}>
            {step > 0 && (
              <TouchableOpacity
                style={styles.backBtn}
                onPress={() => {
                  Haptics.selectionAsync();
                  setStep((prev) => (prev === 1 ? 0 : 1));
                }}
                activeOpacity={0.75}
              >
                <Ionicons name="arrow-back" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.nextBtn}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setStep((prev) => (prev === 0 ? 1 : 2));
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.nextBtnText}>Continue →</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <AccountModal
        visible={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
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
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  containerDesktop: {
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Platform.OS === 'web' ? 16 : 10,
    paddingBottom: 16,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 16,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: colors.borderLight,
  },
  dotActive: {
    width: 28,
    backgroundColor: colors.accent,
  },
  skipText: {
    fontFamily: typography.fontBold,
    fontSize: 12.5,
    color: colors.textMuted,
  },
  bodyScroll: {
    flex: 1,
  },
  bodyContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 16,
  },
  stepWrap: {
    width: '100%',
  },
  brandLogo: {
    fontFamily: typography.fontBrand,
    fontSize: 28,
    color: colors.accent,
    letterSpacing: Platform.OS === 'ios' ? 2 : 0,
    marginBottom: 22,
  },
  stepKicker: {
    fontFamily: typography.fontBold,
    fontSize: 11,
    color: colors.accent,
    letterSpacing: 1,
    marginBottom: 10,
  },
  headline: {
    fontFamily: typography.fontBlack,
    fontSize: 30,
    lineHeight: 35,
    color: colors.textPrimary,
    marginBottom: 12,
  },
  subtitle: {
    fontFamily: typography.fontBody,
    fontSize: 14,
    lineHeight: 21,
    color: colors.textSecondary,
    marginBottom: 26,
  },
  pointsList: {
    gap: 14,
  },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pointText: {
    flex: 1,
    fontFamily: typography.fontMedium,
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.textPrimary,
  },
  regionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  regionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 13,
    borderRadius: 4,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  regionChipActive: {
    borderColor: colors.accentBorder,
    backgroundColor: 'rgba(255, 42, 42, 0.1)',
  },
  regionChipText: {
    fontFamily: typography.fontMedium,
    fontSize: 12.5,
    color: colors.textSecondary,
  },
  regionChipTextActive: {
    fontFamily: typography.fontBold,
    color: colors.textPrimary,
  },
  spoilerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 4,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  spoilerCardActive: {
    borderColor: colors.accentBorder,
  },
  spoilerLeft: {
    flex: 1,
    marginRight: 12,
  },
  spoilerTitle: {
    fontFamily: typography.fontBold,
    fontSize: 13,
    color: colors.textPrimary,
    marginBottom: 2,
  },
  spoilerSub: {
    fontFamily: typography.fontBody,
    fontSize: 11.5,
    color: colors.textMuted,
  },
  togglePill: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 3,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  togglePillActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  togglePillText: {
    fontFamily: typography.fontBold,
    fontSize: 10.5,
    color: colors.textMuted,
  },
  togglePillTextActive: {
    color: '#FFFFFF',
  },
  authChoices: {
    gap: 10,
  },
  primaryBtn: {
    backgroundColor: colors.accent,
    paddingVertical: 14,
    borderRadius: 4,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontFamily: typography.fontBlack,
    fontSize: 13,
    color: '#FFFFFF',
  },
  secondaryBtn: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingVertical: 14,
    borderRadius: 4,
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontFamily: typography.fontBold,
    fontSize: 13,
    color: colors.textPrimary,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 12,
  },
  backBtn: {
    width: 46,
    height: 46,
    borderRadius: 4,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtn: {
    flex: 1,
    height: 46,
    borderRadius: 4,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtnText: {
    fontFamily: typography.fontBlack,
    fontSize: 13,
    color: '#FFFFFF',
  },
});
