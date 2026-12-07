import React from 'react';
import {KeyboardAvoidingView, Platform, View} from 'react-native';
import type {StyleProp, ViewStyle} from 'react-native';

export function KeyboardViewport({children, style}: React.PropsWithChildren<{style?: StyleProp<ViewStyle>}>) {
  if (Platform.OS === 'web') return style ? <View style={style}>{children}</View> : <>{children}</>;
  return (
    <KeyboardAvoidingView style={[{flex: 1}, style]} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      {children}
    </KeyboardAvoidingView>
  );
}
