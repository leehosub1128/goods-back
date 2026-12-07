const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const ts = require('typescript');

const source = fs.readFileSync(path.join(__dirname, '../src/components/TabBar.tsx'), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;

function renderTabBar(visible) {
  const Native = ({ children }) => React.createElement('div', null, children);
  const Keyboard = {
    isVisible() {
      // React invokes a lazy initializer without a receiver; native methods need Keyboard.
      assert.ok(this === Keyboard, 'Keyboard.isVisible must be called on Keyboard');
      return visible;
    },
  };
  const mocks = {
    'expo-router': { router: {} },
    'lucide-react-native': { BookOpen: Native, Camera: Native, History: Native, Map: Native, Users: Native },
    'react-native': { Keyboard, Pressable: Native, Text: Native, View: Native, StyleSheet: { create: s => s } },
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 0 }) },
    '@/components/ui': { GlassFill: () => null },
    '@/lib/night': { useIsNight: () => false },
    '@/theme': { C: {}, T: {}, shadowCard: {}, shadowPrimary: {} },
  };
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    require: name => Object.hasOwn(mocks, name) ? mocks[name] : require(name),
  });
  const state = { index: 0, routes: ['map', 'timeline', 'dex', 'town'].map(name => ({ key: name, name })) };
  return renderToStaticMarkup(React.createElement(exports.TabBar, { state, navigateToTab() {} }));
}

test('tab bar renders on mount with the keyboard closed', () => {
  const markup = renderTabBar(false);
  for (const label of ['지도', '타임라인', '도감', '동네']) assert.ok(markup.includes(label));
});

test('tab bar stays hidden when mounted with the keyboard open', () => {
  assert.equal(renderTabBar(true), '');
});
