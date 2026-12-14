import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { feedback } from '../../utils/feedback';
import { colors } from '../../theme/colors';

function renderTabIcon(
  activeName: keyof typeof Ionicons.glyphMap,
  inactiveName: keyof typeof Ionicons.glyphMap
) {
  function TabIcon({ focused }: { focused: boolean }) {
    return (
      <Ionicons
        name={focused ? activeName : inactiveName}
        size={21}
        color={focused ? colors.brandAccent : colors.textMuted}
      />
    );
  }
  TabIcon.displayName = `TabIcon(${String(activeName)})`;
  return TabIcon;
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const bottomInset = insets.bottom || 0;
  const isWeb = Platform.OS === 'web';
  const isDesktop = isWeb && windowWidth >= 768;
  const webBottomPadding = isDesktop ? 8 : 'max(env(safe-area-inset-bottom, 0px), 12px)';
  const webBarHeight = isDesktop ? 54 : 'calc(50px + max(env(safe-area-inset-bottom, 0px), 12px))';
  const barHeight = 50 + bottomInset;

  return (
    <Tabs
      screenListeners={{
        tabPress: () => {
          feedback.tap();
        },
      }}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.void },
        tabBarShowLabel: false,
        tabBarActiveTintColor: colors.brandAccent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: isWeb ? 'rgba(9, 9, 12, 0.92)' : colors.void,
          borderTopColor: colors.borderHairline,
          borderTopWidth: 1,
          height: isWeb ? (webBarHeight as any) : barHeight,
          paddingTop: 6,
          paddingBottom: isWeb ? (webBottomPadding as any) : bottomInset,
          paddingHorizontal: isDesktop ? Math.max(16, (windowWidth - 480) / 2) : 0,
          elevation: 0,
          ...(isWeb
            ? ({
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
              } as any)
            : {}),
        },
        tabBarItemStyle: {
          justifyContent: 'center',
          alignItems: 'center',
          height: 44,
          ...(isWeb
            ? ({
                userSelect: 'none',
                WebkitUserSelect: 'none',
                WebkitTapHighlightColor: 'transparent',
                touchAction: 'manipulation',
                cursor: 'pointer',
              } as any)
            : {}),
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Now',
          tabBarIcon: renderTabIcon('play', 'play-outline'),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Explore',
          tabBarIcon: renderTabIcon('search', 'search-outline'),
        }}
      />
      <Tabs.Screen
        name="lists"
        options={{
          title: 'Watchlists',
          tabBarIcon: renderTabIcon('bookmark', 'bookmark-outline'),
        }}
      />
      <Tabs.Screen
        name="activity"
        options={{
          title: 'Profile',
          tabBarIcon: renderTabIcon('person', 'person-outline'),
        }}
      />
    </Tabs>
  );
}
