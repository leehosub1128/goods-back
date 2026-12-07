import {resolve} from 'node:path';
import {defineConfig} from 'vite';

export default defineConfig({
  resolve: {alias: [
    {find: 'react-native', replacement: 'react-native-web'},
    {find: '../../api/insightsApi', replacement: resolve(import.meta.dirname, 'apiStub.ts')},
    {
      find: resolve(import.meta.dirname, '../../../api/insightsApi.ts'),
      replacement: resolve(import.meta.dirname, 'apiStub.ts'),
    },
  ]},
  root: resolve(import.meta.dirname),
});
