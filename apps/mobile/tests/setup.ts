jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-network', () => ({ NetworkStateType: { WIFI: 'WIFI', ETHERNET: 'ETHERNET' }, useNetworkState: () => ({ type: 'WIFI', isConnected: true }) }));
