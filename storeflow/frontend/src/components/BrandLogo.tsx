import React from 'react';
import {Image} from 'react-native';
import type {ImageStyle, StyleProp} from 'react-native';

export function BrandLogo({style}: {readonly style: StyleProp<ImageStyle>}) {
  return <Image accessibilityLabel="StoreFlow" resizeMode="contain" source={require('../../assets/storeflow-logo.png')} style={style} />;
}
