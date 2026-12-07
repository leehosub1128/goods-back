import {describe, expect, it} from 'vitest';
import {palette} from '../theme/palette';
import {styles} from './styles';

describe('shared login and control styles', () => {
  it('uses PDF-parity tokens, 48px controls, and a bounded login card', () => {
    expect(styles.loginWrap.backgroundColor).toBe(palette.canvas);
    expect(styles.loginCard.maxWidth).toBe(480);
    expect(styles.outlineButton.minHeight).toBeGreaterThanOrEqual(48);
    expect(styles.input.minHeight).toBeGreaterThanOrEqual(48);
    expect(styles.primaryButton.backgroundColor).toBe(palette.primary);
    expect(styles.fieldLabel.color).toBe(palette.navy);
    expect(styles.joinCodeLabel.color).toBe(palette.royalBlue);
    expect(styles.segmentActive.backgroundColor).toBe(palette.paleBlue);
    expect(styles.segmentTextActive.color).toBe(palette.royalBlue);
    expect(styles.segment.minHeight).toBeGreaterThanOrEqual(48);
  });
});
