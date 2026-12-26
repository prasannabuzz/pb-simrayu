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
  plugins: ['expo-router', 'expo-font', ['expo-splash-screen', { image: './assets/launch.png', imageWidth: 120, backgroundColor: PINE }]],
  experiments: { typedRoutes: true },
};
export default config;
