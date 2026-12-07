import {Platform} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {z} from 'zod';
import {API_BASE_URL} from '../../api/core';

export const receiptRequestSchema = z.object({
  requestId: z.string().min(1).max(80),
  lines: z.array(z.object({name: z.string().min(1).max(120), quantity: z.number().int().positive(),
    receivedDate: z.iso.date().nullable(), expirationDate: z.iso.date().nullable()})).min(1).max(100),
});
export type ReceiptRequest = z.output<typeof receiptRequestSchema>;
const key = (storeId: number) => `storeflow.receipt.${API_BASE_URL.replace(/[^a-z0-9]/gi, '_')}.${storeId}`;

export async function readReceiptRecovery(storeId: number): Promise<ReceiptRequest | null> {
  const value = Platform.OS === 'web'
    ? (typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(key(storeId)))
    : await SecureStore.getItemAsync(key(storeId));
  return value ? receiptRequestSchema.parse(JSON.parse(value)) : null;
}

export async function saveReceiptRecovery(storeId: number, request: ReceiptRequest): Promise<void> {
  const value = JSON.stringify(request);
  if (Platform.OS === 'web') {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(key(storeId), value);
  } else await SecureStore.setItemAsync(key(storeId), value);
}

export async function clearReceiptRecovery(storeId: number): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(key(storeId));
  } else await SecureStore.deleteItemAsync(key(storeId));
}
