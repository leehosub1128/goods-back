import React from 'react';
import {Text, View} from 'react-native';
import {AppIcon} from './AppIcon';
import {Grow, Reveal} from './motion';
import {palette} from '../theme/palette';
import {pdfStyles} from './pdfStyles';

type StatusTone = 'open' | 'pending' | 'done' | 'review' | 'error';

const statusColors: Readonly<Record<StatusTone, string>> = {
  open: palette.statusOpen,
  pending: palette.statusPending,
  done: palette.statusDone,
  review: palette.statusReview,
  error: palette.danger,
};

const statusFills: Readonly<Record<StatusTone, string>> = {
  open: palette.paleBlue,
  pending: palette.paleOrange,
  done: palette.paleGreen,
  review: palette.paleViolet,
  error: palette.paleRed,
};

export function StatusPill({tone, label}: {readonly tone: StatusTone; readonly label: string}) {
  const color = statusColors[tone];
  return (
    <View accessibilityLabel={`상태 ${label}`} style={[pdfStyles.pill, {backgroundColor: statusFills[tone]}]}>
      <Text style={[pdfStyles.pillText, {color}]}>{label}</Text>
    </View>
  );
}

type MetricCardProps = {
  readonly label: string;
  readonly value: string;
  readonly tone?: StatusTone;
};

export function MetricCard({label, value, tone = 'open'}: MetricCardProps) {
  return (
    <View accessibilityLabel={`${label} ${value}`} style={pdfStyles.metric}>
      <Text style={[pdfStyles.metricValue, {color: statusColors[tone]}]}>{value}</Text>
      <Text style={pdfStyles.metricLabel}>{label}</Text>
    </View>
  );
}

type TimelineRowProps = {
  readonly time: string;
  readonly title: string;
  readonly actor?: string;
  readonly active?: boolean;
  readonly last?: boolean;
  readonly tone?: StatusTone;
};

export function TimelineRow({time, title, actor, active = false, last = false, tone}: TimelineRowProps) {
  const color = tone ? statusColors[tone] : palette.royalBlue;
  return (
    <View accessibilityLabel={`${time} ${title}${actor ? `, ${actor}` : ''}${active ? ', 현재 단계' : ''}`} style={pdfStyles.timeline}>
      <View aria-hidden style={pdfStyles.timelineRail}>
        <View style={[pdfStyles.timelineDot, {borderColor: color}, active && {backgroundColor: color}]} />
        {last ? null : <View style={pdfStyles.timelineLine} />}
      </View>
      <Text style={pdfStyles.timelineTitle}>{title}{actor ? <Text style={pdfStyles.timelineActor}> · {actor}</Text> : null}</Text>
      <Text style={pdfStyles.timelineTime}>{time}</Text>
    </View>
  );
}

export type ChartBar = {
  readonly label: string;
  readonly value: number;
};

type ChartBarsProps = {
  readonly accessibilityLabel: string;
  readonly bars: readonly ChartBar[];
  readonly labelEvery?: number;
  readonly unit?: string;
};

export function ChartBars({accessibilityLabel, bars, labelEvery = 1, unit = '건'}: ChartBarsProps) {
  const max = Math.max(1, ...bars.map(bar => bar.value));
  // Round the axis up so it reads in whole steps, leaving headroom above the peak like the recordings.
  const axisStep = Math.max(1, Math.ceil(max / 4));
  const axisMax = axisStep * 4;
  const summary = bars.filter(bar => bar.value > 0).map(bar => `${bar.label} ${bar.value}`).join(', ');
  const step = Math.min(45, Math.round(900 / Math.max(1, bars.length)));
  // A tie has no single peak to call out.
  const peakIndex = bars.filter(bar => bar.value === max).length === 1 ? bars.findIndex(bar => bar.value === max && bar.value > 0) : -1;
  return (
    <View
      accessible
      accessibilityLabel={`${accessibilityLabel}, ${summary}`}
      accessibilityRole="image"
      style={pdfStyles.chartPlot}>
      <View aria-hidden style={pdfStyles.chartGrid}>
        {[4, 3, 2, 1, 0].map(step => (
          <View key={step} style={pdfStyles.chartGridRow}>
            <Text style={pdfStyles.chartGridLabel}>{axisStep * step}</Text>
            <View style={pdfStyles.chartGridLine} />
          </View>
        ))}
      </View>
      <View style={pdfStyles.chart}>
        {bars.map((bar, index) => (
          <View key={bar.label} style={pdfStyles.chartItem}>
            <View aria-hidden style={pdfStyles.chartTrack}>
              {index === peakIndex ? (
                <Reveal delay={index * step + 300} from="none" style={[pdfStyles.chartPeakAnchor, {bottom: `${(bar.value / axisMax) * 100}%`}]}>
                  <View style={pdfStyles.chartPeakTag}>
                    <Text numberOfLines={1} style={pdfStyles.chartPeakTagText}>{bar.value}{unit} (최대)</Text>
                  </View>
                </Reveal>
              ) : null}
              <Grow axis="height" delay={index * step} percent={Math.max(bar.value > 0 ? 4 : 1.5, (bar.value / axisMax) * 100)} style={[pdfStyles.chartBar, index === peakIndex && pdfStyles.chartBarPeak]} />
            </View>
            <View style={pdfStyles.chartLabelSlot}>
              {index % labelEvery === 0 ? <Text style={pdfStyles.chartLabel}>{bar.label}</Text> : null}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

type InlineBannerProps = {readonly kind: 'success' | 'error'; readonly message: string};

export function InlineBanner({kind, message}: InlineBannerProps) {
  const color = kind === 'error' ? palette.danger : palette.statusDone;
  return (
    <View accessibilityLiveRegion="polite" accessibilityRole={kind === 'error' ? 'alert' : undefined} style={pdfStyles.banner}>
      <AppIcon color={color} name={kind === 'error' ? 'alert-circle' : 'checkmark-circle'} size={18} />
      <Text style={[pdfStyles.bannerText, {color}]}>{message}</Text>
    </View>
  );
}
