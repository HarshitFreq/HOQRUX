import { Linking, Platform } from 'react-native';
import * as Haptics from './haptics';

/**
 * Normalizes a movie/series title into a clean Instagram hashtag
 * (strips accents/diacritics, punctuation, and spaces).
 */
export function toInstagramTag(title: string): string {
  return (title || 'cinema')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Opens the title's Reels/Tag feed directly in the Instagram app
 * on mobile, or in a new browser tab on web.
 */
export async function openInstagramReels(title: string): Promise<void> {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  const tag = toInstagramTag(title) || 'cinema';
  const appUrl = `instagram://tag?name=${encodeURIComponent(tag)}`;
  const webUrl = `https://www.instagram.com/explore/tags/${encodeURIComponent(tag)}/`;

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.open(webUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  try {
    const canOpen = await Linking.canOpenURL(appUrl);
    if (canOpen) {
      await Linking.openURL(appUrl);
      return;
    }
  } catch {
    // Fall back to universal web link
  }

  try {
    await Linking.openURL(webUrl);
  } catch (err) {
    console.warn('Failed to open Instagram Reels:', err);
  }
}
