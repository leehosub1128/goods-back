import React from 'react';
import {Pressable} from 'react-native';
import {act, create} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {describe, expect, it, vi} from 'vitest';
import type {AppRoute} from '../appNavigation';
import {MoreScreen} from './MoreScreen';

vi.mock('react-native', () => ({
  Pressable: 'Pressable',
  StyleSheet: {create: (styles: Readonly<Record<string, unknown>>) => styles},
  Text: 'Text',
  View: 'View',
}));

function control(root: ReactTestInstance, label: string): ReactTestInstance {
  const found = root.findAll(node => node.type === Pressable && node.props.accessibilityLabel === label).at(-1);
  if (!found) throw new Error(`Control not found: ${label}`);
  return found;
}

describe('MoreScreen report navigation', () => {
  it('routes a STAFF member to the permitted improvement report', async () => {
    const routes: AppRoute[] = [];
    let screen: ReactTestRenderer | undefined;
    await act(async () => {
      screen = create(<MoreScreen onNavigate={route => routes.push(route)} role="STAFF" unreadCount={0} />);
    });
    if (!screen) throw new Error('Renderer was not created.');
    const renderedScreen = screen;

    await act(async () => {
      control(renderedScreen.root, '개선 제안 리포트').props.onPress();
    });

    expect(routes).toEqual(['improvement']);
    renderedScreen.unmount();
  });
});
