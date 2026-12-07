// 기록 카드: 아바타 · 이름 · "시기 · 지금/예전" → 한 줄 → 사진(150) → 유형·누구와·왜 태그. 댓글 없음.
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { ClipStory } from './ClipPlayer';
import { Play, Lock } from 'lucide-react-native';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar, Card, Tag } from '@/components/ui';
import { categoryOf } from '@/data/types';
import type { DuriRecord, PhotoSrc } from '@/data/types';
import { C, T } from '@/theme';

export function RecordCard({ record, mine, clipPaths }: { record: DuriRecord; mine: boolean; clipPaths?: string[] }) {
  const r = record;
  const when = `${r.observedYear} · ${r.observedKind === 'memory' ? '예전 기억' : '지금 본 장면'}`;
  return (
    <Card style={{ gap: 12 }}>
      <View style={st.head}>
        <Avatar nick={r.authorNick} me={mine} />
        <View style={{ flex: 1 }}>
          <Text style={T.cardTitle}>{mine ? `${r.authorNick} (나)` : r.authorNick}</Text>
          <Text style={T.meta}>{when}</Text>
        </View>
        {r.visibility === 'friends' && <Tag value="친구 공개" icon={<Lock size={12} color={C.inkSub} />} />}
          {r.visibility === 'private' && <Tag icon={<Lock size={12} color={C.inkSub} />} value="나만 보기" />}
      </View>
      <Text style={T.recordLine}>{r.story}</Text>
      {r.photo && <RecordPhoto clipPaths={clipPaths} videoPath={r.videoPath} src={r.photo} memory={r.observedKind === 'memory'} style={{ height: 150 }} />}
      <View style={st.foot}>
        <View style={{ flexDirection: 'row', gap: 6, flex: 1, flexWrap: 'wrap' }}>
          {r.category && <Tag value={categoryOf(r.category).label} />}
          {r.withWhom && <Tag label="누구와" value={r.withWhom} />}
          {r.why && <Tag label="왜" value={r.why} />}
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.push(`/record/${r.id}`)} style={st.like}>
          <Text style={T.tag}>{r.visibility !== 'private' ? `좋아요 ${r.likeCount} · 기록 보기` : '기록 보기'}</Text>
        </Pressable>
      </View>
    </Card>
  );
}

/** "예전 기억" 사진은 세피아 필터. 시기 비교에서는 strong. */
export function RecordPhoto({ src, videoPath, clipPaths, onOpenStory, memory, strong, style }: { src: PhotoSrc; videoPath?: string | null; clipPaths?: string[]; onOpenStory?: () => void; memory?: boolean; strong?: boolean; style?: object }) {
  const [playing, setPlaying] = useState<string>();
  const index = playing ? (clipPaths?.indexOf(playing) ?? -1) : -1;
  const close = () => setPlaying(undefined);
  const sepia = strong ? 0.7 : 0.55;
  return (
    <View style={[{ borderRadius: 14, overflow: 'hidden' }, style]}>
      <Image
        source={src}
        contentFit="cover"
        style={[StyleSheet.absoluteFill, memory && ({ filter: [{ sepia }, { saturate: 0.75 }, { contrast: 0.95 }, { brightness: 1.04 }] } as object)]}
      />
      {memory && Platform.OS === 'ios' && <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(112,72,30,${sepia * 0.3})` }]} />}
      {!!videoPath && <Pressable accessibilityRole="button" accessibilityLabel="영상 스토리 열기" onPress={(e) => { e.stopPropagation(); if (onOpenStory) onOpenStory(); else setPlaying(videoPath); }} style={[StyleSheet.absoluteFill, st.openStory]}>
        <View style={st.storyBadge}><Play size={12} color="white" fill="white" /></View>
      </Pressable>}
      {playing && <Modal visible animationType="fade" presentationStyle="fullScreen" onRequestClose={close}>
        <ClipStory key={playing} path={playing} close={close}
          index={Math.max(0, index)} count={index < 0 ? 1 : clipPaths?.length}
          previous={index > 0 ? () => setPlaying(clipPaths?.[index - 1]) : undefined}
          next={() => setPlaying(index < 0 ? undefined : clipPaths?.[index + 1])} />
      </Modal>}
    </View>
  );
}

const st = StyleSheet.create({
  openStory: { alignItems: 'flex-end', justifyContent: 'flex-start', padding: 5 },
  storyBadge: { padding: 5, borderRadius: 12, backgroundColor: 'rgba(25,10,16,0.55)' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  like: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: 4 },
});
