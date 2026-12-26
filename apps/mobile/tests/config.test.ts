/** Reads the addresses as they would be on another phone. */
function on(phone: { isDevice: boolean; os: 'ios' | 'android'; from: string }) {
  let found!: typeof import('@/lib/config');
  jest.isolateModules(() => {
    jest.doMock('expo-device', () => ({ isDevice: phone.isDevice }));
    jest.doMock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { hostUri: phone.from, extra: {} } } }));
    require('react-native').Platform.OS = phone.os;
    found = jest.requireActual('@/lib/config');
  });
  return { api: found.apiUrl, web: found.webUrl };
}
test('a real phone on the Wi-Fi uses the one address that is open to phones', () => {
  for (const os of ['ios', 'android'] as const) expect(on({ isDevice: true, os, from: '192.168.1.3:8081' })).toEqual({ api: 'http://192.168.1.3:3080', web: 'http://192.168.1.3:3080' });
});
test('simulators, and an Android phone on a cable, use the computer directly', () => {
  expect(on({ isDevice: false, os: 'ios', from: '192.168.1.3:8081' })).toEqual({ api: 'http://localhost:4000', web: 'http://localhost:3000' });
  expect(on({ isDevice: false, os: 'android', from: '192.168.1.3:8081' })).toEqual({ api: 'http://10.0.2.2:4000', web: 'http://10.0.2.2:3000' });
  expect(on({ isDevice: true, os: 'android', from: '127.0.0.1:8081' })).toEqual({ api: 'http://127.0.0.1:8081', web: 'http://127.0.0.1:3000' });
});
