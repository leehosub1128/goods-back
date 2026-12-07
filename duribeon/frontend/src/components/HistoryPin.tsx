// 역사 장소 핀: 발견하면 와인 물방울에 도감 번호, 못 찾은 곳은 흐린 실루엣과 물음표. 다음 목표는 라임 고리.
import { Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { C, T } from '@/theme';

const DROP = 'M15 35c-1-3.6-3.6-6.9-6.6-9.8C5.2 22.1 2 19 2 14.2 2 7 7.8 1.5 15 1.5S28 7 28 14.2c0 4.8-3.2 7.9-6.4 11-3 2.9-5.6 6.2-6.6 9.8z';

export function HistoryPin({ no, found, next, size = 40 }: { no: number; found: boolean; next?: boolean; size?: number }) {
  return (
    <View style={{ width: size, height: size * 1.2, alignItems: 'center' }}>
      {next && <View style={{ position: 'absolute', top: -6, width: size + 12, height: size + 12, borderRadius: (size + 12) / 2, borderWidth: 3, borderColor: C.lime }} />}
      <Svg width={size} height={size * 1.2} viewBox="0 0 30 36">
        <Path d={DROP} fill={found ? C.wine : 'rgba(96,17,26,0.22)'} />
        <Circle cx={15} cy={14} r={8} fill={found ? C.cream : 'rgba(255,255,255,0.55)'} />
      </Svg>
      <Text style={[T.tag, { position: 'absolute', top: size * 0.3, fontSize: 12, color: found ? C.wine : C.inkSub }]}>{found ? no : '?'}</Text>
    </View>
  );
}
