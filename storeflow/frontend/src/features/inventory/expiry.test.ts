import {expect, it} from 'vitest';
import {expiryLabel} from './expiry';
it('distinguishes expired, due today and seven-day stock without alerting empty stock', () => {
  expect(expiryLabel('2026-09-30', 2, '2026-10-01')).toBe('유통기한 경과');
  expect(expiryLabel('2026-10-01', 2, '2026-10-01')).toBe('오늘 유통기한');
  expect(expiryLabel('2026-10-08', 2, '2026-10-01')).toBe('유통기한 7일 남음');
  expect(expiryLabel('2026-10-09', 2, '2026-10-01')).toBeNull();
  expect(expiryLabel('2026-09-30', 0, '2026-10-01')).toBeNull();
});
