import {defineConfig} from 'vitest/config';
import {resolve} from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      'react-native': resolve(import.meta.dirname, 'src/test/reactNativeMock.ts'),
    },
  },
  test: {
    clearMocks: true,
    environment: 'node',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
  },
});
