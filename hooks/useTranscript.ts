import { useCustomAlert } from '@/components/CustomAlert';
import { StudyYear, TranscriptData } from '@/components/transcript/types';
import { getCurrentStartYear, getJoinedStartYear, parseStartYear } from '@/utils/academicYear';
import { AuthManager } from '@/utils/auth';
import { GradeCache } from '@/utils/gradeCache';
import { GUCAPIProxy as GUCAPI } from '@/utils/gucApiProxy';
import { isEvaluationRequiredError } from '@/utils/evaluationRequired';
import { isMaintenanceError } from '@/utils/maintenance';
import { parseTranscriptHTML } from '@/utils/parsers/transcriptParser';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';

/** GUC lists years that haven't started yet; drop them. */
function withoutFutureYears(years: StudyYear[]): StudyYear[] {
  const current = getCurrentStartYear();
  return years.filter((year) => (parseStartYear(year.text) ?? current) <= current);
}

/** Start year of the student's first academic year, from what login/settings stored. */
async function getStoredJoinedStartYear(): Promise<number | null> {
  return (
    getJoinedStartYear(await AuthManager.getJoinedSeason()) ??
    getJoinedStartYear(await AuthManager.getUserId())
  );
}

export function useTranscript() {
  const { showAlert } = useCustomAlert();

  // State management
  const [studyYears, setStudyYears] = useState<StudyYear[]>([]);
  // Start year of the student's first academic year; numbers the years ("Year 1").
  const [joinedStartYear, setJoinedStartYear] = useState<number | null>(null);
  const [selectedYear, setSelectedYear] = useState<StudyYear | null>(null);
  const [parsedTranscript, setParsedTranscript] = useState<TranscriptData | null>(null);
  // Last known cumulative GPA (cached), shown whether or not a year is selected.
  const [cumulativeGPA, setCumulativeGPA] = useState<string | null>(null);
  // Non-null when GUC redirected us to the maintenance page; drives the banner.
  const [maintenanceMessage, setMaintenanceMessage] = useState<string | null>(null);
  // Non-null when a pending evaluation is blocking the transcript; drives its banner.
  const [evaluationRequiredMessage, setEvaluationRequiredMessage] = useState<string | null>(null);

  // Loading states
  const [loadingYears, setLoadingYears] = useState(false);
  const [loadingTranscript, setLoadingTranscript] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const showAlertRef = useRef(showAlert);
  useEffect(() => {
    showAlertRef.current = showAlert;
  }, [showAlert]);

  const loadStudyYears = useCallback(async () => {
    setLoadingYears(true);
    const storedStartYear = await getStoredJoinedStartYear();
    setJoinedStartYear(storedStartYear);
    try {
      // Always fetch fresh and show a spinner until it returns. Cache is used
      // only as a fallback when GUC is under maintenance.
      const fetchedYears = await GUCAPI.getAvailableStudyYears();
      await GradeCache.setCachedStudyYears(fetchedYears);
      setStudyYears(withoutFutureYears(fetchedYears));
      setMaintenanceMessage(null);
      setEvaluationRequiredMessage(null);
    } catch (error: any) {
      if (isEvaluationRequiredError(error)) {
        // A pending evaluation blocks the transcript entirely; show the banner
        // and clear any stale years so no (now-inaccessible) list is offered.
        setEvaluationRequiredMessage(error.userMessage);
        setMaintenanceMessage(null);
        setStudyYears([]);
      } else if (isMaintenanceError(error)) {
        // Under maintenance: fall back to cached years (if any) and show the banner.
        setMaintenanceMessage(error.userMessage);
        setEvaluationRequiredMessage(null);
        const cachedYears = await GradeCache.getCachedStudyYears();
        setStudyYears(withoutFutureYears(cachedYears ?? []));
      } else {
        showAlertRef.current({
          title: 'Error',
          message: `Failed to load study years: ${error.message}`,
          type: 'error',
        });
      }
    } finally {
      setLoadingYears(false);
    }

    // Nothing stored yet (e.g. the lookup at login failed): ask GUC once.
    if (storedStartYear === null) {
      try {
        const userId = await GUCAPI.getUserId();
        if (userId) {
          await AuthManager.storeUserId(userId);
          setJoinedStartYear(getJoinedStartYear(userId));
        }
      } catch {
        // The tiles fall back to showing just "23/24".
      }
    }
  }, []);

  // Show the saved GPA right away, unless a fresh one already arrived
  useEffect(() => {
    GradeCache.getCachedCumulativeGPA().then((cached) => {
      if (cached) setCumulativeGPA((current) => current ?? cached);
    });
  }, []);

  // Load study years on component mount
  useEffect(() => {
    loadStudyYears();
  }, [loadStudyYears]);

  // Hide years before the student joined (all are kept if that year is unknown)
  const visibleYears = useMemo(
    () =>
      joinedStartYear === null
        ? studyYears
        : studyYears.filter((year) => (parseStartYear(year.text) ?? joinedStartYear) >= joinedStartYear),
    [studyYears, joinedStartYear],
  );

  const handleYearSelect = async (year: StudyYear) => {
    setSelectedYear(year);
    setParsedTranscript(null);
    setLoadingTranscript(true);

    try {
      // Always fetch fresh and show a spinner until it returns. Cache is used
      // only as a fallback when GUC is under maintenance.
      const transcriptData = await GUCAPI.getTranscriptData(year.value);
      const htmlContent = transcriptData.html || transcriptData.body;
      const parsed = htmlContent ? parseTranscriptHTML(htmlContent) : null;

      if (parsed) {
        await GradeCache.setCachedTranscriptData(year.value, parsed);
        setParsedTranscript(parsed);
        if (parsed.cumulativeGPA) {
          setCumulativeGPA(parsed.cumulativeGPA);
          await GradeCache.setCachedCumulativeGPA(parsed.cumulativeGPA);
        }
        setMaintenanceMessage(null);
      } else {
        // Reached the page but couldn't parse it.
        setParsedTranscript(null);
      }
    } catch (error: any) {
      if (isMaintenanceError(error)) {
        // Under maintenance: fall back to cached transcript (if any) + banner.
        setMaintenanceMessage(error.userMessage);
        const cachedTranscript = await GradeCache.getCachedTranscriptData(year.value);
        setParsedTranscript(cachedTranscript ?? null);
        return;
      }

      const errorMessage = error?.message || 'Unknown error occurred';
      if (errorMessage.includes('Session expired') || errorMessage.includes('login')) {
        Alert.alert(
          'Session Expired',
          'Your session has expired. Please login again.',
          [{ text: 'OK', onPress: () => {} }]
        );
      } else {
        Alert.alert(
          'Error',
          `Failed to load transcript data: ${errorMessage}`,
          [{ text: 'OK', onPress: () => {} }]
        );
      }
    } finally {
      setLoadingTranscript(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);

    // Don't clear the cache up front: a successful fetch already overwrites it
    // (setCachedStudyYears/setCachedTranscriptData), and clearing first would
    // wipe the fallback data needed if GUC turns out to be under maintenance.
    await loadStudyYears();
    setRefreshing(false);
  }, [loadStudyYears]);

  return {
    // State
    studyYears: visibleYears,
    joinedStartYear,
    selectedYear,
    parsedTranscript,
    cumulativeGPA,
    maintenanceMessage,
    evaluationRequiredMessage,
    loadingYears,
    loadingTranscript,
    refreshing,

    // Actions
    handleYearSelect,
    onRefresh,
  };
}
