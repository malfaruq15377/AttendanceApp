import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';
import { Stack } from 'expo-router';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AuthProvider, useAuth } from '@/context/AuthContext';

import { AttendanceProvider } from '@/context/AttendanceContext';

SplashScreen.preventAutoHideAsync();

function RootLayoutContent() {
  const { loading } = useAuth();

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)/login" />
        <Stack.Screen name="(app)/home" />
      </Stack>
      <AnimatedSplashOverlay ready={!loading} />
    </>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AuthProvider>
        <AttendanceProvider>
          <RootLayoutContent />
        </AttendanceProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
