import React from 'react';
import {ActivityIndicator, Text, View} from 'react-native';
import {palette} from '../theme/palette';
import {styles} from './styles';

export function LoadingOverlay() {
  return (
    <View accessibilityLabel="불러오는 중" accessibilityLiveRegion="polite" accessibilityState={{busy: true}} style={styles.loadingOverlay}>
      <ActivityIndicator color={palette.royalBlue} />
      <Text style={styles.loadingText}>불러오는 중</Text>
    </View>
  );
}
