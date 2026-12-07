import React from 'react';
import type {AppRoute} from '../appNavigation';
import {FixedFourTabBar} from './PdfLayout';

export function BottomNav({active, onChange, onRegister}: {readonly active: AppRoute; readonly onChange: (screen: AppRoute) => void; readonly onRegister?: () => void}) {
  const activeKey = active === 'home' || active === 'issues' || active === 'notices' ? active : 'more';
  return <FixedFourTabBar activeKey={activeKey} onChange={onChange} onRegister={onRegister} />;
}
