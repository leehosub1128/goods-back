import {vi} from 'vitest';

export const Alert = {alert: vi.fn()};
export const Platform = {
  OS: 'web',
  select: (values: Readonly<Record<string, unknown>>) => values.web ?? values.default,
};
export const StyleSheet = {
  create: (styles: unknown) => styles,
  flatten: (style: unknown) => style,
};
export const Image = 'Image';
export const Text = 'Text';
export const View = 'View';
