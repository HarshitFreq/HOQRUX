import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Platform,
} from 'react-native';
import Svg, { Rect, Circle, Path, Line } from 'react-native-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from '../utils/haptics';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

const AVATAR_STORAGE_KEY = '@hoqrux_profile_avatar_id';

export type AvatarId =
  | 'classic-smile'
  | 'cinephile-shades'
  | 'noir-detective'
  | 'popcorn-wink'
  | 'scifi-visor'
  | 'anime-spirit'
  | 'director-beret'
  | 'limon-smile';

export interface AvatarPreset {
  id: AvatarId;
  label: string;
  bg: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  { id: 'classic-smile', label: 'Classic', bg: '#262632' },
  { id: 'cinephile-shades', label: 'Shades', bg: '#8B2635' },
  { id: 'noir-detective', label: 'Noir', bg: '#181820' },
  { id: 'popcorn-wink', label: 'Wink', bg: '#B4691E' },
  { id: 'scifi-visor', label: 'Sci-Fi', bg: '#28385E' },
  { id: 'anime-spirit', label: 'Spirit', bg: '#24543E' },
  { id: 'director-beret', label: 'Auteur', bg: '#483028' },
  { id: 'limon-smile', label: 'Limon', bg: '#151A14' },
];

export async function getSavedAvatarId(): Promise<AvatarId> {
  try {
    const val = await AsyncStorage.getItem(AVATAR_STORAGE_KEY);
    if (val && AVATAR_PRESETS.some((p) => p.id === val)) {
      return val as AvatarId;
    }
  } catch {
    // Ignore storage error
  }
  return 'classic-smile';
}

export async function saveAvatarId(id: AvatarId): Promise<void> {
  try {
    await AsyncStorage.setItem(AVATAR_STORAGE_KEY, id);
  } catch {
    // Ignore storage error
  }
}

interface ProfileAvatarProps {
  avatarId: AvatarId;
  size?: number;
  borderRadius?: number;
}

export const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
  avatarId,
  size = 48,
  borderRadius = 10,
}) => {
  const preset = AVATAR_PRESETS.find((p) => p.id === avatarId) || AVATAR_PRESETS[0];

  const renderArtwork = () => {
    switch (preset.id) {
      case 'cinephile-shades':
        return (
          <>
            <Rect x="16" y="34" width="28" height="16" rx="5" fill="#09090C" />
            <Rect x="56" y="34" width="28" height="16" rx="5" fill="#09090C" />
            <Line x1="44" y1="40" x2="56" y2="40" stroke="#09090C" strokeWidth="4" />
            <Line x1="20" y1="39" x2="27" y2="39" stroke="rgba(255,255,255,0.45)" strokeWidth="2.5" strokeLinecap="round" />
            <Line x1="60" y1="39" x2="67" y2="39" stroke="rgba(255,255,255,0.45)" strokeWidth="2.5" strokeLinecap="round" />
            <Path d="M 32 66 Q 50 78 68 64" stroke="#F4F4F6" strokeWidth="5" strokeLinecap="round" fill="none" />
          </>
        );
      case 'noir-detective':
        return (
          <>
            <Path d="M 14 34 L 86 34 L 74 22 L 26 22 Z" fill="#09090C" />
            <Rect x="28" y="14" width="44" height="10" rx="3" fill="#09090C" />
            <Rect x="28" y="21" width="44" height="3" fill="#C4C4CE" opacity="0.55" />
            <Circle cx="34" cy="48" r="4.5" fill="#F4F4F6" />
            <Circle cx="66" cy="48" r="4.5" fill="#F4F4F6" />
            <Line x1="37" y1="68" x2="63" y2="66" stroke="#F4F4F6" strokeWidth="4.5" strokeLinecap="round" />
          </>
        );
      case 'popcorn-wink':
        return (
          <>
            <Circle cx="33" cy="40" r="5.5" fill="#F4F4F6" />
            <Path d="M 59 41 Q 67 34 75 41" stroke="#F4F4F6" strokeWidth="5" strokeLinecap="round" fill="none" />
            <Circle cx="24" cy="54" r="4.5" fill="rgba(255,255,255,0.22)" />
            <Circle cx="76" cy="54" r="4.5" fill="rgba(255,255,255,0.22)" />
            <Path d="M 31 61 Q 50 79 69 61" stroke="#F4F4F6" strokeWidth="5.5" strokeLinecap="round" fill="none" />
          </>
        );
      case 'scifi-visor':
        return (
          <>
            <Rect x="16" y="33" width="68" height="18" rx="9" fill="#09090C" />
            <Rect x="22" y="38" width="56" height="8" rx="4" fill="#67E8F9" />
            <Path d="M 35 67 Q 50 75 65 67" stroke="#F4F4F6" strokeWidth="4.5" strokeLinecap="round" fill="none" />
          </>
        );
      case 'anime-spirit':
        return (
          <>
            <Rect x="12" y="23" width="76" height="9" rx="4" fill="#09090C" />
            <Circle cx="50" cy="27.5" r="3.5" fill="#F4F4F6" />
            <Circle cx="32" cy="46" r="6" fill="#F4F4F6" />
            <Circle cx="68" cy="46" r="6" fill="#F4F4F6" />
            <Circle cx="33" cy="45" r="2.2" fill="#09090C" />
            <Circle cx="69" cy="45" r="2.2" fill="#09090C" />
            <Path d="M 36 66 Q 50 76 64 66" stroke="#F4F4F6" strokeWidth="4.5" strokeLinecap="round" fill="none" />
          </>
        );
      case 'director-beret':
        return (
          <>
            <Path d="M 20 28 Q 50 10 82 26 Q 72 34 22 32 Z" fill="#09090C" />
            <Line x1="48" y1="15" x2="54" y2="11" stroke="#09090C" strokeWidth="4" strokeLinecap="round" />
            <Circle cx="34" cy="45" r="5" fill="#F4F4F6" />
            <Circle cx="66" cy="45" r="5" fill="#F4F4F6" />
            <Path d="M 32 64 Q 42 58 50 64 Q 58 58 68 64" stroke="#F4F4F6" strokeWidth="4.5" strokeLinecap="round" fill="none" />
          </>
        );
      case 'limon-smile':
        return (
          <>
            <Circle cx="33" cy="40" r="5.5" fill="#9FE870" />
            <Circle cx="67" cy="40" r="5.5" fill="#9FE870" />
            <Path d="M 29 60 Q 52 79 72 58" stroke="#9FE870" strokeWidth="5.5" strokeLinecap="round" fill="none" />
          </>
        );
      case 'classic-smile':
      default:
        return (
          <>
            <Circle cx="33" cy="40" r="5.5" fill="#F4F4F6" />
            <Circle cx="67" cy="40" r="5.5" fill="#F4F4F6" />
            <Path d="M 28 60 Q 52 79 73 58" stroke="#F4F4F6" strokeWidth="5.5" strokeLinecap="round" fill="none" />
          </>
        );
    }
  };

  return (
    <View style={[styles.avatarBox, { width: size, height: size, borderRadius }]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Rect x="0" y="0" width="100" height="100" fill={preset.bg} />
        {renderArtwork()}
      </Svg>
    </View>
  );
};

interface AvatarPickerModalProps {
  visible: boolean;
  selectedId: AvatarId;
  onSelect: (id: AvatarId) => void;
  onClose: () => void;
}

export const AvatarPickerModal: React.FC<AvatarPickerModalProps> = ({
  visible,
  selectedId,
  onSelect,
  onClose,
}) => {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose}>
        <TouchableOpacity
          activeOpacity={1}
          onPress={(e) => e.stopPropagation()}
          style={styles.card}
        >
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Choose Avatar</Text>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.grid}>
            {AVATAR_PRESETS.map((preset) => {
              const isSelected = selectedId === preset.id;
              return (
                <TouchableOpacity
                  key={preset.id}
                  style={styles.gridItem}
                  activeOpacity={0.8}
                  onPress={() => {
                    Haptics.selectionAsync();
                    onSelect(preset.id);
                    onClose();
                  }}
                >
                  <View style={[styles.avatarRing, isSelected && styles.avatarRingActive]}>
                    <ProfileAvatar avatarId={preset.id} size={60} borderRadius={10} />
                  </View>
                  <Text style={[styles.presetLabel, isSelected && styles.presetLabelActive]}>
                    {preset.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  avatarBox: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 5, 7, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: 16,
    padding: 18,
    paddingBottom: Platform.OS === 'ios' ? 22 : 18,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontFamily: typography.fontBold,
    fontSize: 16,
    color: colors.textPrimary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 14,
  },
  gridItem: {
    width: '23%',
    alignItems: 'center',
  },
  avatarRing: {
    padding: 2.5,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  avatarRingActive: {
    borderColor: colors.textPrimary,
  },
  presetLabel: {
    fontFamily: typography.fontMedium,
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 5,
  },
  presetLabelActive: {
    fontFamily: typography.fontBold,
    color: colors.textPrimary,
  },
});
