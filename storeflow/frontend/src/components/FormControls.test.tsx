import React from 'react';
import {act, create} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {describe, expect, it, vi} from 'vitest';
import {palette} from '../theme/palette';
import {Field} from './FormControls';

vi.mock('react-native', () => ({
  Pressable: 'Pressable',
  StyleSheet: {
    create: (styles: Readonly<Record<string, unknown>>) => styles,
  },
  Text: 'Text',
  TextInput: 'TextInput',
  View: 'View',
}));

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {
  configurable: true,
  value: true,
});

async function renderField(props: React.ComponentProps<typeof Field>): Promise<ReactTestRenderer> {
  let renderer: ReactTestRenderer | undefined;
  await act(async () => {
    renderer = create(<Field {...props} />);
  });
  if (!renderer) {
    throw new Error('Component renderer was not created.');
  }
  return renderer;
}

function getInput(root: ReactTestInstance): ReactTestInstance {
  return root.find(node => String(node.type) === 'TextInput');
}

function getFocusRing(root: ReactTestInstance): ReactTestInstance {
  return root.find(node => node.props.pointerEvents === 'none');
}

describe('Field focus treatment', () => {
  it('renders a 2px royal-blue ring with a 2px gap while focused', async () => {
    const renderer = await renderField({label: 'Name', value: '', onChangeText: vi.fn()});
    const input = getInput(renderer.root);

    expect(input.props.style).toEqual(expect.arrayContaining([expect.objectContaining({outlineWidth: 0})]));

    await act(async () => {
      input.props.onFocus();
    });

    expect(getFocusRing(renderer.root).props.style).toEqual(
      expect.objectContaining({
        borderColor: palette.royalBlue,
        borderWidth: 2,
        bottom: -4,
        left: -4,
        right: -4,
        top: -4,
      }),
    );

    await act(async () => {
      input.props.onBlur();
    });
    expect(getFocusRing(renderer.root).props.style.borderWidth).toBeUndefined();
  });

  it('forwards caller focus and blur handlers', async () => {
    const onFocus = vi.fn();
    const onBlur = vi.fn();
    const renderer = await renderField({label: 'Name', value: '', onChangeText: vi.fn(), onFocus, onBlur});
    const input = getInput(renderer.root);

    input.props.onFocus();
    input.props.onBlur();

    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onBlur).toHaveBeenCalledTimes(1);
  });
});
