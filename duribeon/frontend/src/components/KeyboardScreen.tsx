import type { ReactNode } from 'react';
import { KeyboardAvoidingView, View, type ViewProps } from 'react-native';

export function KeyboardScreen({ children, style, pointerEvents = 'auto' }: {
  children: ReactNode;
  style?: ViewProps['style'];
  pointerEvents?: ViewProps['pointerEvents'];
}) {
  return (
    <KeyboardAvoidingView behavior="padding" style={[{ flex: 1 }, style]} pointerEvents={pointerEvents}>
      {/* 고정 버튼도 키보드 위의 줄어든 영역을 기준으로 배치한다. */}
      <View style={{ flex: 1 }} pointerEvents={pointerEvents}>{children}</View>
    </KeyboardAvoidingView>
  );
}
