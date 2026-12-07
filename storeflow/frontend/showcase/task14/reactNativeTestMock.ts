import React from 'react';

export const ActivityIndicator = 'ActivityIndicator';
export const Image = 'Image';
export const ScrollView = 'ScrollView';
export const Text = 'Text';
export const TextInput = 'TextInput';
export const View = 'View';
export function Pressable(props: Readonly<Record<string, unknown>>) {
  return React.createElement('View', {...props, accessible: true});
}
export const StyleSheet = {
  create: (styles: Readonly<Record<string, unknown>>) => styles,
  flatten: (style: unknown) => style,
};
