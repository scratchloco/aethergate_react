import { StyleSheet, TextInput, type TextInputProps } from 'react-native';

import { color, maxFontScale, radius, space, stroke, tap, type } from '../theme';

type Props = Omit<TextInputProps, 'style' | 'placeholderTextColor' | 'selectionColor'> & {
  /** Screen-reader name. */
  label: string;
  /** Several lines (quip text). */
  multiline?: boolean;
};

/** Bordered text input so fields read clearly as editable (Swift `ProfileEditorTextFieldChrome`). */
export function TextField({ label, multiline, ...rest }: Props) {
  return (
    <TextInput
      accessibilityLabel={label}
      placeholderTextColor={color.text.tertiary}
      selectionColor={color.accent}
      maxFontSizeMultiplier={maxFontScale}
      multiline={multiline}
      textAlignVertical={multiline ? 'top' : 'center'}
      style={[type.body, styles.input, multiline && styles.multiline]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: tap.minimum,
    paddingHorizontal: space.m,
    paddingVertical: space.m,
    borderRadius: radius.medium,
    borderCurve: 'continuous',
    borderWidth: stroke.hairline,
    borderColor: color.line.standard,
    backgroundColor: color.fillFaint,
    color: color.text.primary,
  },
  multiline: { minHeight: tap.minimum * 2 },
});
