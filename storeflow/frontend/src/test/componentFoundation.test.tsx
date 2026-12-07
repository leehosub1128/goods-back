import * as FileSystem from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import {Alert, Text} from 'react-native';
import {act, create} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {describe, expect, it, vi} from 'vitest';

describe('React Native component test foundation', () => {
  it('renders a native component with React 19 async utilities', async () => {
    // Given: a small React Native component
    // When: React 19 renders it through the component-test seam
    let renderer: ReactTestRenderer | undefined;
    await act(async () => {
      renderer = create(<Text accessibilityRole="text">Ready</Text>);
    });

    // Then: its user-visible output is queryable
    if (!renderer) {
      throw new Error('Component renderer was not created.');
    }
    expect(renderer.root.findByType(Text).children).toEqual(['Ready']);
  });

  it('provides deterministic native and browser boundary mocks', async () => {
    // Given: image selection fails and the other native boundaries are loaded
    vi.mocked(ImagePicker.launchImageLibraryAsync).mockRejectedValue(new Error('picker failed'));

    // When: a test exercises each mocked boundary
    Alert.alert('title');
    const socket = new WebSocket('ws://localhost/ws');

    // Then: failures and platform services stay locally observable
    await expect(ImagePicker.launchImageLibraryAsync()).rejects.toThrow('picker failed');
    expect(Alert.alert).toHaveBeenCalledWith('title');
    expect(FileSystem.Paths.cache).toBe('file:///cache/');
    expect(Sharing.shareAsync).toBeTypeOf('function');
    expect(socket.url).toBe('ws://localhost/ws');
  });
});
