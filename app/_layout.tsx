import { DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider } from '@react-navigation/native';
import { requireOptionalNativeModule } from 'expo';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { GlobalBackHandler } from '@/components/navigation/GlobalBackHandler';
import { Sidebar } from '@/components/navigation/Sidebar';
import OtaUpdateSheet from '@/components/OtaUpdateSheet';
import QuickMediaModal from '@/components/QuickMediaModal';
import { DefaultScreenProvider } from '@/contexts/DefaultScreenContext';
import { NavigationUIProvider, useNavigationUI } from '@/contexts/NavigationUIContext';
import { NotificationProvider } from '@/contexts/NotificationContext';
import { ScheduleProvider } from '@/contexts/ScheduleContext';
import { ShiftedScheduleProvider } from '@/contexts/ShiftedScheduleContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { useColorScheme } from '@/hooks/useColorScheme';
import { configureSlotReminderHandler, syncSlotReminders } from '@/utils/slotReminders';

configureSlotReminderHandler();

function GlobalQuickAccess() {
  const { quickAccessOpen, closeQuickAccess } = useNavigationUI();
  return <QuickMediaModal visible={quickAccessOpen} onClose={closeQuickAccess} />;
}

// Older installed builds don't include this native module, and importing the
// package there crashes on launch. Load it only when the build has it.
const NavigationBar: typeof import('expo-navigation-bar') | null =
  Platform.OS === 'android' && requireOptionalNativeModule('ExpoNavigationBar')
    ? require('expo-navigation-bar')
    : null;

function AppContent() {
  const colorScheme = useColorScheme();
  
  // Track app open on startup
  useEffect(() => {
    const trackAppOpen = async () => {
      try {
        const { userTrackingService } = await import('@/utils/services/userTrackingService');
        await userTrackingService.trackAppOpen();
      } catch {
        // Don't fail app startup if tracking fails
      }
    };
    
    trackAppOpen();
  }, []);

  // Register class reminders for an already cached schedule if they're missing
  // (also on resume, to pick up a changed notification or alarm permission)
  useEffect(() => {
    void syncSlotReminders();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') void syncSlotReminders();
    });
    return () => sub.remove();
  }, []);
  
  // Match the system nav bar handle/buttons to the in-app theme, not the device theme
  useEffect(() => {
    NavigationBar?.setStyle(colorScheme === 'dark' ? 'dark' : 'light');
  }, [colorScheme]);

  // Attendance background fetching removed
  
  return (
    <NavigationThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <View style={{ flex: 1 }}>
        <Stack initialRouteName="login">
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="cms" options={{ headerShown: false }} />
          <Stack.Screen name="evaluation" options={{ headerShown: false }} />
          <Stack.Screen name="instructors" options={{ headerShown: false }} />
          <Stack.Screen name="notifications" options={{ headerShown: false }} />
          <Stack.Screen name="exam-seats" options={{ headerShown: false }} />
          <Stack.Screen name="attendance" options={{ headerShown: false }} />
          <Stack.Screen name="course-view" options={{ headerShown: false }} />
          <Stack.Screen name="course-weights" options={{ headerShown: false }} />
          <Stack.Screen name="dates" options={{ headerShown: false }} />
          <Stack.Screen name="email" options={{ headerShown: false }} />
          <Stack.Screen name="feedback-table" options={{ headerShown: false }} />
          <Stack.Screen name="users-table" options={{ headerShown: false }} />
          <Stack.Screen name="statistics" options={{ headerShown: false }} />
          <Stack.Screen name="+not-found" />
        </Stack>
        {/* App-wide navigation chrome, overlaid above every screen */}
        <GlobalBackHandler />
        <Sidebar />
        <GlobalQuickAccess />
        <OtaUpdateSheet />
      </View>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  const [loaded] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  if (!loaded) {
    // Async font loading only occurs in development.
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <ThemeProvider>
      <ShiftedScheduleProvider>
        <ScheduleProvider>
          <DefaultScreenProvider>
            <NotificationProvider>
              <NavigationUIProvider>
                <AppContent />
              </NavigationUIProvider>
            </NotificationProvider>
          </DefaultScreenProvider>
        </ScheduleProvider>
      </ShiftedScheduleProvider>
    </ThemeProvider>
    </GestureHandlerRootView>
  );
}
