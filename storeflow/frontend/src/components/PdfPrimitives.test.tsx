import React from 'react';
import {ScrollView, Text, View} from 'react-native';
import {act, create} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {describe, expect, it, vi} from 'vitest';
import {palette, radius, spacing, typography} from '../theme/palette';
import {ActionButton, Header, OutlinedField, PhotoTile, SegmentedTabs} from './PdfControls';
import {ChartBars, MetricCard, StatusPill, TimelineRow} from './PdfData';
import {FixedFourTabBar, MobilePage, StatePanel} from './PdfLayout';

vi.mock('react-native', () => ({
  ActivityIndicator: 'ActivityIndicator',
  Image: 'Image',
  Pressable: 'Pressable',
  ScrollView: 'ScrollView',
  StyleSheet: {
    create: (styles: Readonly<Record<string, unknown>>) => styles,
    flatten: (style: unknown) => style,
  },
  Text: 'Text',
  TextInput: 'TextInput',
  View: 'View',
}));

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {
  configurable: true,
  value: true,
});

async function renderTree(element: React.ReactElement): Promise<ReactTestRenderer> {
  let renderer: ReactTestRenderer | undefined;
  await act(async () => {
    renderer = create(element);
  });
  if (!renderer) {
    throw new Error('Component renderer was not created.');
  }
  return renderer;
}

function getByRole(root: ReactTestInstance, role: string, name?: string): ReactTestInstance {
  return root.find(node =>
    node.props?.accessibilityRole === role &&
    (name === undefined || node.props?.accessibilityLabel === name),
  );
}

function getByText(root: ReactTestInstance, text: string): ReactTestInstance {
  const match = root.findAll(node => node.type === Text && node.children.length === 1 && node.children[0] === text)[0];
  if (!match) {
    throw new Error(`Text not found: ${text}`);
  }
  return match;
}

describe('PDF-faithful shared primitives', () => {
  it('matches the DESIGN token contract exactly', () => {
    expect(palette.royalBlue).toBe('#2470E4');
    expect(palette.paleBlue).toBe('#EBF4FC');
    expect(palette.line).toBe('#E3EAF2');
    expect(typography.display).toEqual({fontSize: 27, lineHeight: 35, fontWeight: '700', fontFamily: 'NanumSquareNeo-ExtraBold'});
    expect(spacing).toEqual({screen: 14, space1: 4, space2: 8, space3: 12, space4: 16, space5: 20, space6: 24, space8: 32});
    expect(radius).toEqual({tag: 7, field: 12, card: 16, sheet: 24, pill: 999});
  });

  it('reports the active segment and changes it through the public press path', async () => {
    const onChange = vi.fn<(key: string) => void>();
    const renderer = await renderTree(
      <SegmentedTabs
        activeKey="all"
        accessibilityLabel="이슈 상태"
        onChange={onChange}
        options={[
          {key: 'all', label: '전체', count: 12},
          {key: 'progress', label: '진행 중', count: 3},
        ]}
      />,
    );

    expect(getByRole(renderer.root, 'tab', '전체 12').props.accessibilityState).toEqual({selected: true});
    getByRole(renderer.root, 'tab', '진행 중 3').props.onPress();
    expect(onChange).toHaveBeenCalledWith('progress');
  });

  it('blocks a disabled CTA and exposes an actionable error panel', async () => {
    const onSubmit = vi.fn();
    const onRetry = vi.fn();
    const renderer = await renderTree(
      <>
        <ActionButton label="등록하기" disabled disabledReason="필수 내용을 입력해 주세요." onPress={onSubmit} />
        <StatePanel kind="error" message="이슈를 불러오지 못했어요." actionLabel="다시 시도" onAction={onRetry} />
      </>,
    );

    const disabled = getByRole(renderer.root, 'button', '등록하기');
    disabled.props.onPress?.();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(disabled.props.accessibilityState).toEqual({disabled: true});
    expect(getByText(renderer.root, '필수 내용을 입력해 주세요.')).toBeTruthy();
    getByRole(renderer.root, 'button', '다시 시도').props.onPress();
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('labels field, back, photo, and fixed navigation controls for assistive technology', async () => {
    const renderer = await renderTree(
      <>
        <Header title="이슈 등록" onBack={() => undefined} />
        <OutlinedField label="내용" value="" error="내용을 입력해 주세요." onChangeText={() => undefined} />
        <PhotoTile label="현장 사진" onPress={() => undefined} />
        <FixedFourTabBar activeKey="issues" onChange={() => undefined} />
      </>,
    );

    expect(getByRole(renderer.root, 'button', '이슈 등록 뒤로')).toBeTruthy();
    expect(renderer.root.find(node => node.props?.accessibilityLabel === '내용')).toBeTruthy();
    expect(getByRole(renderer.root, 'alert').children.join('')).toContain('내용을 입력해 주세요.');
    expect(getByRole(renderer.root, 'button', '현장 사진 추가')).toBeTruthy();
    expect(getByRole(renderer.root, 'tab', '이슈 관리').props.accessibilityState).toEqual({selected: true});
  });

  it('renders repeated data and adaptive page primitives without truncation props', async () => {
    const longKorean = '냉장고 내부 온도가 높아 식품 상태를 확인해야 하므로 담당자가 즉시 확인해 주세요.';
    const renderer = await renderTree(
      <MobilePage header={<Header title="운영 개선" />}>
        <StatusPill tone="pending" label="대기 중" />
        <MetricCard label="전체 이슈" value="12" />
        <TimelineRow time="09:30" title={longKorean} active />
        <ChartBars
          accessibilityLabel="시간대별 이슈"
          bars={[
            {label: '0시', value: 10},
            {label: '12시', value: 40},
          ]}
        />
        <StatePanel kind="empty" message={longKorean} />
      </MobilePage>,
    );

    expect(getByText(renderer.root, longKorean).props.numberOfLines).toBeUndefined();
    expect(renderer.root.find(node => node.props?.accessibilityLabel === '시간대별 이슈, 0시 10, 12시 40')).toBeTruthy();
  });

  it('keeps short and long pages in a flexing scroll region above the tab bar', async () => {
    const tabBar = <View accessibilityLabel="fixed tab bar" />;
    const longContent = Array.from({length: 40}, (_, index) => <Text key={index}>Row {index}</Text>);

    for (const content of [<Text>Short content</Text>, longContent]) {
      const renderer = await renderTree(
        <MobilePage header={<Header title="Layout" />} tabBar={tabBar}>
          {content}
        </MobilePage>,
      );
      const scrollView = renderer.root.find(node => node.type === ScrollView);
      const page = renderer.root.find(node => node.type === View && node.props.style?.flex === 1);
      const lastChild = page.children.at(-1);

      expect(scrollView.props.style).toEqual({flex: 1});
      expect(scrollView.props.contentContainerStyle.flexGrow).toBe(1);
      expect(typeof lastChild === 'string' ? undefined : lastChild?.props.accessibilityLabel).toBe('fixed tab bar');
    }
  });
});
