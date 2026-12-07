import React from 'react';
import {Pressable, Text, View} from 'react-native';
import {AppIcon} from '../../components/AppIcon';
import type {AppIconName} from '../../components/AppIcon';
import {Reveal} from '../../components/motion';
import {ActionButton} from '../../components/PdfControls';
import {StatusPill} from '../../components/PdfData';
import {palette} from '../../theme/palette';
import type {ImprovementReport} from './model';
import {insightsStyles as styles} from './insightsStyles';

type ImprovementViewProps = {
  readonly report: ImprovementReport;
  readonly completedCodes: ReadonlySet<string>;
  readonly pendingCode: string | null;
  readonly message: string | null;
  readonly onComplete: (code: string) => void;
  readonly onDownload: () => void;
};

const recommendationIcons: Readonly<Record<string, {readonly testID: string; readonly name: AppIconName}>> = {
  REPEAT_ISSUE: {testID: 'improvement-icon-wrench', name: 'construct-outline'},
  CONCENTRATED_TIME: {testID: 'improvement-icon-calendar', name: 'calendar-outline'},
  LOW_STOCK: {testID: 'improvement-icon-location', name: 'cube-outline'},
};

function RecommendationIcon({code}: {readonly code: string}) {
  const icon = recommendationIcons[code] ?? {testID: 'improvement-icon-generic', name: 'sparkles-outline' as AppIconName};
  return (
    <View aria-hidden style={styles.pointIcon} testID={`improvement-icon-${code}`}>
      <View testID={icon.testID}>
        <AppIcon color={palette.royalBlue} name={icon.name} size={22} />
      </View>
    </View>
  );
}

const categoryByCode: Readonly<Record<string, {readonly label: string; readonly tone: 'error' | 'open' | 'done' | 'review'}>> = {
  REPEAT_ISSUE: {label: '반복', tone: 'error'},
  INCREASED_TYPE: {label: '증가', tone: 'error'},
  CONCENTRATED_TIME: {label: '운영', tone: 'done'},
  LOW_STOCK: {label: '재고', tone: 'open'},
};

const enumLabels: Readonly<Record<string, string>> = {
  OUT_OF_STOCK: '재고 부족', FAILURE: '기기 고장', DAMAGE: '시설 파손', QUALITY: '품질·위생', INSPECTION: '점검 요청', OTHER: '기타',
  INVENTORY_ITEM: '재고 항목', LOCATION: '위치',
};

/** The server text carries raw enum codes. Show them as the labels used elsewhere. */
export function readableDescription(text: string): string {
  return text
    .replace(/\b(OUT_OF_STOCK|FAILURE|DAMAGE|QUALITY|INSPECTION|OTHER)\/(LOCATION|INVENTORY_ITEM)\b/g, (_, type: string, dimension: string) => `${enumLabels[type]} · ${enumLabels[dimension]} `)
    .replace(/\b(OUT_OF_STOCK|FAILURE|DAMAGE|QUALITY|INSPECTION|OTHER|LOCATION|INVENTORY_ITEM)\b/g, code => enumLabels[code] ?? code);
}

export function ImprovementView({
  report,
  completedCodes,
  pendingCode,
  message,
  onComplete,
  onDownload,
}: ImprovementViewProps) {
  const insufficient = report.recommendations.some(item => item.code === 'DATA_INSUFFICIENT');
  return (
    <View style={styles.section}>
      <View style={styles.reportHero}>
        <View style={styles.heroCopy}>
          <Text style={styles.heroEyebrow}>RECOMMENDATION</Text>
          <Text accessibilityRole="header" style={styles.heroTitle}>이런 점을 개선하면{'\n'}매장이 더 안정적으로 운영될 수 있어요.</Text>
          <Text style={styles.aggregate}>
            이전 기간 {report.aggregates.previousIssues}건 대비 {report.aggregates.totalIssues}건 ·
            재고 점검 {report.aggregates.lowStockItems}개 · 대기 요청 {report.aggregates.pendingRequests}건
          </Text>
        </View>
        <View aria-hidden style={styles.heroBulb}><AppIcon color={palette.royalBlue} name="bulb-outline" size={20} /></View>
      </View>
      {report.recommendations.map((item, index) => {
        const completed = completedCodes.has(item.code);
        const category = categoryByCode[item.code];
        return (
          <Reveal delay={index * 110} key={item.code}>
            <View style={styles.recommendCard}>
              <View style={styles.recommendHead}>
                <View style={styles.rankBadge}><Text style={styles.rankText}>{index + 1}</Text></View>
                {category ? <StatusPill label={category.label} tone={category.tone} /> : null}
              </View>
              <View style={styles.point}>
                <RecommendationIcon code={item.code} />
                <View style={styles.recommendationCopy}>
                  <Text style={styles.recommendationTitle}>{item.title}</Text>
                  <Text style={styles.recommendationDescription}>{readableDescription(item.description)}</Text>
                </View>
              </View>
              {insufficient ? null : (
                <Pressable
                  accessibilityLabel={`${item.title} ${completed ? '완료' : '실행'}`}
                  accessibilityRole="checkbox"
                  accessibilityState={{checked: completed}}
                  disabled={completed || pendingCode !== null}
                  onPress={() => onComplete(item.code)}
                  style={[styles.recommendAction, completed && styles.recommendActionDone]}>
                  <AppIcon color={completed ? palette.statusDone : palette.royalBlue} name={completed ? 'checkmark-outline' : 'add-outline'} size={15} />
                  <Text style={[styles.recommendActionText, completed && styles.recommendActionTextDone]}>{completed ? '실행 완료' : '실행 완료로 표시'}</Text>
                </Pressable>
              )}
            </View>
          </Reveal>
        );
      })}
      {message ? <Text accessibilityLiveRegion="polite" style={message.includes('없습니다') ? styles.error : styles.notice}>{message}</Text> : null}
      <ActionButton icon="download-outline" label="리포트 다운로드" onPress={onDownload} variant="outline" />
    </View>
  );
}
