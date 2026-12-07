import React, {useState} from 'react';
import {Image, Pressable, Text, View} from 'react-native';
import {PrimaryButton, TextButton} from '../components/Buttons';
import {StoreModal} from '../components/EntityModals';
import {Field} from '../components/FormControls';
import {styles} from '../components/styles';
import {Member, Store, StoreJoinRequest} from '../types/models';
import {alert, confirmDestructive} from '../utils/alert';

export function StoreEntryScreen({
  member,
  joinRequests = [],
  onRefreshJoinRequests,
  onSaveStore,
  onJoinStore,
  onLogout,
  onDeleteAccount,
}: {
  member: Member;
  joinRequests?: readonly StoreJoinRequest[];
  onRefreshJoinRequests?: () => void;
  onSaveStore: (store: Store) => void;
  onJoinStore: (joinCode: string) => void;
  onLogout: () => void;
  onDeleteAccount: (password: string) => void;
}) {
  const [storeModalOpen, setStoreModalOpen] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const isOwner = member.role === 'OWNER';

  function submitJoin() {
    if (!joinCode.trim()) {
      alert('입력 필요', '사장님에게 받은 매장 합류 코드를 입력해 주세요.');
      return;
    }
    onJoinStore(joinCode.trim());
  }

  function submitDelete() {
    if (!deletePassword) {
      alert('입력 필요', '계정 삭제를 위해 비밀번호를 입력해 주세요.');
      return;
    }
    confirmDestructive('계정 삭제', '계정을 삭제하면 되돌릴 수 없습니다. 정말 삭제하시겠습니까?', '삭제', () => onDeleteAccount(deletePassword));
  }

  return (
    <View style={{paddingHorizontal: 20, paddingVertical: 20}}>
      <View style={styles.entryHero}>
        <Image
          source={require('../../assets/storeflow-logo.png')}
          style={styles.entryLogo}
          resizeMode="contain"
        />
        <Text style={styles.entryTitle}>
          {isOwner ? '먼저 매장을 등록하세요' : '매장에 합류해 주세요'}
        </Text>
        <Text style={styles.entryText}>
          {isOwner
            ? '매장을 등록하면 합류 코드가 생성되고, 이슈와 공지 메뉴를 바로 사용할 수 있습니다.'
            : '알바 계정은 매장에 합류하기 전까지 합류 코드 입력과 계정 관리만 사용할 수 있습니다.'}
        </Text>
      </View>

      {isOwner ? (
        <PrimaryButton title="매장 등록하기" onPress={() => setStoreModalOpen(true)} />
      ) : (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>매장 합류 코드</Text>
          <Text style={styles.cardText}>
            사장님이 매장을 등록하면 생성되는 6자리 코드를 입력해 주세요.
          </Text>
          <Field
            label="합류 코드"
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

      <View style={styles.card}>
        <Text style={styles.cardTitle}>계정 관리</Text>
        <Text style={styles.cardText}>{member.name}님으로 로그인되어 있습니다.</Text>
        <Pressable style={styles.outlineButton} onPress={onLogout}>
          <Text style={styles.outlineButtonText}>로그아웃</Text>
        </Pressable>
        <Field
          label="계정 삭제 비밀번호"
          value={deletePassword}
          onChangeText={setDeletePassword}
          placeholder="비밀번호"
          secureTextEntry
        />
        <Pressable style={styles.deleteButton} onPress={submitDelete}>
          <Text style={styles.deleteButtonText}>계정 삭제</Text>
        </Pressable>
      </View>

      <StoreModal
        visible={storeModalOpen}
        store={null}
        onClose={() => setStoreModalOpen(false)}
        onSave={store => {
          onSaveStore(store);
          setStoreModalOpen(false);
        }}
      />
    </View>
  );
}
