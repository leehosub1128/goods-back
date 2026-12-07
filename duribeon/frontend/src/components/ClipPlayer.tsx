import { useEvent, useEventListener } from 'expo';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoPlayer, VideoView, type VideoSource } from 'expo-video';
import { ArrowUpRight, Play, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Platform, Pressable, StyleSheet, Text, View, type ViewStyle, type StyleProp } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { accessToken, BASE, request } from '@/lib/api';

export function ClipView({ source, style }: { source: VideoSource; style: StyleProp<ViewStyle> }) {
  const player = useVideoPlayer(source, (p) => { p.muted = true; });
  const status = useEvent(player, 'statusChange', { status: player.status });
  if (status.status === 'error') return <Text style={{ color: '#aaa' }}>영상을 재생할 수 없어요.</Text>;
  return <VideoView player={player} style={style} nativeControls={false} contentFit="cover" />;
}

const PREVIEW_SECONDS = 10;

type StoryProps = {
  path: string;
  close: () => void;
  next: () => void;
  previous?: () => void;
  index?: number;
  count?: number;
  title?: string;
  caption?: string;
};

// Mount with the record key so a new scene starts at zero and releases the previous source.
export function ClipStory({ path, ...scene }: StoryProps) {
  const [source, setSource] = useState<VideoSource>();
  const [error, setError] = useState(false);
  const inset = useSafeAreaInsets();
  useEffect(() => {
    const abort = new AbortController();
    let objectUrl: string | undefined;
    (async () => {
      if (!/^\/discoveries\/[0-9a-f-]+\/video$/.test(path)) throw new Error();
      // Refresh the login through the normal API before handing the URL to the native player.
      await request(path.replace(/\/video$/, ''), { signal: abort.signal });
      const headers = { Authorization: `Bearer ${accessToken()}` };
      if (Platform.OS === 'web') {
        const r = await fetch(BASE + path, { headers, signal: abort.signal });
        if (!r.ok) throw new Error();
        const blob = await r.blob();
        if (abort.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setSource(objectUrl);
      } else if (!abort.signal.aborted) setSource({ uri: BASE + path, headers, contentType: 'progressive' });
    })().catch(() => { if (!abort.signal.aborted) setError(true); });
    return () => { abort.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [path]);
  if (source) return <StoryPlayer source={source} {...scene} />;
  return <View style={st.root}>
    {error ? <Pressable accessibilityRole="button" onPress={scene.next}><Text style={st.message}>영상을 불러오지 못했어요 · 다음 장면</Text></Pressable> : <ActivityIndicator color="white" />}
    <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={scene.close} style={[st.icon, { position: 'absolute', right: 12, top: inset.top + 12 }]}><X size={21} color="white" /></Pressable>
  </View>;
}

function StoryPlayer({ source, close, next, previous, index = 0, count = 1, title, caption }: Omit<StoryProps, 'path'> & { source: VideoSource }) {
  const inset = useSafeAreaInsets();
  const [full, setFull] = useState(false);
  const [held, setHeld] = useState(false);
  const [position, setPosition] = useState(0);
  const finished = useRef(false);
  const original = useRef(false);
  const player = useVideoPlayer(source, (p) => {
    p.muted = false;
    p.volume = 1;
  });
  useEffect(() => {
    player.timeUpdateEventInterval = 0.1;
    return () => { if (Platform.OS === 'web') player.timeUpdateEventInterval = 0; };
  }, [player]);
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!active || held) player.pause();
    else if (status === 'readyToPlay' && !finished.current) player.play();
  }, [player, status, active, held]);

  function advance() {
    if (finished.current || original.current) return;
    finished.current = true;
    player.pause();
    next();
  }
  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    if (!original.current && !finished.current) {
      setPosition(currentTime);
      if (currentTime >= PREVIEW_SECONDS) advance();
    }
  });
  useEventListener(player, 'playToEnd', advance);
  const failed = status === 'error';
  const length = Math.min(PREVIEW_SECONDS, player.duration || PREVIEW_SECONDS);
  const progress = Math.min(1, position / length);
  function openOriginal() {
    if (finished.current) return;
    original.current = true;
    setFull(true);
    player.play();
  }
  return <View style={st.root}>
    <VideoView style={st.video} player={player} playsInline nativeControls={full} contentFit={full ? 'contain' : 'cover'} surfaceType="textureView" />
    {!full && <>
      <LinearGradient pointerEvents="none" colors={['rgba(17,8,10,0.72)', 'transparent', 'transparent', 'rgba(17,8,10,0.64)']} locations={[0, 0.23, 0.65, 1]} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, st.zones]}>
        {previous && <Pressable style={{ flex: 1 }} accessibilityLabel="이전 장면" accessibilityRole="button" onPress={previous} onLongPress={() => setHeld(true)} onPressOut={() => setHeld(false)} />}
        <Pressable style={{ flex: 2 }} accessibilityLabel="다음 장면" accessibilityRole="button" onPress={advance} onLongPress={() => setHeld(true)} onPressOut={() => setHeld(false)} />
      </View>
      {!!caption && <Text pointerEvents="none" numberOfLines={3} style={[st.caption, { bottom: inset.bottom + 28 }]}>{caption}</Text>}
    </>}
    {failed ? <Text style={st.message} pointerEvents="none">영상을 불러오지 못했어요.</Text>
      : status !== 'readyToPlay' ? <ActivityIndicator pointerEvents="none" color="white" />
      : !full && !isPlaying && !held && <Pressable accessibilityRole="button" accessibilityLabel="스토리 재생" style={st.icon} onPress={() => player.play()}><Play color="white" fill="white" size={22} /></Pressable>}
    <View style={[st.top, { paddingTop: inset.top + 8 }]} pointerEvents="box-none">
      {!full && <View style={st.bars} pointerEvents="none">{Array.from({ length: count }, (_, n) =>
        <View key={n} style={st.track}><View style={[st.fill, { width: `${100 * (n < index ? 1 : n === index ? progress : 0)}%` }]} /></View>)}</View>}
      <View style={st.row} pointerEvents="box-none">
        <Text style={st.title} numberOfLines={1}>{full ? '전체 영상' : title}</Text>
        {!full && !failed && player.duration > PREVIEW_SECONDS && <Pressable accessibilityRole="button" style={st.pill} onPress={openOriginal}>
          <Text style={st.label}>전체 영상 보기</Text><ArrowUpRight color="white" size={15} />
        </Pressable>}
        <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={close} hitSlop={6} style={st.icon}><X size={21} color="white" /></Pressable>
      </View>
    </View>
  </View>;
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#180e12', alignItems: 'center', justifyContent: 'center' },
  video: { position: 'absolute', width: '100%', height: '100%' },
  zones: { flexDirection: 'row' },
  top: { position: 'absolute', top: 0, left: 12, right: 12, gap: 10 },
  bars: { flexDirection: 'row', gap: 3 },
  track: { flex: 1, height: 3, borderRadius: 3, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.35)' },
  fill: { height: 3, backgroundColor: '#fff' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, color: '#fff', fontSize: 16, fontWeight: '600' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 13, minHeight: 40, borderRadius: 22, backgroundColor: 'rgba(30,17,22,0.76)' },
  label: { color: '#fff', fontWeight: '600', fontSize: 13 },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(30,17,22,0.65)', alignItems: 'center', justifyContent: 'center' },
  caption: { position: 'absolute', left: 20, right: 20, color: '#fff', fontSize: 20, lineHeight: 28, fontWeight: '600' },
  message: { color: '#fff' },
});
