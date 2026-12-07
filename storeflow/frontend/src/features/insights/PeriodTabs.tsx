import React from 'react';
import {Pressable, ScrollView, Text, View} from 'react-native';
import type {Period} from './periodRange';
import {insightsStyles as styles} from './insightsStyles';

const periods = [
  {key: 'day', label: '일간'},
  {key: 'week', label: '주간'},
  {key: 'month', label: '월간'},
  {key: 'custom', label: '기간 선택'},
] as const;

type PeriodTabsProps = {
  readonly active: Period;
  readonly onChange: (period: Period) => void;
};

export function PeriodTabs({active, onChange}: PeriodTabsProps) {
  return (
    <ScrollView accessibilityLabel="통계 기간" accessibilityRole="tablist" horizontal showsHorizontalScrollIndicator={false}>
      <View style={styles.periodTabs}>
        {periods.map(period => {
          const selected = period.key === active;
          return (
            <Pressable
              accessibilityLabel={period.label}
              accessibilityRole="tab"
              accessibilityState={{selected}}
              key={period.key}
              onPress={() => onChange(period.key)}
              style={[styles.periodTab, selected && styles.periodTabActive]}>
              <Text numberOfLines={1} style={[styles.periodTabText, selected && styles.periodTabTextActive]}>{period.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}
