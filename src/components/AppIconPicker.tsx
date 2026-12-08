import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import * as Haptics from '../utils/haptics';
import { showAlert } from '../utils/alerts';
import {
  APP_ICON_PRESETS,
  AppIconId,
  getActiveAppIconId,
  setAppIconById,
  supportsNativeAppIconSwitch,
} from '../services/appIconService';

export function AppIconPicker() {
  const [selectedId, setSelectedId] = useState<AppIconId>('default');
  const [isUpdating, setIsUpdating] = useState(false);
  const nativeSupported = supportsNativeAppIconSwitch();

  useEffect(() => {
    let mounted = true;
    getActiveAppIconId().then((id) => {
      if (mounted) setSelectedId(id);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleSelectIcon = async (iconId: AppIconId) => {
    if (isUpdating || iconId === selectedId) return;
    Haptics.selectionAsync();
    const prevId = selectedId;
    setSelectedId(iconId);
    setIsUpdating(true);

    try {
      const result = await setAppIconById(iconId);
      if (result.appliedNatively) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (error) {
      setSelectedId(prevId);
      const msg = error instanceof Error ? error.message : 'Unable to switch app icon.';
      showAlert('App Icon Error', msg);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.cardTitle}>HOME SCREEN ICON</Text>
        <View style={[styles.modeBadge, nativeSupported && styles.modeBadgeLive]}>
          <Text style={[styles.modeBadgeText, nativeSupported && styles.modeBadgeTextLive]}>
            {nativeSupported ? 'LIVE' : 'PREVIEW'}
          </Text>
        </View>
      </View>

      <View style={styles.grid}>
        {APP_ICON_PRESETS.map((preset) => {
          const isSelected = selectedId === preset.id;
          return (
            <TouchableOpacity
              key={preset.id}
              style={[styles.optionItem, isSelected && styles.optionItemSelected]}
              onPress={() => handleSelectIcon(preset.id)}
              activeOpacity={0.75}
              disabled={isUpdating}
              accessibilityRole="button"
              accessibilityLabel={`Select ${preset.label} app icon`}
              accessibilityState={{ selected: isSelected }}
            >
              <View style={[styles.iconFrame, isSelected && styles.iconFrameSelected]}>
                <Image
                  source={preset.preview}
                  style={styles.iconImage}
                  contentFit="cover"
                  transition={120}
                />
                {isSelected && (
                  <View style={styles.checkBadge}>
                    <Ionicons name="checkmark" size={10} color={colors.swissWhite} />
                  </View>
                )}
              </View>
              <Text
                style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}
                numberOfLines={1}
              >
                {preset.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    padding: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardTitle: {
    fontFamily: typography.fontBold,
    fontSize: 12,
    color: colors.textPrimary,
    letterSpacing: 0.9,
  },
  modeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: colors.borderLight,
    backgroundColor: colors.surfaceElevated,
  },
  modeBadgeLive: {
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSubtle,
  },
  modeBadgeText: {
    fontFamily: typography.fontBold,
    fontSize: 9,
    color: colors.textMuted,
    letterSpacing: 0.8,
  },
  modeBadgeTextLive: {
    color: colors.accent,
  },
  grid: {
    flexDirection: 'row',
    gap: 8,
  },
  optionItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    backgroundColor: colors.surfaceElevated,
  },
  optionItemSelected: {
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSubtle,
  },
  iconFrame: {
    width: 48,
    height: 48,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginBottom: 7,
    position: 'relative',
  },
  iconFrameSelected: {
    borderColor: colors.accent,
    borderWidth: 1.5,
  },
  iconImage: {
    width: '100%',
    height: '100%',
  },
  checkBadge: {
    position: 'absolute',
    right: 3,
    bottom: 3,
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionLabel: {
    fontFamily: typography.fontBold,
    fontSize: 9,
    color: colors.textSecondary,
    letterSpacing: 0.6,
  },
  optionLabelSelected: {
    color: colors.textPrimary,
  },
});
