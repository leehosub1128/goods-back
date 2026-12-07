import React from 'react';
import {ActivityIndicator, Pressable, ScrollView, Text, View} from 'react-native';
import {palette} from '../theme/palette';
import {AppIcon} from './AppIcon';
import {Pop, PressableScale} from './motion';
import {ActionButton} from './PdfControls';
import {pdfStyles} from './pdfStyles';
import type {AppIconName} from './AppIcon';

type MobilePageProps = {
  readonly header: React.ReactNode;
  readonly children: React.ReactNode;
  readonly tabBar?: React.ReactNode;
  readonly footer?: React.ReactNode;
};

export function MobilePage({header, children, tabBar, footer}: MobilePageProps) {
  return (
    <View style={pdfStyles.page}>
      {header}
      <ScrollView
        style={{flex: 1}}
        contentContainerStyle={pdfStyles.pageContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
      {footer ? <View style={pdfStyles.footer}>{footer}</View> : null}
      {tabBar}
    </View>
  );
}

type TabKey = 'home' | 'issues' | 'notices' | 'more';

const leftTabs: readonly {readonly key: TabKey; readonly label: string; readonly icon: AppIconName; readonly activeIcon: AppIconName}[] = [
  {key: 'home', label: '홈', icon: 'home-outline', activeIcon: 'home-outline'},
  {key: 'issues', label: '이슈 관리', icon: 'list-outline', activeIcon: 'list'},
];
const rightTabs: typeof leftTabs = [
  {key: 'notices', label: '공지', icon: 'megaphone-outline', activeIcon: 'megaphone-outline'},
  {key: 'more', label: '더보기', icon: 'menu-outline', activeIcon: 'menu'},
];

type FixedFourTabBarProps = {
  readonly activeKey: TabKey;
  readonly onChange: (key: TabKey) => void;
  readonly onRegister?: () => void;
};

export function FixedFourTabBar({activeKey, onChange, onRegister}: FixedFourTabBarProps) {
  const renderTab = (tab: typeof leftTabs[number]) => {
    const active = tab.key === activeKey;
    return (
      <PressableScale
        accessibilityLabel={tab.label}
        pressedScale={0.9}
        accessibilityRole="tab"
        accessibilityState={{selected: active}}
        aria-selected={active}
        key={tab.key}
        onPress={() => onChange(tab.key)}
        style={pdfStyles.navItem}>
        <Pop active={active}>
          <View aria-hidden style={[pdfStyles.navIcon, active && pdfStyles.navIconActive]}>
            <AppIcon color={active ? palette.royalBlue : palette.muted} name={active ? tab.activeIcon : tab.icon} size={23} />
          </View>
        </Pop>
        <Text style={[pdfStyles.navLabel, active && pdfStyles.navLabelActive]}>{tab.label}</Text>
      </PressableScale>
    );
  };
  return (
    <View accessibilityLabel="주요 메뉴" accessibilityRole="tablist" style={pdfStyles.nav}>
      {leftTabs.map(renderTab)}
      {onRegister ? (
        <PressableScale accessibilityLabel="이슈 등록" accessibilityRole="button" onPress={onRegister} pressedScale={0.88} style={pdfStyles.navAdd}>
          <View aria-hidden style={pdfStyles.navAddCircle}>
            <AppIcon color={palette.surface} name="add" size={30} />
          </View>
          <Text style={pdfStyles.navLabel}>이슈 등록</Text>
        </PressableScale>
      ) : null}
      {rightTabs.map(renderTab)}
    </View>
  );
}

type SectionCardProps = {
  readonly title?: string;
  readonly icon?: AppIconName;
  /** Bare outline glyph before the title, without the tile. */
  readonly titleIcon?: AppIconName;
  readonly badge?: React.ReactNode;
  readonly linkLabel?: string;
  readonly onLink?: () => void;
  readonly trailing?: React.ReactNode;
  readonly children: React.ReactNode;
};

export function SectionCard({title, icon, titleIcon, badge, linkLabel, onLink, trailing, children}: SectionCardProps) {
  return (
    <View style={pdfStyles.card}>
      {title ? (
        <View style={pdfStyles.cardHeader}>
          <View style={{flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1}}>
            {icon ? <View aria-hidden style={pdfStyles.cardHeadIcon}><AppIcon color={palette.royalBlue} name={icon} size={15} /></View> : null}
            {titleIcon ? <AppIcon color={palette.royalBlue} name={titleIcon} size={16} /> : null}
            <Text accessibilityRole="header" style={pdfStyles.cardTitle}>{title}</Text>
            {badge}
          </View>
          {linkLabel && onLink ? (
            <Pressable accessibilityLabel={`${title} ${linkLabel}`} accessibilityRole="button" hitSlop={8} onPress={onLink} style={pdfStyles.cardLink}>
              <Text style={pdfStyles.cardLinkText}>{linkLabel}</Text>
              <AppIcon color={palette.royalBlue} name="chevron-forward-outline" size={14} />
            </Pressable>
          ) : trailing}
        </View>
      ) : null}
      {children}
    </View>
  );
}

type StatePanelProps = {
  readonly kind: 'loading' | 'empty' | 'error';
  readonly message: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
};

export function StatePanel({kind, message, actionLabel, onAction}: StatePanelProps) {
  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole={kind === 'error' ? 'alert' : undefined}
      accessibilityState={kind === 'loading' ? {busy: true} : undefined}
      style={pdfStyles.statePanel}>
      {kind === 'loading' ? <ActivityIndicator color={palette.royalBlue} size="small" /> : null}
      <Text style={pdfStyles.stateMessage}>{message}</Text>
      {actionLabel && onAction ? (
        <View style={pdfStyles.stateAction}>
          <ActionButton label={actionLabel} onPress={onAction} variant="outline" />
        </View>
      ) : null}
    </View>
  );
}
