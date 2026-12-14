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
import { AmbientBackground } from '../components/AmbientBackground';

const REGIONS = [
  { code: 'IN', label: 'India' },
  { code: 'US', label: 'United States' },
  { code: 'GB', label: 'United Kingdom' },
  { code: 'JP', label: 'Japan' },
  { code: 'KR', label: 'South Korea' },
  { code: 'FR', label: 'France' },
  { code: 'GLOBAL', label: 'Global' },
];

const HIGHLIGHTS: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  desc: string;
}[] = [
  {
    icon: 'checkmark-circle-outline',
    title: 'Instant episode logging',
    desc: 'Tap any episode to mark progress up to that point.',
  },
  {
    icon: 'calendar-outline',
    title: 'Release radar & Top 10',
    desc: 'Live regional charts, streaming links, and next-episode countdowns.',
  },
  {
    icon: 'eye-off-outline',
    title: 'Zero noise, spoiler-safe',
    desc: 'No ads or social feeds, with optional spoiler protection.',
  },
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
      <AmbientBackground />
      <View style={[styles.container, isDesktop && styles.containerDesktop]}>
        {/* Top Bar: Progress Pills + Skip */}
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
            style={styles.skipPill}
            onPress={finishOnboarding}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            activeOpacity={0.75}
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
              <Text style={styles.brandLogo}>limon</Text>
              <Text style={styles.headline}>
                Track what you watch.{'\n'}Find what comes next.
              </Text>
              <Text style={styles.subtitle}>
                A quiet, minimal logbook for films, series, and anime.
              </Text>

              <View style={styles.cardsList}>
                {HIGHLIGHTS.map((item) => (
                  <View key={item.title} style={styles.featureCard}>
                    <View style={styles.featureIconBadge}>
                      <Ionicons name={item.icon} size={18} color={colors.brandAccent} />
                    </View>
                    <View style={styles.featureTextCol}>
                      <Text style={styles.featureTitle}>{item.title}</Text>
                      <Text style={styles.featureDesc}>{item.desc}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}

          {step === 1 && (
            <View style={styles.stepWrap}>
              <View style={styles.kickerPill}>
                <Text style={styles.stepKicker}>Preferences</Text>
              </View>
              <Text style={styles.headline}>Where are you watching?</Text>
              <Text style={styles.subtitle}>
                Used to tailor Top 10 charts and Where to Watch links for your region.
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
                        <Ionicons name="checkmark" size={14} color={colors.brandAccent} />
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
              <View style={styles.kickerPill}>
                <Text style={styles.stepKicker}>Sync & Backup</Text>
              </View>
              <Text style={styles.headline}>Keep your lists everywhere.</Text>
              <Text style={styles.subtitle}>
                Sign in to sync your watchlists and episode progress across devices, or jump straight in as a guest — everything saves locally either way.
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
                  <Text style={styles.primaryBtnText}>Sign In or Create Account</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={finishOnboarding}
                  activeOpacity={0.8}
                >
                  <Text style={styles.secondaryBtnText}>Continue as Guest</Text>
                  <Ionicons name="arrow-forward" size={16} color={colors.textPrimary} />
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
                accessibilityLabel="Back"
              >
                <Ionicons name="arrow-back" size={18} color={colors.textPrimary} />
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
              <Text style={styles.nextBtnText}>Continue</Text>
              <Ionicons name="arrow-forward" size={16} color="#09090C" />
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
    paddingHorizontal: 22,
    paddingBottom: 22,
  },
  containerDesktop: {
    maxWidth: 500,
    width: '100%',
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Platform.OS === 'web' ? 16 : 10,
    paddingBottom: 12,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 6,
    borderRadius: 999,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dotActive: {
    width: 24,
    backgroundColor: colors.brandAccent,
    borderColor: colors.brandAccent,
  },
  skipPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  skipText: {
    fontFamily: typography.fontSemiBold,
    fontSize: 12,
    color: colors.textSecondary,
    includeFontPadding: false,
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
    fontFamily: typography.fontLogo,
    fontSize: 48,
    color: colors.brandAccent,
    letterSpacing: 0.4,
    marginBottom: 14,
  },
  kickerPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(159, 232, 112, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(159, 232, 112, 0.25)',
    marginBottom: 14,
  },
  stepKicker: {
    fontFamily: typography.fontBold,
    fontSize: 11,
    color: colors.brandAccent,
    letterSpacing: 0.5,
    includeFontPadding: false,
  },
  headline: {
    fontFamily: typography.fontBold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.4,
    color: colors.textPrimary,
    marginBottom: 10,
  },
  subtitle: {
    fontFamily: typography.fontBody,
    fontSize: 14,
    lineHeight: 21,
    color: colors.textSecondary,
    marginBottom: 24,
  },
  cardsList: {
    gap: 10,
  },
  featureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  featureIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: 'rgba(159, 232, 112, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(159, 232, 112, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTextCol: {
    flex: 1,
  },
  featureTitle: {
    fontFamily: typography.fontBold,
    fontSize: 13.5,
    color: colors.textPrimary,
    marginBottom: 2,
  },
  featureDesc: {
    fontFamily: typography.fontBody,
    fontSize: 12,
    lineHeight: 17,
    color: colors.textMuted,
  },
  regionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 18,
  },
  regionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  regionChipActive: {
    borderColor: 'rgba(159, 232, 112, 0.35)',
    backgroundColor: 'rgba(159, 232, 112, 0.12)',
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
    padding: 15,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  spoilerCardActive: {
    borderColor: 'rgba(159, 232, 112, 0.3)',
  },
  spoilerLeft: {
    flex: 1,
    marginRight: 12,
  },
  spoilerTitle: {
    fontFamily: typography.fontBold,
    fontSize: 13.5,
    color: colors.textPrimary,
    marginBottom: 2,
  },
  spoilerSub: {
    fontFamily: typography.fontBody,
    fontSize: 11.5,
    color: colors.textMuted,
  },
  togglePill: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  togglePillActive: {
    backgroundColor: colors.brandAccent,
    borderColor: colors.brandAccent,
  },
  togglePillText: {
    fontFamily: typography.fontBold,
    fontSize: 10.5,
    color: colors.textMuted,
    includeFontPadding: false,
  },
  togglePillTextActive: {
    color: '#09090C',
  },
  authChoices: {
    gap: 10,
  },
  primaryBtn: {
    backgroundColor: colors.brandAccent,
    height: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontFamily: typography.fontBold,
    fontSize: 14,
    color: '#09090C',
  },
  secondaryBtn: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    height: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: {
    fontFamily: typography.fontBold,
    fontSize: 14,
    color: colors.textPrimary,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 12,
  },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtn: {
    flex: 1,
    flexDirection: 'row',
    height: 48,
    borderRadius: 999,
    backgroundColor: colors.brandAccent,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  nextBtnText: {
    fontFamily: typography.fontBold,
    fontSize: 14,
    color: '#09090C',
  },
});
