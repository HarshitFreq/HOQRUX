import React from 'react';
import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '../theme/colors';

/**
 * Subtle top-to-bottom ambient cinema gradient melting from warm smoked velvet
 * into deep obsidian void.
 */
export function AmbientBackground() {
  return (
    <LinearGradient
      colors={[colors.void, colors.voidMid, colors.voidTop]}
      locations={[0, 0.55, 1]}
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
    />
  );
}
