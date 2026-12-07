import {StyleSheet} from 'react-native';
import {palette, radius, spacing, typography} from '../../theme/palette';

export const assistanceStyles = StyleSheet.create({
  panel: {gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: palette.paleBlueStrong, borderRadius: radius.field, backgroundColor: palette.paleBlue},
  panelHead: {flexDirection: 'row', alignItems: 'center', gap: spacing.space3},
  panelHeadCopy: {flex: 1, minWidth: 0},
  panelTitle: {color: palette.navy, ...typography.metaStrong},
  intro: {backgroundColor: palette.surface, borderRadius: radius.field, padding: 12, gap: 6},
  heading: {color: palette.navy, ...typography.bodyStrong},
  body: {color: palette.text, ...typography.body},
  meta: {color: palette.muted, ...typography.meta},
  badge: {color: palette.royalBlue, ...typography.metaStrong},
  row: {borderTopWidth: 1, borderColor: palette.line, paddingTop: 12, gap: 8},
  actions: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  toggle: {minHeight: 28, justifyContent: 'center'},
  link: {minHeight: 48, justifyContent: 'center', paddingVertical: 8},
  linkText: {color: palette.royalBlue, ...typography.body},
  error: {color: palette.danger, ...typography.body},
  metrics: {flexDirection: 'row', flexWrap: 'wrap', gap: 12},
  metric: {flexGrow: 1, minWidth: 80, padding: 12, backgroundColor: palette.softFill, borderRadius: radius.field, gap: 4},
  value: {fontSize: 25.5, lineHeight: 35, fontWeight: '700', color: palette.navy},
});
