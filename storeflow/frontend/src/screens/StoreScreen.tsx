import React, {useState} from 'react';
import * as Clipboard from 'expo-clipboard';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {AppIcon} from '../components/AppIcon';
import {PrimaryButton, TextButton} from '../components/Buttons';
import {StoreModal} from '../components/EntityModals';
import {EmptyText, PageTitle} from '../components/Layout';
import {Field} from '../components/FormControls';
import {Header} from '../components/PdfControls';
import {styles} from '../components/styles';
import {palette, radius, spacing, stroke, typography} from '../theme/palette';
import {MemberRole, Store, StoreJoinRequest} from '../types/models';
import {alert, confirmDestructive} from '../utils/alert';

export function StoreScreen({
  stores,
  selectedStoreId,
  memberRole,
  onSelect,
  onSave,
  onDelete,
  onJoin,
  onBack,
  onRotateCode,
  onLeave,
  onStoreSettings,
  joinRequests = [],
  onRefreshJoinRequests,
}: {
  stores: Store[];
  selectedStoreId: number | null;
  memberRole: MemberRole;
  onSelect: (id: number) => void;
  onSave: (store: Store) => void;
  onDelete: (id: number) => void;
  onJoin: (joinCode: string) => void;
  onBack?: () => void;
  onRotateCode?: (id: number) => void;
  onLeave?: (id: number) => void;
  onStoreSettings?: (id: number) => void;
  joinRequests?: readonly StoreJoinRequest[];
  onRefreshJoinRequests?: () => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Store | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const isOwner = memberRole === 'OWNER';

  function submitJoin() {
    if (!joinCode.trim()) {
      alert('입력 필요', '사장님에게 받은 매장 합류 코드를 입력해 주세요.');
      return;
    }
    onJoin(joinCode.trim());
    setJoinCode('');
  }

  async function copyJoinCode(code: string) {
    await Clipboard.setStringAsync(code);
    alert('복사 완료', '합류 코드가 복사되었습니다.');
  }

  return (
    <View style={screenStyles.page}>
      {onBack ? <Header title="매장" onBack={onBack} /> : null}
      <PageTitle
        title={isOwner ? '매장 관리' : '매장 합류'}
        subtitle={isOwner ? '매장을 등록하고 알바에게 합류 코드를 공유하세요.' : '사장님에게 받은 코드로 매장에 합류하세요.'}
      />

      {isOwner ? (
        <PrimaryButton
          title="매장 등록"
          onPress={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        />
      ) : (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>합류 코드 입력</Text>
          <Text style={styles.cardText}>6자리 합류 코드를 입력하면 같은 매장 데이터를 함께 볼 수 있습니다.</Text>
          <Field
            label="매장 합류 코드"
            value={joinCode}
            onChangeText={setJoinCode}
            placeholder="예: A2B7CD"
            autoCapitalize="characters"
          />
          <PrimaryButton title="매장 합류하기" onPress={submitJoin} />
        </View>
      )}

      {!isOwner && joinRequests.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>합류 요청 상태</Text>
          {joinRequests.map(request => (
            <Text key={request.requestId} style={styles.cardText}>
              {request.storeName} · {request.status === 'PENDING' ? '승인 대기' : request.status === 'APPROVED' ? '승인됨' : '거부됨 · 다시 요청 가능'}
            </Text>
          ))}
          {onRefreshJoinRequests ? <TextButton title="요청 상태 새로고침" onPress={() => { void onRefreshJoinRequests(); }} /> : null}
        </View>
      ) : null}

      {stores.length === 0 ? <EmptyText text={isOwner ? '등록된 매장이 없습니다.' : '아직 합류한 매장이 없습니다.'} /> : null}

      {stores.map(store => (
        <View
          key={store.id}
          style={[screenStyles.storeCard, selectedStoreId === store.id && screenStyles.selectedStore]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${store.name} 선택`}
            onPress={() => onSelect(store.id)}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>{store.name}</Text>
              {selectedStoreId === store.id ? <Text style={screenStyles.activeBadge}>사용 중</Text> : null}
            </View>
            <Text style={styles.cardText}>{store.address || '주소 없음'}</Text>
            <Text style={styles.metaText}>{store.businessType || '업종 없음'} · {store.phone || '전화번호 없음'}</Text>
          </Pressable>
          {store.owner ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="합류 코드 복사"
              onPress={event => {
                event.stopPropagation();
                void copyJoinCode(store.joinCode);
              }}
              style={styles.joinCodeBox}>
              <View style={styles.rowBetween}>
                <View>
                  <Text style={styles.joinCodeLabel}>알바 합류 코드</Text>
                  <Text style={styles.joinCodeText}>{store.joinCode}</Text>
                </View>
                <AppIcon color={palette.royalBlue} name="copy-outline" size={20} />
              </View>
            </Pressable>
          ) : (
            <Text style={styles.metaText}>알바로 합류한 매장입니다.</Text>
          )}
          {store.owner ? (
            <View style={screenStyles.actionRow}>
              {onStoreSettings ? <TextButton title="알림 설정" onPress={event => {
                event.stopPropagation();
                onStoreSettings(store.id);
              }} /> : null}
              {onRotateCode ? <TextButton title="코드 재발급" onPress={event => {
                event.stopPropagation();
                confirmDestructive('합류 코드 재발급', '기존 코드는 더 이상 사용할 수 없습니다. 현재 직원의 접근은 유지됩니다.', '재발급', () => onRotateCode(store.id));
              }} /> : null}
              <TextButton title="수정" onPress={event => { event.stopPropagation(); setEditing(store); setModalOpen(true); }} />
              <TextButton title="삭제" danger onPress={event => {
                event.stopPropagation();
                confirmDestructive('매장 삭제', `${store.name}을(를) 삭제하면 되돌릴 수 없습니다. 정말 삭제하시겠습니까?`, '삭제', () => onDelete(store.id));
              }} />
            </View>
          ) : (
            <View style={screenStyles.actionRow}>
              {onStoreSettings ? <TextButton title="알림 설정" onPress={event => {
                event.stopPropagation();
                onStoreSettings(store.id);
              }} /> : null}
              {onLeave ? <TextButton title="매장 탈퇴" danger onPress={event => {
                event.stopPropagation();
                confirmDestructive('매장 탈퇴', '이 매장에 접근할 수 없게 됩니다. 기존 근무 기록은 보존됩니다.', '탈퇴', () => onLeave(store.id));
              }} /> : null}
            </View>
          )}
        </View>
      ))}

      <StoreModal
        visible={modalOpen}
        store={editing}
        onClose={() => setModalOpen(false)}
        onSave={store => {
          onSave(store);
          setModalOpen(false);
        }}
      />
    </View>
  );
}

const screenStyles = StyleSheet.create({
  page: {paddingHorizontal: spacing.space5, paddingVertical: spacing.space5, paddingBottom: spacing.space8 * 3},
  storeCard: {gap: spacing.space2, padding: spacing.space4, marginTop: spacing.space3, borderWidth: stroke.hairline, borderColor: palette.line, borderRadius: 16, backgroundColor: palette.surface},
  actionRow: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.space2},
  selectedStore: {borderColor: palette.royalBlue, backgroundColor: palette.softFill},
  activeBadge: {paddingHorizontal: spacing.space2, paddingVertical: spacing.space1, borderRadius: radius.pill, color: palette.royalBlue, backgroundColor: palette.paleBlue, ...typography.caption},
});
