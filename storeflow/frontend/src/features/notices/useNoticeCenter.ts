import {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {ApiEnvelopeError} from '../../api/core';
import {noticesApi} from '../../api/noticesApi';
import {
  createSyncedNotificationClient,
  NotificationConnectionError,
  notificationsApi,
} from '../../api/notificationsApi';
import type {MemberRole} from '../../types/models';
import {alert} from '../../utils/alert';
import type {NoticeReceiptResponse, NoticeResponse} from './types';
import {markNoticeReadLocally, receiptFailureMessage, shouldMarkNoticeRead} from './state';
import type {Notification} from '../notifications/model';
import type {StoreRealtimeUpdate} from '../notifications/model';
import {
  mergeNotifications,
  notificationErrorMessage,
  readNotificationLocally,
  requiresNoticeRefresh,
  unreadNotificationCount,
} from '../notifications/state';

type UseNoticeCenterOptions = {
  readonly token: string;
  readonly storeId: number | null;
  readonly memberId: number;
  readonly memberRole: MemberRole;
  readonly onStoreUpdate?: (update: StoreRealtimeUpdate) => void;
  readonly onRealtimeReconnect?: () => void;
};

type NoticePhoto = {readonly uri: string; readonly name: string; readonly mimeType: string};

type NoticeCenter = {
  readonly notices: readonly NoticeResponse[];
  readonly notifications: readonly Notification[];
  readonly unreadCount: number;
  readonly loading: boolean;
  readonly error: string | null;
  readonly connectionMessage: string | null;
  readonly toast: Notification | null;
  readonly selectedNotice: NoticeResponse | null;
  readonly receipts: readonly NoticeReceiptResponse[];
  readonly receiptError: string | null;
  readonly composing: boolean;
  readonly editingNotice: NoticeResponse | null;
  readonly savingNotice: boolean;
  readonly composeError: string | null;
  readonly photoUris: Readonly<Record<number, string>>;
  readonly selectedPhotoUri: string | null;
  readonly openNotice: (notice: NoticeResponse) => Promise<void>;
  readonly closeNotice: () => void;
  readonly openCompose: () => void;
  readonly openEdit: () => void;
  readonly closeCompose: () => void;
  readonly submitNotice: (input: {readonly title: string; readonly content: string; readonly pinned: boolean; readonly photo?: NoticePhoto | null}) => Promise<void>;
  readonly deleteNoticePhoto: () => Promise<void>;
  readonly deleteNotice: () => Promise<void>;
  readonly deletingNotice: boolean;
  readonly markNotificationRead: (notificationId: number) => Promise<void>;
  readonly markAllNotificationsRead: () => Promise<void>;
  readonly refresh: () => Promise<void>;
  readonly dismissToast: () => void;
};

async function responseDataUri(response: Response): Promise<string> {
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new TypeError('공지 사진을 표시할 수 없습니다.'));
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new TypeError('공지 사진을 표시할 수 없습니다.'));
    reader.readAsDataURL(blob);
  });
}

function requestErrorMessage(error: unknown): string {
  if (error instanceof ApiEnvelopeError) {
    const roleMessage = receiptFailureMessage(error.status);
    if (roleMessage) return roleMessage;
  }
  return error instanceof Error ? error.message : '요청을 처리하지 못했어요.';
}

export function useNoticeCenter({
  token,
  storeId,
  memberId,
  memberRole,
  onStoreUpdate,
  onRealtimeReconnect,
}: UseNoticeCenterOptions): NoticeCenter {
  const scopeKey = `${token}\u0000${storeId ?? ''}\u0000${memberId}`;
  const [notices, setNotices] = useState<readonly NoticeResponse[]>([]);
  const [notifications, setNotifications] = useState<readonly Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connectionMessage, setConnectionMessage] = useState<string | null>(null);
  const [toast, setToast] = useState<Notification | null>(null);
  const [selectedNotice, setSelectedNotice] = useState<NoticeResponse | null>(null);
  const [receipts, setReceipts] = useState<readonly NoticeReceiptResponse[]>([]);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  const [editingNotice, setEditingNotice] = useState<NoticeResponse | null>(null);
  const [savingNotice, setSavingNotice] = useState(false);
  const pendingSave = useRef<symbol | null>(null);
  const [composeError, setComposeError] = useState<string | null>(null);
  const [photoUris, setPhotoUris] = useState<Readonly<Record<number, string>>>({});
  const [selectedPhotoUri, setSelectedPhotoUri] = useState<string | null>(null);
  const [deletingNoticeId, setDeletingNoticeId] = useState<number | null>(null);
  const pendingDelete = useRef<{noticeId: number} | null>(null);
  const deletedNoticeIds = useRef(new Set<number>());
  const pendingReads = useRef(new Set<number>());
  const knownNotificationIds = useRef(new Set<number>());
  const requestedPhotos = useRef<Set<number>>(new Set());
  const currentScope = useRef(scopeKey);
  currentScope.current = scopeKey;

  useLayoutEffect(() => {
    pendingReads.current.clear();
    knownNotificationIds.current.clear();
    requestedPhotos.current.clear();
    pendingDelete.current = null;
    deletedNoticeIds.current.clear();
    setDeletingNoticeId(null);
    setNotices([]);
    setNotifications([]);
    setLoading(false);
    setError(null);
    setConnectionMessage(null);
    setToast(null);
    setSelectedNotice(null);
    setReceipts([]);
    setReceiptError(null);
    setComposing(false);
    setEditingNotice(null);
    pendingSave.current = null;
    setSavingNotice(false);
    setComposeError(null);
    setPhotoUris({});
    setSelectedPhotoUri(null);
  }, [scopeKey]);

  useEffect(() => {
    if (!token || storeId === null) return;
    const requestedScope = scopeKey;
    const pending = notices.filter(notice => notice.hasPhoto && !requestedPhotos.current.has(notice.noticeId));
    if (pending.length === 0) return;
    pending.forEach(notice => requestedPhotos.current.add(notice.noticeId));
    void Promise.all(pending.map(async notice => {
      try {
        const uri = await responseDataUri(await noticesApi.downloadNoticePhoto(token, storeId, notice.noticeId));
        if (currentScope.current === requestedScope) setPhotoUris(current => ({...current, [notice.noticeId]: uri}));
      } catch {
      }
    }));
  }, [notices, scopeKey, storeId, token]);

  const refresh = useCallback(async () => {
    if (!token || storeId === null) return;
    const requestedScope = scopeKey;
    setLoading(true);
    setError(null);
    try {
      const [nextNotices, nextNotifications] = await Promise.all([
        noticesApi.getNoticeRecords(token, storeId),
        notificationsApi.getNotifications(token),
      ]);
      if (currentScope.current !== requestedScope) return;
      setNotices(nextNotices.filter(notice => !deletedNoticeIds.current.has(notice.noticeId)));
      setNotifications(current => mergeNotifications(current, nextNotifications));
      nextNotifications.forEach(item => knownNotificationIds.current.add(item.notificationId));
    } catch (nextError) {
      if (currentScope.current !== requestedScope) return;
      setError(requestErrorMessage(nextError));
    } finally {
      if (currentScope.current === requestedScope) setLoading(false);
    }
  }, [scopeKey, storeId, token]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!token) return;
    const requestedScope = scopeKey;
    const isCurrentScope = () => currentScope.current === requestedScope;
    const refreshNoticeRecords = async () => {
      if (storeId === null) return;
      try {
        const nextNotices = await noticesApi.getNoticeRecords(token, storeId);
        if (isCurrentScope()) setNotices(nextNotices.filter(notice => !deletedNoticeIds.current.has(notice.noticeId)));
      } catch (nextError) {
        if (isCurrentScope()) setError(requestErrorMessage(nextError));
      }
    };
    const client = createSyncedNotificationClient({
      getToken: () => token,
      onResync: recovered => {
        if (!isCurrentScope()) return;
        const fresh = recovered.filter(item => {
          if (knownNotificationIds.current.has(item.notificationId)) return false;
          knownNotificationIds.current.add(item.notificationId);
          return true;
        });
        setNotifications(current => mergeNotifications(current, recovered));
        if (requiresNoticeRefresh(recovered)) void refreshNoticeRecords();
      },
      onNotification: incoming => {
        if (!isCurrentScope()) return;
        if (knownNotificationIds.current.has(incoming.notificationId)) return;
        knownNotificationIds.current.add(incoming.notificationId);
        setNotifications(current => mergeNotifications(current, [incoming]));
        setToast(incoming);
        if (requiresNoticeRefresh([incoming])) void refreshNoticeRecords();
      },
      onStoreUpdate: update => {
        if (!isCurrentScope()) return;
        if ((update.type === 'NOTICE_CREATED' || update.type === 'STORE_REFRESH')
            && (update.storeId === null || update.storeId === storeId)) {
          void refreshNoticeRecords();
        }
        onStoreUpdate?.(update);
      },
      onReconnect: () => {
        if (!isCurrentScope()) return;
        if (storeId !== null) void refreshNoticeRecords();
        onRealtimeReconnect?.();
      },
      onError: nextError => {
        if (isCurrentScope() && nextError instanceof NotificationConnectionError) {
          setConnectionMessage(notificationErrorMessage(nextError.source));
        }
      },
    });
    client.activate();
    return () => {
      void client.deactivate();
    };
  }, [onRealtimeReconnect, onStoreUpdate, scopeKey, storeId, token]);

  const openNotice = useCallback(async (notice: NoticeResponse) => {
    const requestedScope = scopeKey;
    setSelectedNotice(notice);
    setReceipts([]);
    setReceiptError(null);
    setSelectedPhotoUri(photoUris[notice.noticeId] ?? null);
    if (storeId === null) return;
    if (notice.hasPhoto && !photoUris[notice.noticeId]) {
      try {
        const uri = await responseDataUri(await noticesApi.downloadNoticePhoto(token, storeId, notice.noticeId));
        if (currentScope.current === requestedScope) {
          setSelectedPhotoUri(uri);
          setPhotoUris(current => ({...current, [notice.noticeId]: uri}));
        }
      } catch {
      }
    }
    if (shouldMarkNoticeRead(notice, memberId, pendingReads.current.has(notice.noticeId))) {
      pendingReads.current.add(notice.noticeId);
      try {
        const read = await noticesApi.markNoticeRead(token, storeId, notice.noticeId);
        if (currentScope.current !== requestedScope) return;
        setNotices(current => current.map(item =>
          item.noticeId === notice.noticeId ? markNoticeReadLocally(item, read.readAt) : item,
        ));
        setSelectedNotice(current => current?.noticeId === notice.noticeId
          ? markNoticeReadLocally(current, read.readAt)
          : current);
      } catch (nextError) {
        if (currentScope.current === requestedScope) setError(requestErrorMessage(nextError));
      } finally {
        pendingReads.current.delete(notice.noticeId);
      }
    }
    if (memberRole === 'OWNER') {
      try {
        const nextReceipts = await noticesApi.getNoticeReceipts(token, storeId, notice.noticeId);
        if (currentScope.current === requestedScope) setReceipts(nextReceipts);
      } catch (nextError) {
        if (currentScope.current === requestedScope) setReceiptError(requestErrorMessage(nextError));
      }
    }
  }, [memberId, memberRole, photoUris, scopeKey, storeId, token]);

  const submitNotice = useCallback(async (input: {readonly title: string; readonly content: string; readonly pinned: boolean; readonly photo?: NoticePhoto | null}) => {
    const requestedScope = scopeKey;
    if (memberRole !== 'OWNER' || storeId === null || pendingSave.current) return;
    const operation = Symbol();
    pendingSave.current = operation;
    setSavingNotice(true);
    const {photo, ...notice} = input;
    setComposeError(null);
    try {
      const saved = await noticesApi.saveNotice(token, storeId, {id: editingNotice?.noticeId ?? 0, storeId, ...notice});
      if (!editingNotice && photo) await noticesApi.uploadNoticePhoto(token, storeId, saved.id, photo);
      if (currentScope.current !== requestedScope || pendingSave.current !== operation) return;
      if (editingNotice) {
        const fields = {title: saved.title, content: saved.content, pinned: saved.pinned};
        setSelectedNotice(current => current?.noticeId === saved.id ? {...current, ...fields} : current);
        setNotices(current => current.map(item => item.noticeId === saved.id ? {...item, ...fields} : item));
      }
      setComposing(false);
      setEditingNotice(null);
      await refresh();
    } catch (nextError) {
      if (currentScope.current === requestedScope && pendingSave.current === operation) setComposeError(requestErrorMessage(nextError));
    } finally {
      if (pendingSave.current === operation) {
        pendingSave.current = null;
        setSavingNotice(false);
      }
    }
  }, [editingNotice, memberRole, refresh, scopeKey, storeId, token]);

  const deleteNotice = useCallback(async () => {
    if (memberRole !== 'OWNER' || storeId === null || !selectedNotice || pendingDelete.current) return;
    const operation = {noticeId: selectedNotice.noticeId};
    const {noticeId} = operation;
    pendingDelete.current = operation;
    setDeletingNoticeId(noticeId);
    try {
      await noticesApi.deleteNotice(token, storeId, noticeId);
      if (pendingDelete.current !== operation || currentScope.current !== scopeKey) return;
      deletedNoticeIds.current.add(noticeId);
      setNotices(current => current.filter(notice => notice.noticeId !== noticeId));
      setSelectedNotice(current => current?.noticeId === noticeId ? null : current);
    } catch (nextError) {
      if (pendingDelete.current === operation && currentScope.current === scopeKey) {
        alert('공지 삭제 실패', nextError instanceof Error ? nextError.message : '공지를 삭제하지 못했어요.');
      }
    } finally {
      if (pendingDelete.current === operation) {
        pendingDelete.current = null;
        setDeletingNoticeId(null);
      }
    }
  }, [memberRole, scopeKey, selectedNotice, storeId, token]);

  const deleteNoticePhoto = useCallback(async () => {
    const requestedScope = scopeKey;
    if (storeId === null || !selectedNotice) return;
    const noticeId = selectedNotice.noticeId;
    try {
      const updated = await noticesApi.deleteNoticePhoto(token, storeId, noticeId);
      if (currentScope.current !== requestedScope || deletedNoticeIds.current.has(noticeId)) return;
      requestedPhotos.current.delete(noticeId);
      setPhotoUris(current => {
        const {[noticeId]: _removed, ...rest} = current;
        return rest;
      });
      setSelectedPhotoUri(null);
      setSelectedNotice(current => current?.noticeId === noticeId ? updated : current);
      setNotices(current => current.map(item => item.noticeId === noticeId ? updated : item));
    } catch (nextError) {
      if (currentScope.current === requestedScope && !deletedNoticeIds.current.has(noticeId)) {
        alert('사진 삭제 실패', nextError instanceof Error ? nextError.message : '사진을 삭제하지 못했어요.');
      }
    }
  }, [scopeKey, selectedNotice, storeId, token]);

  const markNotificationRead = useCallback(async (notificationId: number) => {
    const requestedScope = scopeKey;
    try {
      const saved = await notificationsApi.markNotificationRead(token, notificationId);
      if (currentScope.current !== requestedScope) return;
      setNotifications(current => mergeNotifications(
        readNotificationLocally(current, notificationId),
        [saved],
      ));
    } catch (nextError) {
      if (currentScope.current === requestedScope) setError(requestErrorMessage(nextError));
    }
  }, [scopeKey, token]);

  const markAllNotificationsRead = useCallback(async () => {
    const requestedScope = scopeKey;
    try {
      await notificationsApi.markAllNotificationsRead(token);
      if (currentScope.current !== requestedScope) return;
      setNotifications(current => current.map(item => item.read ? item : {...item, read: true}));
    } catch (nextError) {
      if (currentScope.current === requestedScope) setError(requestErrorMessage(nextError));
    }
  }, [scopeKey, token]);

  return {
    notices,
    notifications,
    unreadCount: unreadNotificationCount(notifications),
    loading,
    error,
    connectionMessage,
    toast,
    selectedNotice,
    receipts,
    receiptError,
    composing,
    editingNotice,
    savingNotice,
    composeError,
    photoUris,
    selectedPhotoUri,
    openNotice,
    closeNotice: () => { setSelectedNotice(null); setSelectedPhotoUri(null); },
    openCompose: () => { setComposeError(null); setComposing(true); },
    openEdit: () => {
      if (memberRole !== 'OWNER' || !selectedNotice || pendingDelete.current || pendingSave.current) return;
      setComposeError(null);
      setEditingNotice(selectedNotice);
      setComposing(true);
    },
    closeCompose: () => { setComposing(false); setEditingNotice(null); setComposeError(null); },
    submitNotice,
    deleteNoticePhoto,
    deleteNotice,
    deletingNotice: deletingNoticeId !== null,
    markNotificationRead,
    markAllNotificationsRead,
    refresh,
    dismissToast: () => setToast(null),
  };
}
