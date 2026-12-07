import React from 'react';
import {Text, View} from 'react-native';
import {act, create} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {describe, expect, it, vi} from 'vitest';
import {spacing} from '../theme/palette';
import {ProfileScreen} from './ProfileScreen';

vi.mock('react-native', () => ({
  Platform: {OS: 'web'},
  Pressable: 'Pressable',
  StyleSheet: {create: (styles: Readonly<Record<string, unknown>>) => styles},
  Text: 'Text',
  TextInput: 'TextInput',
  View: 'View',
}));

const member = {memberId: 1, loginId: 'owner', email: 'owner@example.com', name: 'Owner', role: 'OWNER' as const};

function byText(root: ReactTestInstance, value: string): ReactTestInstance[] {
  return root.findAll(node => node.type === Text && node.children.join('') === value);
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('ProfileScreen', () => {
  it('keeps its account controls inside the authenticated-page gutter', async () => {
    let screen: ReactTestRenderer | undefined;
    await act(async () => {
      screen = create(<ProfileScreen member={member} onDelete={() => undefined} onLogout={() => undefined} onSave={() => Promise.resolve()} />);
    });
    if (!screen) throw new Error('Profile screen was not created.');

    expect(screen.root.findAllByType(View).at(0)?.props.style).toMatchObject({
      paddingHorizontal: spacing.space5,
      paddingVertical: spacing.space5,
    });
    screen.unmount();
  });

  it('shows a success message after saving, and clears it once the fields are edited again', async () => {
    let screen: ReactTestRenderer | undefined;
    await act(async () => {
      screen = create(<ProfileScreen member={member} onDelete={() => undefined} onLogout={() => undefined} onSave={() => Promise.resolve()} />);
    });
    if (!screen) throw new Error('Profile screen was not created.');

    expect(byText(screen.root, '내 정보를 저장했습니다.')).toHaveLength(0);
    act(() => { screen!.root.findByProps({title: '내 정보 수정'}).props.onPress(); });
    await flush();
    expect(byText(screen.root, '내 정보를 저장했습니다.')).toHaveLength(1);

    await act(async () => { screen!.root.findByProps({label: '이름'}).props.onChangeText('New Name'); });
    expect(byText(screen.root, '내 정보를 저장했습니다.')).toHaveLength(0);
    screen.unmount();
  });

  it('deletes the account only after the user confirms', async () => {
    const onDelete = vi.fn();
    const confirm = vi.fn();
    vi.stubGlobal('window', {confirm});
    let screen: ReactTestRenderer | undefined;
    await act(async () => {
      screen = create(<ProfileScreen member={member} onDelete={onDelete} onLogout={() => undefined} onSave={() => Promise.resolve()} />);
    });
    if (!screen) throw new Error('Profile screen was not created.');

    const deleteButton = byText(screen.root, '회원 삭제')[0].parent;
    if (!deleteButton) throw new Error('Delete button was not found.');

    confirm.mockReturnValueOnce(false);
    await act(async () => { screen!.root.findByProps({label: '계정 삭제 비밀번호'}).props.onChangeText('secret'); });
    await act(async () => { deleteButton.props.onPress(); });
    expect(onDelete).not.toHaveBeenCalled();

    confirm.mockReturnValueOnce(true);
    await act(async () => { deleteButton.props.onPress(); });
    expect(onDelete).toHaveBeenCalledWith('secret');

    vi.unstubAllGlobals();
    screen.unmount();
  });
});
