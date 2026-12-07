import React from 'react';
import {Text, View} from 'react-native';
import {fontFamilyByWeight, palette} from '../theme/palette';
import {useCountUp} from './motion';

type ProgressRingProps = {
  readonly percent: number;
  readonly accessibilityLabel: string;
  readonly label?: string;
  readonly size?: number;
  readonly strokeWidth?: number;
};

/** A donut drawn from two rotating half discs, so it needs no SVG dependency. */
export function ProgressRing({percent, accessibilityLabel, label, size = 66, strokeWidth = 7}: ProgressRingProps) {
  const clamped = Math.min(100, Math.max(0, percent));
  const shown = useCountUp(clamped);
  const right = Math.min(shown, 50) * 3.6;
  const left = Math.max(shown - 50, 0) * 3.6;
  const half = size / 2;
  const clip = {position: 'absolute', top: 0, width: half, height: size, overflow: 'hidden'} as const;
  const disc = {position: 'absolute', width: size, height: size, transformOrigin: 'center', backgroundColor: palette.primary} as const;
  return (
    <View accessibilityLabel={accessibilityLabel} accessibilityRole="image" style={{width: size, height: size, borderRadius: half, backgroundColor: palette.paleBlue, overflow: 'hidden'}}>
      <View aria-hidden style={[clip, {left: half}]}>
        <View style={[disc, {left: -half, borderTopRightRadius: half, borderBottomRightRadius: half, transform: [{rotate: `${right - 180}deg`}]}]} />
      </View>
      <View aria-hidden style={[clip, {left: 0}]}>
        <View style={[disc, {left: 0, borderTopLeftRadius: half, borderBottomLeftRadius: half, transform: [{rotate: `${left - 180}deg`}]}]} />
      </View>
      <View style={{position: 'absolute', top: strokeWidth, left: strokeWidth, width: size - strokeWidth * 2, height: size - strokeWidth * 2, alignItems: 'center', justifyContent: 'center', borderRadius: half, backgroundColor: palette.surface}}>
        <Text style={{color: palette.navy, fontVariant: ['tabular-nums'], fontSize: 15, fontWeight: '700', fontFamily: fontFamilyByWeight['700']}}>{label ?? `${Math.round(shown)}%`}</Text>
      </View>
    </View>
  );
}
