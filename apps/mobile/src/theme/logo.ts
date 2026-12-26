import type { ImageSourcePropType } from 'react-native';
import { theme } from '.';

/** Concepts K, L and M try other brand guidelines, each with its own logo. */
const own: Partial<Record<typeof theme, ImageSourcePropType>> = { k: require('../../assets/logo-k.png'), l: require('../../assets/logo-l.png'), m: require('../../assets/logo-m.png') };
export const logo: ImageSourcePropType = own[theme] ?? require('../../assets/logo.png');
