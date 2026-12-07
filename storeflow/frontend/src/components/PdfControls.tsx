import React, {useEffect, useRef, useState} from 'react';
import {Image, Pressable, Text, TextInput, View} from 'react-native';
import type {ImageSourcePropType, TextInputProps} from 'react-native';
import {palette} from '../theme/palette';
import {AppIcon} from './AppIcon';
import type {AppIconName} from './AppIcon';
import {durations, PressableScale} from './motion';
import {Animated} from './motionRuntime';
import {pdfStyles} from './pdfStyles';

type HeaderProps = {
  readonly title: string;
  readonly onBack?: () => void;
  readonly trailing?: React.ReactNode;
};

export function Header({title, onBack, trailing}: HeaderProps) {
  return (
    <View style={pdfStyles.header}>
      {onBack ? (
        <Pressable
          accessibilityLabel={`${title} 뒤로`}
          accessibilityRole="button"
          hitSlop={8}
          onPress={onBack}
          style={pdfStyles.headerSide}>
          <AppIcon color={palette.navy} name="chevron-back-outline" size={24} />
        </Pressable>
      ) : (
        <View style={pdfStyles.headerSide} />
      )}
      <Text accessibilityRole="header" style={pdfStyles.headerTitle}>{title}</Text>
      <View style={pdfStyles.headerSide} />
      {trailing ? <View style={pdfStyles.headerTrailing}>{trailing}</View> : null}
    </View>
  );
}

export type SegmentOption = {
  readonly key: string;
  readonly label: string;
  readonly count?: number;
  readonly disabled?: boolean;
};

type SegmentedTabsProps = {
  readonly accessibilityLabel: string;
  readonly activeKey: string;
  readonly options: readonly SegmentOption[];
  readonly onChange: (key: string) => void;
  readonly solid?: boolean;
};

export function SegmentedTabs({
  accessibilityLabel,
  activeKey,
  options,
  onChange,
  solid = false,
}: SegmentedTabsProps) {
  const [layouts, setLayouts] = useState<Readonly<Record<string, {readonly x: number; readonly y: number; readonly width: number; readonly height: number}>>>({});
  const activeLayout = layouts[activeKey];
  const slide = useRef<{x: Animated.Value; width: Animated.Value} | null>(null);
  useEffect(() => {
    if (!activeLayout) return;
    if (!slide.current) {
      slide.current = {x: new Animated.Value(activeLayout.x), width: new Animated.Value(activeLayout.width)};
      return;
    }
    const animations = [
      Animated.timing(slide.current.x, {toValue: activeLayout.x, duration: durations.segment, useNativeDriver: false}),
      Animated.timing(slide.current.width, {toValue: activeLayout.width, duration: durations.segment, useNativeDriver: false}),
    ];
    animations.forEach(animation => animation.start());
    return () => animations.forEach(animation => animation.stop());
  }, [activeLayout?.x, activeLayout?.width]);
  if (activeLayout && !slide.current) slide.current = {x: new Animated.Value(activeLayout.x), width: new Animated.Value(activeLayout.width)};
  const sliding = Boolean(activeLayout && slide.current);
  return (
    <View accessibilityLabel={accessibilityLabel} accessibilityRole="tablist" style={solid ? pdfStyles.tabsPill : pdfStyles.tabs}>
      {sliding && slide.current && activeLayout ? (
        <Animated.View aria-hidden style={[pdfStyles.tabIndicator, solid && pdfStyles.tabIndicatorSolid, {top: activeLayout.y, height: activeLayout.height, width: slide.current.width, transform: [{translateX: slide.current.x}]}]} />
      ) : null}
      {options.map(option => {
        const active = option.key === activeKey;
        const accessibleName = `${option.label}${option.count === undefined ? '' : ` ${option.count}`}`;
        return (
          <Pressable
            accessibilityLabel={accessibleName}
            accessibilityRole="tab"
            accessibilityState={option.disabled ? {disabled: true, selected: active} : {selected: active}}
            aria-disabled={option.disabled}
            aria-selected={active}
            disabled={option.disabled}
            key={option.key}
            onLayout={event => {
              const {x, y, width, height} = event.nativeEvent.layout;
              setLayouts(current => ({...current, [option.key]: {x, y, width, height}}));
            }}
            onPress={() => onChange(option.key)}
            style={[
              pdfStyles.tab,
              solid && pdfStyles.tabRound,
              active && !sliding && (solid ? pdfStyles.tabSolidActive : pdfStyles.tabActive),
              option.disabled && pdfStyles.tabDisabled,
            ]}>
            <Text
              style={[
                pdfStyles.tabText,
                active && (solid ? pdfStyles.tabTextSolidActive : pdfStyles.tabTextActive),
                option.disabled && pdfStyles.tabTextDisabled,
              ]}>
              {option.label}{option.count === undefined ? null : <Text style={pdfStyles.tabCount}> {option.count}</Text>}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

type OutlinedFieldProps = {
  readonly label: string;
  readonly value: string;
  readonly error?: string;
  readonly onChangeText: (value: string) => void;
  readonly hideLabel?: boolean;
} & Pick<TextInputProps, 'multiline' | 'placeholder' | 'keyboardType' | 'maxLength' | 'editable'>;

export function OutlinedField({
  label,
  value,
  error,
  onChangeText,
  multiline,
  placeholder,
  keyboardType,
  maxLength,
  editable,
  hideLabel = false,
}: OutlinedFieldProps) {
  return (
    <View style={pdfStyles.fieldWrap}>
      {hideLabel ? null : <Text style={pdfStyles.fieldLabel}>{label}</Text>}
      <TextInput
        accessibilityHint={error}
        accessibilityLabel={label}
        editable={editable}
        keyboardType={keyboardType}
        maxLength={maxLength}
        multiline={multiline}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={palette.placeholder}
        style={[pdfStyles.field, error && pdfStyles.fieldError, multiline && pdfStyles.fieldMultiline]}
        value={value}
      />
      {error ? <Text accessibilityRole="alert" style={pdfStyles.errorText}>{error}</Text> : null}
    </View>
  );
}

type ActionButtonProps = {
  readonly label: string;
  readonly onPress: () => void;
  readonly disabled?: boolean;
  readonly disabledReason?: string;
  readonly variant?: 'primary' | 'outline';
  readonly icon?: AppIconName;
};

export function ActionButton({
  label,
  onPress,
  disabled = false,
  disabledReason,
  variant = 'primary',
  icon,
}: ActionButtonProps) {
  const outline = variant === 'outline';
  const iconColor = disabled ? palette.disabledText : outline ? palette.royalBlue : palette.surface;
  return (
    <View>
      <PressableScale
        accessibilityLabel={label}
        accessibilityRole="button"
        accessibilityState={{disabled}}
        aria-disabled={disabled}
        disabled={disabled}
        onPress={disabled ? undefined : onPress}
        pressedScale={0.96}
        style={[
          pdfStyles.action,
          outline && pdfStyles.actionOutline,
          !outline && !disabled && pdfStyles.actionRaised,
          disabled && pdfStyles.actionDisabled,
        ]}>
        {icon ? <AppIcon color={iconColor} name={icon} size={18} /> : null}
        <Text style={[pdfStyles.actionText, outline && pdfStyles.actionTextOutline, disabled && pdfStyles.actionTextDisabled]}>{label}</Text>
      </PressableScale>
      {disabled && disabledReason ? <Text style={pdfStyles.disabledReason}>{disabledReason}</Text> : null}
    </View>
  );
}

type PhotoTileProps = {
  readonly label: string;
  readonly source?: ImageSourcePropType;
  readonly onPress: () => void;
  readonly onRemove?: () => void;
};

export function PhotoTile({label, source, onPress, onRemove}: PhotoTileProps) {
  return (
    <View style={pdfStyles.photoWrap}>
      <Pressable
        accessibilityLabel={source ? `${label} 보기` : `${label} 추가`}
        accessibilityRole="button"
        onPress={onPress}
        style={pdfStyles.photo}>
        {source ? (
          <Image accessibilityLabel={label} resizeMode="cover" source={source} style={pdfStyles.photoImage} />
        ) : (
          <>
            <AppIcon color={palette.royalBlue} name="camera-outline" size={28} />
            <Text style={pdfStyles.photoLabel}>사진 추가</Text>
          </>
        )}
      </Pressable>
      {source && onRemove ? (
        <Pressable
          accessibilityLabel={`${label} 삭제`}
          accessibilityRole="button"
          hitSlop={8}
          onPress={onRemove}
          style={pdfStyles.photoRemove}>
          <View style={pdfStyles.photoRemoveBadge}>
            <AppIcon color={palette.canvas} name="close-outline" size={16} />
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}
