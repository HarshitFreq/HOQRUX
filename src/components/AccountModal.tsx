import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from '../utils/haptics';
import { confirmAction } from '../utils/alerts';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { useAuth } from '../context/AuthContext';
import { useTracking } from '../context/TrackingContext';

const COLOR_CARDINAL = '#EF4444';

interface AccountModalProps {
  visible: boolean;
  onClose: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({ visible, onClose }) => {
  const {
    user,
    isAuthenticated,
    signIn,
    signUp,
    signOut,
  } = useAuth();

  const { tracking, stats, watchlists, refreshTracking } = useTracking();

  const [activeTab, setActiveTab] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [username, setUsername] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const resetForm = () => {
    setEmail('');
    setPassword('');
    setUsername('');
    setErrorMsg(null);
  };

  const handleSignIn = async () => {
    setErrorMsg(null);
    if (!email || !password) {
      setErrorMsg('Please enter both email and password.');
      return;
    }

    setIsSubmitting(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const res = await signIn(email, password);
    setIsSubmitting(false);

    if (res.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refreshTracking();
      resetForm();
      onClose();
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setErrorMsg(res.error || 'Sign in failed. Check your credentials.');
    }
  };

  const handleSignUp = async () => {
    setErrorMsg(null);
    if (!email || !password) {
      setErrorMsg('Please enter your email and password.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setIsSubmitting(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const res = await signUp(email, password, username);
    setIsSubmitting(false);

    if (res.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refreshTracking();
      resetForm();
      onClose();
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setErrorMsg(res.error || 'Unable to create account.');
    }
  };

  const handleSignOut = () => {
    confirmAction({
      title: 'SIGN OUT',
      message: 'Your watchlists and viewing history remain safely backed up in your account. You can sign back in anytime to restore them.',
      confirmText: 'SIGN OUT',
      destructive: true,
      onConfirm: async () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        await signOut();
        await refreshTracking();
        onClose();
      },
    });
  };

  const isIOS =
    Platform.OS === 'ios' ||
    (Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      /iPhone|iPad|iPod/i.test(navigator.userAgent || ''));

  return (
    <Modal visible={visible} animationType="fade" transparent={true} onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={isIOS ? 'padding' : undefined}
      >
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.headerTitle}>Account</Text>
              <Text style={styles.headerSubtitle}>
                {isAuthenticated
                  ? 'Cloud backup active'
                  : 'Sign in to sync across all devices'}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <Ionicons name="close" size={18} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scrollArea} showsVerticalScrollIndicator={false}>
            {/* Authenticated View */}
            {isAuthenticated ? (
              <View style={styles.authenticatedBox}>
                {/* User Profile Card - Pure Typography, No Logo */}
                <View style={styles.userCard}>
                  <View style={styles.userInfo}>
                    <Text style={styles.userName}>{user.username || 'USER'}</Text>
                    <Text style={styles.userEmail}>{user.email}</Text>
                  </View>
                </View>

                {/* Account Metrics Bar */}
                <View style={styles.metricsBar}>
                  <View style={styles.metricItem}>
                    <Text style={styles.metricVal}>
                      {Object.keys(tracking || {}).length}
                    </Text>
                    <Text style={styles.metricLbl}>TITLES</Text>
                  </View>
                  <View style={styles.metricDivider} />
                  <View style={styles.metricItem}>
                    <Text style={styles.metricVal}>{watchlists.length}</Text>
                    <Text style={styles.metricLbl}>LISTS</Text>
                  </View>
                  <View style={styles.metricDivider} />
                  <View style={styles.metricItem}>
                    <Text style={styles.metricVal}>
                      {(stats?.totalMoviesWatched ?? 0) + (stats?.totalEpisodesWatched ?? 0)}
                    </Text>
                    <Text style={styles.metricLbl}>LOGS</Text>
                  </View>
                </View>

                {/* Sign Out Button */}
                <TouchableOpacity style={styles.logoutBtn} onPress={handleSignOut} activeOpacity={0.7}>
                  <Ionicons name="log-out-outline" size={16} color={COLOR_CARDINAL} style={{ marginRight: 8 }} />
                  <Text style={styles.logoutBtnText}>Sign Out</Text>
                </TouchableOpacity>
              </View>
            ) : (
              /* Logged Out / Guest View (Sign In & Sign Up) */
              <View style={styles.unauthBox}>
                {/* Segment Tabs */}
                <View style={styles.segmentRow}>
                  <TouchableOpacity
                    style={[styles.segmentTab, activeTab === 'signin' && styles.segmentTabActive]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setActiveTab('signin');
                      setErrorMsg(null);
                    }}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.segmentTabText, activeTab === 'signin' && styles.segmentTabTextActive]}>
                      Sign In
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.segmentTab, activeTab === 'signup' && styles.segmentTabActive]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setActiveTab('signup');
                      setErrorMsg(null);
                    }}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.segmentTabText, activeTab === 'signup' && styles.segmentTabTextActive]}>
                      Create Account
                    </Text>
                  </TouchableOpacity>
                </View>

                {errorMsg && (
                  <View style={styles.errorBanner}>
                    <Ionicons name="alert-circle" size={14} color={COLOR_CARDINAL} style={{ marginRight: 6 }} />
                    <Text style={styles.errorText}>{errorMsg}</Text>
                  </View>
                )}

                {/* Username Input (Only on Sign Up) */}
                {activeTab === 'signup' && (
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Username</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="e.g. cinemabuff"
                      placeholderTextColor={colors.textMuted}
                      value={username}
                      onChangeText={setUsername}
                      autoCapitalize="none"
                    />
                  </View>
                )}

                {/* Email Input */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Email</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="you@domain.com"
                    placeholderTextColor={colors.textMuted}
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>

                {/* Password Input with Visibility Toggle */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Password</Text>
                  <View style={styles.passwordRow}>
                    <TextInput
                      style={styles.passwordInput}
                      placeholder="••••••••"
                      placeholderTextColor={colors.textMuted}
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPassword}
                    />
                    <TouchableOpacity
                      style={styles.eyeBtn}
                      onPress={() => setShowPassword(!showPassword)}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={18}
                        color={colors.textMuted}
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Submit Button */}
                <TouchableOpacity
                  style={[styles.submitBtn, isSubmitting && styles.submitBtnDisabled]}
                  onPress={activeTab === 'signin' ? handleSignIn : handleSignUp}
                  activeOpacity={0.7}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <ActivityIndicator size="small" color="#09090C" />
                  ) : (
                    <Text style={styles.submitBtnText}>
                      {activeTab === 'signin' ? 'Sign In' : 'Create Account'}
                    </Text>
                  )}
                </TouchableOpacity>

                {/* Feature Highlights Card */}
                <View style={styles.featuresCard}>
                  <View style={styles.featureItem}>
                    <Ionicons name="checkmark-circle-outline" size={15} color={colors.brandAccent} style={{ marginRight: 8 }} />
                    <Text style={styles.featureText}>Automatic cross-device cloud sync</Text>
                  </View>
                  <View style={styles.featureItem}>
                    <Ionicons name="checkmark-circle-outline" size={15} color={colors.brandAccent} style={{ marginRight: 8 }} />
                    <Text style={styles.featureText}>Safe backup for all watchlists & logs</Text>
                  </View>
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 5, 7, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    maxHeight: '85%',
    paddingBottom: 20,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
  },
  headerTitle: {
    color: colors.textPrimary,
    fontFamily: typography.fontBold,
    fontSize: 18,
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    color: colors.textMuted,
    fontFamily: typography.fontBody,
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollArea: {
    paddingHorizontal: 20,
    paddingTop: 4,
  },

  // Authenticated Profile Styles
  authenticatedBox: {
    gap: 14,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 16,
  },
  avatar: {
    width: 48,
    height: 48,
    backgroundColor: '#161622',
    borderWidth: 1,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarText: {
    color: colors.accent,
    fontFamily: typography.fontBlack,
    fontSize: 20,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    color: colors.textPrimary,
    fontFamily: typography.fontBold,
    fontSize: 15,
    letterSpacing: 0.5,
  },
  userEmail: {
    color: colors.textSecondary,
    fontFamily: typography.fontBody,
    fontSize: 12,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 8,
    marginRight: 6,
  },
  badgeText: {
    color: colors.textMuted,
    fontFamily: typography.fontBold,
    fontSize: 9,
    letterSpacing: 1,
  },

  // Metrics Bar
  metricsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingVertical: 14,
  },
  metricItem: {
    flex: 1,
    alignItems: 'center',
  },
  metricVal: {
    color: colors.textPrimary,
    fontFamily: typography.fontBlack,
    fontSize: 18,
  },
  metricLbl: {
    color: colors.textMuted,
    fontFamily: typography.fontBold,
    fontSize: 9,
    letterSpacing: 1.2,
    marginTop: 3,
  },
  metricDivider: {
    width: 1,
    height: 24,
    backgroundColor: colors.border,
  },

  // Sync Button
  syncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingVertical: 14,
  },
  syncBtnText: {
    color: colors.textPrimary,
    fontFamily: typography.fontBold,
    fontSize: 13,
  },

  // Logout Button
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.28)',
    borderRadius: 999,
    height: 46,
  },
  logoutBtnText: {
    color: COLOR_CARDINAL,
    fontFamily: typography.fontBold,
    fontSize: 13,
  },

  // Unauthenticated / Login Form Styles
  unauthBox: {
    gap: 14,
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    padding: 3,
    gap: 2,
  },
  segmentTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 999,
    alignItems: 'center',
  },
  segmentTabActive: {
    backgroundColor: colors.surface,
  },
  segmentTabText: {
    color: colors.textMuted,
    fontFamily: typography.fontMedium,
    fontSize: 12.5,
  },
  segmentTabTextActive: {
    fontFamily: typography.fontBold,
    color: colors.textPrimary,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    borderRadius: 12,
    padding: 10,
  },
  errorText: {
    color: COLOR_CARDINAL,
    fontFamily: typography.fontBody,
    fontSize: 12,
    flex: 1,
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    color: colors.textSecondary,
    fontFamily: typography.fontSemiBold,
    fontSize: 12,
  },
  input: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    color: colors.textPrimary,
    fontFamily: typography.fontBody,
    fontSize: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
  },
  passwordInput: {
    flex: 1,
    color: colors.textPrimary,
    fontFamily: typography.fontBody,
    fontSize: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  eyeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  submitBtn: {
    backgroundColor: colors.brandAccent,
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  submitBtnText: {
    color: '#09090C',
    fontFamily: typography.fontBold,
    fontSize: 14,
  },
  featuresCard: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 14,
    gap: 8,
    marginTop: 2,
  },
  featuresTitle: {
    color: colors.textMuted,
    fontFamily: typography.fontBold,
    fontSize: 9,
    letterSpacing: 1,
    marginBottom: 4,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  featureText: {
    color: colors.textSecondary,
    fontFamily: typography.fontBody,
    fontSize: 12,
  },
});
