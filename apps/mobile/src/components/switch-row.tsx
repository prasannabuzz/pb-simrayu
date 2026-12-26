import { Switch, View } from 'react-native';
import { color, shared, space } from '@/theme';
import { T } from './text';
export const SwitchRow = ({ label, note, on, set }: { label: string; note?: string; on: boolean; set: (v: boolean) => void }) => <View style={[shared.row, { gap: space.m, minHeight: 64, paddingVertical: space.s }]}><View style={shared.fill}><T as="label">{label}</T>{note && <T as="small">{note}</T>}</View><Switch thumbColor={color.white} accessibilityLabel={label} accessibilityHint={note} value={on} onValueChange={set} trackColor={{ true: color.emerald }} style={{ alignSelf: 'center' }} /></View>;
