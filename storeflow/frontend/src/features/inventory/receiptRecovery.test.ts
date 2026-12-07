import {afterEach, expect, it, vi} from 'vitest';
import {readReceiptRecovery, saveReceiptRecovery, clearReceiptRecovery} from './receiptRecovery';
afterEach(() => vi.unstubAllGlobals());
it('keeps the exact request across reloads and separates stores', async () => {
  const values = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key)});
  const request = {requestId: 'same-retry', lines: [{name: '우유', quantity: 3, receivedDate: null, expirationDate: '2026-10-08'}]};
  await saveReceiptRecovery(1, request);
  expect(await readReceiptRecovery(1)).toEqual(request);
  expect(await readReceiptRecovery(2)).toBeNull();
  await clearReceiptRecovery(1);
  expect(await readReceiptRecovery(1)).toBeNull();
});
