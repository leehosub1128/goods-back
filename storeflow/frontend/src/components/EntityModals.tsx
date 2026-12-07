import React, {useEffect, useState} from 'react';
import {Pressable, Text, View} from 'react-native';
import {Notice, Store} from '../types/models';
import {PrimaryButton} from './Buttons';
import {Field, Segment} from './FormControls';
import {FormModal} from './Layout';
import {styles} from './styles';

export function NoticeModal({
  visible,
  storeId,
  notice,
  onClose,
  onSave,
}: {
  visible: boolean;
  storeId: number;
  notice: Notice | null;
  onClose: () => void;
  onSave: (notice: Notice) => void;
}) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    setTitle(notice?.title ?? '');
    setContent(notice?.content ?? '');
    setPinned(notice?.pinned ?? false);
  }, [notice, visible]);

  return (
    <FormModal title={notice ? '공지 수정' : '공지 등록'} visible={visible} onClose={onClose}>
      <Field label="제목" value={title} onChangeText={setTitle} />
      <Field label="내용" value={content} onChangeText={setContent} multiline />
      <Pressable style={styles.checkRow} onPress={() => setPinned(!pinned)}>
        <View style={[styles.checkbox, pinned && styles.checkboxOn]} />
        <Text style={styles.checkText}>상단 고정</Text>
      </Pressable>
      <PrimaryButton
        title="저장"
        onPress={() =>
          onSave({
            id: notice?.id ?? 0,
            storeId,
            title: title || '새 공지',
            content: content || '내용 없음',
            pinned,
          })
        }
      />
    </FormModal>
  );
}

export function StoreModal({
  visible,
  store,
  onClose,
  onSave,
}: {
  visible: boolean;
  store: Store | null;
  onClose: () => void;
  onSave: (store: Store) => void;
}) {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [businessType, setBusinessType] = useState('CAFE');

  useEffect(() => {
    setName(store?.name ?? '');
    setAddress(store?.address ?? '');
    setPhone(store?.phone ?? '');
    setBusinessType(store?.businessType ?? 'CAFE');
  }, [store, visible]);

  return (
    <FormModal title={store ? '매장 수정' : '매장 등록'} visible={visible} onClose={onClose}>
      <Field label="매장명" value={name} onChangeText={setName} />
      <Field label="주소" value={address} onChangeText={setAddress} />
      <Field label="전화번호" value={phone} onChangeText={setPhone} />
      <Segment
        label="업종"
        value={businessType}
        options={['CAFE', 'BAKERY', 'FOOD', 'STORE']}
        onChange={setBusinessType}
      />
      <PrimaryButton
        title="저장"
        onPress={() =>
          onSave({
            id: store?.id ?? 0,
            name: name || '새 매장',
            address,
            phone,
            businessType,
            joinCode: store?.joinCode ?? '',
            owner: store?.owner ?? true,
          })
        }
      />
    </FormModal>
  );
}
