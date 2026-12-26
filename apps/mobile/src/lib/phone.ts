import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Keyboard, Platform } from 'react-native';

/** True when the phone asks for less movement. */
export function useCalm() {
  const [calm, set] = useState(false);
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(set, () => {}); const s = AccessibilityInfo.addEventListener('reduceMotionChanged', set); return () => s.remove(); }, []);
  return calm;
}
/** A light tap when something is added or done. */
export const tap = () => { void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); };
export const done = () => { void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); };

/** True while the on-screen keyboard is open. */
export function useTyping() {
  const [on, set] = useState(false);
  useEffect(() => { const ios = Platform.OS === 'ios', a = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => set(true)), b = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => set(false)); return () => { a.remove(); b.remove(); }; }, []);
  return on;
}
