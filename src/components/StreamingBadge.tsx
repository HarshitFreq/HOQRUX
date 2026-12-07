import React from 'react';
import { TouchableOpacity, Text, StyleSheet, Linking, View, Platform } from 'react-native';
import { StreamingProvider } from '../services/types';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { feedback } from '../utils/feedback';
import { resolveStreamingUrls, isDirectStreamingUrl } from '../utils/streamingLinks';

interface StreamingBadgeProps {
  provider: StreamingProvider;
  mediaTitle?: string;
  compact?: boolean;
}

export const StreamingBadge: React.FC<StreamingBadgeProps> = ({
  provider,
  mediaTitle = '',
  compact = false,
}) => {
  // Validate or resolve direct platform URL on the fly
  const resolved = React.useMemo(() => {
    if (isDirectStreamingUrl(provider.webUrl)) {
      return {
        webUrl: provider.webUrl!,
        appUrl: provider.appUrl,
        badgeColor: provider.badgeColor || '#1A1A24',
      };
    }
    return resolveStreamingUrls(provider.name, mediaTitle, provider.type);
  }, [provider.name, provider.webUrl, provider.appUrl, provider.type, provider.badgeColor, mediaTitle]);

  const handlePress = async () => {
    feedback.tap();

    // On Web / PWA, directly open external platform link in a new tab to avoid Safari popup blocking
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (resolved.webUrl) {
        window.open(resolved.webUrl, '_blank', 'noopener,noreferrer');
      }
      return;
    }

    try {
      if (resolved.appUrl && (await Linking.canOpenURL(resolved.appUrl))) {
        await Linking.openURL(resolved.appUrl);
        return;
      }
      if (resolved.webUrl) {
        await Linking.openURL(resolved.webUrl);
      }
    } catch {
      if (resolved.webUrl) {
        Linking.openURL(resolved.webUrl);
      }
    }
  };

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={handlePress}
      style={[
        styles.badge,
        compact && styles.compactBadge,
      ]}
    >
      <Text style={[styles.name, compact && styles.compactName]} numberOfLines={1}>
        {provider.name}
      </Text>
      <Text style={styles.typeText}>
        · {provider.type === 'stream' ? 'Stream' : provider.type === 'rent' ? 'Rent' : 'Buy'} ↗
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 4,
    marginRight: 8,
    marginBottom: 8,
  },
  compactBadge: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  name: {
    color: colors.textPrimary,
    fontSize: 12,
    fontFamily: typography.fontBold,
    includeFontPadding: false,
  },
  compactName: {
    fontSize: 11,
  },
  typeText: {
    color: colors.textMuted,
    fontSize: 11,
    fontFamily: typography.fontMedium,
    marginLeft: 5,
    includeFontPadding: false,
  },
});
