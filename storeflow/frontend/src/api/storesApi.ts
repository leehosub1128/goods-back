import {z} from 'zod';
import type {Store, StoreJoinRequest} from '../types/models';
import {authenticatedRequest} from './core';
import {staffOptionSchema, storeSchema} from './schemas';

const joinRequestSchema = z.object({
  requestId: z.number().int().positive(),
  storeId: z.number().int().positive(),
  storeName: z.string(),
  memberName: z.string(),
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED']),
  requestedAt: z.string(),
  reviewedAt: z.string().nullable(),
}).transform((data): StoreJoinRequest => data);

export const storesApi = {
  rotateJoinCode(token: string, storeId: number) {
    return authenticatedRequest(`stores/${storeId}/join-code`, storeSchema, {token, options: {method: 'post'}});
  },
  async removeStaff(token: string, storeId: number, staffId: number) {
    await authenticatedRequest(`stores/${storeId}/staff/${staffId}`, z.null(), {token, options: {method: 'delete'}});
  },
  async leaveStore(token: string, storeId: number) {
    await authenticatedRequest(`stores/${storeId}/membership`, z.null(), {token, options: {method: 'delete'}});
  },
  getStores(token: string) {
    return authenticatedRequest('stores', z.array(storeSchema), {token});
  },
  getStaff(token: string, storeId: number) {
    return authenticatedRequest(`stores/${storeId}/staff`, z.array(staffOptionSchema), {token});
  },
  getMyJoinRequests(token: string) {
    return authenticatedRequest('stores/join-requests', z.array(joinRequestSchema), {token});
  },
  getPendingJoinRequests(token: string, storeId: number) {
    return authenticatedRequest(`stores/${storeId}/join-requests`, z.array(joinRequestSchema), {token});
  },
  async approveJoinRequest(token: string, storeId: number, requestId: number) {
    await authenticatedRequest(`stores/${storeId}/join-requests/${requestId}/approve`, z.null(), {token, options: {method: 'post'}});
  },
  async rejectJoinRequest(token: string, storeId: number, requestId: number) {
    await authenticatedRequest(`stores/${storeId}/join-requests/${requestId}/reject`, z.null(), {token, options: {method: 'post'}});
  },
  saveStore(token: string, store: Store) {
    const isEdit = store.id > 0;
    return authenticatedRequest(isEdit ? `stores/${store.id}` : 'stores', storeSchema, {
      token,
      options: {
        method: isEdit ? 'put' : 'post',
        json: {
          name: store.name,
          address: store.address,
          phone: store.phone,
          businessType: store.businessType,
        },
      },
    });
  },
  joinStore(token: string, joinCode: string) {
    return authenticatedRequest('stores/join', joinRequestSchema, {
      token,
      options: {method: 'post', json: {joinCode: joinCode.trim().toUpperCase()}},
    });
  },
  async deleteStore(token: string, storeId: number) {
    await authenticatedRequest(`stores/${storeId}`, z.null(), {
      token,
      options: {method: 'delete'},
    });
  },
} as const;
