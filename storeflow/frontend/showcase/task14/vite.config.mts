import {defineConfig} from 'vite';
import {resolve} from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      'react-native': 'react-native-web',
    },
  },
  root: resolve(import.meta.dirname),
});
