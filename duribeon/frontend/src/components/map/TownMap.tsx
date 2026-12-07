// Picks the engine by asking whether the MapLibre native module is in this binary: dev/production builds have it
// (native 3D map), Expo Go doesn't (the same 3D map drawn by MapLibre GL JS in a WebView).
import type { ForwardRefExoticComponent, RefAttributes } from 'react';
import { TurboModuleRegistry } from 'react-native';

import type { TownMapHandle, TownMapProps } from './types';

export const HAS_NATIVE_MAP = TurboModuleRegistry.get('MLRNCameraModule') != null;
type C = ForwardRefExoticComponent<TownMapProps & RefAttributes<TownMapHandle>>;
/* eslint-disable @typescript-eslint/no-require-imports */
export const TownMap: C = HAS_NATIVE_MAP ? require('./TownMapNative').TownMapNative : require('./TownMapWeb').TownMapWeb;
