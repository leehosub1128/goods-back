import {File, Paths} from 'expo-file-system';
import {Platform} from 'react-native';
import {z} from 'zod';
import {inventoryAdjustmentSchema, inventoryCategorySchema, inventoryItemSchema, receiptParseResultSchema} from '../features/inventory/model';
import type {InventoryCategoryInput} from '../features/inventory/model';
import {authenticatedRawRequest, authenticatedRequest} from './core';

const path = (storeId: number, suffix = '') => `stores/${storeId}/inventory${suffix}`;

type PhotoInput = {readonly uri: string; readonly name: string; readonly mimeType: string};

async function photoBody(photo: PhotoInput): Promise<FormData> {
  const body = new FormData();
  if (Platform.OS === 'web') {
    const source = await (await fetch(photo.uri)).blob();
    body.append('photo', new Blob([source], {type: photo.mimeType}), photo.name);
  } else {
    // Mirrors issuesApi's native upload path: React Native's FormData bridge on
    // Android can drop a {uri, name, type} part unless it comes from a local file:// copy.
    const local = new File(Paths.cache, `${Date.now()}-${photo.name}`);
    new File(photo.uri).copy(local);
    body.append('photo', {uri: local.uri, name: photo.name, type: photo.mimeType} as unknown as Blob);
  }
  return body;
}

export const inventoryApi = {
  getInventoryItems(token: string, storeId: number) {
    return authenticatedRequest(path(storeId), z.array(inventoryItemSchema), {token});
  },
  getInventoryItem(token: string, storeId: number, itemId: number) {
    return authenticatedRequest(path(storeId, `/${itemId}`), inventoryItemSchema, {token});
  },
  getInventoryHistory(token: string, storeId: number, itemId: number) {
    return authenticatedRequest(path(storeId, `/${itemId}/history`), z.array(inventoryAdjustmentSchema), {token});
  },
  createInventoryItem(token: string, storeId: number, input: {readonly name: string; readonly currentQuantity: number; readonly targetQuantity: number; readonly reorderPoint: number; readonly categoryId: number | null; readonly lastReceivedDate?: string | null; readonly expirationDate?: string | null}) {
    return authenticatedRequest(path(storeId), inventoryItemSchema, {
      token, options: {method: 'post', json: input},
    });
  },
  updateInventoryItem(token: string, storeId: number, itemId: number, input: {readonly name: string; readonly targetQuantity: number; readonly reorderPoint: number; readonly version: number; readonly categoryId: number | null; readonly lastReceivedDate?: string | null; readonly expirationDate?: string | null}) {
    return authenticatedRequest(path(storeId, `/${itemId}`), inventoryItemSchema, {
      token, options: {method: 'put', json: input},
    });
  },
  parseReceiptText(token: string, storeId: number, recognizedText: string) {
    return authenticatedRequest(path(storeId, '/receipts/parse'), receiptParseResultSchema, {
      token, options: {method: 'post', json: {recognizedText}},
    });
  },
  applyReceipt(token: string, storeId: number, input: {readonly requestId: string; readonly lines: readonly {readonly name: string; readonly quantity: number; readonly receivedDate: string | null; readonly expirationDate: string | null}[]}) {
    return authenticatedRequest(path(storeId, '/receipts/apply'), z.array(inventoryItemSchema), {
      token, options: {method: 'post', json: input},
    });
  },
  async scanReceiptPhoto(token: string, storeId: number, photo: PhotoInput) {
    return authenticatedRequest(path(storeId, '/receipts/scan'), receiptParseResultSchema, {
      token, options: {method: 'post', body: await photoBody(photo)},
    });
  },
  adjustInventoryItem(token: string, storeId: number, itemId: number, input: {readonly quantityDelta: number; readonly reason: string; readonly version: number}) {
    return authenticatedRequest(path(storeId, `/${itemId}/adjustments`), inventoryItemSchema, {
      token, options: {method: 'post', json: input},
    });
  },
  async uploadInventoryPhoto(token: string, storeId: number, itemId: number, photo: PhotoInput) {
    return authenticatedRequest(path(storeId, `/${itemId}/photo`), inventoryItemSchema, {
      token, options: {method: 'put', body: await photoBody(photo)},
    });
  },
  downloadInventoryPhoto(token: string, storeId: number, itemId: number) {
    return authenticatedRawRequest(path(storeId, `/${itemId}/photo`), {token});
  },
  deleteInventoryPhoto(token: string, storeId: number, itemId: number) {
    return authenticatedRequest(path(storeId, `/${itemId}/photo`), inventoryItemSchema, {
      token, options: {method: 'delete'},
    });
  },
  getInventoryCategories(token: string, storeId: number) {
    return authenticatedRequest(path(storeId, '/categories'), z.array(inventoryCategorySchema), {token});
  },
  createInventoryCategory(token: string, storeId: number, input: InventoryCategoryInput) {
    return authenticatedRequest(path(storeId, '/categories'), inventoryCategorySchema, {
      token, options: {method: 'post', json: input},
    });
  },
  updateInventoryCategory(token: string, storeId: number, categoryId: number, input: InventoryCategoryInput) {
    return authenticatedRequest(path(storeId, `/categories/${categoryId}`), inventoryCategorySchema, {
      token, options: {method: 'put', json: input},
    });
  },
  async deleteInventoryCategory(token: string, storeId: number, categoryId: number) {
    await authenticatedRequest(path(storeId, `/categories/${categoryId}`), z.null(), {
      token, options: {method: 'delete'},
    });
  },
} as const;
