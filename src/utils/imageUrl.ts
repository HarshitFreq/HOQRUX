import { Platform } from 'react-native';

export type TmdbPosterSize = 'w185' | 'w342' | 'w500' | 'w780' | 'original';

/**
 * Rewrites TMDB image URLs to an optimal resolution for the rendered card size,
 * cutting decode latency and memory pressure during fast scrolling.
 */
export function optimizeTmdbImageUrl(
  uri: string | undefined,
  targetSize: TmdbPosterSize = 'w342'
): string {
  if (!uri) return '';
  if (uri.includes('image.tmdb.org/t/p/')) {
    return uri.replace(/\/t\/p\/(w\d+|original)\//, `/t/p/${targetSize}/`);
  }
  return uri;
}

export function getHeroBackdropSize(): TmdbPosterSize {
  return Platform.OS === 'web' ? 'w1280' as TmdbPosterSize : 'w780';
}
