import React from 'react';
import {Pressable, StyleSheet, Text, TextInput, TextInputProps, View} from 'react-native';
import {palette} from '../theme/palette';
import {styles} from './styles';

type FieldProps = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  secureTextEntry?: boolean;
  multiline?: boolean;
} & Pick<TextInputProps, 'placeholder' | 'keyboardType' | 'autoCapitalize' | 'onFocus' | 'onBlur'>;

export function Field({
  label,
  value,
  onChangeText,
  secureTextEntry,
  multiline,
  placeholder,
  keyboardType,
  autoCapitalize,
  onFocus,
  onBlur,
}: FieldProps) {
  const [focused, setFocused] = React.useState(false);

  const handleFocus: NonNullable<TextInputProps['onFocus']> = event => {
    setFocused(true);
    onFocus?.(event);
  };

  const handleBlur: NonNullable<TextInputProps['onBlur']> = event => {
    setFocused(false);
    onBlur?.(event);
  };

  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={focusStyles.inputShell}>
        <TextInput
          style={[styles.input, focusStyles.inputReset, multiline && styles.textArea]}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secureTextEntry}
          multiline={multiline}
          placeholder={placeholder}
          placeholderTextColor={palette.placeholder}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          onFocus={handleFocus}
          onBlur={handleBlur}
        />
        <View
          pointerEvents="none"
          style={{...focusStyles.focusRing, ...(focused ? focusStyles.focusRingActive : {})}}
        />
      </View>
    </View>
  );
}

const focusStyles = StyleSheet.create({
  inputShell: {position: 'relative'},
  inputReset: {outlineColor: 'transparent', outlineStyle: 'solid', outlineWidth: 0},
  focusRing: {
    position: 'absolute',
    top: -4,
    right: -4,
    bottom: -4,
    left: -4,
    borderRadius: 12,
  },
  focusRingActive: {
    borderWidth: 2,
    borderColor: palette.royalBlue,
  },
});

export function Segment({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.segmentWrap}>
        {options.map(option => (
          <Pressable
            key={option}
            style={[styles.segment, value === option && styles.segmentActive]}
            onPress={() => onChange(option)}>
            <Text style={[styles.segmentText, value === option && styles.segmentTextActive]}>
              {option}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
