import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import * as Haptics from '../utils/haptics';
import { showAlert } from '../utils/alerts';
import {
  APP_ICON_PRESETS,
  AppIconId,
  getActiveAppIconId,
  setAppIconById,
} from '../services/appIconService';

export function AppIconPicker() {
  const [selectedId, setSelectedId] = useState<AppIconId>('default');
  const [isUpdating, setIsUpdating] = useState(false);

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
      <Text style={styles.cardTitle}>App Icon</Text>

      <View style={styles.grid}>
        {APP_ICON_PRESETS.map((preset) => {
          const isSelected = selectedId === preset.id;
          return (
            <TouchableOpacity
              key={preset.id}
              style={styles.optionItem}
              onPress={() => handleSelectIcon(preset.id)}
              activeOpacity={0.75}
              disabled={isUpdating}
              accessibilityRole="button"
              accessibilityLabel={`Select ${preset.label} app icon`}
              accessibilityState={{ selected: isSelected }}
            >
              <View style={[styles.iconRing, isSelected && styles.iconRingSelected]}>
                <View style={styles.iconFrame}>
                  <Image
                    source={preset.preview}
                    style={styles.iconImage}
                    contentFit="cover"
                    transition={120}
                  />
                </View>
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
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  cardTitle: {
    fontFamily: typography.fontBold,
    fontSize: 13,
    color: colors.textPrimary,
    letterSpacing: -0.1,
    marginBottom: 14,
  },
  grid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  optionItem: {
    flex: 1,
    alignItems: 'center',
  },
  iconRing: {
    padding: 3,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'transparent',
    marginBottom: 6,
  },
  iconRingSelected: {
    borderColor: colors.textPrimary,
  },
  iconFrame: {
    width: 52,
    height: 52,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderHairline,
    backgroundColor: colors.surfaceElevated,
  },
  iconImage: {
    width: '100%',
    height: '100%',
  },
  optionLabel: {
    fontFamily: typography.fontMedium,
    fontSize: 11,
    color: colors.textMuted,
  },
  optionLabelSelected: {
    fontFamily: typography.fontBold,
    color: colors.textPrimary,
  },
});
