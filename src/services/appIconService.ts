import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import type { ImageSource } from 'expo-image';

const STORAGE_KEY = '@hoqrux/preferred_app_icon';

export type AppIconId = 'default' | 'Signal' | 'Alabaster' | 'Chrome';

export interface AppIconPreset {
  id: AppIconId;
  /** Value passed to ExpoAlternateAppIcons.setAlternateAppIcon (null = default icon) */
  nativeName: string | null;
  label: string;
  subtitle: string;
  preview: ImageSource | number;
  bgHex: string;
}

export const APP_ICON_PRESETS: AppIconPreset[] = [
  {
    id: 'default',
    nativeName: null,
    label: 'OBSIDIAN',
    subtitle: 'Default',
    preview: require('../../assets/icon.png'),
    bgHex: '#000000',
  },
  {
    id: 'Signal',
    nativeName: 'Signal',
    label: 'SIGNAL',
    subtitle: 'Vermilion',
    preview: require('../../assets/icons/icon-signal.png'),
    bgHex: '#E50914',
  },
  {
    id: 'Alabaster',
    nativeName: 'Alabaster',
    label: 'ALABASTER',
    subtitle: 'Paper',
    preview: require('../../assets/icons/icon-alabaster.png'),
    bgHex: '#F4F4F0',
  },
  {
    id: 'Chrome',
    nativeName: 'Chrome',
    label: 'CHROME',
    subtitle: 'Slate',
    preview: require('../../assets/icons/icon-chrome.png'),
    bgHex: '#141418',
  },
];

interface ExpoAlternateAppIconsNativeModule {
  supportsAlternateIcons: boolean;
  getAppIconName: () => string | null;
  setAlternateAppIcon: (name: string | null) => Promise<string | null>;
}

const nativeIconsModule: ExpoAlternateAppIconsNativeModule | null =
  Platform.OS !== 'web'
    ? requireOptionalNativeModule<ExpoAlternateAppIconsNativeModule>('ExpoAlternateAppIcons')
    : null;

export function supportsNativeAppIconSwitch(): boolean {
  return Boolean(nativeIconsModule?.supportsAlternateIcons);
}

export async function getActiveAppIconId(): Promise<AppIconId> {
  if (nativeIconsModule?.supportsAlternateIcons) {
    try {
      const current = nativeIconsModule.getAppIconName();
      if (!current) return 'default';
      const match = APP_ICON_PRESETS.find((p) => p.nativeName === current);
      if (match) return match.id;
    } catch {
      // Fall back to persisted preference if native query fails
    }
  }

  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY);
    if (saved && APP_ICON_PRESETS.some((p) => p.id === saved)) {
      return saved as AppIconId;
    }
  } catch {
    // Ignore storage read errors
  }

  return 'default';
}

export interface SetAppIconResult {
  appliedNatively: boolean;
  iconId: AppIconId;
}

export async function setAppIconById(iconId: AppIconId): Promise<SetAppIconResult> {
  const preset = APP_ICON_PRESETS.find((p) => p.id === iconId) ?? APP_ICON_PRESETS[0];

  await AsyncStorage.setItem(STORAGE_KEY, preset.id);

  if (nativeIconsModule?.supportsAlternateIcons) {
    await nativeIconsModule.setAlternateAppIcon(preset.nativeName);
    return { appliedNatively: true, iconId: preset.id };
  }

  return { appliedNatively: false, iconId: preset.id };
}
