import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type FilmStockId = 'vermilion' | 'kodak_gold' | 'silver_gelatin';

export interface FilmStockPreset {
  id: FilmStockId;
  name: string;
  subtitle: string;
  accent: string;
  accentSubtle: string;
  accentBorder: string;
  accentOnSolid: string;
}

export const FILM_STOCK_PRESETS: Record<FilmStockId, FilmStockPreset> = {
  vermilion: {
    id: 'vermilion',
    name: 'Vermilion',
    subtitle: 'Swiss Red',
    accent: '#FF2A2A',
    accentSubtle: 'rgba(255, 42, 42, 0.12)',
    accentBorder: 'rgba(255, 42, 42, 0.35)',
    accentOnSolid: '#FFFFFF',
  },
  kodak_gold: {
    id: 'kodak_gold',
    name: 'Kodak Gold',
    subtitle: 'Warm 35mm',
    accent: '#F5A623',
    accentSubtle: 'rgba(245, 166, 35, 0.13)',
    accentBorder: 'rgba(245, 166, 35, 0.38)',
    accentOnSolid: '#050507',
  },
  silver_gelatin: {
    id: 'silver_gelatin',
    name: 'Silver Gelatin',
    subtitle: 'Monochrome',
    accent: '#E5E5EE',
    accentSubtle: 'rgba(229, 229, 238, 0.12)',
    accentBorder: 'rgba(229, 229, 238, 0.35)',
    accentOnSolid: '#050507',
  },
};

export const FILM_STOCK_LIST: FilmStockPreset[] = [
  FILM_STOCK_PRESETS.vermilion,
  FILM_STOCK_PRESETS.kodak_gold,
  FILM_STOCK_PRESETS.silver_gelatin,
];

const FILM_STOCK_STORAGE_KEY = '@hoqrux_film_stock_v1';

interface ThemeContextValue {
  filmStock: FilmStockId;
  theme: FilmStockPreset;
  setFilmStock: (id: FilmStockId) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue>({
  filmStock: 'vermilion',
  theme: FILM_STOCK_PRESETS.vermilion,
  setFilmStock: async () => {},
});

export function FilmThemeProvider({ children }: { children: React.ReactNode }) {
  const [filmStock, setFilmStockState] = useState<FilmStockId>('vermilion');

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(FILM_STOCK_STORAGE_KEY)
      .then((saved) => {
        if (!active || !saved) return;
        if (saved === 'vermilion' || saved === 'kodak_gold' || saved === 'silver_gelatin') {
          setFilmStockState(saved);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const setFilmStock = useCallback(async (id: FilmStockId) => {
    setFilmStockState(id);
    try {
      await AsyncStorage.setItem(FILM_STOCK_STORAGE_KEY, id);
    } catch {
      // Ignore storage write failure; in-memory state still updates
    }
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      filmStock,
      theme: FILM_STOCK_PRESETS[filmStock],
      setFilmStock,
    }),
    [filmStock, setFilmStock]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemeAccent() {
  return useContext(ThemeContext);
}
