import type { ExpoConfig } from 'expo/config';

const PINE = '#003522';

const config: ExpoConfig = {
  name: 'SIMrayu',
  slug: 'simrayu',
  scheme: 'simrayu',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'light', // The brand guide has no dark version yet.
  icon: './assets/icon.png',
  // Proposed names. They can't change once the app is in a store.
  ios: { bundleIdentifier: 'com.simrayu.app', supportsTablet: true },
  android: { package: 'com.simrayu.app', adaptiveIcon: { foregroundImage: './assets/android-front.png', monochromeImage: './assets/android-mono.png', backgroundColor: PINE } },
  plugins: ['expo-router', 'expo-font', ['expo-secure-store', { faceIDPermission: false }], ['expo-splash-screen', { image: './assets/launch.png', imageWidth: 120, backgroundColor: PINE }]],
  // Where the shop is. Left out, the app uses the one on the computer that runs it. A finished app must have both.
  extra: { apiUrl: process.env.SIMRAYU_API_URL ?? '', webUrl: process.env.SIMRAYU_WEB_URL ?? '' },
  experiments: { typedRoutes: true },
};
export default config;
