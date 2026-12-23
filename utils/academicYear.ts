/**
 * GUC academic years, identified by the calendar year they start in
 * (2023 = "23/24"). A year runs from August to the following June.
 *
 * The number before the dash in a student ID (58-9070 -> 58) is the season the
 * student joined in. Each academic year has three seasons, and 58, 59 and 60
 * are 22/23.
 */
const ANCHOR_SEASON = 58;
const ANCHOR_START_YEAR = 2022;
const SEASONS_PER_YEAR = 3;

/** 10 years before the anchor (12/13) to 20 years after 26/27 (46/47). */
const FIRST_START_YEAR = 2012;
const LAST_START_YEAR = 2050;

/** Month index of August; from here on the new academic year has started. */
const FIRST_MONTH = 7;

/** First of the three seasons in an academic year (2022 -> 58, 2023 -> 61). */
function firstSeasonOf(startYear: number): number {
  return ANCHOR_SEASON + (startYear - ANCHOR_START_YEAR) * SEASONS_PER_YEAR;
}

/** Season number -> start year: { 28: 2012, ..., 58: 2022, 59: 2022, 60: 2022, 61: 2023, ... } */
export const SEASON_TO_START_YEAR: Readonly<Record<number, number>> = (() => {
  const map: Record<number, number> = {};
  for (let year = FIRST_START_YEAR; year <= LAST_START_YEAR; year++) {
    const firstSeason = firstSeasonOf(year);
    for (let i = 0; i < SEASONS_PER_YEAR; i++) map[firstSeason + i] = year;
  }
  return map;
})();

/** Start year for a season ("58") or a full student ID ("58-9070"). */
export function getJoinedStartYear(seasonOrId: string | null | undefined): number | null {
  const season = parseInt(seasonOrId ?? '', 10);
  return SEASON_TO_START_YEAR[season] ?? null;
}

/** Start year of the academic year in progress (July still counts as the one that just ended). */
export function getCurrentStartYear(now: Date = new Date()): number {
  return now.getMonth() >= FIRST_MONTH ? now.getFullYear() : now.getFullYear() - 1;
}

/** Start year from a label such as "2023/2024" or "2023-2024". */
export function parseStartYear(yearText: string): number | null {
  const match = yearText.match(/\d{4}/);
  return match ? parseInt(match[0], 10) : null;
}

/** Student ID prefix for a year's first season: "2022/2023" -> "58-". */
export function getSeasonPrefix(yearText: string): string | null {
  const startYear = parseStartYear(yearText);
  return startYear === null ? null : `${firstSeasonOf(startYear)}-`;
}

/** "Year 1" for the year the student joined; null if unknown or before they joined. */
export function getStudyYearLabel(yearText: string, joinedStartYear: number | null): string | null {
  const startYear = parseStartYear(yearText);
  if (startYear === null || joinedStartYear === null || startYear < joinedStartYear) return null;
  return `Year ${startYear - joinedStartYear + 1}`;
}
