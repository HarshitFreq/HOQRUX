import React from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from '../utils/haptics';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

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
}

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

export const ExploreFilterModal: React.FC<ExploreFilterModalProps> = ({
  visible,
  filters,
  onChange,
  onClose,
}) => {
  const hasActive = Boolean(
    filters.watchProviderId || filters.decade || filters.runtimeFilter || filters.minRating
  );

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
          style={styles.sheet}
        >
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Filters</Text>
            <View style={styles.headerActions}>
              {hasActive && (
                <TouchableOpacity
                  onPress={() => {
                    Haptics.selectionAsync();
                    onChange({});
                  }}
                  style={styles.resetBtn}
                >
                  <Text style={styles.resetText}>Reset</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={onClose}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={styles.scrollBody}>
            {/* Streaming Service */}
            <Text style={styles.groupLabel}>Streaming service</Text>
            <View style={styles.chipsWrap}>
              {PROVIDERS.map((p) => {
                const active = filters.watchProviderId === p.id;
                return (
                  <TouchableOpacity
                    key={p.label}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      onChange({ ...filters, watchProviderId: p.id });
                    }}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Decade */}
            <Text style={styles.groupLabel}>Decade</Text>
            <View style={styles.chipsWrap}>
              {DECADES.map((d) => {
                const active = filters.decade === d.id;
                return (
                  <TouchableOpacity
                    key={d.label}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      onChange({ ...filters, decade: d.id });
                    }}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {d.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Runtime */}
            <Text style={styles.groupLabel}>Runtime (films)</Text>
            <View style={styles.chipsWrap}>
              {RUNTIMES.map((r) => {
                const active = filters.runtimeFilter === r.id;
                return (
                  <TouchableOpacity
                    key={r.label}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      onChange({ ...filters, runtimeFilter: r.id });
                    }}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {r.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Minimum Rating */}
            <Text style={styles.groupLabel}>Minimum rating</Text>
            <View style={styles.chipsWrap}>
              {RATINGS.map((rt) => {
                const active = filters.minRating === rt.id;
                return (
                  <TouchableOpacity
                    key={rt.label}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      onChange({ ...filters, minRating: rt.id });
                    }}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {rt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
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
    backgroundColor: 'rgba(5, 5, 7, 0.82)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 500,
    maxHeight: '80%',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.borderLight,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    padding: 18,
    paddingBottom: Platform.OS === 'ios' ? 30 : 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    fontFamily: typography.fontBlack,
    fontSize: 16,
    color: colors.textPrimary,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  resetBtn: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    borderRadius: 2,
  },
  resetText: {
    fontFamily: typography.fontBold,
    fontSize: 10.5,
    color: colors.accent,
  },
  scrollBody: {
    marginBottom: 14,
  },
  groupLabel: {
    fontFamily: typography.fontBold,
    fontSize: 11,
    color: colors.textMuted,
    marginBottom: 8,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 11,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 2,
  },
  chipActive: {
    borderColor: colors.accent,
    backgroundColor: 'rgba(255, 42, 42, 0.12)',
  },
  chipText: {
    fontFamily: typography.fontMedium,
    fontSize: 11.5,
    color: colors.textSecondary,
  },
  chipTextActive: {
    fontFamily: typography.fontBold,
    color: colors.accent,
  },
  doneBtn: {
    backgroundColor: colors.accent,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 2,
  },
  doneBtnText: {
    fontFamily: typography.fontBlack,
    fontSize: 12,
    color: '#FFFFFF',
  },
});
