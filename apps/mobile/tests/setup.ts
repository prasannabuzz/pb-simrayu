jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-network', () => ({ NetworkStateType: { WIFI: 'WIFI', ETHERNET: 'ETHERNET' }, useNetworkState: () => ({ type: 'WIFI', isConnected: true }) }));
jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));
jest.mock('expo-secure-store', () => {
  const kept = new Map<string, string>();
  return { WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'this-device', kept, getItemAsync: async (k: string) => kept.get(k) ?? null, setItemAsync: jest.fn(async (k: string, v: string) => { kept.set(k, v); }), deleteItemAsync: async (k: string) => { kept.delete(k); } };
});
// The test tools don't read app.config.ts.
jest.mock('@/lib/config', () => ({ ...jest.requireActual('@/lib/config'), appVersion: '0.1.0' }));
