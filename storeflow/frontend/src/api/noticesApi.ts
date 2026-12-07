import {File, Paths} from 'expo-file-system';
import {Platform} from 'react-native';
import {z} from 'zod';
import {noticeReadSchema, noticeReceiptSchema, noticeResponseSchema} from '../features/notices/model';
import type {Notice} from '../types/models';
import {authenticatedRawRequest, authenticatedRequest} from './core';
import {noticeSchema} from './schemas';

export type NoticePhotoInput = {readonly uri: string; readonly name: string; readonly mimeType: string};

async function photoBody(photo: NoticePhotoInput): Promise<FormData> {
  const body = new FormData();
  if (Platform.OS === 'web') {
    const source = await (await fetch(photo.uri)).blob();
    body.append('photo', new Blob([source], {type: photo.mimeType}), photo.name);
  } else {
    const local = new File(Paths.cache, `${Date.now()}-${photo.name}`);
    new File(photo.uri).copy(local);
    body.append('photo', {uri: local.uri, name: photo.name, type: photo.mimeType} as unknown as Blob);
  }
  return body;
}

export const noticesApi = {
  getNotices(token: string, storeId: number) {
    return authenticatedRequest(`stores/${storeId}/notices`, z.array(noticeSchema), {token});
  },
  getNoticeRecords(token: string, storeId: number) {
    return authenticatedRequest(`stores/${storeId}/notices`, z.array(noticeResponseSchema), {token});
  },
  getNotice(token: string, storeId: number, noticeId: number) {
    return authenticatedRequest(`stores/${storeId}/notices/${noticeId}`, noticeResponseSchema, {token});
  },
  markNoticeRead(token: string, storeId: number, noticeId: number) {
    return authenticatedRequest(`stores/${storeId}/notices/${noticeId}/read`, noticeReadSchema, {
      token, options: {method: 'post'},
    });
  },
  getNoticeReceipts(token: string, storeId: number, noticeId: number) {
    return authenticatedRequest(
      `stores/${storeId}/notices/${noticeId}/receipts`, z.array(noticeReceiptSchema), {token},
    );
  },
  saveNotice(token: string, storeId: number, notice: Notice) {
    const isEdit = notice.id > 0;
    return authenticatedRequest(
      isEdit ? `stores/${storeId}/notices/${notice.id}` : `stores/${storeId}/notices`,
      noticeSchema,
      {
        token,
        options: {
          method: isEdit ? 'put' : 'post',
          json: {title: notice.title, content: notice.content, pinned: notice.pinned},
        },
      },
    );
  },
  async deleteNotice(token: string, storeId: number, noticeId: number) {
    await authenticatedRequest(`stores/${storeId}/notices/${noticeId}`, z.null(), {
      token,
      options: {method: 'delete'},
    });
  },
  async uploadNoticePhoto(token: string, storeId: number, noticeId: number, photo: NoticePhotoInput) {
    return authenticatedRequest(`stores/${storeId}/notices/${noticeId}/photo`, noticeResponseSchema, {
      token, options: {method: 'put', body: await photoBody(photo)},
    });
  },
  downloadNoticePhoto(token: string, storeId: number, noticeId: number) {
    return authenticatedRawRequest(`stores/${storeId}/notices/${noticeId}/photo`, {token});
  },
  deleteNoticePhoto(token: string, storeId: number, noticeId: number) {
    return authenticatedRequest(`stores/${storeId}/notices/${noticeId}/photo`, noticeResponseSchema, {
      token, options: {method: 'delete'},
    });
  },
} as const;
