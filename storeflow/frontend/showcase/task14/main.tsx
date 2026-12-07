import React from 'react';
import {AppRegistry, StyleSheet, Text, View, type RootTag} from 'react-native';
import {ActionButton, Header, OutlinedField, PhotoTile, SegmentedTabs} from '../../src/components/PdfControls';
import {ChartBars, MetricCard, StatusPill, TimelineRow} from '../../src/components/PdfData';
import {FixedFourTabBar, MobilePage, StatePanel} from '../../src/components/PdfLayout';
import {palette, spacing, typography} from '../../src/theme/palette';

const styles = StyleSheet.create({
  section: {gap: spacing.space3, paddingTop: spacing.space4},
  row: {flexDirection: 'row', flexWrap: 'wrap', gap: spacing.space2},
  heading: {color: palette.navy, ...typography.section},
  body: {color: palette.text, ...typography.body},
});

const longKorean = '냉장고 내부 온도가 높아 음식이 상할 위험이 있으므로 담당자가 즉시 확인해 주세요.';

function ControlsShowcase() {
  const [active, setActive] = React.useState('all');
  const [value, setValue] = React.useState('');
  return (
    <MobilePage header={<Header title="공통 입력 요소" onBack={() => undefined} />}>
      <View style={styles.section}>
        <Text style={styles.heading}>세그먼트와 필드</Text>
        <SegmentedTabs
          accessibilityLabel="이슈 상태"
          activeKey={active}
          onChange={setActive}
          options={[
            {key: 'all', label: '전체', count: 12},
            {key: 'progress', label: '진행 중', count: 3},
            {key: 'done', label: '완료', count: 7},
          ]}
        />
        <OutlinedField
          label="내용"
          maxLength={300}
          multiline
          onChangeText={setValue}
          placeholder="내용을 입력해 주세요."
          value={value}
        />
        <View style={styles.row}>
          <PhotoTile label="현장 사진" onPress={() => undefined} />
        </View>
        <ActionButton
          disabled
          disabledReason="필수 내용을 입력하면 등록할 수 있어요."
          label="등록하기"
          onPress={() => undefined}
        />
      </View>
    </MobilePage>
  );
}

function DataShowcase() {
  return (
    <MobilePage
      header={<Header title="운영 현황" />}
      tabBar={<FixedFourTabBar activeKey="issues" onChange={() => undefined} />}>
      <View style={styles.section}>
        <Text style={styles.heading}>상태와 지표</Text>
        <View style={styles.row}>
          <StatusPill label="진행 중" tone="open" />
          <StatusPill label="대기 중" tone="pending" />
          <StatusPill label="완료" tone="done" />
        </View>
        <View style={styles.row}>
          <MetricCard label="전체 이슈" value="12" />
          <MetricCard label="진행 중" value="5" />
          <MetricCard label="대기 중" tone="pending" value="3" />
          <MetricCard label="완료" tone="done" value="4" />
        </View>
        <Text style={styles.heading}>진행 상황</Text>
        <TimelineRow time="09:15" title="이슈 등록" />
        <TimelineRow active time="09:30" title="원인 파악 중" />
        <TimelineRow last time="—" title="조치 완료" />
        <ChartBars
          accessibilityLabel="시간대별 이슈"
          bars={[
            {label: '0시', value: 12},
            {label: '4시', value: 4},
            {label: '8시', value: 20},
            {label: '12시', value: 40},
            {label: '16시', value: 14},
            {label: '20시', value: 28},
          ]}
        />
      </View>
    </MobilePage>
  );
}

function StatesShowcase() {
  return (
    <MobilePage header={<Header title="콘텐츠 상태" />}>
      <View style={styles.section}>
        <StatePanel kind="loading" message="이슈를 불러오는 중이에요." />
        <StatePanel kind="empty" message="등록된 이슈가 없어요. 새 이슈를 등록해 보세요." />
        <StatePanel
          actionLabel="다시 시도"
          kind="error"
          message="이슈를 불러오지 못했어요."
          onAction={() => undefined}
        />
      </View>
    </MobilePage>
  );
}

function LargeTextShowcase() {
  const [active, setActive] = React.useState('week');
  return (
    <MobilePage
      header={<Header title="접근성" onBack={() => undefined} />}
      tabBar={<FixedFourTabBar activeKey="issues" onChange={() => undefined} />}>
      <View style={styles.section}>
        <Text style={styles.heading}>글자 크기 200%</Text>
        <SegmentedTabs
          accessibilityLabel="기간"
          activeKey={active}
          onChange={setActive}
          options={[
            {key: 'day', label: '일간'},
            {key: 'week', label: '주간'},
          ]}
        />
        <View style={styles.row}>
          <MetricCard label="전체 이슈" value="12" />
          <MetricCard label="완료" tone="done" value="4" />
        </View>
        <Text style={styles.body}>{longKorean}</Text>
      </View>
    </MobilePage>
  );
}

const page = new URLSearchParams(window.location.search).get('page');
const showcase =
  page === 'data'
    ? <DataShowcase />
    : page === 'states'
      ? <StatesShowcase />
      : page === 'large'
        ? <LargeTextShowcase />
        : <ControlsShowcase />;

const root = document.getElementById('root');
if (!root) {
  throw new Error('Showcase root was not found.');
}
document.body.className = page === 'large' ? 'large-text' : '';
AppRegistry.registerComponent('Task14Showcase', () => () => showcase);
AppRegistry.runApplication('Task14Showcase', {initialProps: {}, rootTag: root as unknown as RootTag});

if (new URLSearchParams(window.location.search).get('focus') === 'photo') {
  document.body.classList.add('force-focus');
  window.setTimeout(() => {
    const target = document.querySelectorAll<HTMLElement>('[role="button"]')[1];
    target.dataset.focusEvidence = 'true';
    target.focus();
    const targetRect = target.getBoundingClientRect();
    const rootRect = root.getBoundingClientRect();
    const computed = window.getComputedStyle(target);
    const audit = document.createElement('script');
    audit.id = 'task14-focus-audit';
    audit.type = 'application/json';
    audit.textContent = JSON.stringify({
      active: document.activeElement === target,
      outlineColor: computed.outlineColor,
      outlineOffset: computed.outlineOffset,
      outlineStyle: computed.outlineStyle,
      outlineWidth: computed.outlineWidth,
      root: {height: rootRect.height, width: rootRect.width},
      target: {height: targetRect.height, width: targetRect.width},
    });
    document.body.append(audit);
  }, 100);
}
