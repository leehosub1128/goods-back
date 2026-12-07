import React, {useState} from 'react';
import * as ImagePicker from 'expo-image-picker';
import {Image, Pressable, StyleSheet, Text, View} from 'react-native';
import {AppIcon} from '../../components/AppIcon';
import {PressableScale, Reveal} from '../../components/motion';
import {ActionButton, OutlinedField} from '../../components/PdfControls';
import {StatePanel} from '../../components/PdfLayout';
import {palette, radius, spacing, stroke, typography} from '../../theme/palette';
import {confirmDestructive} from '../../utils/alert';
import type {NoticeReceiptResponse, NoticeResponse} from './types';

export type NoticePhoto = {readonly uri: string; readonly name: string; readonly mimeType: string};
export type PickNoticePhoto = () => Promise<{readonly granted: boolean; readonly photo: NoticePhoto | null}>;

async function defaultPickPhoto(): ReturnType<PickNoticePhoto> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return {granted: false, photo: null};
  const result = await ImagePicker.launchImageLibraryAsync({mediaTypes: ['images'], quality: 1});
  if (result.canceled || result.assets.length === 0) return {granted: true, photo: null};
  const asset = result.assets[0];
  return {granted: true, photo: {uri: asset.uri, name: asset.fileName ?? `notice-${Date.now()}.jpg`, mimeType: asset.mimeType ?? 'image/jpeg'}};
}

type NoticeListProps = {
  readonly notices: readonly NoticeResponse[];
  readonly owner: boolean;
  readonly photoUris?: Readonly<Record<number, string>>;
  readonly onOpen: (notice: NoticeResponse) => void;
  readonly onCreate?: () => void;
};

function formattedDate(value: string): string {
  const date = new Date(value);
  const part = (next: number) => String(next).padStart(2, '0');
  return `${date.getFullYear()}.${part(date.getMonth() + 1)}.${part(date.getDate())} ${part(date.getHours())}:${part(date.getMinutes())}`;
}

function NoticeCard({notice, owner, photoUri, onOpen}: {readonly notice: NoticeResponse; readonly owner: boolean; readonly photoUri?: string; readonly onOpen: (notice: NoticeResponse) => void}) {
  const read = notice.readAt !== null;
  const counted = owner && notice.readCount !== null && notice.targetCount !== null;
  return (
    <PressableScale pressedScale={0.98}
      accessibilityLabel={`${read ? '읽음' : '안 읽음'} ${notice.title}`}
      accessibilityRole="button"
      onPress={() => onOpen(notice)}
      style={[viewStyles.card, notice.pinned && viewStyles.cardPinned]}>
      <View style={viewStyles.cardHead}>
        <View style={viewStyles.avatar}>
          <AppIcon color={palette.royalBlue} name="megaphone-outline" size={16} />
        </View>
        <View style={viewStyles.cardHeadCopy}>
          <Text style={viewStyles.cardAuthor}>매장 공지</Text>
          <Text style={viewStyles.meta}>{formattedDate(notice.createdAt)}</Text>
        </View>
        {notice.pinned ? <View style={viewStyles.mustRead}><Text style={viewStyles.mustReadText}>필독</Text></View> : null}
      </View>
      <Text style={viewStyles.cardTitle}>{notice.title}</Text>
      {notice.hasPhoto && photoUri ? <Image accessibilityIgnoresInvertColors source={{uri: photoUri}} style={viewStyles.cardPhoto} /> : null}
      {notice.content ? <Text numberOfLines={2} style={viewStyles.cardContent}>{notice.content}</Text> : null}
      <View style={viewStyles.cardFoot}>
        {counted ? <Text style={viewStyles.meta}>{notice.readCount}/{notice.targetCount}명 확인</Text> : <Text style={viewStyles.meta}>{read ? '확인했어요' : '아직 확인하지 않았어요'}</Text>}
        {!owner ? (
          read
            ? <View style={viewStyles.readChip}><AppIcon color={palette.statusDone} name="checkmark" size={12} /><Text style={viewStyles.readChipText}>확인함</Text></View>
            : <View style={viewStyles.confirmChip}><Text style={viewStyles.confirmChipText}>확인하기</Text></View>
        ) : null}
      </View>
    </PressableScale>
  );
}

export function NoticeList({notices, owner, photoUris, onOpen, onCreate}: NoticeListProps) {
  const ordered = [...notices.filter(notice => notice.pinned), ...notices.filter(notice => !notice.pinned)];
  return (
    <View style={viewStyles.stack}>
      <View style={viewStyles.headingRow}>
        <Text accessibilityRole="header" style={viewStyles.pageTitle}>공지</Text>
        {owner && onCreate ? (
          <PressableScale pressedScale={0.94} accessibilityLabel="공지 등록" accessibilityRole="button" onPress={onCreate} style={viewStyles.addPill}>
            <AppIcon color={palette.surface} name="add" size={15} />
            <Text style={viewStyles.addPillText}>공지 등록</Text>
          </PressableScale>
        ) : null}
      </View>
      {notices.length === 0 ? (
        <StatePanel kind="empty" message="아직 등록된 공지가 없습니다." actionLabel={owner ? '첫 공지 등록' : undefined} onAction={owner ? onCreate : undefined} />
      ) : ordered.map((notice, index) => (
        <Reveal delay={Math.min(index, 5) * 60} key={notice.noticeId}>
          <NoticeCard notice={notice} onOpen={onOpen} owner={owner} photoUri={photoUris?.[notice.noticeId]} />
        </Reveal>
      ))}
    </View>
  );
}

type NoticeDetailProps = {
  readonly notice: NoticeResponse;
  readonly owner: boolean;
  readonly receipts: readonly NoticeReceiptResponse[];
  readonly receiptError: string | null;
  readonly photoUri?: string | null;
  readonly onBack: () => void;
  readonly onRemovePhoto?: () => void;
  readonly onDelete?: () => void;
  readonly onEdit?: () => void;
  readonly deleting?: boolean;
};

export function NoticeDetail({notice, owner, receipts, receiptError, photoUri, onBack, onRemovePhoto, onDelete, onEdit, deleting = false}: NoticeDetailProps) {
  return (
    <View style={viewStyles.stack}>
      <View style={viewStyles.detailActions}>
        <Pressable accessibilityLabel="공지 목록으로" accessibilityRole="button" onPress={onBack} style={viewStyles.back}>
          <AppIcon color={palette.royalBlue} name="chevron-back-outline" size={20} />
          <Text style={viewStyles.backText}>목록</Text>
        </Pressable>
        <View style={viewStyles.row}>
          {owner && onEdit ? (
            <Pressable accessibilityRole="button" disabled={deleting} onPress={onEdit} style={viewStyles.detailAction}>
              <Text style={viewStyles.backText}>공지 수정</Text>
            </Pressable>
          ) : null}
          {owner && onDelete ? (
            <Pressable accessibilityRole="button" disabled={deleting} onPress={() => confirmDestructive(
              '공지 삭제', '이 공지를 삭제할까요?', '삭제', onDelete,
            )} style={viewStyles.detailAction}>
              <Text style={viewStyles.deleteNoticeText}>{deleting ? '삭제 중…' : '공지 삭제'}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
      <View style={viewStyles.detailHeader}>
        <View style={viewStyles.detailAvatar}>
          <AppIcon color={palette.royalBlue} name="megaphone-outline" size={26} />
        </View>
        <Text accessibilityRole="header" style={viewStyles.detailTitle}>{notice.title}</Text>
        <Text style={viewStyles.meta}>{formattedDate(notice.createdAt)}</Text>
        {notice.pinned ? (
          <View style={viewStyles.pin}>
            <AppIcon color={palette.statusPending} name="pin" size={11} />
            <Text style={viewStyles.pinText}>고정 공지</Text>
          </View>
        ) : null}
      </View>
      {notice.hasPhoto && photoUri ? (
        <View style={viewStyles.heroWrap}>
          <Image accessibilityIgnoresInvertColors accessibilityLabel={`${notice.title} 사진`} resizeMode="cover" source={{uri: photoUri}} style={viewStyles.hero} />
        </View>
      ) : null}
      {owner && notice.hasPhoto && onRemovePhoto ? (
        <Pressable accessibilityRole="button" disabled={deleting} onPress={() => confirmDestructive(
          '사진 삭제', '이 공지에 첨부된 사진을 삭제할까요?', '삭제', onRemovePhoto,
        )} style={[viewStyles.detailAction, viewStyles.photoDeleteAction]}>
          <Text style={viewStyles.deleteNoticeText}>사진 삭제</Text>
        </Pressable>
      ) : null}
      <Text style={viewStyles.detailBody}>{notice.content}</Text>
      {owner ? (
        <View style={viewStyles.section}>
          <Text style={viewStyles.sectionTitle}>구성원 읽음 현황</Text>
          {receiptError ? <StatePanel kind="error" message={receiptError} /> : receipts.length === 0 ? (
            <Text style={viewStyles.meta}>읽음 현황을 불러오는 중입니다.</Text>
          ) : receipts.map(receipt => (
            <View key={receipt.memberId} style={viewStyles.receiptRow}>
              <View style={viewStyles.receiptAvatar}><Text style={viewStyles.receiptAvatarText}>{receipt.memberName.slice(0, 1)}</Text></View>
              <View style={viewStyles.receiptInfo}>
                <Text style={viewStyles.receiptName}>{receipt.memberName}</Text>
                <Text style={viewStyles.meta}>{receipt.readAt ? formattedDate(receipt.readAt) : '아직 안 읽음'}</Text>
              </View>
              <AppIcon
                color={receipt.readAt ? palette.statusDone : palette.line}
                name={receipt.readAt ? 'checkmark-circle' : 'ellipse-outline'}
                size={20}
              />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

type NoticeComposeProps = {
  readonly error: string | null;
  readonly editingNotice?: NoticeResponse | null;
  readonly saving?: boolean;
  readonly pickPhoto?: PickNoticePhoto;
  readonly onCancel: () => void;
  readonly onSubmit: (input: {readonly title: string; readonly content: string; readonly pinned: boolean; readonly photo: NoticePhoto | null}) => void;
};

export function NoticeCompose({error, editingNotice, saving = false, pickPhoto = defaultPickPhoto, onCancel, onSubmit}: NoticeComposeProps) {
  const [title, setTitle] = useState(editingNotice?.title ?? '');
  const [content, setContent] = useState(editingNotice?.content ?? '');
  const [pinned, setPinned] = useState(editingNotice?.pinned ?? false);
  const [photo, setPhoto] = useState<NoticePhoto | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const valid = title.trim().length > 0 && content.trim().length > 0;

  const choosePhoto = async () => {
    setPhotoError(null);
    try {
      const picked = await pickPhoto();
      if (!picked.granted) {
        setPhotoError('사진 접근 권한이 필요합니다.');
        return;
      }
      if (picked.photo) setPhoto(picked.photo);
    } catch {
      setPhotoError('사진을 불러오지 못했습니다.');
    }
  };

  return (
    <View style={viewStyles.stack}>
      <Text accessibilityRole="header" style={viewStyles.pageTitle}>{editingNotice ? '공지 수정' : '공지 등록'}</Text>
      <OutlinedField label="제목" placeholder="공지 제목을 입력해 주세요." value={title} onChangeText={setTitle} />
      <OutlinedField label="내용" multiline placeholder="공지 내용을 입력해 주세요." value={content} onChangeText={setContent} />
      {editingNotice ? null : <View style={viewStyles.photoField}>
        <Text style={viewStyles.fieldLabel}>사진 (선택)</Text>
        {photo ? (
          <View style={viewStyles.heroWrap}>
            <Image accessibilityIgnoresInvertColors accessibilityLabel="선택한 공지 사진" resizeMode="cover" source={{uri: photo.uri}} style={viewStyles.hero} />
            <Pressable accessibilityLabel="선택한 사진 제거" accessibilityRole="button" onPress={() => setPhoto(null)} style={viewStyles.heroRemove}>
              <AppIcon color={palette.surface} name="close" size={16} />
            </Pressable>
          </View>
        ) : (
          <Pressable accessibilityLabel="사진 첨부" accessibilityRole="button" onPress={() => void choosePhoto()} style={viewStyles.photoPicker}>
            <AppIcon color={palette.royalBlue} name="image-outline" size={26} />
            <Text style={viewStyles.photoPickerText}>사진 첨부하기</Text>
          </Pressable>
        )}
        {photoError ? <Text accessibilityRole="alert" style={viewStyles.error}>{photoError}</Text> : null}
      </View>}
      <Pressable accessibilityLabel="상단 고정" accessibilityRole="checkbox" accessibilityState={{checked: pinned}} onPress={() => setPinned(current => !current)} style={viewStyles.checkRow}>
        <View aria-hidden style={[viewStyles.checkbox, pinned && viewStyles.checkboxOn]}>
          {pinned ? <AppIcon color={palette.canvas} name="checkmark-outline" size={14} /> : null}
        </View>
        <Text style={viewStyles.body}>{pinned ? '상단 고정 선택됨' : '상단 고정'}</Text>
      </Pressable>
      {error ? <Text accessibilityRole="alert" style={viewStyles.error}>{error}</Text> : null}
      <View style={viewStyles.row}>
        <ActionButton label="취소" disabled={saving} variant="outline" onPress={onCancel} />
        <ActionButton label={saving ? '저장 중…' : editingNotice ? '저장하기' : '등록하기'} disabled={saving || !valid} disabledReason={!valid ? '제목과 내용을 입력해 주세요.' : undefined} onPress={() => onSubmit({title: title.trim(), content: content.trim(), pinned, photo})} />
      </View>
    </View>
  );
}

const cardShadow = {
  shadowColor: palette.ink,
  shadowOffset: {width: 0, height: 3},
  shadowOpacity: 0.06,
  shadowRadius: 12,
  elevation: 2,
} as const;

export const viewStyles = StyleSheet.create({
  stack: {gap: 10, paddingHorizontal: spacing.screen, paddingTop: spacing.space1, paddingBottom: spacing.space5},
  listSection: {gap: spacing.space3},
  headingRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.space3, minHeight: 36},
  headingCopy: {flexGrow: 1, flexShrink: 1, flexBasis: 220, minWidth: 220},
  pageTitle: {color: palette.navy, ...typography.display},
  subtitle: {marginTop: spacing.space1, color: palette.muted, ...typography.meta},

  card: {gap: 7, padding: 13, borderWidth: stroke.hairline, borderColor: palette.line, borderRadius: radius.card, backgroundColor: palette.surface, boxShadow: '0 1px 5px rgba(40, 90, 150, 0.05)'},
  cardPinned: {borderColor: '#F2B8BC'},
  cardHead: {flexDirection: 'row', alignItems: 'center', gap: 8},
  cardHeadCopy: {flex: 1, minWidth: 0},
  cardAuthor: {color: palette.navy, ...typography.metaStrong},
  cardTitle: {color: palette.navy, ...typography.bodyStrong},
  cardContent: {color: palette.text, ...typography.meta},
  cardPhoto: {width: '100%', height: 120, borderRadius: 10},
  cardFoot: {minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 7, borderTopWidth: stroke.hairline, borderTopColor: palette.line},
  confirmChip: {minHeight: 26, justifyContent: 'center', paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: palette.primary},
  confirmChipText: {color: palette.surface, ...typography.label},
  readChip: {minHeight: 26, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: palette.paleGreen},
  readChipText: {color: palette.statusDone, ...typography.label},
  addPill: {minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 13, borderRadius: radius.pill, backgroundColor: palette.primary, boxShadow: '0 5px 14px rgba(45, 122, 239, 0.30)'},
  addPillText: {color: palette.surface, ...typography.metaStrong},
  mustRead: {paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.tag, backgroundColor: palette.paleRed},
  mustReadText: {color: palette.danger, ...typography.label},
  cardPressed: {opacity: 0.85},
  cardBody: {flex: 1, gap: 3},
  avatarWrap: {position: 'relative'},
  avatar: {width: 32, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.paleBlue},
  thumb: {width: 44, height: 44, borderRadius: 12, backgroundColor: palette.paleBlue},
  avatarBadge: {
    position: 'absolute', top: -1, right: -1, width: 12, height: 12, borderRadius: radius.pill,
    backgroundColor: palette.primary, borderWidth: 2, borderColor: palette.surface,
  },

  row: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.space2},
  titleWrap: {flexDirection: 'row', alignItems: 'center', gap: spacing.space2},
  cardTitleUnread: {flexShrink: 1, color: palette.navy, ...typography.bodyStrong},
  cardTitleRead: {flexShrink: 1, color: palette.text, ...typography.body},
  body: {color: palette.text, ...typography.body},
  meta: {flexShrink: 1, color: palette.muted, ...typography.meta},
  error: {color: palette.danger, ...typography.meta},

  pin: {flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: spacing.space2, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: palette.paleOrange},
  pinText: {color: palette.statusPending, ...typography.caption},

  receiptChip: {alignSelf: 'flex-start', paddingHorizontal: spacing.space2, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: palette.softFill},
  receiptChipText: {color: palette.royalBlue, ...typography.caption},

  detailActions: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  detailAction: {minHeight: 48, justifyContent: 'center', paddingHorizontal: spacing.space2},
  photoDeleteAction: {alignSelf: 'flex-end'},
  deleteNoticeText: {color: palette.danger, ...typography.bodyStrong},
  back: {alignSelf: 'flex-start', minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.space1},
  backText: {color: palette.royalBlue, ...typography.bodyStrong},

  detailHeader: {
    alignItems: 'center', gap: spacing.space2, paddingVertical: spacing.space6,
    paddingHorizontal: spacing.space5, borderRadius: 24, backgroundColor: palette.softFill,
    ...cardShadow, shadowOpacity: 0.04,
  },
  detailAvatar: {width: 60, height: 60, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.surface},
  detailTitle: {color: palette.navy, textAlign: 'center', ...typography.title},
  detailBody: {paddingHorizontal: spacing.space1, color: palette.text, ...typography.body},

  heroWrap: {position: 'relative', overflow: 'hidden', borderRadius: 18, backgroundColor: palette.softFill},
  hero: {width: '100%', height: 200},
  heroRemove: {
    position: 'absolute', top: spacing.space2, right: spacing.space2,
    width: 32, height: 32, alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.pill, backgroundColor: palette.scrim,
  },
  photoField: {gap: spacing.space2},
  fieldLabel: {color: palette.navy, ...typography.label},
  photoPicker: {
    minHeight: 96, alignItems: 'center', justifyContent: 'center', gap: spacing.space1,
    borderWidth: stroke.hairline, borderStyle: 'dashed', borderColor: palette.paleBlueStrong,
    borderRadius: 18, backgroundColor: palette.softFill,
  },
  photoPickerText: {color: palette.royalBlue, ...typography.meta},

  section: {gap: spacing.space2, paddingTop: spacing.space2},
  sectionTitle: {color: palette.navy, ...typography.section},
  receiptRow: {minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: spacing.space3, borderBottomWidth: stroke.hairline, borderBottomColor: palette.line},
  receiptAvatar: {width: 32, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.paleBlue},
  receiptAvatarText: {color: palette.royalBlue, ...typography.label},
  receiptInfo: {flex: 1, gap: 2},
  receiptName: {color: palette.navy, ...typography.bodyStrong},

  checkRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.space2},
  checkbox: {width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 6, borderWidth: stroke.strong, borderColor: palette.royalBlue, backgroundColor: palette.surface},
  checkboxOn: {backgroundColor: palette.primary},
});
