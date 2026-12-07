import React from 'react';
import {View} from 'react-native';
import {act, create} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {describe, expect, it, vi} from 'vitest';
import {TextButton} from '../components/Buttons';
import {spacing} from '../theme/palette';
import {StoreScreen} from './StoreScreen';

vi.mock('react-native', () => ({
  Alert: {alert: vi.fn()},
  Platform: {OS: 'web'},
  Pressable: 'Pressable',
  StyleSheet: {create: (styles: Readonly<Record<string, unknown>>) => styles},
  Text: 'Text',
  View: 'View',
}));

vi.mock('expo-clipboard', () => ({setStringAsync: vi.fn()}));

vi.mock('../components/Buttons', () => ({
  PrimaryButton: 'PrimaryButton',
  TextButton: 'TextButton',
}));
vi.mock('../components/EntityModals', () => ({StoreModal: 'StoreModal'}));
vi.mock('../components/FormControls', () => ({Field: 'Field'}));
vi.mock('../components/Layout', () => ({
  EmptyText: 'EmptyText',
  PageTitle: 'PageTitle',
}));
vi.mock('../components/styles', () => ({
  styles: new Proxy({}, {get: () => undefined}),
}));

describe('StoreScreen layout', () => {
  it('keeps the store heading inside the authenticated-page gutter', async () => {
    let screen: ReactTestRenderer | undefined;
    await act(async () => {
      screen = create(
        <StoreScreen
          stores={[{id: 1, name: 'One', address: '', phone: '', businessType: '', joinCode: 'ONE111', owner: true}]}
          selectedStoreId={1}
          memberRole="OWNER"
          onSelect={() => undefined}
          onSave={() => undefined}
          onDelete={() => undefined}
          onJoin={() => undefined}
        />,
      );
    });
    if (!screen) throw new Error('Store screen was not created.');

    expect(screen.root.findAllByType(View).at(0)?.props.style).toMatchObject({
      paddingHorizontal: spacing.space5,
      paddingVertical: spacing.space5,
    });
    screen.unmount();
  });
});

describe('StoreScreen deletion', () => {
  it('deletes a store only after the user confirms, and never asks twice for one press', async () => {
    const onDelete = vi.fn();
    const confirm = vi.fn();
    vi.stubGlobal('window', {confirm});
    let screen: ReactTestRenderer | undefined;
    await act(async () => {
      screen = create(
        <StoreScreen
          stores={[{id: 1, name: 'One', address: '', phone: '', businessType: '', joinCode: 'ONE111', owner: true}]}
          selectedStoreId={1}
          memberRole="OWNER"
          onSelect={() => undefined}
          onSave={() => undefined}
          onDelete={onDelete}
          onJoin={() => undefined}
        />,
      );
    });
    if (!screen) throw new Error('Store screen was not created.');
    const deleteButton = screen.root.findAll(node => node.type === TextButton && node.props.title === '삭제')[0];
    const fakeEvent = {stopPropagation: vi.fn()};

    confirm.mockReturnValueOnce(false);
    await act(async () => deleteButton.props.onPress(fakeEvent));
    expect(onDelete).not.toHaveBeenCalled();
    expect(fakeEvent.stopPropagation).toHaveBeenCalledTimes(1);

    confirm.mockReturnValueOnce(true);
    await act(async () => deleteButton.props.onPress(fakeEvent));
    expect(onDelete).toHaveBeenCalledWith(1);

    vi.unstubAllGlobals();
    screen.unmount();
  });
});
