import { Check, ChevronDown, CircleAlert, Eye, EyeOff } from 'lucide-react-native';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Controller, type Control, type FieldValues, type Path, type RegisterOptions } from 'react-hook-form';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { TOUCH, color, corner, shared, space, type } from '@/theme';
import { IconButton } from './button';
import { Sheet, Pick, type Option } from './sheet';
import { T } from './text';

interface Props extends TextInputProps { label: string; error?: string; hint?: string; box?: ComponentProps<typeof TextInput>['ref'] }
/** A label that stays, the answer, and its problem directly underneath. */
export function Field({ label, error, hint, secureTextEntry, multiline, box, ...p }: Props) {
  const [shown, setShown] = useState(false), [on, setOn] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <T as="label" accessible={false}>{label}</T>
      <View style={[shared.row, s.box, on && s.on, !!error && { borderColor: color.danger }]}>
        <TextInput ref={box} cursorColor={color.forest} accessibilityLabel={error ? `${label}. ${error}` : label} accessibilityHint={hint} placeholderTextColor={color.quiet} secureTextEntry={secureTextEntry && !shown} multiline={multiline} {...p}
          onFocus={(e) => { setOn(true); p.onFocus?.(e); }} onBlur={(e) => { setOn(false); p.onBlur?.(e); }} style={[s.input, multiline && s.tall, p.readOnly && { color: color.quiet }]} />
        {secureTextEntry && <IconButton name={shown ? 'Hide password' : 'Show password'} onPress={() => setShown(!shown)}>{shown ? <EyeOff size={21} color={color.forest} /> : <Eye size={21} color={color.forest} />}</IconButton>}
      </View>
      <Problem>{error}</Problem>
      {!error && hint && <T as="small">{hint}</T>}
    </View>
  );
}
export const Problem = ({ children }: { children?: string }) => (children ? <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[shared.row, { gap: 6, alignItems: 'flex-start' }]}><CircleAlert size={17} color={color.danger} style={{ marginTop: 2 }} /><T as="small" color={color.danger} style={shared.fill}>{children}</T></View> : null);

/** A field that belongs to a form. `rule` returns what is wrong, or an empty string. */
export function FormField<F extends FieldValues>({ control, name, rule, ...p }: { control: Control<F>; name: Path<F>; rule?: (v: string, all: F) => string } & Omit<Props, 'value' | 'error'>) {
  const rules: RegisterOptions<F, Path<F>> = { validate: (v, all) => rule?.(String(v ?? ''), all) || true };
  return <Controller control={control} name={name} rules={rules as never} render={({ field, fieldState }) => <Field {...p} box={field.ref} value={field.value ?? ''} onChangeText={field.onChange} onBlur={field.onBlur} error={fieldState.error?.message} />} />;
}
export function Select<V extends string>({ label, value, options, onChange, placeholder = 'Choose', disabled }: { label: string; value: V | ''; options: Option<V>[]; onChange: (v: V) => void; placeholder?: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false), now = options.find((o) => o.value === value)?.label ?? placeholder;
  return <View style={{ gap: 6 }}><T as="label" accessible={false}>{label}</T>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${now}`} accessibilityState={{ disabled: !!disabled, expanded: open }} disabled={disabled} onPress={() => setOpen(true)} style={[shared.row, s.box, { paddingHorizontal: space.l }, disabled && { opacity: 0.5 }]}><T style={shared.fill} color={value ? undefined : color.quiet}>{now}</T><ChevronDown size={20} color={color.pine} /></Pressable>
    <Sheet open={open} title={label} onClose={() => setOpen(false)}><Pick options={options} value={value || undefined} onPick={(v) => { onChange(v); setOpen(false); }} /></Sheet></View>;
}
export function Tick({ checked, onChange, children, label, error }: { checked: boolean; onChange: (v: boolean) => void; children?: ReactNode; label: string; error?: string }) {
  return <View><Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={label} onPress={() => onChange(!checked)} style={[shared.row, { minHeight: TOUCH, gap: space.m }]}><View style={[s.tick, checked && { backgroundColor: color.forest, borderColor: color.forest }, !!error && { borderColor: color.danger }]}>{checked && <Check size={18} strokeWidth={3} color={color.white} />}</View><T style={shared.fill}>{label}</T></Pressable>{children}<Problem>{error}</Problem></View>;
}
const s = StyleSheet.create({
  box: { minHeight: 54, borderRadius: corner.input, borderWidth: 1.5, borderColor: color.edge, backgroundColor: color.white },
  on: { borderColor: color.pine, borderWidth: 2 },
  // Leave the line height out. Setting it to undefined makes Android hide what is typed.
  input: { flex: 1, fontFamily: type.body.fontFamily, fontSize: type.body.fontSize, color: color.text, paddingHorizontal: space.l, paddingVertical: space.m },
  tall: { minHeight: 120, textAlignVertical: 'top' },
  tick: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, borderColor: color.pine, alignItems: 'center', justifyContent: 'center', backgroundColor: color.white },
});
