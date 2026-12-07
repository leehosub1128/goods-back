import React, {useState} from 'react';
import {Alert, Pressable, StyleSheet, Text, View} from 'react-native';
import {NoticeModal} from '../components/EntityModals';
import {StatePanel} from '../components/PdfLayout';
import {NoticeDetail, NoticeList} from '../features/notices/NoticeViews';
import {useNoticeCenter} from '../features/notices/useNoticeCenter';
import {LiveToast, NotificationInbox} from '../features/notifications/NotificationViews';
import {palette, radius, spacing, typography} from '../theme/palette';
import type {MemberRole, Notice} from '../types/models';

type NoticeScreenProps = {
  readonly storeId: number | null;
  readonly notices: readonly Notice[];
  readonly onSave: (notice: Notice) => void;
  readonly onDelete: (id: number) => void;
  readonly token?: string;
  readonly memberId?: number;
  readonly memberRole?: MemberRole;
};

export function NoticeScreen({
  storeId,
  notices: legacyNotices,
  onSave,
  onDelete,
  token = '',
  memberId = 0,
  memberRole = 'STAFF',
}: NoticeScreenProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Notice | null>(null);
  const [inboxOpen, setInboxOpen] = useState(false);
  const center = useNoticeCenter({token, storeId, memberId, memberRole});
  const connected = token.length > 0 && memberId > 0;
  const owner = memberRole === 'OWNER';

  function openCreate() {
    if (!storeId) {
      Alert.alert('매장 필요', '먼저 매장을 등록해 주세요.');
      return;
    }
    setEditing(null);
    setModalOpen(true);
  }

  if (inboxOpen && connected) {
    return (
      <View style={screenStyles.screen}>
        {center.connectionMessage ? <Text accessibilityLiveRegion="polite" style={screenStyles.connection}>{center.connectionMessage}</Text> : null}
        {center.error ? <StatePanel kind="error" message={center.error} actionLabel="다시 시도" onAction={() => void center.refresh()} /> : null}
        <NotificationInbox
          notifications={center.notifications}
          onBack={() => setInboxOpen(false)}
          onRead={notificationId => void center.markNotificationRead(notificationId)}
          onReadAll={() => void center.markAllNotificationsRead()}
          onOpen={() => setInboxOpen(false)}
        />
      </View>
    );
  }

  if (center.selectedNotice && connected) {
    return (
      <View style={screenStyles.screen}>
        {center.error ? <StatePanel kind="error" message={center.error} actionLabel="다시 시도" onAction={() => void center.refresh()} /> : null}
        <NoticeDetail
          notice={center.selectedNotice}
          owner={owner}
          receipts={center.receipts}
          receiptError={center.receiptError}
          photoUri={center.selectedPhotoUri}
          onBack={center.closeNotice}
          onRemovePhoto={() => void center.deleteNoticePhoto()}
        />
      </View>
    );
  }

  return (
    <View style={screenStyles.screen}>
      {connected ? (
        <View style={screenStyles.notificationRow}>
          <Pressable accessibilityLabel={`알림 ${center.unreadCount}개`} accessibilityRole="button" onPress={() => setInboxOpen(true)} style={screenStyles.notificationButton}>
            <Text style={screenStyles.notificationText}>알림</Text>
            {center.unreadCount > 0 ? <Text style={screenStyles.badge}>{center.unreadCount > 99 ? '99+' : center.unreadCount}</Text> : null}
          </Pressable>
        </View>
      ) : null}
      {center.toast ? (
        <LiveToast notification={center.toast} onDismiss={center.dismissToast} onOpen={() => {
          setInboxOpen(true);
          center.dismissToast();
        }} />
      ) : null}
      {center.error ? <StatePanel kind="error" message={center.error} actionLabel="다시 시도" onAction={() => void center.refresh()} /> : null}
      {center.connectionMessage && !center.error ? <Text accessibilityLiveRegion="polite" style={screenStyles.connection}>{center.connectionMessage}</Text> : null}
      {connected ? (
        center.error && center.notices.length === 0 ? null : center.loading && center.notices.length === 0 ? <StatePanel kind="loading" message="공지를 불러오는 중이에요." /> : (
          <NoticeList notices={center.notices} owner={owner} photoUris={center.photoUris} onCreate={openCreate} onOpen={notice => void center.openNotice(notice)} />
        )
      ) : (
        <LegacyNoticeList notices={legacyNotices} onCreate={openCreate} onDelete={onDelete} onEdit={notice => {
          setEditing(notice);
          setModalOpen(true);
        }} />
      )}
      <NoticeModal
        visible={modalOpen}
        storeId={storeId ?? 0}
        notice={editing}
        onClose={() => setModalOpen(false)}
        onSave={notice => {
          onSave(notice);
          setModalOpen(false);
          if (connected) void center.refresh();
        }}
      />
    </View>
  );
}

function LegacyNoticeList({
  notices,
  onCreate,
  onDelete,
  onEdit,
}: {
  readonly notices: readonly Notice[];
  readonly onCreate: () => void;
  readonly onDelete: (id: number) => void;
  readonly onEdit: (notice: Notice) => void;
}) {
  return (
    <View style={screenStyles.stack}>
      <View style={screenStyles.legacyHeading}>
        <View style={screenStyles.headingCopy}>
          <Text accessibilityRole="header" style={screenStyles.title}>공지</Text>
          <Text style={screenStyles.subtitle}>매장 구성원과 꼭 확인할 내용을 공유해요.</Text>
        </View>
        <Pressable accessibilityLabel="공지 등록" accessibilityRole="button" onPress={onCreate} style={screenStyles.createButton}>
          <Text style={screenStyles.createText}>등록</Text>
        </Pressable>
      </View>
      {notices.length === 0 ? <StatePanel kind="empty" message="아직 등록된 공지가 없어요." actionLabel="첫 공지 등록" onAction={onCreate} /> : notices.map(notice => (
        <Pressable accessibilityLabel={notice.title} accessibilityRole="button" key={notice.id} onPress={() => onEdit(notice)} style={screenStyles.card}>
          <View style={screenStyles.cardRow}>
            <Text style={screenStyles.cardTitle}>{notice.title}</Text>
            {notice.pinned ? <Text style={screenStyles.pin}>고정</Text> : null}
          </View>
          <Text style={screenStyles.cardBody}>{notice.content}</Text>
          <Pressable accessibilityLabel={`${notice.title} 삭제`} accessibilityRole="button" onPress={() => onDelete(notice.id)} style={screenStyles.deleteButton}>
            <Text style={screenStyles.deleteText}>삭제</Text>
          </Pressable>
        </Pressable>
      ))}
    </View>
  );
}

const screenStyles = StyleSheet.create({
  screen: {flex: 1, gap: spacing.space3, backgroundColor: palette.canvas},
  stack: {gap: spacing.space3},
  notificationRow: {alignItems: 'flex-end'},
  notificationButton: {minWidth: 112, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.space1, paddingHorizontal: spacing.space3, borderWidth: 1, borderColor: palette.line, borderRadius: radius.pill, backgroundColor: palette.surface},
  notificationText: {color: palette.navy, ...typography.label},
  badge: {minWidth: 22, paddingHorizontal: spacing.space1, paddingVertical: 2, overflow: 'hidden', borderRadius: radius.pill, textAlign: 'center', color: palette.canvas, backgroundColor: palette.primary, ...typography.caption},
  connection: {padding: spacing.space3, borderRadius: radius.field, color: palette.text, backgroundColor: palette.softFill, ...typography.meta},
  legacyHeading: {flexDirection: 'row', alignItems: 'flex-start', gap: spacing.space3},
  headingCopy: {flex: 1, flexShrink: 1},
  title: {color: palette.navy, ...typography.display},
  subtitle: {marginTop: spacing.space1, color: palette.muted, ...typography.meta},
  createButton: {minWidth: 64, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.field, backgroundColor: palette.paleBlue},
  createText: {color: palette.royalBlue, ...typography.bodyStrong},
  card: {gap: spacing.space2, padding: spacing.space4, borderWidth: 1, borderColor: palette.line, borderRadius: radius.card, backgroundColor: palette.surface},
  cardRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.space2},
  cardTitle: {flex: 1, color: palette.navy, ...typography.bodyStrong},
  cardBody: {color: palette.text, ...typography.body},
  pin: {paddingHorizontal: spacing.space2, paddingVertical: spacing.space1, borderRadius: radius.pill, color: palette.royalBlue, backgroundColor: palette.paleBlue, ...typography.caption},
  deleteButton: {alignSelf: 'flex-end', minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center'},
  deleteText: {color: palette.danger, ...typography.label},
});
