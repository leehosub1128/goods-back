import {defineConfig} from 'vitest/config';
import {resolve} from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      'react-native': resolve(import.meta.dirname, 'reactNativeTestMock.ts'),
    },
  },
  test: {
    environment: 'node',
    globals: true,
    include: ['src/components/PdfPrimitives.rntl.tsx'],
  },
});
