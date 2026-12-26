import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Outfit_700Bold } from '@expo-google-fonts/outfit/700Bold';
import { Outfit_800ExtraBold } from '@expo-google-fonts/outfit/800ExtraBold';
import { QueryClientProvider, focusManager } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Empty } from '@/components/bits';
import { Screen } from '@/components/screen';
import { useConfig, watchSession } from '@/features/account/queries';
import { api } from '@/lib/api';
import { appVersion } from '@/lib/config';
import { loadKeys } from '@/lib/keys';
import { usePrefs } from '@/lib/prefs';
import { makeClient } from '@/lib/query';
import { keepSaving, restore } from '@/lib/saved';
import { oldestFor, tooOld } from '@/lib/version';
import { color } from '@/theme';

void SplashScreen.preventAutoHideAsync();

/** Links that open a screen inside the app still have Home behind them. */
export const unstable_settings = { anchor: '(tabs)' };

export default function Layout() {
  const [client] = useState(makeClient), [fonts, problem] = useFonts({ Outfit_700Bold, Outfit_800ExtraBold, Inter_400Regular, Inter_600SemiBold });
  const [read, setRead] = useState(usePrefs.persist.hasHydrated()), [keys, setKeys] = useState(false), ready = (fonts || !!problem) && read && keys;
  useEffect(() => usePrefs.persist.onFinishHydration(() => setRead(true)), []);
  // First the keys, then what was saved for reading offline, then the screens.
  useEffect(() => { const stop = [watchSession(client), keepSaving(client)]; void loadKeys().then(() => restore(client)).finally(() => { setKeys(true); void api.keepFresh(); }); return () => stop.forEach((f) => f()); }, [client]);
  useEffect(() => { if (ready) void SplashScreen.hideAsync(); }, [ready]);
  // Saved answers refresh when someone comes back to the app.
  useEffect(() => { const s = AppState.addEventListener('change', (x) => { focusManager.setFocused(x === 'active'); if (x === 'active') void api.keepFresh(); }); return () => s.remove(); }, []);
  if (!ready) return null;
  return (
    <QueryClientProvider client={client}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Supported><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.mist } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="checkout/[id]" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="esims/[id]/install" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
        </Stack></Supported>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}

/** An app on a phone for years may no longer understand the server. Then it says so, and does nothing else. */
function Supported({ children }: { children: ReactNode }) {
  const config = useConfig().data;
  if (config && tooOld(appVersion, oldestFor(config, Platform.OS))) return <Screen tab><Empty title="Please update SIMrayu">{`This version no longer works. Get the newest one from ${Platform.OS === 'ios' ? 'the App Store' : 'Google Play'}. Your orders and eSIMs are safe, and eSIMs on your phone keep working.`}</Empty></Screen>;
  return children;
}
