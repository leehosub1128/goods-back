import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {Modal, Platform, Pressable, StyleSheet, Text, View} from 'react-native';
import type {LayoutChangeEvent, StyleProp, ViewStyle} from 'react-native';
import {elevation, palette, radius, spacing, typography} from '../theme/palette';
import {AppIcon} from './AppIcon';
import {KeyboardViewport} from './KeyboardViewport';
import {AccessibilityInfo, Animated, Easing, motionEnabled, useNativeDriver} from './motionRuntime';

// Timings measured frame by frame from the StoreFlow screen-flow recordings.
export const durations = {
  screen: 330,
  fade: 200,
  sheetOpen: 420,
  sheetClose: 260,
  dialogIn: 240,
  dialogOut: 200,
  toastIn: 240,
  toastHold: 2400,
  toastOut: 300,
  reveal: 300,
  segment: 220,
  count: 1000,
  grow: 420,
  press: 110,
} as const;

const standard = () => Easing.bezier(0.4, 0, 0.2, 1);
const decelerate = () => Easing.bezier(0.23, 1, 0.32, 1);
const accelerate = () => Easing.bezier(0.4, 0, 1, 1);

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduced(value); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { active = false; subscription.remove(); };
  }, []);
  return reduced;
}

export type TransitionKind = 'push' | 'pop' | 'modal' | 'modalClose' | 'fade' | 'none';

type Outgoing = {readonly key: string; readonly node: React.ReactNode; readonly kind: TransitionKind};
type ScreenStackProps = {
  readonly screenKey: string;
  readonly kindFor: (previous: string, next: string) => TransitionKind;
  readonly children: React.ReactNode;
};

/** Keeps the previous screen mounted while the next one slides over it, as the recordings do. */
export function ScreenStack({screenKey, kindFor, children}: ScreenStackProps) {
  const reduced = useReducedMotion();
  const [active, setActive] = useState(screenKey);
  const [outgoing, setOutgoing] = useState<Outgoing | null>(null);
  const [transition, setTransition] = useState<TransitionKind>('none');
  const [size, setSize] = useState({width: 0, height: 0});
  const rendered = useRef<{key: string; node: React.ReactNode}>({key: screenKey, node: children});
  const progress = useRef(new Animated.Value(1)).current;

  if (active !== screenKey) {
    const kind = motionEnabled && !reduced ? kindFor(active, screenKey) : 'none';
    setActive(screenKey);
    setTransition(kind);
    setOutgoing(kind === 'none' || kind === 'fade' ? null : {key: active, node: rendered.current.node, kind});
  }

  useLayoutEffect(() => { rendered.current = {key: screenKey, node: children}; });

  useLayoutEffect(() => {
    if (transition === 'none') return;
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: transition === 'fade' ? durations.fade : durations.screen,
      easing: standard(),
      useNativeDriver,
    }).start(({finished}) => {
      if (!finished) return;
      setOutgoing(null);
      setTransition('none');
    });
    return () => progress.stopAnimation();
  }, [active, progress, transition]);

  const width = size.width || 1000;
  const height = size.height || 1000;
  const incomingStyle = (): object | null => {
    switch (transition) {
      case 'push': return {zIndex: 2, transform: [{translateX: progress.interpolate({inputRange: [0, 1], outputRange: [width, 0]})}]};
      case 'modal': return {zIndex: 2, transform: [{translateY: progress.interpolate({inputRange: [0, 1], outputRange: [height, 0]})}]};
      case 'fade': return {opacity: progress};
      default: return null;
    }
  };
  const outgoingStyle = (): object => {
    switch (transition) {
      case 'pop': return {zIndex: 2, transform: [{translateX: progress.interpolate({inputRange: [0, 1], outputRange: [0, width]})}]};
      case 'modalClose': return {zIndex: 2, transform: [{translateY: progress.interpolate({inputRange: [0, 1], outputRange: [0, height]})}]};
      default: return {};
    }
  };
  return (
    <View onLayout={(event: LayoutChangeEvent) => setSize(event.nativeEvent.layout)} style={motionStyles.stack}>
      {outgoing ? (
        <Animated.View aria-hidden key={outgoing.key} style={[motionStyles.layer, motionStyles.inert, outgoingStyle()]}>
          {outgoing.node}
        </Animated.View>
      ) : null}
      <Animated.View key={active} style={[motionStyles.layer, incomingStyle()]}>
        {children}
      </Animated.View>
    </View>
  );
}

type RevealProps = {
  readonly children: React.ReactNode;
  readonly delay?: number;
  readonly from?: 'up' | 'down' | 'right' | 'none';
  readonly distance?: number;
  readonly style?: StyleProp<ViewStyle>;
};

/** Fades and slides content in on mount. Give it a new key to replay. */
export function Reveal({children, delay = 0, from = 'up', distance = 12, style}: RevealProps) {
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(motionEnabled ? 0 : 1)).current;
  useEffect(() => {
    if (!motionEnabled) return;
    if (reduced) { progress.setValue(1); return; }
    const animation = Animated.timing(progress, {toValue: 1, duration: durations.reveal, delay, easing: decelerate(), useNativeDriver});
    animation.start();
    return () => animation.stop();
  }, [delay, progress, reduced]);
  const offset = from === 'none' ? 0 : from === 'down' ? -distance : distance;
  const translate = progress.interpolate({inputRange: [0, 1], outputRange: [offset, 0]});
  return (
    <Animated.View style={[style, {opacity: progress, transform: [from === 'right' ? {translateX: translate} : {translateY: translate}]}]}>
      {children}
    </Animated.View>
  );
}

/** Counts from zero to the value, for KPI numbers that climb when a screen opens. */
export function useCountUp(value: number, delay = 200): number {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(motionEnabled ? 0 : value);
  const shownRef = useRef(shown);
  useEffect(() => {
    if (!motionEnabled || reduced) { shownRef.current = value; setShown(value); return; }
    const progress = new Animated.Value(shownRef.current);
    const id = progress.addListener(({value: next}) => { shownRef.current = next; setShown(next); });
    const animation = Animated.timing(progress, {toValue: value, duration: durations.count, delay, easing: decelerate(), useNativeDriver: false});
    animation.start();
    return () => { animation.stop(); progress.removeListener(id); };
  }, [delay, reduced, value]);
  return shown;
}

// Created only when motion runs; tests mock Animated without createAnimatedComponent.
const AnimatedPressable = motionEnabled ? Animated.createAnimatedComponent(Pressable) : Pressable;

type PressableScaleProps = Omit<React.ComponentProps<typeof Pressable>, 'style'> & {
  readonly style?: StyleProp<ViewStyle>;
  /** How far the target shrinks while held. Cards 0.97, small buttons and tabs about 0.92. */
  readonly pressedScale?: number;
};

/**
 * A Pressable that dips in scale the moment a finger lands and springs back on release,
 * so every tap gets immediate physical feedback.
 */
export function PressableScale({pressedScale = 0.97, style, onPressIn, onPressOut, children, ...rest}: PressableScaleProps) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  if (!motionEnabled) return <Pressable {...rest} onPressIn={onPressIn} onPressOut={onPressOut} style={style}>{children}</Pressable>;
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={event => {
        if (!reduced) Animated.timing(scale, {toValue: pressedScale, duration: durations.press, easing: decelerate(), useNativeDriver}).start();
        onPressIn?.(event);
      }}
      onPressOut={event => {
        if (!reduced) Animated.spring(scale, {toValue: 1, friction: 5, tension: 260, useNativeDriver}).start();
        onPressOut?.(event);
      }}
      style={[style, {transform: [{scale}]}]}>
      {children}
    </AnimatedPressable>
  );
}

/** Springs its content up from a smaller size whenever `active` turns on, like a selected tab icon. */
export function Pop({active, children, style}: {readonly active: boolean; readonly children: React.ReactNode; readonly style?: StyleProp<ViewStyle>}) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!motionEnabled || reduced || !active) return;
    scale.setValue(0.7);
    const animation = Animated.spring(scale, {toValue: 1, friction: 4, tension: 200, useNativeDriver});
    animation.start();
    return () => animation.stop();
  }, [active, reduced, scale]);
  return <Animated.View style={[style, {transform: [{scale}]}]}>{children}</Animated.View>;
}

/** Springs content in from a smaller size on mount, for tiles and buttons that should land with a bounce. */
export function PopIn({delay = 0, from = 0.82, children, style}: {readonly delay?: number; readonly from?: number; readonly children: React.ReactNode; readonly style?: StyleProp<ViewStyle>}) {
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(motionEnabled ? 0 : 1)).current;
  useEffect(() => {
    if (!motionEnabled) return;
    if (reduced) { progress.setValue(1); return; }
    const animation = Animated.spring(progress, {toValue: 1, delay, friction: 6, tension: 120, useNativeDriver});
    animation.start();
    return () => animation.stop();
  }, [delay, progress, reduced]);
  const scale = progress.interpolate({inputRange: [0, 1], outputRange: [from, 1]});
  const opacity = progress.interpolate({inputRange: [0, 0.6, 1], outputRange: [0, 1, 1], extrapolate: 'clamp'});
  return <Animated.View style={[style, {opacity, transform: [{scale}]}]}>{children}</Animated.View>;
}

/** Rings its content like a bell when `active` turns on, then every few seconds while it stays on. */
export function Wiggle({active, children, style}: {readonly active: boolean; readonly children: React.ReactNode; readonly style?: StyleProp<ViewStyle>}) {
  const reduced = useReducedMotion();
  const turn = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!motionEnabled || reduced || !active) return;
    const step = (toValue: number, duration = 70) => Animated.timing(turn, {toValue, duration, easing: standard(), useNativeDriver});
    const ring = Animated.sequence([step(1), step(-1), step(0.7), step(-0.7), step(0.3), step(0, 90), Animated.delay(4000)]);
    const animation = Animated.loop(ring, {iterations: 3});
    animation.start();
    return () => { animation.stop(); turn.setValue(0); };
  }, [active, reduced, turn]);
  const rotate = turn.interpolate({inputRange: [-1, 1], outputRange: ['-16deg', '16deg']});
  return <Animated.View style={[style, {transform: [{rotate}]}]}>{children}</Animated.View>;
}

/** Drifts decorative content up and down forever, for background shapes that should feel alive. */
export function Float({distance = 10, duration = 3200, children, style}: {readonly distance?: number; readonly duration?: number; readonly children?: React.ReactNode; readonly style?: StyleProp<ViewStyle>}) {
  const reduced = useReducedMotion();
  const drift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!motionEnabled || reduced) return;
    const half = (toValue: number) => Animated.timing(drift, {toValue, duration: duration / 2, easing: Easing.inOut(Easing.sin), useNativeDriver});
    const animation = Animated.loop(Animated.sequence([half(1), half(0)]));
    animation.start();
    return () => animation.stop();
  }, [drift, duration, reduced]);
  const translateY = drift.interpolate({inputRange: [0, 1], outputRange: [0, -distance]});
  return <Animated.View style={[style, {transform: [{translateY}]}]}>{children}</Animated.View>;
}

// Matches the finger marker in the StoreFlow screen-flow recordings: a soft gray dot under the
// finger that, on release, shrinks away while a light blue ring spreads out from it.
const TOUCH_SIZE = 44;

type TouchMark = {readonly id: number; readonly x: Animated.Value; readonly y: Animated.Value; readonly released: boolean};

function TouchMarker({mark, onDone}: {readonly mark: TouchMark; readonly onDone: (id: number) => void}) {
  const press = useRef(new Animated.Value(0)).current;
  const release = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.timing(press, {toValue: 1, duration: 160, easing: decelerate(), useNativeDriver});
    animation.start();
    return () => animation.stop();
  }, [press]);
  useEffect(() => {
    if (!mark.released) return;
    const animation = Animated.timing(release, {toValue: 1, duration: 520, delay: 60, easing: decelerate(), useNativeDriver});
    animation.start(({finished}) => { if (finished) onDone(mark.id); });
    return () => animation.stop();
  }, [mark.id, mark.released, onDone, release]);
  const position = {left: -TOUCH_SIZE / 2, top: -TOUCH_SIZE / 2, transform: [{translateX: mark.x}, {translateY: mark.y}]};
  const dotScale = Animated.multiply(
    press.interpolate({inputRange: [0, 1], outputRange: [0.6, 1]}),
    release.interpolate({inputRange: [0, 1], outputRange: [1, 0.8]}),
  );
  const dotOpacity = Animated.multiply(press, release.interpolate({inputRange: [0, 0.7, 1], outputRange: [1, 0.35, 0]}));
  return (
    <Animated.View style={[motionStyles.touchSlot, position]}>
      <Animated.View style={[motionStyles.touchRing, {
        opacity: release.interpolate({inputRange: [0, 0.15, 1], outputRange: [0, 0.9, 0]}),
        transform: [{scale: release.interpolate({inputRange: [0, 1], outputRange: [1, 1.7]})}],
      }]} />
      <Animated.View style={[motionStyles.touchDot, {opacity: dotOpacity, transform: [{scale: dotScale}]}]} />
    </Animated.View>
  );
}

type TouchPoint = {readonly pageX: number; readonly pageY: number};
type TouchLikeEvent = {readonly nativeEvent: TouchPoint & {readonly touches?: readonly TouchPoint[]}};

/**
 * Shows where a finger lands, like the screen-flow recordings. Wrap a full-screen root with it;
 * touches still reach the app underneath because the markers never take part in hit testing.
 */
export function TouchIndicatorLayer({children, style}: {readonly children: React.ReactNode; readonly style?: StyleProp<ViewStyle>}) {
  const reduced = useReducedMotion();
  const [marks, setMarks] = useState<readonly TouchMark[]>([]);
  const active = useRef<TouchMark | null>(null);
  const nextId = useRef(0);
  const onDone = useRef((id: number) => setMarks(current => current.filter(mark => mark.id !== id))).current;
  const point = (event: TouchLikeEvent): TouchPoint => event.nativeEvent.touches?.[0] ?? event.nativeEvent;
  const start = (event: TouchLikeEvent) => {
    const {pageX, pageY} = point(event);
    if (active.current) finish();
    const mark = {id: nextId.current++, x: new Animated.Value(pageX), y: new Animated.Value(pageY), released: false};
    active.current = mark;
    setMarks(current => [...current, mark]);
  };
  const move = (event: TouchLikeEvent) => {
    if (!active.current) return;
    const {pageX, pageY} = point(event);
    active.current.x.setValue(pageX);
    active.current.y.setValue(pageY);
  };
  const finish = () => {
    const mark = active.current;
    if (!mark) return;
    active.current = null;
    setMarks(current => current.map(item => item.id === mark.id ? {...item, released: true} : item));
  };
  if (!motionEnabled || reduced) return <View style={style}>{children}</View>;
  const handlers = Platform.OS === 'web'
    ? {onPointerDown: start, onPointerMove: move, onPointerUp: finish, onPointerCancel: finish, onPointerLeave: finish}
    : {onTouchStart: start, onTouchMove: move, onTouchEnd: finish, onTouchCancel: finish};
  return (
    <View style={style} {...(handlers as object)}>
      {children}
      <View style={motionStyles.touchLayer}>
        {marks.map(mark => <TouchMarker key={mark.id} mark={mark} onDone={onDone} />)}
      </View>
    </View>
  );
}

type GrowProps = {
  readonly percent: number;
  readonly axis: 'height' | 'width';
  readonly delay?: number;
  readonly style?: StyleProp<ViewStyle>;
};

/** A bar that grows to its share from zero. */
export function Grow({percent, axis, delay = 0, style}: GrowProps) {
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(motionEnabled ? 0 : 1)).current;
  useEffect(() => {
    if (!motionEnabled) return;
    if (reduced) { progress.setValue(1); return; }
    const animation = Animated.timing(progress, {toValue: 1, duration: durations.grow, delay, easing: decelerate(), useNativeDriver: false});
    animation.start();
    return () => animation.stop();
  }, [delay, progress, reduced]);
  const size = motionEnabled ? progress.interpolate({inputRange: [0, 1], outputRange: ['0%', `${percent}%`]}) : `${percent}%`;
  return <Animated.View style={[style, {[axis]: size}]} />;
}

type TypingTextProps = {readonly text: string; readonly style?: React.ComponentProps<typeof Text>['style']};

/** Streams text in with a caret, the way the recordings show an AI summary arriving. */
export function TypingText({text, style}: TypingTextProps) {
  const reduced = useReducedMotion();
  const [length, setLength] = useState(motionEnabled ? 0 : text.length);
  useEffect(() => {
    if (!motionEnabled || reduced) { setLength(text.length); return; }
    setLength(0);
    const timer = setInterval(() => {
      setLength(current => {
        if (current >= text.length) { clearInterval(timer); return current; }
        return current + 1;
      });
    }, 28);
    return () => clearInterval(timer);
  }, [reduced, text]);
  return <Text accessibilityLabel={text} style={style}>{text.slice(0, length)}{length < text.length ? '▏' : ''}</Text>;
}

function useExitTransition(visible: boolean, openMs: number, closeMs: number, openEase: () => (value: number) => number) {
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const progress = useRef(new Animated.Value(visible && !motionEnabled ? 1 : 0)).current;
  useEffect(() => {
    if (!motionEnabled || reduced) {
      progress.setValue(visible ? 1 : 0);
      setMounted(visible);
      return;
    }
    if (visible) setMounted(true);
    const animation = Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: visible ? openMs : closeMs,
      easing: visible ? openEase() : accelerate(),
      useNativeDriver,
    });
    animation.start(({finished}) => { if (finished && !visible) setMounted(false); });
    return () => animation.stop();
  }, [closeMs, openEase, openMs, progress, reduced, visible]);
  return {mounted: motionEnabled ? mounted || visible : visible, progress};
}

/** While closing, keep showing what the sheet held so it does not empty before it leaves. */
function useHeldChildren(visible: boolean, children: React.ReactNode) {
  const held = useRef(children);
  useLayoutEffect(() => { if (visible) held.current = children; });
  return visible || !motionEnabled ? children : held.current;
}

const sheetEase = () => Easing.bezier(0.32, 0.72, 0, 1);

type BottomSheetProps = {
  readonly visible: boolean;
  readonly onClose: () => void;
  readonly closeLabel?: string;
  readonly children: React.ReactNode;
};

export function BottomSheet({visible, onClose, closeLabel = '닫기', children}: BottomSheetProps) {
  const {mounted, progress} = useExitTransition(visible, durations.sheetOpen, durations.sheetClose, sheetEase);
  const [height, setHeight] = useState(640);
  const content = useHeldChildren(visible, children);
  return (
    <Modal animationType="none" onRequestClose={onClose} transparent visible={mounted}>
      <KeyboardViewport>
        <TouchIndicatorLayer style={motionStyles.sheetRoot}>
          <Animated.View style={[motionStyles.scrim, {opacity: progress}]} />
          <Pressable accessibilityLabel={closeLabel} onPress={onClose} style={StyleSheet.absoluteFill} />
          <Animated.View
            onLayout={(event: LayoutChangeEvent) => setHeight(event.nativeEvent.layout.height)}
            style={[motionStyles.sheet, {transform: [{translateY: progress.interpolate({inputRange: [0, 1], outputRange: [height, 0]})}]}]}>
            <View aria-hidden style={motionStyles.handle} />
            {content}
          </Animated.View>
        </TouchIndicatorLayer>
      </KeyboardViewport>
    </Modal>
  );
}

type SuccessDialogProps = {
  readonly visible: boolean;
  readonly title: string;
  readonly message: string;
  readonly children?: React.ReactNode;
  readonly actionLabel?: string;
  readonly onClose: () => void;
};

export function SuccessDialog({visible, title, message, children, actionLabel = '확인', onClose}: SuccessDialogProps) {
  const {mounted, progress} = useExitTransition(visible, durations.dialogIn, durations.dialogOut, decelerate);
  const content = useHeldChildren(visible, children);
  return (
    <Modal animationType="none" onRequestClose={onClose} transparent visible={mounted}>
      <TouchIndicatorLayer style={motionStyles.dialogRoot}>
        <Animated.View style={[motionStyles.scrim, {opacity: progress}]} />
        <Animated.View style={[motionStyles.dialog, {opacity: progress, transform: [{scale: progress.interpolate({inputRange: [0, 1], outputRange: [0.94, 1]})}]}]}>
          <View style={motionStyles.dialogBadge}><AppIcon color={palette.surface} name="checkmark" size={24} /></View>
          <Text accessibilityRole="header" style={motionStyles.dialogTitle}>{title}</Text>
          <Text style={motionStyles.dialogMessage}>{message}</Text>
          {content}
          <Pressable accessibilityLabel={actionLabel} accessibilityRole="button" onPress={onClose} style={motionStyles.dialogAction}>
            <Text style={motionStyles.dialogActionText}>{actionLabel}</Text>
          </Pressable>
        </Animated.View>
      </TouchIndicatorLayer>
    </Modal>
  );
}

type ToastProps = {
  readonly message: string;
  readonly bottom?: number;
  /** Change this to replay the toast, for example the notice object it confirms. */
  readonly token?: unknown;
  readonly onHidden?: () => void;
};

/** Dark confirmation pill that rises, holds, and fades out. */
export function Toast({message, bottom = spacing.space4, token, onHidden}: ToastProps) {
  const reduced = useReducedMotion();
  const [hidden, setHidden] = useState(false);
  const progress = useRef(new Animated.Value(motionEnabled ? 0 : 1)).current;
  const hiddenCallback = useRef(onHidden);
  hiddenCallback.current = onHidden;
  useEffect(() => {
    if (!motionEnabled) return;
    setHidden(false);
    progress.setValue(0);
    const hide = () => { setHidden(true); hiddenCallback.current?.(); };
    if (reduced) {
      progress.setValue(1);
      const timer = setTimeout(hide, durations.toastHold);
      return () => clearTimeout(timer);
    }
    const animation = Animated.sequence([
      Animated.timing(progress, {toValue: 1, duration: durations.toastIn, easing: decelerate(), useNativeDriver}),
      Animated.delay(durations.toastHold),
      Animated.timing(progress, {toValue: 0, duration: durations.toastOut, easing: accelerate(), useNativeDriver}),
    ]);
    animation.start(({finished}) => { if (finished) hide(); });
    return () => animation.stop();
  }, [progress, reduced, token]);
  if (hidden) return null;
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={[motionStyles.toast, motionStyles.inert, {bottom, opacity: progress, transform: [{translateY: progress.interpolate({inputRange: [0, 1], outputRange: [14, 0]})}]}]}>
      <View style={motionStyles.toastCheck}><AppIcon color={palette.surface} name="checkmark" size={13} /></View>
      <Text style={motionStyles.toastText}>{message}</Text>
    </Animated.View>
  );
}

const motionStyles = StyleSheet.create({
  touchLayer: {position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, pointerEvents: 'none', zIndex: 9999},
  touchSlot: {position: 'absolute', width: TOUCH_SIZE, height: TOUCH_SIZE, alignItems: 'center', justifyContent: 'center'},
  touchDot: {width: TOUCH_SIZE, height: TOUCH_SIZE, borderRadius: TOUCH_SIZE / 2, backgroundColor: 'rgba(150, 156, 168, 0.55)', borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.85)', boxShadow: '0 2px 8px rgba(20, 30, 50, 0.22)'},
  touchRing: {position: 'absolute', width: TOUCH_SIZE, height: TOUCH_SIZE, borderRadius: TOUCH_SIZE / 2, borderWidth: 2, borderColor: 'rgba(74, 140, 240, 0.7)'},
  stack: {flex: 1, minHeight: 0, overflow: 'hidden', backgroundColor: palette.canvas},
  layer: {position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: palette.canvas},
  inert: {pointerEvents: 'none'},
  scrim: {position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: palette.scrim},
  sheetRoot: {flex: 1, justifyContent: 'flex-end'},
  sheet: {maxHeight: '82%', gap: 10, paddingHorizontal: 18, paddingTop: 10, paddingBottom: spacing.space5, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, backgroundColor: palette.surface},
  handle: {alignSelf: 'center', width: 40, height: 4, borderRadius: radius.pill, backgroundColor: palette.line},
  dialogRoot: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.space6},
  dialog: {width: '100%', maxWidth: 320, alignItems: 'center', gap: 10, padding: 18, borderRadius: radius.sheet, backgroundColor: palette.surface, ...elevation.raised},
  dialogBadge: {width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: palette.primary},
  dialogTitle: {color: palette.navy, textAlign: 'center', ...typography.title},
  dialogMessage: {color: palette.muted, textAlign: 'center', ...typography.meta},
  dialogAction: {alignSelf: 'stretch', minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.field, backgroundColor: palette.primary},
  dialogActionText: {color: palette.surface, ...typography.bodyStrong},
  toast: {position: 'absolute', left: spacing.screen, right: spacing.screen, zIndex: 20, minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: spacing.space2, paddingHorizontal: spacing.space4, paddingVertical: spacing.space3, borderRadius: radius.field, backgroundColor: palette.navy, ...elevation.raised},
  toastCheck: {width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: palette.statusDone},
  toastText: {flex: 1, color: palette.surface, ...typography.metaStrong},
});
