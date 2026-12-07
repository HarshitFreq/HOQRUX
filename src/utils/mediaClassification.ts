import { MediaItem } from '../services/types';

const CONCERT_KEYWORD_REGEX =
  /\b(concert|live in|live at|live from|world tour|eras tour|in concert|unplugged|tour film|live performance)\b/i;

/**
 * Identifies concert / live-performance films on TMDB so they can be tagged
 * as "CONCERT" and kept out of narrative film discovery & Surprise Me.
 */
export function isConcertFilm(item?: Partial<MediaItem> | null): boolean {
  if (!item || item.type !== 'movie') return false;
  const genres = (item.genres || []).map((g) => g.toLowerCase());
  const hasMusicGenre = genres.includes('music');
  const hasDocGenre = genres.includes('documentary');
  const text = `${item.title || ''} ${item.overview || ''}`;

  if (hasMusicGenre && (hasDocGenre || CONCERT_KEYWORD_REGEX.test(text))) {
    return true;
  }
  if (hasMusicGenre && genres.length === 1) {
    return true;
  }
  return false;
}
