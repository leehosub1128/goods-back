import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Platform} from 'react-native';
import {File} from 'expo-file-system';
import type {ImagePickerAsset} from 'expo-image-picker';
import {ReceiptReader} from './ReceiptReader';

export function useReceiptReader() {
  const [image, setImage] = useState<string>();
  const mounted = useRef(false);
  const pending = useRef<((text?: string) => void) | null>(null);
  const finish = useCallback((text?: string) => {
    const resolve = pending.current;
    pending.current = null;
    setImage(undefined);
    resolve?.(text);
  }, []);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      pending.current?.();
      pending.current = null;
    };
  }, []);
  useEffect(() => {
    if (!image) return;
    const timeout = setTimeout(finish, 90_000);
    return () => clearTimeout(timeout);
  }, [image, finish]);

  async function read(photo: ImagePickerAsset) {
    const {manipulateAsync, SaveFormat} = await import('expo-image-manipulator');
    const resize = photo.width >= photo.height ? {width: 2200} : {height: 2200};
    const result = await manipulateAsync(photo.uri, Math.max(photo.width, photo.height) > 2200 ? [{resize}] : [],
      {format: SaveFormat.JPEG, compress: 0.9, base64: true});
    if (Platform.OS === 'web') URL.revokeObjectURL(result.uri);
    else {
      const jpeg = new File(result.uri);
      if (jpeg.exists) jpeg.delete();
    }
    if (!mounted.current) throw new Error('점표 인식이 취소되었습니다.');
    if (!result.base64) throw new Error('점표 사진을 열지 못했습니다.');
    const text = await new Promise<string | undefined>(resolve => {
      pending.current = resolve;
      setImage(result.base64);
    });
    if (text === undefined) throw new Error('기기에서 사진을 분석하지 못했습니다. 점표 부분만 잘라 다시 시도해 주세요.');
    if (!text.trim()) throw new Error('사진에서 글자를 찾지 못했습니다. 품목과 수량이 크게 보이도록 찍어 주세요.');
    return text;
  }
  return {read, reader: image ? <ReceiptReader image={image} onResult={finish}/> : null};
}
