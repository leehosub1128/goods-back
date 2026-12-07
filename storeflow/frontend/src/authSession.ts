import {Platform} from 'react-native';
import * as SecureStore from 'expo-secure-store';

const key = 'storeflow.session';

// Web sessions survive refresh in this tab only; native tokens use the OS keychain.
export async function readSession(): Promise<string | null> {
  try {
    return Platform.OS === 'web'
      ? (typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(key))
      : await SecureStore.getItemAsync(key);
  } catch { return null; }
}

export async function saveSession(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(key, token);
  } else {
    await SecureStore.setItemAsync(key, token);
  }
}

export async function clearSession(): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(key);
  } else {
    await SecureStore.deleteItemAsync(key);
  }
}
