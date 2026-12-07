import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Text, View, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import {
  GlassView,
  isLiquidGlassAvailable,
  isGlassEffectAPIAvailable,
} from 'expo-glass-effect';
import { feedback } from '../../utils/feedback';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';

function createTabLabel(label: string) {
  function TabLabel({ focused }: { focused: boolean }) {
    return (
      <Text
        numberOfLines={1}
        style={{
          fontFamily: typography.fontBold,
          fontSize: 9.5,
          lineHeight: 12,
          color: focused ? '#FFFFFF' : '#9E9EAA',
          letterSpacing: 0.6,
          includeFontPadding: false,
          marginTop: 2,
          textAlign: 'center',
          flexShrink: 0,
        }}
      >
        {label}
      </Text>
    );
  }
  TabLabel.displayName = `TabLabel(${label})`;
  return TabLabel;
}

function LiquidGlassTabBackground() {
  const canUseNativeLiquidGlass =
    Platform.OS === 'ios' &&
    isLiquidGlassAvailable() &&
    isGlassEffectAPIAvailable();

  if (canUseNativeLiquidGlass) {
    return (
      <GlassView
        style={StyleSheet.absoluteFill}
        glassEffectStyle="regular"
        colorScheme="dark"
        tintColor="rgba(12, 12, 16, 0.45)"
        isInteractive
      />
    );
  }

  if (Platform.OS === 'web') {
    return (
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: 'rgba(14, 14, 18, 0.72)',
            backdropFilter: 'blur(24px) saturate(180%)',
            WebkitBackdropFilter: 'blur(24px) saturate(180%)',
          } as any,
        ]}
      />
    );
  }

  return (
    <BlurView
      intensity={55}
      tint="dark"
      experimentalBlurMethod="dimezisBlurView"
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: 'rgba(12, 12, 16, 0.62)' },
      ]}
    />
  );
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const bottomInset = insets.bottom || 0;
  const isWeb = Platform.OS === 'web';
  const isDesktop = isWeb && windowWidth >= 768;

  const floatingBottom = isWeb
    ? isDesktop
      ? 20
      : ('max(env(safe-area-inset-bottom, 0px), 14px)' as any)
    : Math.max(bottomInset, 12);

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
        tabBarShowLabel: true,
        tabBarLabelPosition: 'below-icon',
        tabBarActiveTintColor: '#FFFFFF',
        tabBarInactiveTintColor: '#9E9EAA',
        tabBarBackground: () => <LiquidGlassTabBackground />,
        tabBarStyle: {
          position: 'absolute',
          bottom: floatingBottom,
          left: isDesktop ? 0 : 16,
          right: isDesktop ? 0 : 16,
          ...(isDesktop
            ? {
                marginHorizontal: 'auto',
                maxWidth: 480,
                width: '90%',
              }
            : {}),
          height: 60,
          paddingTop: 6,
          paddingBottom: 6,
          borderRadius: 30,
          backgroundColor: 'transparent',
          borderTopWidth: 1,
          borderWidth: 1,
          borderColor: 'rgba(255, 255, 255, 0.14)',
          overflow: 'hidden',
          elevation: 10,
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.55,
          shadowRadius: 20,
        },
        tabBarItemStyle: {
          justifyContent: 'center',
          alignItems: 'center',
          height: 48,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'NOW',
          tabBarLabel: createTabLabel('NOW'),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'play-sharp' : 'play-outline'}
              size={20}
              color={focused ? colors.accent : (color as string)}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'EXPLORE',
          tabBarLabel: createTabLabel('EXPLORE'),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'search-sharp' : 'search-outline'}
              size={20}
              color={focused ? colors.accent : (color as string)}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="lists"
        options={{
          title: 'LISTS',
          tabBarLabel: createTabLabel('LISTS'),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'bookmark-sharp' : 'bookmark-outline'}
              size={20}
              color={focused ? colors.accent : (color as string)}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="activity"
        options={{
          title: 'PROFILE',
          tabBarLabel: createTabLabel('PROFILE'),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'person-sharp' : 'person-outline'}
              size={20}
              color={focused ? colors.accent : (color as string)}
            />
          ),
        }}
      />
    </Tabs>
  );
}
