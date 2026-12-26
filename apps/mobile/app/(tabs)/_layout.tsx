import { Redirect } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { Platform, useWindowDimensions } from 'react-native';
import { usePrefs } from '@/lib/prefs';
import { color, font } from '@/theme';

/** The system's own tab bar. Each tab remembers where you were. */
export default function Tabs() {
  const seen = usePrefs((p) => p.seenIntro), { fontScale } = useWindowDimensions();
  // iOS keeps tab names small by itself. On Android they would grow until they are cut off.
  const size = Platform.OS === 'android' ? { fontSize: (12 * Math.min(fontScale, 1.15)) / fontScale } : null;
  if (!seen) return <Redirect href="/onboarding" />;
  return (
    <NativeTabs tintColor={color.forest} indicatorColor={color.mint} labelVisibilityMode="labeled" labelStyle={{ default: { fontFamily: font.strong, color: color.quiet, ...size }, selected: { fontFamily: font.strong, color: color.forest, ...size } }} backgroundColor={color.white} disableTransparentOnScrollEdge iconColor={{ default: color.quiet, selected: color.forest }}>
      <NativeTabs.Trigger name="index"><NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" /></NativeTabs.Trigger>
      <NativeTabs.Trigger name="explore"><NativeTabs.Trigger.Label>Explore</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf="magnifyingglass" md="search" /></NativeTabs.Trigger>
      <NativeTabs.Trigger name="esims"><NativeTabs.Trigger.Label>My eSIMs</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf={{ default: 'simcard', selected: 'simcard.fill' }} md="sim_card" /></NativeTabs.Trigger>
      <NativeTabs.Trigger name="orders"><NativeTabs.Trigger.Label>Orders</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf={{ default: 'doc.text', selected: 'doc.text.fill' }} md="receipt_long" /></NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile"><NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label><NativeTabs.Trigger.Icon sf={{ default: 'person', selected: 'person.fill' }} md="person" /></NativeTabs.Trigger>
    </NativeTabs>
  );
}
