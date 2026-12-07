import {Platform} from 'react-native';

const STYLE_ID = 'storeflow-korean-word-break';

/**
 * Browsers break Korean between any two syllables, which strands a lone syllable
 * on the next line ("도와드릴 / 게요"). Break at spaces instead, and still split a
 * single overlong token so nothing overflows its box. Native platforms are untouched.
 */
export function applyKoreanWordBreak(): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = 'body * { word-break: keep-all; overflow-wrap: anywhere; }';
  document.head.appendChild(style);
}
