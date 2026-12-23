import { Colors } from '@/constants/Colors';
import { Radius, Shadow, Spacing } from '@/constants/Theme';
import { useColorScheme } from '@/hooks/useColorScheme';
import { getSeasonPrefix, getStudyYearLabel } from '@/utils/academicYear';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef } from 'react';
import { FlatList, Pressable, StyleSheet, Text } from 'react-native';
import { formatYearToShort } from './formatYear';
import { StudyYear } from './types';

interface YearSelectorProps {
  studyYears: StudyYear[];
  /** Start year of the student's first academic year, or null if unknown. */
  joinedStartYear: number | null;
  selectedYear: StudyYear | null;
  onYearSelect: (year: StudyYear) => void;
}

/** Horizontal row of year tiles — "Year 1" over "22/23 58-" (just "22/23" if the year number is unknown). */
export default function YearSelector({ studyYears, joinedStartYear, selectedYear, onYearSelect }: YearSelectorProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const listRef = useRef<FlatList<StudyYear>>(null);

  const selectedIndex = studyYears.findIndex((y) => y.value === selectedYear?.value);

  // Keep the selected tile in view (e.g. after a refresh or a default selection)
  useEffect(() => {
    if (selectedIndex < 0) return;
    const t = setTimeout(() => {
      listRef.current?.scrollToIndex({ index: selectedIndex, viewPosition: 0.5, animated: true });
    }, 50);
    return () => clearTimeout(t);
  }, [selectedIndex]);

  const renderYearItem = ({ item }: { item: StudyYear }) => {
    const active = selectedYear?.value === item.value;
    const short = formatYearToShort(item.text);
    const yearLabel = getStudyYearLabel(item.text, joinedStartYear);
    const season = getSeasonPrefix(item.text);
    return (
      <Pressable
        onPress={() => {
          if (!active) Haptics.selectionAsync().catch(() => {});
          onYearSelect(item);
        }}
        style={({ pressed }) => [
          styles.tile,
          active
            ? { backgroundColor: colors.primary, borderColor: colors.primary, ...Shadow.glow(colors.primary) }
            : { backgroundColor: colors.surface, borderColor: colors.border },
          pressed && { opacity: 0.8, transform: [{ scale: 0.97 }] },
        ]}
        accessibilityRole="button"
        accessibilityLabel={yearLabel ? `${yearLabel}, ${item.text}` : item.text}
        accessibilityState={{ selected: active }}
      >
        <Text
          style={[styles.mainText, { color: active ? colors.onPrimary : colors.textPrimary }]}
          numberOfLines={1}
        >
          {yearLabel ?? short}
        </Text>
        {yearLabel && (
          <Text
            style={[styles.rangeText, { color: active ? colors.onPrimary : colors.textSecondary }, active && styles.rangeTextActive]}
            numberOfLines={1}
          >
            {season ? `${short} ${season}` : short}
          </Text>
        )}
      </Pressable>
    );
  };

  return (
    <FlatList
      ref={listRef}
      data={studyYears}
      renderItem={renderYearItem}
      keyExtractor={(year) => year.value}
      extraData={`${selectedYear?.value}|${joinedStartYear}`}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.list}
      contentContainerStyle={styles.listContent}
      onScrollToIndexFailed={({ index, averageItemLength }) =>
        listRef.current?.scrollToOffset({ offset: index * averageItemLength, animated: true })
      }
    />
  );
}

const styles = StyleSheet.create({
  list: {
    marginHorizontal: -Spacing.lg,
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.md,
    gap: Spacing.sm + 2,
  },
  tile: {
    minWidth: 96,
    paddingHorizontal: Spacing.md + 2,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  mainText: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  rangeText: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  rangeTextActive: {
    opacity: 0.85,
  },
});
