import React, { useEffect, useState, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import * as Haptics from '../utils/haptics';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { registerAlertHandler, AlertRequest } from '../utils/alerts';
import { useThemeAccent } from './ThemeContext';

export const AlertProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { theme } = useThemeAccent();
  const [queue, setQueue] = useState<AlertRequest[]>([]);
  const active = queue[0] || null;

  useEffect(() => {
    registerAlertHandler((req) => {
      setQueue((prev) => [...prev, req]);
    });
    return () => {
      registerAlertHandler(null);
    };
  }, []);

  const dismissCurrent = useCallback(() => {
    setQueue((prev) => prev.slice(1));
  }, []);

  const handleCancel = () => {
    if (!active) return;
    Haptics.selectionAsync();
    const cb = active.onCancel;
    dismissCurrent();
    cb?.();
  };

  const handleConfirm = () => {
    if (!active) return;
    Haptics.impactAsync(
      active.destructive
        ? Haptics.ImpactFeedbackStyle.Medium
        : Haptics.ImpactFeedbackStyle.Light
    );
    const cb = active.onConfirm;
    dismissCurrent();
    void cb?.();
  };

  return (
    <>
      {children}
      <Modal
        visible={Boolean(active)}
        transparent
        animationType="fade"
        onRequestClose={active?.mode === 'confirm' ? handleCancel : handleConfirm}
      >
        <TouchableOpacity
          style={styles.overlay}
          activeOpacity={1}
          onPress={active?.mode === 'confirm' ? handleCancel : handleConfirm}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
            style={styles.card}
          >
            {active && (
              <>
                <View style={styles.titleRow}>
                  <View
                    style={[
                      styles.accentDot,
                      active.destructive && styles.accentDotDestructive,
                    ]}
                  />
                  <Text style={styles.title}>{active.title}</Text>
                </View>

                {active.message ? (
                  <Text style={styles.message}>{active.message}</Text>
                ) : null}

                <View style={styles.actionsRow}>
                  {active.mode === 'confirm' && (
                    <TouchableOpacity
                      style={styles.cancelBtn}
                      onPress={handleCancel}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.cancelText}>
                        {active.cancelText || 'Cancel'}
                      </Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={[
                      styles.confirmBtn,
                      active.destructive
                        ? styles.confirmBtnDestructive
                        : styles.confirmBtnDefault,
                      { backgroundColor: theme.accent },
                    ]}
                    onPress={handleConfirm}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.confirmText, { color: theme.accentOnSolid }]}>
                      {active.confirmText || (active.mode === 'confirm' ? 'Confirm' : 'OK')}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 5, 7, 0.86)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 350,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: 4,
    padding: 18,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  accentDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.textPrimary,
  },
  accentDotDestructive: {
    backgroundColor: colors.accent,
  },
  title: {
    flex: 1,
    fontFamily: typography.fontBlack,
    fontSize: 14,
    color: colors.textPrimary,
    letterSpacing: 0.3,
  },
  message: {
    fontFamily: typography.fontBody,
    fontSize: 12.5,
    lineHeight: 18.5,
    color: colors.textSecondary,
    marginBottom: 18,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 3,
  },
  cancelText: {
    fontFamily: typography.fontBold,
    fontSize: 12,
    color: colors.textSecondary,
  },
  confirmBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 3,
  },
  confirmBtnDefault: {
    backgroundColor: colors.accent,
  },
  confirmBtnDestructive: {
    backgroundColor: colors.accent,
  },
  confirmText: {
    fontFamily: typography.fontBlack,
    fontSize: 12,
    color: '#FFFFFF',
  },
});
