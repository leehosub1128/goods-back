import React, {useState} from 'react';
import {Pressable, Text, View} from 'react-native';
import {AppIcon} from '../../components/AppIcon';
import type {AppIconName} from '../../components/AppIcon';
import {Grow, Reveal, useCountUp} from '../../components/motion';
import {ChartBars} from '../../components/PdfData';
import {SectionCard} from '../../components/PdfLayout';
import {palette} from '../../theme/palette';
import type {IssueType} from '../issues/model';
import {issueTypes} from '../issues/workspaceHelpers';
import type {Analytics} from './model';
import {insightsStyles as styles} from './insightsStyles';

function issueTypeLabel(type: IssueType): string {
  switch (type) {
    case 'OUT_OF_STOCK': return '재고 부족';
    case 'FAILURE': return '기기 고장';
    case 'DAMAGE': return '시설 파손';
    case 'INSPECTION': return '점검 요청';
    case 'QUALITY': return '품질·위생';
    case 'OTHER': return '기타';
    default: return assertNever(type);
  }
}

function repeatDimension(dimension: 'LOCATION' | 'INVENTORY_ITEM'): string {
  switch (dimension) {
    case 'LOCATION': return '위치';
    case 'INVENTORY_ITEM': return '재고 항목';
    default: return assertNever(dimension);
  }
}

function assertNever(value: never): never {
  throw new TypeError(`Unexpected insight value: ${String(value)}`);
}

function statusCount(analytics: Analytics, status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'): number {
  return analytics.statusCounts.find(item => item.status === status)?.count ?? 0;
}

function Metric({label, value, unit, tone, icon, note, noteTone}: {
  readonly label: string;
  readonly value: string | number;
  readonly unit?: string;
  readonly tone: string;
  readonly icon: AppIconName;
  readonly note?: string;
  readonly noteTone?: string;
}) {
  const counted = useCountUp(typeof value === 'number' ? value : 0);
  return (
    <View accessibilityLabel={`${label} ${value}${unit ?? ''}`} style={styles.metric}>
      <View style={styles.metricHead}>
        <AppIcon color={tone} name={icon} size={12} />
        <Text numberOfLines={1} style={styles.metricLabel}>{label}</Text>
      </View>
      <Text numberOfLines={1} style={styles.metricValue}>{typeof value === 'number' ? Math.round(counted).toLocaleString('ko-KR') : value}<Text style={styles.metricUnit}>{unit}</Text></Text>
      <Text numberOfLines={1} style={[styles.metricNote, noteTone ? {color: noteTone} : null]}>{note ?? ' '}</Text>
    </View>
  );
}

function RankRow({rank, icon, label, count, percent, max, accessibilityLabel}: {
  readonly rank: number;
  readonly icon: AppIconName;
  readonly label: string;
  readonly count: number;
  readonly percent: number;
  readonly max: number;
  readonly accessibilityLabel: string;
}) {
  return (
    <View accessibilityLabel={accessibilityLabel} style={[styles.rankRow, rank > 1 && styles.rankDivider]}>
      <View style={styles.rankBadge}><Text style={styles.rankText}>{rank}</Text></View>
      <View style={styles.rankThumb}><AppIcon color={palette.royalBlue} name={icon} size={18} /></View>
      <View style={styles.rankCopy}>
        <View style={styles.rankLine}>
          <Text numberOfLines={1} style={styles.rankLabel}>{label}</Text>
          <Text style={styles.rankCount}>{count}건</Text>
          <View style={styles.rankPercent}><Text style={styles.rankPercentText}>{percent}%</Text></View>
        </View>
        <View aria-hidden style={styles.rankTrack}><Grow axis="width" delay={rank * 90} percent={max === 0 ? 0 : Math.max(4, (count / max) * 100)} style={styles.rankFill} /></View>
      </View>
    </View>
  );
}

const typeIcon = (type: IssueType): AppIconName => issueTypes.find(option => option.key === type)?.icon ?? 'alert-circle-outline';

export function AnalyticsView({analytics}: {readonly analytics: Analytics}) {
  const [trend, setTrend] = useState<'hourly' | 'daily'>('hourly');
  const completed = statusCount(analytics, 'RESOLVED') + statusCount(analytics, 'CLOSED');
  const rate = analytics.totalCount === 0 ? 0 : Math.round((completed / analytics.totalCount) * 100);
  const daily = [...analytics.daily].sort((left, right) => left.date.localeCompare(right.date));
  const hourly = Array.from({length: 24}, (_, hour) => ({hour, count: analytics.hourly.find(item => item.hour === hour)?.count ?? 0}));
  const topTypes = [...analytics.typeRatios].sort((left, right) => right.count - left.count).filter(item => item.count > 0).slice(0, 3);
  const window = analytics.topFourHourWindow;
  const change = analytics.totalChange;
  return (
    <>
      <Reveal>
        <SectionCard icon="stats-chart-outline" title="이번 기간 핵심 요약">
          <Text style={styles.summaryText}>
            이번 기간 이슈는 <Text style={styles.summaryStrong}>{analytics.totalCount}건</Text>이고, 이전 기간보다 <Text style={styles.summaryStrong}>{change === 0 ? '변동이 없어요' : `${Math.abs(change)}건 ${change > 0 ? '늘었어요' : '줄었어요'}`}</Text>.
            {window ? ` ${window.startHour}시~${window.endHour}시에 가장 많이 발생했어요.` : ''}
          </Text>
          <View style={styles.metrics}>
            <Metric icon="document-text-outline" label="전체 이슈" note={change === 0 ? '변동 없음' : `${change > 0 ? '↑' : '↓'} ${Math.abs(change)}건`} noteTone={change > 0 ? palette.danger : palette.royalBlue} tone={palette.royalBlue} unit="건" value={analytics.totalCount} />
            <Metric icon="alert-circle" label="대기" tone={palette.danger} unit="건" value={statusCount(analytics, 'OPEN')} />
            <Metric icon="time-outline" label="진행 중" tone={palette.statusOpen} unit="건" value={statusCount(analytics, 'IN_PROGRESS')} />
            <Metric icon="checkmark-circle" label="처리 완료율" note={`완료 ${completed}건`} tone={palette.statusDone} unit="%" value={rate} />
          </View>
        </SectionCard>
      </Reveal>

      <Reveal delay={120}>
        <SectionCard
          icon="calendar-outline"
          title="이슈 발생 추이"
          trailing={(
            <View style={styles.trendTabs}>
              {([['hourly', '시간대별'], ['daily', '일별']] as const).map(([key, label]) => (
                <Pressable accessibilityLabel={label} accessibilityRole="button" accessibilityState={{selected: trend === key}} key={key} onPress={() => setTrend(key)} style={[styles.trendTab, trend === key && styles.trendTabActive]}>
                  <Text style={[styles.trendTabText, trend === key && styles.trendTabTextActive]}>{label}</Text>
                </Pressable>
              ))}
            </View>
          )}>
          {trend === 'hourly' ? (
            <ChartBars accessibilityLabel="시간대별 이슈" bars={hourly.map(item => ({label: `${item.hour}시`, value: item.count}))} labelEvery={3} />
          ) : (
            <ChartBars accessibilityLabel="일별 이슈" bars={daily.map(item => ({label: item.date.slice(5).replace('-', '/'), value: item.count}))} labelEvery={Math.max(1, Math.ceil(daily.length / 5))} />
          )}
        </SectionCard>
      </Reveal>

      <Reveal delay={240}>
        <SectionCard icon="sparkles-outline" title="주요 이슈 유형 TOP 3">
          {topTypes.map((item, index) => (
            <RankRow
              accessibilityLabel={`${issueTypeLabel(item.type)} ${item.count}건 (${Math.round(item.ratio * 100)}%)`}
              count={item.count}
              icon={typeIcon(item.type)}
              key={item.type}
              label={issueTypeLabel(item.type)}
              max={topTypes[0]?.count ?? 0}
              percent={Math.round(item.ratio * 100)}
              rank={index + 1}
            />
          ))}
        </SectionCard>
      </Reveal>
    </>
  );
}

export function RepeatsView({analytics}: {readonly analytics: Analytics}) {
  const repeats = [...analytics.repeats].sort((left, right) => right.count - left.count);
  return (
    <View style={styles.section}>
      <View>
        <Text accessibilityRole="header" style={styles.repeatHeading}>{repeats.length > 0 ? '반복되는 이슈를 찾았어요' : '반복 이슈'}</Text>
        <Text style={styles.listMeta}>{repeats.length > 0 ? '선택한 기간에 같은 위치·품목에서 반복된 이슈예요.' : '반복되는 문제가 없습니다.'}</Text>
      </View>
      {repeats.map((item, index) => (
        <Reveal delay={index * 120} key={`${item.type}-${item.dimension}-${item.key}`}>
          <View accessibilityLabel={`${issueTypeLabel(item.type)} · ${repeatDimension(item.dimension)} · ${item.key} · ${item.count}회`} style={styles.repeatCard}>
            <View style={styles.rankBadge}><Text style={styles.rankText}>{index + 1}</Text></View>
            <View style={styles.repeatThumb}><AppIcon color={palette.royalBlue} name={typeIcon(item.type)} size={26} /></View>
            <View style={styles.rankCopy}>
              <View style={styles.rankLine}>
                <Text numberOfLines={2} style={styles.repeatTitle}>{item.key}</Text>
                <View style={styles.repeatCount}><Text style={styles.repeatCountText}>{item.count}건</Text></View>
              </View>
              <View style={styles.repeatTags}>
                <View style={styles.repeatTag}><Text style={styles.repeatTagText}>{issueTypeLabel(item.type)}</Text></View>
                <View style={styles.repeatTag}><Text style={styles.repeatTagText}>{repeatDimension(item.dimension)}</Text></View>
              </View>
            </View>
          </View>
        </Reveal>
      ))}
    </View>
  );
}
