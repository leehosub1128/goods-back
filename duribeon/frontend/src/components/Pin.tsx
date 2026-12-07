// 핀: wine 물방울과 크림 점. 기록 수는 오른쪽 위 라임 배지. 후광 없음. 기록이 1건뿐이면 75% 투명도.
import { Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { C, T } from '@/theme';

export function Pin({ count, size = 36 }: { count: number; size?: number }) {
  return (
    <View style={{ width: size, height: size * 1.2, opacity: count <= 1 ? 0.75 : 1 }} accessibilityElementsHidden>
      <Svg width={size} height={size * 1.2} viewBox="0 0 30 36">
        <Path d="M15 35c-1-3.6-3.6-6.9-6.6-9.8C5.2 22.1 2 19 2 14.2 2 7 7.8 1.5 15 1.5S28 7 28 14.2c0 4.8-3.2 7.9-6.4 11-3 2.9-5.6 6.2-6.6 9.8z" fill={C.wine} />
        <Circle cx={15} cy={14} r={4.6} fill={C.cream} />
      </Svg>
      {count > 0 && (
        <View style={{ position: 'absolute', right: -8, top: -6, minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: C.cream }}>
          <Text style={[T.tag, { fontSize: 11, color: C.wine }]}>{count}</Text>
        </View>
      )}
    </View>
  );
}
