import * as Picker from 'expo-image-picker';

export async function pickRecordMedia(mode: 'photo' | 'video' | 'album') {
  const camera = mode !== 'album';
  if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) throw new Error('카메라 권한이 필요해요.');
  const options: Picker.ImagePickerOptions = {
    mediaTypes: mode === 'album' ? ['images', 'videos'] : mode === 'video' ? ['videos'] : ['images'],
    quality: 0.7,
    videoQuality: Picker.UIImagePickerControllerQualityType.Medium,
    videoMaxDuration: 60,
    preferredAssetRepresentationMode: Picker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  };
  const result = camera ? await Picker.launchCameraAsync(options) : await Picker.launchImageLibraryAsync(options);
  if (result.canceled) return;
  const asset = result.assets[0];
  const video = mode === 'video' || asset.type === 'video' || (asset.mimeType ?? asset.file?.type ?? '').startsWith('video/');
  if (video && asset.fileSize && asset.fileSize > 32 * 1024 * 1024) throw new Error('영상은 32MB 이하로 골라 주세요.');
  return { uri: asset.uri, video };
}
