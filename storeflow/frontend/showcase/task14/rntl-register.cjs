'use strict';

const Module = require('node:module');
const nativeMock = require('./reactNativeTestMock.cjs');
const originalLoad = Module._load;

Module._load = function load(request, parent, isMain) {
  return request === 'react-native'
    ? nativeMock
    : originalLoad.call(this, request, parent, isMain);
};
