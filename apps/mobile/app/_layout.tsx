import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Outfit_700Bold } from '@expo-google-fonts/outfit/700Bold';
import { Outfit_800ExtraBold } from '@expo-google-fonts/outfit/800ExtraBold';
import { QueryClientProvider, focusManager } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { usePrefs } from '@/lib/prefs';
import { makeClient } from '@/lib/query';
import { color } from '@/theme';

void SplashScreen.preventAutoHideAsync();

/** Links that open a screen inside the app still have Home behind them. */
export const unstable_settings = { anchor: '(tabs)' };

export default function Layout() {
  const [client] = useState(makeClient), [fonts, problem] = useFonts({ Outfit_700Bold, Outfit_800ExtraBold, Inter_400Regular, Inter_600SemiBold });
  const [read, setRead] = useState(usePrefs.persist.hasHydrated()), ready = (fonts || !!problem) && read;
  useEffect(() => usePrefs.persist.onFinishHydration(() => setRead(true)), []);
  useEffect(() => { if (ready) void SplashScreen.hideAsync(); }, [ready]);
  // Saved answers refresh when someone comes back to the app.
  useEffect(() => { const s = AppState.addEventListener('change', (x) => focusManager.setFocused(x === 'active')); return () => s.remove(); }, []);
  if (!ready) return null;
  return (
    <QueryClientProvider client={client}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.mist } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="checkout/[id]" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="esims/[id]/install" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
        </Stack>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}
