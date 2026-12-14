import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  LayoutAnimation,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from '../utils/haptics';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { GenreDefinition, GenreFormat, GenreSort } from '../services/genreCatalogueService';

export interface ExploreFilters {
  watchProviderId?: number;
  decade?: string;
  runtimeFilter?: 'short' | 'medium' | 'long';
  minRating?: number;
}

interface ExploreFilterModalProps {
  visible: boolean;
  filters: ExploreFilters;
  onChange: (next: ExploreFilters) => void;
  onClose: () => void;
  category?: GenreFormat;
  onSelectCategory?: (next: GenreFormat) => void;
  genreId?: string;
  onSelectGenre?: (next: string) => void;
  genres?: GenreDefinition[];
  sort?: GenreSort;
  onSelectSort?: (next: GenreSort) => void;
  onResetAll?: () => void;
}

type ExpandableKey = 'genre' | 'provider' | 'decade' | 'runtime' | 'rating';

const CATEGORIES: { id: GenreFormat; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'movie', label: 'Films' },
  { id: 'tv', label: 'Series' },
  { id: 'anime', label: 'Anime' },
];

const SORT_OPTIONS: { id: GenreSort; label: string }[] = [
  { id: 'popularity.desc', label: 'Popular' },
  { id: 'vote_average.desc', label: 'Top Rated' },
  { id: 'primary_release_date.desc', label: 'Newest' },
];

const PROVIDERS: { id?: number; label: string }[] = [
  { id: undefined, label: 'Any' },
  { id: 8, label: 'Netflix' },
  { id: 119, label: 'Prime Video' },
  { id: 350, label: 'Apple TV+' },
  { id: 337, label: 'Disney+' },
  { id: 122, label: 'JioHotstar' },
  { id: 11, label: 'MUBI' },
];

const DECADES: { id?: string; label: string }[] = [
  { id: undefined, label: 'Any' },
  { id: '2020s', label: '2020s' },
  { id: '2010s', label: '2010s' },
  { id: '2000s', label: '2000s' },
  { id: '1990s', label: '1990s' },
  { id: '1980s', label: '1980s' },
  { id: 'classic', label: 'Classic' },
];

const RUNTIMES: { id?: 'short' | 'medium' | 'long'; label: string }[] = [
  { id: undefined, label: 'Any' },
  { id: 'short', label: 'Under 90m' },
  { id: 'medium', label: '90–125m' },
  { id: 'long', label: '2h+' },
];

const RATINGS: { id?: number; label: string }[] = [
  { id: undefined, label: 'Any' },
  { id: 7, label: '7.0+' },
  { id: 8, label: '8.0+' },
];

interface OptionItem<T> {
  id?: T;
  label: string;
}

function AccordionFilterRow<T>({
  label,
  valueLabel,
  isCustom,
  expanded,
  onToggle,
  options,
  selected,
  onSelect,
  isLast = false,
}: {
  label: string;
  valueLabel: string;
  isCustom: boolean;
  expanded: boolean;
  onToggle: () => void;
  options: OptionItem<T>[];
  selected: T | undefined;
  onSelect: (id: T | undefined) => void;
  isLast?: boolean;
}) {
  return (
    <View style={[styles.accordionItem, !isLast && styles.accordionBorder]}>
      <TouchableOpacity
        style={styles.accordionHeader}
        onPress={onToggle}
        activeOpacity={0.7}
      >
        <Text style={styles.accordionLabel}>{label}</Text>
        <View style={styles.accordionRight}>
          <Text
            style={[styles.accordionValue, isCustom && styles.accordionValueActive]}
            numberOfLines={1}
          >
            {valueLabel}
          </Text>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={14}
            color={colors.textMuted}
          />
        </View>
      </TouchableOpacity>

      {expanded && (
        <View style={styles.accordionBody}>
          {options.map((opt) => {
            const active = selected === opt.id;
            return (
              <TouchableOpacity
                key={opt.label}
                style={[styles.pill, active && styles.pillActive]}
                onPress={() => {
                  Haptics.selectionAsync();
                  onSelect(opt.id);
                }}
                activeOpacity={0.75}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
}

export const ExploreFilterModal: React.FC<ExploreFilterModalProps> = ({
  visible,
  filters,
  onChange,
  onClose,
  category = 'all',
  onSelectCategory,
  genreId = 'ALL',
  onSelectGenre,
  genres = [],
  sort = 'popularity.desc',
  onSelectSort,
  onResetAll,
}) => {
  const [expanded, setExpanded] = useState<ExpandableKey | null>(null);

  const toggleSection = (key: ExpandableKey) => {
    Haptics.selectionAsync();
    if (Platform.OS !== 'web') {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
    setExpanded((prev) => (prev === key ? null : key));
  };

  const hasActive = Boolean(
    category !== 'all' ||
      genreId.toUpperCase() !== 'ALL' ||
      sort !== 'popularity.desc' ||
      filters.watchProviderId ||
      filters.decade ||
      filters.runtimeFilter ||
      filters.minRating
  );

  const genreOptions: OptionItem<string>[] = genres.map((g) => ({
    id: g.id,
    label: g.name,
  }));

  const activeGenreLabel =
    genres.find((g) => g.id.toUpperCase() === genreId.toUpperCase())?.name || 'All';
  const activeProviderLabel =
    PROVIDERS.find((p) => p.id === filters.watchProviderId)?.label || 'Any';
  const activeDecadeLabel =
    DECADES.find((d) => d.id === filters.decade)?.label || 'Any';
  const activeRuntimeLabel =
    RUNTIMES.find((r) => r.id === filters.runtimeFilter)?.label || 'Any';
  const activeRatingLabel =
    RATINGS.find((rt) => rt.id === filters.minRating)?.label || 'Any';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose}>
        <TouchableOpacity
          activeOpacity={1}
          onPress={(e) => e.stopPropagation()}
          style={styles.card}
        >
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Filters</Text>
            <View style={styles.headerActions}>
              {hasActive && (
                <TouchableOpacity
                  onPress={() => {
                    Haptics.selectionAsync();
                    if (onResetAll) {
                      onResetAll();
                    } else {
                      onChange({});
                    }
                  }}
                  style={styles.resetBtn}
                  activeOpacity={0.75}
                >
                  <Text style={styles.resetText}>Reset</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={onClose}
                style={styles.closeBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={styles.scrollBody}>
            {onSelectCategory && (
              <View style={styles.segmentSection}>
                <Text style={styles.groupLabel}>CATEGORY</Text>
                <View style={styles.segmentTrack}>
                  {CATEGORIES.map((cat) => {
                    const active = category === cat.id;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        style={[styles.segmentItem, active && styles.segmentItemActive]}
                        onPress={() => {
                          Haptics.selectionAsync();
                          onSelectCategory(cat.id);
                        }}
                        activeOpacity={0.75}
                      >
                        <Text
                          style={[styles.segmentText, active && styles.segmentTextActive]}
                          numberOfLines={1}
                        >
                          {cat.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {onSelectSort && (
              <View style={styles.segmentSection}>
                <Text style={styles.groupLabel}>SORT BY</Text>
                <View style={styles.segmentTrack}>
                  {SORT_OPTIONS.map((opt) => {
                    const active = sort === opt.id;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        style={[styles.segmentItem, active && styles.segmentItemActive]}
                        onPress={() => {
                          Haptics.selectionAsync();
                          onSelectSort(opt.id);
                        }}
                        activeOpacity={0.75}
                      >
                        <Text
                          style={[styles.segmentText, active && styles.segmentTextActive]}
                          numberOfLines={1}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            <View style={styles.listCard}>
              {onSelectGenre && genreOptions.length > 0 && (
                <AccordionFilterRow
                  label="Genre"
                  valueLabel={activeGenreLabel}
                  isCustom={genreId.toUpperCase() !== 'ALL'}
                  expanded={expanded === 'genre'}
                  onToggle={() => toggleSection('genre')}
                  options={genreOptions}
                  selected={genreId}
                  onSelect={(id) => onSelectGenre(id || 'ALL')}
                />
              )}

              <AccordionFilterRow
                label="Streaming"
                valueLabel={activeProviderLabel}
                isCustom={Boolean(filters.watchProviderId)}
                expanded={expanded === 'provider'}
                onToggle={() => toggleSection('provider')}
                options={PROVIDERS}
                selected={filters.watchProviderId}
                onSelect={(watchProviderId) => onChange({ ...filters, watchProviderId })}
              />

              <AccordionFilterRow
                label="Decade"
                valueLabel={activeDecadeLabel}
                isCustom={Boolean(filters.decade)}
                expanded={expanded === 'decade'}
                onToggle={() => toggleSection('decade')}
                options={DECADES}
                selected={filters.decade}
                onSelect={(decade) => onChange({ ...filters, decade })}
              />

              <AccordionFilterRow
                label="Runtime"
                valueLabel={activeRuntimeLabel}
                isCustom={Boolean(filters.runtimeFilter)}
                expanded={expanded === 'runtime'}
                onToggle={() => toggleSection('runtime')}
                options={RUNTIMES}
                selected={filters.runtimeFilter}
                onSelect={(runtimeFilter) => onChange({ ...filters, runtimeFilter })}
              />

              <AccordionFilterRow
                label="Min Rating"
                valueLabel={activeRatingLabel}
                isCustom={Boolean(filters.minRating)}
                expanded={expanded === 'rating'}
                onToggle={() => toggleSection('rating')}
                options={RATINGS}
                selected={filters.minRating}
                onSelect={(minRating) => onChange({ ...filters, minRating })}
                isLast
              />
            </View>
          </ScrollView>

          <TouchableOpacity style={styles.doneBtn} onPress={onClose} activeOpacity={0.85}>
            <Text style={styles.doneBtnText}>Apply</Text>
          </TouchableOpacity>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 5, 7, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '76%',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: 16,
    padding: 18,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  headerTitle: {
    fontFamily: typography.fontBold,
    fontSize: 16,
    color: colors.textPrimary,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  resetBtn: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSubtle,
    borderRadius: 999,
  },
  resetText: {
    fontFamily: typography.fontBold,
    fontSize: 11,
    color: colors.textPrimary,
  },
  closeBtn: {
    padding: 4,
  },
  scrollBody: {
    marginBottom: 14,
  },
  segmentSection: {
    marginBottom: 12,
  },
  groupLabel: {
    fontFamily: typography.fontBold,
    fontSize: 10,
    color: colors.textMuted,
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: colors.void,
    borderRadius: 8,
    padding: 3,
    borderWidth: 1,
    borderColor: colors.borderHairline,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
  },
  segmentItemActive: {
    backgroundColor: colors.surfaceElevated,
  },
  segmentText: {
    fontFamily: typography.fontMedium,
    fontSize: 11,
    color: colors.textMuted,
  },
  segmentTextActive: {
    fontFamily: typography.fontBold,
    color: colors.textPrimary,
  },
  listCard: {
    marginTop: 4,
    backgroundColor: colors.void,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    overflow: 'hidden',
  },
  accordionItem: {
    paddingHorizontal: 12,
  },
  accordionBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderHairline,
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
  },
  accordionLabel: {
    fontFamily: typography.fontMedium,
    fontSize: 13,
    color: colors.textSecondary,
  },
  accordionRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  accordionValue: {
    fontFamily: typography.fontMedium,
    fontSize: 12.5,
    color: colors.textMuted,
  },
  accordionValueActive: {
    fontFamily: typography.fontBold,
    color: colors.textPrimary,
  },
  accordionBody: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    paddingBottom: 12,
    paddingTop: 2,
  },
  pill: {
    paddingVertical: 5.5,
    paddingHorizontal: 11,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
  },
  pillActive: {
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSubtle,
  },
  pillText: {
    fontFamily: typography.fontMedium,
    fontSize: 11.5,
    color: colors.textSecondary,
  },
  pillTextActive: {
    fontFamily: typography.fontBold,
    color: colors.textPrimary,
  },
  doneBtn: {
    backgroundColor: colors.textPrimary,
    paddingVertical: 11,
    alignItems: 'center',
    borderRadius: 8,
  },
  doneBtnText: {
    fontFamily: typography.fontBold,
    fontSize: 13,
    color: '#09090C',
  },
});
