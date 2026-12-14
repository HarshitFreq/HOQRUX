import AsyncStorage from '@react-native-async-storage/async-storage';
import { MediaItem, StreamingProvider, CollectionInfo, CollectionPart, CastMember } from './types';
import { INITIAL_MEDIA_ITEMS } from './mockData';
import { storageService } from './storage';
import { API_CONFIG } from './api/config';
import { resolveStreamingUrls } from '../utils/streamingLinks';
import { isConcertFilm } from '../utils/mediaClassification';

const TMDB_IMAGE_BASE = `${API_CONFIG.TMDB.IMAGE_BASE_URL}/`;
const TMDB_API_BASE = API_CONFIG.TMDB.BASE_URL;
const DEFAULT_TMDB_KEY = API_CONFIG.TMDB.API_KEY;

const TMDB_GENRES: Record<number, string> = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
  10759: 'Action & Adventure',
  10762: 'Kids',
  10763: 'News',
  10764: 'Reality',
  10765: 'Sci-Fi & Fantasy',
  10766: 'Soap',
  10767: 'Talk',
  10768: 'War & Politics',
};

const GENRE_NAME_TO_TMDB_ID: Record<string, { movie?: number; tv?: number }> = {
  ACTION: { movie: 28, tv: 10759 },
  ADVENTURE: { movie: 12, tv: 10759 },
  ANIMATION: { movie: 16, tv: 16 },
  ANIME: { movie: 16, tv: 16 },
  COMEDY: { movie: 35, tv: 35 },
  CRIME: { movie: 80, tv: 80 },
  DOCUMENTARY: { movie: 99, tv: 99 },
  DRAMA: { movie: 18, tv: 18 },
  FAMILY: { movie: 10751, tv: 10762 },
  FANTASY: { movie: 14, tv: 10765 },
  HISTORY: { movie: 36, tv: 10768 },
  HISTORICAL: { movie: 36, tv: 10768 },
  HORROR: { movie: 27, tv: 9648 },
  MUSIC: { movie: 10402, tv: 18 },
  MYSTERY: { movie: 9648, tv: 9648 },
  ROMANCE: { movie: 10749, tv: 18 },
  'SCI-FI': { movie: 878, tv: 10765 },
  THRILLER: { movie: 53, tv: 9648 },
  WAR: { movie: 10752, tv: 10768 },
  WESTERN: { movie: 37, tv: 37 },
  MELODRAMA: { movie: 18, tv: 18 },
  BIOGRAPHY: { movie: 36, tv: 99 },
  NOIR: { movie: 80, tv: 80 },
};

// Cache for runtime fetched items and searches
const runtimeMediaCache: Map<string, MediaItem> = new Map();
const searchResultsCache: Map<string, MediaItem[]> = new Map();

// Initialize cache with mock items
INITIAL_MEDIA_ITEMS.forEach(item => {
  runtimeMediaCache.set(item.id, item);
});

async function fetchWithTimeout(url: string, timeoutMs = 7000): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    return res;
  } finally {
    clearTimeout(id);
  }
}

export const tmdbService = {
  async getActiveApiKey(): Promise<string> {
    const userKey = await storageService.getTmdbKey();
    return (userKey && userKey.trim().length > 0) ? userKey.trim() : DEFAULT_TMDB_KEY;
  },

  async getTrending(type: 'all' | 'movie' | 'tv' = 'all', page = 1): Promise<MediaItem[]> {
    const apiKey = await this.getActiveApiKey();
    if (apiKey) {
      try {
        const url = `${TMDB_API_BASE}/trending/${type === 'all' ? 'all' : type}/week?api_key=${apiKey}&page=${page}`;
        const res = await fetchWithTimeout(url).catch(() => null);
        if (res && res.ok) {
          const data = await res.json();
          const items: MediaItem[] = data.results
            .filter((r: any) => r.media_type !== 'person')
            .map((r: any) => formatTmdbResult(r));
          items.forEach(it => runtimeMediaCache.set(it.id, it));
          return items;
        }
      } catch (e) {
        console.warn('TMDB API error, falling back to curated collection:', e);
      }
    }

    // Curated catalog fallback (only for page 1)
    if (page > 1) return [];
    if (type === 'all') return INITIAL_MEDIA_ITEMS;
    return INITIAL_MEDIA_ITEMS.filter(it => it.type === type);
  },

  async discoverMedia(options: {
    type?: 'movie' | 'tv' | 'all' | 'anime';
    genre?: string;
    page?: number;
    sortBy?: 'popularity.desc' | 'vote_average.desc' | 'primary_release_date.desc' | 'first_air_date.desc';
    withoutGenres?: number[];
    originCountry?: string;
    language?: string;
    watchProviderId?: number;
    watchRegion?: string;
    decade?: string;
    runtimeFilter?: 'short' | 'medium' | 'long';
    minRating?: number;
  }): Promise<MediaItem[]> {
    const {
      type = 'all',
      genre,
      page = 1,
      sortBy = 'popularity.desc',
      withoutGenres,
      originCountry,
      language,
      watchProviderId,
      watchRegion = 'IN',
      decade,
      runtimeFilter,
      minRating,
    } = options;
    const apiKey = await this.getActiveApiKey();
    if (!apiKey) return [];

    const isAnime = type === 'anime' || genre?.toUpperCase() === 'ANIME';
    const effectiveType = type === 'anime' ? 'all' : type;

    // TMDB requires primary_release_date for movies and first_air_date for TV
    const movieSort = sortBy === 'first_air_date.desc' ? 'primary_release_date.desc' : sortBy;
    const tvSort = sortBy === 'primary_release_date.desc' ? 'first_air_date.desc' : sortBy;
    const today = new Date().toISOString().split('T')[0];

    const buildExtraParams = (targetType: 'movie' | 'tv') => {
      let extra = '';
      if (watchProviderId) {
        extra += `&with_watch_providers=${watchProviderId}&watch_region=${watchRegion}`;
      }
      if (minRating && minRating > 0) {
        extra += `&vote_average.gte=${minRating}&vote_count.gte=${targetType === 'movie' ? 80 : 40}`;
      }
      if (runtimeFilter === 'short') {
        extra += '&with_runtime.lte=90';
      } else if (runtimeFilter === 'medium') {
        extra += '&with_runtime.gte=90&with_runtime.lte=125';
      } else if (runtimeFilter === 'long') {
        extra += '&with_runtime.gte=125';
      }
      if (decade) {
        const dateKey = targetType === 'movie' ? 'primary_release_date' : 'first_air_date';
        const ranges: Record<string, [string, string]> = {
          '2020s': ['2020-01-01', today],
          '2010s': ['2010-01-01', '2019-12-31'],
          '2000s': ['2000-01-01', '2009-12-31'],
          '1990s': ['1990-01-01', '1999-12-31'],
          '1980s': ['1980-01-01', '1989-12-31'],
          classic: ['1920-01-01', '1979-12-31'],
        };
        const range = ranges[decade];
        if (range) {
          extra += `&${dateKey}.gte=${range[0]}&${dateKey}.lte=${range[1]}`;
        }
      }
      return extra;
    };

    try {
      if (effectiveType === 'all') {
        const movieGenreId = genre && genre.toUpperCase() !== 'ANIME' ? GENRE_NAME_TO_TMDB_ID[genre.toUpperCase()]?.movie : undefined;
        const tvGenreId = genre && genre.toUpperCase() !== 'ANIME' ? GENRE_NAME_TO_TMDB_ID[genre.toUpperCase()]?.tv : undefined;

        let movieUrl = `${TMDB_API_BASE}/discover/movie?api_key=${apiKey}&sort_by=${movieSort}&page=${page}`;
        if (movieSort === 'vote_average.desc' && !minRating) movieUrl += '&vote_count.gte=100';
        if (movieSort === 'primary_release_date.desc' && !decade) movieUrl += `&primary_release_date.lte=${today}&vote_count.gte=5`;
        if (movieGenreId) movieUrl += `&with_genres=${isAnime ? `16,${movieGenreId}` : movieGenreId}`;
        else if (isAnime) movieUrl += '&with_genres=16';
        if (isAnime) movieUrl += '&with_original_language=ja';
        if (language) movieUrl += `&with_original_language=${language}`;
        movieUrl += buildExtraParams('movie');

        let tvUrl = `${TMDB_API_BASE}/discover/tv?api_key=${apiKey}&sort_by=${tvSort}&page=${page}`;
        if (tvSort === 'vote_average.desc' && !minRating) tvUrl += '&vote_count.gte=50';
        if (tvSort === 'first_air_date.desc' && !decade) tvUrl += `&first_air_date.lte=${today}&vote_count.gte=5`;
        if (tvGenreId) tvUrl += `&with_genres=${isAnime ? `16,${tvGenreId}` : tvGenreId}`;
        else if (isAnime) tvUrl += '&with_genres=16';
        if (isAnime) tvUrl += '&with_original_language=ja';
        if (language) tvUrl += `&with_original_language=${language}`;
        tvUrl += buildExtraParams('tv');

        const [movieRes, tvRes] = await Promise.all([
          fetchWithTimeout(movieUrl)
            .then((r) => (r.ok ? r.json() : { results: [] }))
            .catch(() => ({ results: [] })),
          fetchWithTimeout(tvUrl)
            .then((r) => (r.ok ? r.json() : { results: [] }))
            .catch(() => ({ results: [] })),
        ]);

        const movies: MediaItem[] = (movieRes.results || [])
          .filter((r: any) => r.media_type !== 'person')
          .map((r: any) => formatTmdbResult({ ...r, media_type: 'movie' }))
          .filter((it: MediaItem) => genre?.toUpperCase() === 'MUSIC' || !isConcertFilm(it));
        const tvs: MediaItem[] = (tvRes.results || [])
          .filter((r: any) => r.media_type !== 'person')
          .map((r: any) => formatTmdbResult({ ...r, media_type: 'tv' }));

        const interleaved: MediaItem[] = [];
        const maxLen = Math.max(movies.length, tvs.length);
        for (let i = 0; i < maxLen; i++) {
          if (i < movies.length) interleaved.push(movies[i]);
          if (i < tvs.length) interleaved.push(tvs[i]);
        }
        interleaved.forEach((it) => runtimeMediaCache.set(it.id, it));
        return interleaved;
      }

      const targetType = effectiveType === 'movie' ? 'movie' : 'tv';
      const targetSort = targetType === 'tv' ? tvSort : movieSort;
      let url = `${TMDB_API_BASE}/discover/${targetType}?api_key=${apiKey}&sort_by=${targetSort}&page=${page}`;
      if (targetSort === 'vote_average.desc' && !minRating) {
        url += targetType === 'movie' ? '&vote_count.gte=100' : '&vote_count.gte=50';
      }
      if ((targetSort === 'primary_release_date.desc' || targetSort === 'first_air_date.desc') && !decade) {
        url += targetType === 'movie' ? `&primary_release_date.lte=${today}&vote_count.gte=5` : `&first_air_date.lte=${today}&vote_count.gte=5`;
      }
      if (genre && genre.toUpperCase() !== 'ANIME') {
        const genreId = GENRE_NAME_TO_TMDB_ID[genre.toUpperCase()]?.[targetType];
        if (genreId) url += `&with_genres=${isAnime ? `16,${genreId}` : genreId}`;
        else if (isAnime) url += '&with_genres=16';
      } else if (isAnime) {
        url += '&with_genres=16';
      }
      if (isAnime) {
        url += '&with_original_language=ja';
      }
      if (language) {
        url += `&with_original_language=${language}`;
      }
      if (withoutGenres && withoutGenres.length > 0) {
        url += `&without_genres=${withoutGenres.join(',')}`;
      }
      if (originCountry) {
        url += `&with_origin_country=${encodeURIComponent(originCountry)}`;
      }
      url += buildExtraParams(targetType);

      const res = await fetchWithTimeout(url).catch(() => null);
      if (res && res.ok) {
        const data = await res.json();
        const items: MediaItem[] = (data.results || [])
          .filter((r: any) => r.media_type !== 'person')
          .map((r: any) => formatTmdbResult({ ...r, media_type: targetType }));
        items.forEach((it) => runtimeMediaCache.set(it.id, it));
        return items;
      }
    } catch (e) {
      console.warn('TMDB discover error:', e);
    }
    return [];
  },

  async getRecommendations(mediaType: 'movie' | 'tv', tmdbId: number): Promise<MediaItem[]> {
    const apiKey = await this.getActiveApiKey();
    if (!apiKey || !tmdbId) return [];
    try {
      const url = `${TMDB_API_BASE}/${mediaType}/${tmdbId}/recommendations?api_key=${apiKey}&page=1`;
      const res = await fetchWithTimeout(url).catch(() => null);
      if (res && res.ok) {
        const data = await res.json();
        const items: MediaItem[] = (data.results || [])
          .filter((r: any) => r.poster_path)
          .slice(0, 15)
          .map((r: any) => formatTmdbResult({ ...r, media_type: mediaType }));
        items.forEach((it) => runtimeMediaCache.set(it.id, it));
        return items;
      }
    } catch (e) {
      console.warn('TMDB recommendations error:', e);
    }
    return [];
  },

  async getRegionalTop10(
    regionCode: string,
    category: 'all' | 'movies' | 'tv' | 'anime' = 'all'
  ): Promise<MediaItem[]> {
    const apiKey = await this.getActiveApiKey();
    if (!apiKey || regionCode === 'GLOBAL') return [];

    const code = regionCode.toUpperCase();
    const isOriginFocused = code === 'IN' || code === 'KR' || code === 'JP';
    const originParam = isOriginFocused ? `&with_origin_country=${code}` : '';
    const animeParam = category === 'anime' ? '&with_genres=16&with_original_language=ja' : '';
    const today = new Date().toISOString().split('T')[0];

    try {
      const wantMovies = category === 'all' || category === 'movies' || category === 'anime';
      const wantTv = category === 'all' || category === 'tv' || category === 'anime';

      const [movieRes, tvRes] = await Promise.all([
        wantMovies
          ? fetchWithTimeout(
              `${TMDB_API_BASE}/discover/movie?api_key=${apiKey}&sort_by=popularity.desc&watch_region=${code}&region=${code}${originParam}${animeParam}&primary_release_date.lte=${today}&vote_count.gte=20&page=1`
            )
              .then((r) => (r.ok ? r.json() : { results: [] }))
              .catch(() => ({ results: [] }))
          : Promise.resolve({ results: [] }),
        wantTv
          ? fetchWithTimeout(
              `${TMDB_API_BASE}/discover/tv?api_key=${apiKey}&sort_by=popularity.desc&watch_region=${code}${originParam}${animeParam}&first_air_date.lte=${today}&vote_count.gte=15&page=1`
            )
              .then((r) => (r.ok ? r.json() : { results: [] }))
              .catch(() => ({ results: [] }))
          : Promise.resolve({ results: [] }),
      ]);

      const movies: MediaItem[] = (movieRes.results || [])
        .filter((r: any) => r.poster_path)
        .map((r: any) => formatTmdbResult({ ...r, media_type: 'movie' }))
        .filter((it: MediaItem) => !isConcertFilm(it));
      const tvs: MediaItem[] = (tvRes.results || [])
        .filter((r: any) => r.poster_path)
        .map((r: any) => formatTmdbResult({ ...r, media_type: 'tv' }));

      const merged: MediaItem[] = [];
      const maxLen = Math.max(movies.length, tvs.length);
      for (let i = 0; i < maxLen && merged.length < 10; i++) {
        if (i < movies.length) merged.push(movies[i]);
        if (merged.length < 10 && i < tvs.length) merged.push(tvs[i]);
      }
      merged.forEach((it) => runtimeMediaCache.set(it.id, it));
      return merged.slice(0, 10);
    } catch (e) {
      console.warn('TMDB regional top 10 error:', e);
      return [];
    }
  },

  async getOnTheAirShows(page = 1): Promise<MediaItem[]> {
    const apiKey = await this.getActiveApiKey();
    if (!apiKey) return [];
    try {
      const url = `${TMDB_API_BASE}/tv/on_the_air?api_key=${apiKey}&page=${page}`;
      const res = await fetchWithTimeout(url).catch(() => null);
      if (res && res.ok) {
        const data = await res.json();
        const items: MediaItem[] = (data.results || [])
          .map((r: any) => formatTmdbResult({ ...r, media_type: 'tv' }));
        items.forEach((it) => runtimeMediaCache.set(it.id, it));
        return items;
      }
    } catch (e) {
      console.warn('TMDB on_the_air error:', e);
    }
    return [];
  },

  async getAiringTodayShows(page = 1): Promise<MediaItem[]> {
    const apiKey = await this.getActiveApiKey();
    if (!apiKey) return [];
    try {
      const url = `${TMDB_API_BASE}/tv/airing_today?api_key=${apiKey}&page=${page}`;
      const res = await fetchWithTimeout(url).catch(() => null);
      if (res && res.ok) {
        const data = await res.json();
        const items: MediaItem[] = (data.results || [])
          .map((r: any) => formatTmdbResult({ ...r, media_type: 'tv' }));
        items.forEach((it) => runtimeMediaCache.set(it.id, it));
        return items;
      }
    } catch (e) {
      console.warn('TMDB airing_today error:', e);
    }
    return [];
  },

  async searchMedia(query: string, type: 'all' | 'movie' | 'tv' = 'all', page = 1): Promise<MediaItem[]> {
    const cleanQuery = query.trim().toLowerCase();
    if (!cleanQuery) return [];

    const cacheKey = `${type}:${cleanQuery}:${page}`;
    if (searchResultsCache.has(cacheKey)) {
      return searchResultsCache.get(cacheKey)!;
    }

    const apiKey = await this.getActiveApiKey();
    if (apiKey) {
      try {
        const endpoint = type === 'all' ? 'search/multi' : `search/${type}`;
        const url = `${TMDB_API_BASE}/${endpoint}?api_key=${apiKey}&query=${encodeURIComponent(cleanQuery)}&page=${page}`;
        const res = await fetchWithTimeout(url).catch(() => null);
        if (res && res.ok) {
          const data = await res.json();
          const liveItems: MediaItem[] = data.results
            .filter((r: any) => r.media_type !== 'person')
            .map((r: any) => formatTmdbResult(r));
          liveItems.forEach(it => runtimeMediaCache.set(it.id, it));
          if (liveItems.length > 0) {
            searchResultsCache.set(cacheKey, liveItems);
            return liveItems;
          }
        }
      } catch (e) {
        console.warn('TMDB search error, filtering local items', e);
      }
    }

    if (page > 1) return [];

    // Local / curated matching
    const localMatches = INITIAL_MEDIA_ITEMS.filter(item => {
      const matchType = type === 'all' || item.type === type;
      const matchText =
        item.title.toLowerCase().includes(cleanQuery) ||
        item.genres.some(g => g.toLowerCase().includes(cleanQuery)) ||
        (item.cast && item.cast.some(c => c.name.toLowerCase().includes(cleanQuery))) ||
        (item.directors && item.directors.some(d => d.toLowerCase().includes(cleanQuery)));
      return matchType && matchText;
    });

    searchResultsCache.set(cacheKey, localMatches);
    return localMatches;
  },

  async getMediaDetails(id: string): Promise<MediaItem | null> {
    if (runtimeMediaCache.has(id)) {
      const cached = runtimeMediaCache.get(id)!;
      const isComplete = cached.type === 'tv'
        ? (cached.seasons && cached.seasons.length > 0)
        : Boolean(cached.cast && cached.cast.length > 0);
      if (isComplete) {
        return cached;
      }
    }

    const apiKey = await this.getActiveApiKey();
    if (apiKey) {
      // Determine if ID is tmdb numeric or formatted
      const isTv = id.startsWith('tv-');
      const isMovie = id.startsWith('movie-');
      const mediaType = isTv ? 'tv' : isMovie ? 'movie' : 'movie';
      let cleanId = id.replace(/^(tv|movie)-/, '');

      // If cleanId is not purely numeric, resolve from mock items or media cache
      if (!/^\d+$/.test(cleanId)) {
        const local = INITIAL_MEDIA_ITEMS.find((m) => m.id === id);
        if (local?.tmdbId) {
          cleanId = String(local.tmdbId);
        }
      }

      try {
        const savedRegion = await storageService.getTop10Region();
        const watchRegion = savedRegion && savedRegion !== 'GLOBAL' ? savedRegion : 'IN';
        const url = `${TMDB_API_BASE}/${mediaType}/${cleanId}?api_key=${apiKey}&append_to_response=credits,videos,watch/providers`;
        const res = await fetchWithTimeout(url).catch(() => null);
        if (res && res.ok) {
          const data = await res.json();
          const item = formatTmdbDetails(data, mediaType, watchRegion);
          
          // If TV show, build seasons structure directly from TMDb metadata without hammering the network
          if (mediaType === 'tv') {
            const rawSeasons: any[] = (data.seasons || []).filter((s: any) => s.season_number > 0);
            const numSeasons = data.number_of_seasons || rawSeasons.length || 1;

            const allSeasons = rawSeasons.length > 0
              ? rawSeasons.map((sMeta: any) => {
                  const sNum = sMeta.season_number;
                  const epCount = sMeta.episode_count || 10;
                  return {
                    seasonNumber: sNum,
                    title: sMeta.name || `Season ${sNum}`,
                    episodeCount: epCount,
                    airDate: sMeta.air_date || '',
                    posterPath: sMeta.poster_path
                      ? `https://image.tmdb.org/t/p/w500${sMeta.poster_path}`
                      : undefined,
                    episodes: Array.from({ length: epCount }, (_, idx) => ({
                      id: `${item.id}-s${sNum}e${idx + 1}`,
                      episodeNumber: idx + 1,
                      seasonNumber: sNum,
                      title: `Episode ${idx + 1}`,
                      runtime: item.runtime || 45,
                      overview: `Episode ${idx + 1} of Season ${sNum}`,
                      airDate: sMeta.air_date || '',
                      stillPath: sMeta.poster_path
                        ? `https://image.tmdb.org/t/p/w500${sMeta.poster_path}`
                        : (item.backdropPath || item.posterPath),
                    })),
                  };
                })
              : Array.from({ length: Math.min(numSeasons, 10) }, (_, i) => ({
                  seasonNumber: i + 1,
                  title: `Season ${i + 1}`,
                  episodeCount: 10,
                  airDate: '',
                  episodes: Array.from({ length: 10 }, (_, idx) => ({
                    id: `${item.id}-s${i + 1}e${idx + 1}`,
                    episodeNumber: idx + 1,
                    seasonNumber: i + 1,
                    title: `Episode ${idx + 1}`,
                    runtime: item.runtime || 45,
                    overview: `Episode ${idx + 1} of Season ${i + 1}`,
                    airDate: '',
                    stillPath: item.backdropPath || item.posterPath,
                  })),
                }));

            item.seasons = allSeasons;
            item.totalEpisodes = allSeasons.reduce((acc: number, s: any) => acc + s.episodeCount, 0);
          }

          // If Movie belongs to a collection, fetch and cache collection timeline info
          if (item.belongs_to_collection?.id) {
            try {
              const collectionInfo = await this.getCollection(item.belongs_to_collection.id);
              if (collectionInfo) {
                item.collection = collectionInfo;
              }
            } catch (colErr) {
              console.warn('Failed to load collection details:', colErr);
            }
          }

          runtimeMediaCache.set(id, item);
          runtimeMediaCache.set(item.id, item);
          return item;
        }
      } catch (e) {
        console.warn('Failed to fetch TMDB details:', e);
      }
    }

    return null;
  },

  async getSeasonEpisodes(tvId: string | number, seasonNumber: number) {
    const apiKey = await this.getActiveApiKey();
    if (!apiKey) return null;
    const cleanId = String(tvId).replace(/^(tv|movie)-/, '');
    try {
      const sRes = await fetchWithTimeout(`${TMDB_API_BASE}/tv/${cleanId}/season/${seasonNumber}?api_key=${apiKey}`).catch(() => null);
      if (!sRes || !sRes.ok) return null;
      const sData = await sRes.json();
      return (sData.episodes || []).map((ep: any) => ({
        id: `tv-${cleanId}-s${seasonNumber}e${ep.episode_number}`,
        episodeNumber: ep.episode_number,
        seasonNumber,
        title: ep.name || `Episode ${ep.episode_number}`,
        overview: ep.overview,
        runtime: ep.runtime || 45,
        airDate: ep.air_date,
        stillPath: ep.still_path ? `https://image.tmdb.org/t/p/w500${ep.still_path}` : undefined,
        rating: ep.vote_average,
      }));
    } catch {
      return null;
    }
  },

  cacheMediaItems(items: MediaItem[]): void {
    items.forEach(it => runtimeMediaCache.set(it.id, it));
  },

  getCachedItem(id: string): MediaItem | undefined {
    if (runtimeMediaCache.has(id)) return runtimeMediaCache.get(id);
    const bareId = id.replace(/^(tv|movie|anime)-/, '');
    if (runtimeMediaCache.has(`tv-${bareId}`)) return runtimeMediaCache.get(`tv-${bareId}`);
    if (runtimeMediaCache.has(`movie-${bareId}`)) return runtimeMediaCache.get(`movie-${bareId}`);
    if (runtimeMediaCache.has(`anime-${bareId}`)) return runtimeMediaCache.get(`anime-${bareId}`);
    if (runtimeMediaCache.has(bareId)) return runtimeMediaCache.get(bareId);
    return undefined;
  },

  /**
   * Fetches franchise collection details with 30-min local cache and chronological sorting.
   * Marks unreleased future sequels with isComingSoon.
   */
  async getCollection(collectionId: number): Promise<CollectionInfo | null> {
    const cacheKey = `@hoqrux_collection_${collectionId}`;
    const TTL_MS = 30 * 60 * 1000; // 30 minutes cache TTL

    // 1. Check local storage cache
    try {
      const cached = await AsyncStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed.timestamp && Date.now() - parsed.timestamp < TTL_MS && parsed.data) {
          return parsed.data;
        }
      }
    } catch {
      // Ignore cache read error
    }

    const apiKey = await this.getActiveApiKey();
    if (!apiKey) return null;

    try {
      const url = `${TMDB_API_BASE}/collection/${collectionId}?api_key=${apiKey}`;
      const res = await fetchWithTimeout(url).catch(() => null);
      if (!res || !res.ok) return null;

      const data = await res.json();
      const rawParts: any[] = Array.isArray(data.parts) ? data.parts : [];

      // Sort chronologically by release_date ascending (empty/future at end)
      const sortedRaw = [...rawParts].sort((a, b) => {
        const dateA = a.release_date ? new Date(a.release_date).getTime() : NaN;
        const dateB = b.release_date ? new Date(b.release_date).getTime() : NaN;
        if (isNaN(dateA)) return 1;
        if (isNaN(dateB)) return -1;
        return dateA - dateB;
      });

      const parts: CollectionPart[] = sortedRaw.map((p, idx) => {
        const relDate = p.release_date || '';
        const relTime = relDate ? new Date(relDate).getTime() : NaN;
        const isComingSoon = !relDate || isNaN(relTime) || relTime > Date.now();
        const relYear = relDate && !isNaN(relTime) ? new Date(relDate).getFullYear() : undefined;

        return {
          id: p.id,
          title: p.title || p.original_title || 'Untitled',
          posterPath: p.poster_path ? `${TMDB_IMAGE_BASE}w185${p.poster_path}` : undefined,
          backdropPath: p.backdrop_path ? `${TMDB_IMAGE_BASE}w780${p.backdrop_path}` : undefined,
          releaseDate: relDate,
          releaseYear: relYear,
          isComingSoon,
          orderIndex: idx + 1,
          overview: p.overview,
          voteAverage: p.vote_average ? Math.round(p.vote_average * 10) / 10 : undefined,
        };
      });

      const collectionInfo: CollectionInfo = {
        id: data.id,
        name: data.name,
        overview: data.overview,
        posterPath: data.poster_path ? `${TMDB_IMAGE_BASE}w500${data.poster_path}` : undefined,
        backdropPath: data.backdrop_path ? `${TMDB_IMAGE_BASE}w1280${data.backdrop_path}` : undefined,
        parts,
      };

      // Cache locally for 30 minutes
      try {
        await AsyncStorage.setItem(
          cacheKey,
          JSON.stringify({ timestamp: Date.now(), data: collectionInfo })
        );
      } catch {
        // Ignore cache write error
      }

      return collectionInfo;
    } catch (e) {
      console.warn('[TMDb] Failed to fetch collection:', e);
      return null;
    }
  },

  // Helper to generate streaming links if none exist
  generateFallbackProviders(title: string): StreamingProvider[] {
    const netflix = resolveStreamingUrls('Netflix', title, 'stream');
    const prime = resolveStreamingUrls('Prime Video', title, 'rent');
    const apple = resolveStreamingUrls('Apple TV', title, 'buy');
    return [
      {
        id: 'fallback-netflix',
        name: 'Netflix',
        type: 'stream',
        webUrl: netflix.webUrl,
        appUrl: netflix.appUrl,
        badgeColor: netflix.badgeColor,
      },
      {
        id: 'fallback-prime',
        name: 'Prime Video',
        type: 'rent',
        webUrl: prime.webUrl,
        appUrl: prime.appUrl,
        badgeColor: prime.badgeColor,
      },
      {
        id: 'fallback-apple',
        name: 'Apple TV',
        type: 'buy',
        webUrl: apple.webUrl,
        appUrl: apple.appUrl,
        badgeColor: apple.badgeColor,
      },
    ];
  },
};

function formatTmdbResult(r: any): MediaItem {
  const isMovie = r.media_type === 'movie' || Boolean(r.title);
  const type = isMovie ? 'movie' : 'tv';
  const id = `${type}-${r.id}`;
  const releaseDate = r.release_date || r.first_air_date || '2024-01-01';
  const releaseYear = parseInt(releaseDate.slice(0, 4), 10) || 2024;

  const resolvedGenres: string[] = Array.isArray(r.genre_ids) && r.genre_ids.length > 0
    ? r.genre_ids.map((id: number) => TMDB_GENRES[id]).filter(Boolean)
    : (Array.isArray(r.genres) ? r.genres.map((g: any) => typeof g === 'string' ? g : g.name).filter(Boolean) : []);

  const isJapaneseAnimation =
    (r.original_language === 'ja' || (Array.isArray(r.origin_country) && r.origin_country.includes('JP'))) &&
    (resolvedGenres.some((g) => /anim/i.test(g)) || (Array.isArray(r.genre_ids) && r.genre_ids.includes(16)));

  const baseGenres = resolvedGenres.length > 0
    ? resolvedGenres
    : [type === 'movie' ? 'Film' : 'Series'];

  const genres = isJapaneseAnimation && !baseGenres.some((g) => /anime/i.test(g))
    ? ['Anime', ...baseGenres]
    : baseGenres;

  return {
    id,
    tmdbId: r.id,
    title: r.title || r.name || 'Untitled',
    originalTitle: r.original_title || r.original_name,
    originalLanguage: r.original_language,
    type: isJapaneseAnimation ? 'anime' : type,
    posterPath: r.poster_path ? `${TMDB_IMAGE_BASE}w780${r.poster_path}` : 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=500',
    backdropPath: r.backdrop_path ? `${TMDB_IMAGE_BASE}w1280${r.backdrop_path}` : undefined,
    releaseYear,
    overview: r.overview || 'No synopsis available.',
    genres,
    tmdbRating: Math.round((r.vote_average || 7.5) * 10) / 10,
    imdbRating: Math.round(((r.vote_average || 7.5) + 0.2) * 10) / 10,
    runtime: type === 'movie' ? 120 : 50,
  };
}

function formatTmdbDetails(d: any, mediaType: 'movie' | 'tv', watchRegion = 'IN'): MediaItem {
  const isMovie = mediaType === 'movie';
  const id = `${mediaType}-${d.id}`;
  const releaseDate = d.release_date || d.first_air_date || '2024-01-01';
  const releaseYear = parseInt(releaseDate.slice(0, 4), 10) || 2024;

  const providers: StreamingProvider[] = [];
  const regionProviders = d['watch/providers']?.results?.[watchRegion];
  const titleName = d.title || d.name || '';
  const seenProviders = new Set<string>();

  const addProviders = (list: any[] | undefined, type: 'stream' | 'rent' | 'buy', limit: number) => {
    if (!Array.isArray(list)) return;
    for (const p of list) {
      if (providers.length >= limit) break;
      const name = p.provider_name || 'Stream';
      const key = `${name.toLowerCase()}-${type}`;
      if (!seenProviders.has(key)) {
        seenProviders.add(key);
        const resolved = resolveStreamingUrls(name, titleName, type);
        providers.push({
          id: `p-${p.provider_id}-${type}`,
          name,
          type,
          webUrl: resolved.webUrl,
          appUrl: resolved.appUrl,
          badgeColor: resolved.badgeColor,
        });
      }
    }
  };

  addProviders(regionProviders?.flatrate, 'stream', 4);
  if (providers.length < 4) {
    addProviders(regionProviders?.rent, 'rent', 4);
  }
  if (providers.length < 4) {
    addProviders(regionProviders?.buy, 'buy', 4);
  }

  const directors = isMovie
    ? (d.credits?.crew || []).filter((c: any) => c.job === 'Director').map((c: any) => c.name)
    : (d.created_by || []).map((c: any) => c.name);

  const composer = (d.credits?.crew || []).find(
    (c: any) =>
      c.job === 'Original Music Composer' ||
      c.job === 'Music' ||
      (c.department === 'Sound' && (c.job?.includes('Music') || c.job?.includes('Composer')))
  )?.name;

  const cast: CastMember[] = (d.credits?.cast || []).slice(0, 16).map((c: any) => ({
    name: c.name || 'Unknown',
    character: c.character || '',
    profilePath: c.profile_path ? `${TMDB_IMAGE_BASE}w185${c.profile_path}` : undefined,
  }));

  let trailerKey: string | undefined;
  let trailerUrl: string | undefined;
  if (d.videos?.results && Array.isArray(d.videos.results)) {
    const ytVideos = d.videos.results.filter((v: any) => v.site === 'YouTube');
    const bestTrailer =
      ytVideos.find((v: any) => v.type === 'Trailer' && v.official) ||
      ytVideos.find((v: any) => v.type === 'Trailer') ||
      ytVideos.find((v: any) => v.type === 'Teaser' && v.official) ||
      ytVideos.find((v: any) => v.type === 'Teaser') ||
      ytVideos[0];
    if (bestTrailer?.key) {
      trailerKey = bestTrailer.key;
      trailerUrl = `https://www.youtube.com/watch?v=${bestTrailer.key}`;
    }
  }

  const belongs_to_collection = d.belongs_to_collection
    ? {
        id: d.belongs_to_collection.id,
        name: d.belongs_to_collection.name,
        poster_path: d.belongs_to_collection.poster_path,
        backdrop_path: d.belongs_to_collection.backdrop_path,
      }
    : null;

  const isJapaneseAnimation =
    (d.original_language === 'ja' || (Array.isArray(d.origin_country) && d.origin_country.includes('JP'))) &&
    (d.genres || []).some((g: any) => /anim/i.test(g.name || g));

  const rawGenres = (d.genres || []).map((g: any) => g.name);
  const genres = isJapaneseAnimation && !rawGenres.some((g: string) => /anime/i.test(g))
    ? ['Anime', ...rawGenres]
    : rawGenres;

  const nextEpisodeToAir = d.next_episode_to_air
    ? {
        seasonNumber: d.next_episode_to_air.season_number,
        episodeNumber: d.next_episode_to_air.episode_number,
        title: d.next_episode_to_air.name || `Episode ${d.next_episode_to_air.episode_number}`,
        airDate: d.next_episode_to_air.air_date || '',
      }
    : undefined;

  const network = d.networks?.[0]?.name || undefined;
  const status = d.status || undefined;

  return {
    id,
    tmdbId: d.id,
    imdbId: d.imdb_id,
    title: d.title || d.name,
    originalTitle: d.original_title || d.original_name,
    originalLanguage: d.original_language,
    type: isJapaneseAnimation ? 'anime' : mediaType,
    posterPath: d.poster_path ? `${TMDB_IMAGE_BASE}w780${d.poster_path}` : 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=500',
    backdropPath: d.backdrop_path ? `${TMDB_IMAGE_BASE}w1280${d.backdrop_path}` : undefined,
    releaseYear,
    overview: d.overview,
    genres,
    tmdbRating: Math.round((d.vote_average || 7.5) * 10) / 10,
    imdbRating: Math.round(((d.vote_average || 7.5) + 0.2) * 10) / 10,
    runtime: isMovie ? d.runtime : (d.episode_run_time?.[0] || 50),
    directors,
    composer,
    cast,
    providers,
    totalEpisodes: !isMovie ? d.number_of_episodes : undefined,
    trailerKey,
    trailerUrl,
    belongs_to_collection,
    nextEpisodeToAir,
    network,
    status,
  };
}
