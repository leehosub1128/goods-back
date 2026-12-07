// Tokens sampled from the 2026-10 StoreFlow screen designs. `primary` fills buttons and the
// add action; `royalBlue` is the darker text/icon shade of the same hue so small labels keep
// 4.5:1 contrast on white.
export const palette = {
  canvas: '#F4F9FD',
  cream: '#F4F9FD',
  surface: '#FFFFFF',
  aqua: '#EBF4FC',
  teal: '#2470E4',
  tealDark: '#0960B8',
  blue: '#2470E4',
  orange: '#F59E0B',
  red: '#EE4450',
  ink: '#0F1B33',
  navy: '#0F1B33',
  text: '#3D4A5E',
  muted: '#66778F',
  placeholder: '#8E9DB2',
  line: '#E3EAF2',
  softFill: '#EFF4F9',
  primary: '#2D7AEF',
  royalBlue: '#2470E4',
  paleBlue: '#EBF4FC',
  paleBlueStrong: '#CFE2FA',
  paleOrange: '#FDF6E7',
  paleRed: '#FDF0F0',
  paleGreen: '#E9F7F0',
  paleViolet: '#F5F2FE',
  statusOpen: '#2470E4',
  statusPending: '#B45F06',
  statusDone: '#0B8A5E',
  statusReview: '#6D4AE0',
  danger: '#D92D20',
  disabledFill: '#E9EEF7',
  disabledText: '#8A9BB3',
  scrim: 'rgba(15, 27, 51, 0.40)',
} as const;

export const elevation = {
  card: {boxShadow: '0 1px 5px rgba(40, 90, 150, 0.05)'},
  raised: {boxShadow: '0 5px 14px rgba(45, 122, 239, 0.30)'},
} as const;

// NanumSquare Neo ships Regular, Bold and ExtraBold, so 500 shares Regular and 600 uses Bold.
export const fontFamilyByWeight = {
  '400': 'NanumSquareNeo-Regular',
  '500': 'NanumSquareNeo-Regular',
  '600': 'NanumSquareNeo-Bold',
  '700': 'NanumSquareNeo-ExtraBold',
} as const;

export const typography = {
  display: {fontSize: 27, lineHeight: 35, fontWeight: '700', fontFamily: fontFamilyByWeight['700']},
  title: {fontSize: 21, lineHeight: 29.5, fontWeight: '700', fontFamily: fontFamilyByWeight['700']},
  section: {fontSize: 17.5, lineHeight: 24.5, fontWeight: '700', fontFamily: fontFamilyByWeight['700']},
  bodyStrong: {fontSize: 16, lineHeight: 23, fontWeight: '600', fontFamily: fontFamilyByWeight['600']},
  body: {fontSize: 15, lineHeight: 22, fontWeight: '400', fontFamily: fontFamilyByWeight['400']},
  metaStrong: {fontSize: 14, lineHeight: 20, fontWeight: '600', fontFamily: fontFamilyByWeight['600']},
  meta: {fontSize: 14, lineHeight: 19, fontWeight: '400', fontFamily: fontFamilyByWeight['400']},
  label: {fontSize: 13.5, lineHeight: 18, fontWeight: '600', fontFamily: fontFamilyByWeight['600']},
  caption: {fontSize: 12.5, lineHeight: 17, fontWeight: '500', fontFamily: fontFamilyByWeight['500']},
} as const;

export const spacing = {
  screen: 14,
  space1: 4,
  space2: 8,
  space3: 12,
  space4: 16,
  space5: 20,
  space6: 24,
  space8: 32,
} as const;

export const radius = {
  tag: 7,
  field: 12,
  card: 16,
  sheet: 24,
  pill: 999,
} as const;

export const stroke = {
  hairline: 1,
  strong: 2,
} as const;

export const iconTypography = {
  photo: {fontSize: 40, lineHeight: 44.5},
  nav: {fontSize: 21, lineHeight: 23},
} as const;

export const componentSize = {
  statusDot: 6,
  timelineRail: 16,
  timelineDot: 10,
  timelineDotOffset: 7,
  chartHeight: 112,
  chartBar: 16,
  stateActionMinWidth: 120,
} as const;
