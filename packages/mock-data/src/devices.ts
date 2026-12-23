export type Support = 'yes' | 'no' | 'check';
export interface Device { brand: string; model: string; support: Support; note?: string }
const list = (brand: string, support: Support, models: string[], note?: string): Device[] => models.map((model) => ({ brand, model, support, note }));
// A short sample list for the prototype. The real list will come from the supplier.
export const devices: Device[] = [
  ...list('Apple', 'yes', ['iPhone XS', 'iPhone XR', 'iPhone 11', 'iPhone 12', 'iPhone 13', 'iPhone 14', 'iPhone 15', 'iPhone 16'], 'Some iPhones sold in mainland China, Hong Kong and Macao have no eSIM or limited eSIM.'),
  ...list('Apple', 'no', ['iPhone 7', 'iPhone 8', 'iPhone X']),
  ...list('Samsung', 'yes', ['Galaxy S23', 'Galaxy S24', 'Galaxy Z Flip5', 'Galaxy Z Fold5']),
  ...list('Samsung', 'check', ['Galaxy S20', 'Galaxy S21', 'Galaxy A54'], 'eSIM on this model depends on where it was sold.'),
  ...list('Samsung', 'no', ['Galaxy S9', 'Galaxy A12']),
  ...list('Google', 'yes', ['Pixel 6', 'Pixel 7', 'Pixel 8', 'Pixel 9']),
  ...list('Google', 'check', ['Pixel 3'], 'eSIM on this model depends on where it was sold.'),
  ...list('Xiaomi', 'check', ['Xiaomi 13', 'Xiaomi 14', 'Redmi Note 13'], 'eSIM on this model depends on where it was sold.'),
  ...list('OnePlus', 'check', ['OnePlus 11', 'OnePlus 12'], 'eSIM on this model depends on where it was sold.'),
];
export const deviceBrands = [...new Set(devices.map((d) => d.brand))];
