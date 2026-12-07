import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

// npx runs the installed Expo binary directly. SDK 58 has no project setting
// for the default host, so apply our default only to the bare start command.
const require = createRequire(import.meta.url);
const cli = require.resolve('expo/bin/cli');
const source = readFileSync(cli, 'utf8');
const entry = "require('@expo/cli');";
const configuredEntry = [
  "if (process.argv.length === 3 && process.argv[2] === 'start') {",
  "  process.argv.push('--go', '--tunnel', 'ngrok');",
  '}',
  entry,
].join('\n');

if (!source.includes(configuredEntry)) {
  if (!source.includes(entry)) {
    throw new Error('Expo CLI 진입점이 변경되었습니다. 기본 터널 설정을 확인해 주세요.');
  }
  writeFileSync(cli, source.replace(entry, configuredEntry));
}
