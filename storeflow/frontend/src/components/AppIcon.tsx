import React from 'react';
import {Ionicons} from '@expo/vector-icons';
import type {ComponentProps} from 'react';

export type AppIconName = ComponentProps<typeof Ionicons>['name'];

type AppIconProps = {
  readonly name: AppIconName;
  readonly size?: number;
  readonly color: string;
};

export function AppIcon({name, size = 20, color}: AppIconProps) {
  return <Ionicons name={name} size={size} color={color} />;
}
