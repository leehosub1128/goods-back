import { File } from 'expo-file-system';
import { Platform } from 'react-native';

export type UploadProgress = (percent: number) => void;
export const videoUploadLabel = (percent: number) =>
  percent >= 100 ? '영상 처리 및 저장 중' : `영상 전송 중 · ${percent}%`;

/** RN's XMLHttpRequest streams a URI part through the native networking module. */
export async function videoForm(uri: string, form: FormData) {
  const file = Platform.OS === 'web' ? await (await fetch(uri)).blob() : new File(uri);
  if (!file.size) throw new Error('영상을 읽을 수 없어요. 앨범에서 다시 골라 주세요.');
  if (file.size > 32 * 1024 * 1024) throw new Error('영상은 32MB까지 올릴 수 있어요. 해상도를 낮추거나 짧게 잘라 주세요.');
  if (Platform.OS === 'web') form.append('video', file, 'clip.mp4');
  else {
    // React Native accepts URI descriptors here, while TypeScript uses DOM FormData types.
    form.append('video', { uri, name: 'clip.mp4', type: file.type || 'video/mp4' } as unknown as Blob);
  }
}

export function uploadVideo(url: string, init: RequestInit, progress?: UploadProgress): Promise<Response> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    // The server can spend up to 90 seconds transcoding after it receives the last byte.
    xhr.timeout = 180_000;
    new Headers(init.headers).forEach((value, key) => xhr.setRequestHeader(key, value));
    xhr.upload.onprogress = e => { if (e.total > 0) progress?.(Math.min(100, Math.floor(100 * e.loaded / e.total))); };
    xhr.ontimeout = () => reject(new Error('영상 전송 또는 처리 시간이 초과됐어요. 연결을 확인하고 다시 저장해 주세요.'));
    xhr.onerror = () => reject(new Error('영상을 전송하지 못했어요. 네트워크 연결을 확인하고 다시 저장해 주세요.'));
    xhr.onabort = () => reject(new Error('영상 전송이 취소됐어요.'));
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status > 599) { reject(new Error('서버에서 업로드 결과를 받지 못했어요.')); return; }
      resolve(new Response(xhr.responseText || null, { status: xhr.status }));
    };
    xhr.send(init.body as FormData);
  });
}
