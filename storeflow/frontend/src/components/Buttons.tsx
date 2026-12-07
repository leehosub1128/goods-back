import React from 'react';
import {GestureResponderEvent, Pressable, Text} from 'react-native';
import {styles} from './styles';

export function PrimaryButton({title, onPress, disabled = false}: {title: string; onPress: () => void; disabled?: boolean}) {
  return (
    <Pressable disabled={disabled} style={styles.primaryButton} onPress={onPress}>
      <Text style={styles.primaryButtonText}>{title}</Text>
    </Pressable>
  );
}

export function TextButton({title, onPress, danger}: {title: string; onPress: (event: GestureResponderEvent) => void; danger?: boolean}) {
  return (
    <Pressable onPress={onPress} style={styles.textButton}>
      <Text style={[styles.textButtonText, danger && styles.dangerText]}>{title}</Text>
    </Pressable>
  );
}

export function SmallDelete({onPress}: {onPress: () => void}) {
  return (
    <Pressable style={styles.smallDelete} onPress={onPress}>
      <Text style={styles.smallDeleteText}>삭제</Text>
    </Pressable>
  );
}
