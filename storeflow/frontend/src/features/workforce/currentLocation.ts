import * as Location from 'expo-location';

export async function currentLocation(requirePrecise = true) {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') throw new Error('출퇴근을 기록하려면 설정에서 위치 권한을 허용해 주세요.');
  let timer: ReturnType<typeof setTimeout> | undefined;
  const position = await Promise.race([
    Location.getCurrentPositionAsync({accuracy: Location.Accuracy.High}),
    new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('위치를 확인하지 못했습니다. 위치 서비스를 켜고 다시 시도해 주세요.')), 20000); }),
  ]).finally(() => clearTimeout(timer));
  const {latitude, longitude, accuracy} = position.coords;
  if (requirePrecise && (accuracy === null || accuracy > 50)) throw new Error('위치 오차가 큽니다. 창가나 실외에서 다시 시도해 주세요.');
  return {latitude, longitude, accuracy: accuracy ?? 99999};
}
