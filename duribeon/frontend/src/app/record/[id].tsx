// 기록 하나(Figma 02 기록 · 04 폴라로이드 완성): 기울어진 폴라로이드 사진과 도감 번호 도장, 유형·시기,
// 내 기록이면 공개 범위 알약 탭, 공유 카드, 지우기.
import { AudiencePicker, onlyMe, type Audience } from '@/components/StoryAudience';
import { request } from '@/lib/api';
import { RecordPhoto } from '@/components/RecordCard';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { BottomPair, GlassCard, PageBackdrop, PageNav } from '@/components/Page';
import { account, useSignedIn, photoOf, recordStory, type Card } from '@/data/account';
import { categoryOf } from '@/data/types';
import { C, F, LAYOUT, R, T } from '@/theme';

export default function RecordDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Detail key={id} id={id} />;
}
function Detail({id}:{id:string}) {
  useSignedIn();
  const [audience,setAudience] = useState<Audience>(onlyMe);
  const [editing,setEditing] = useState(false);
  const [comments,setComments] = useState<{id:number;author:string;body:string}[]>([]);
  const [body,setBody] = useState('');
  const commentsUrl = '/discoveries/'+id+'/comments';
  const [c, setC] = useState<Card>();
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  useEffect(() => { account.record(id).then(setC).catch((e) => setError(e.message)); }, [id]);

  const shared = !!(c?.is_public || c?.friends);
  useEffect(() => {
    if (!shared) { setComments([]); return; }
    const ctrl = new AbortController();
    request<typeof comments>(commentsUrl,{signal:ctrl.signal}).then(rows=>{if (!ctrl.signal.aborted) setComments(rows);})
      .catch(e=>{if (!ctrl.signal.aborted) setError(e.message);});
    return () => ctrl.abort();
  },[shared,commentsUrl]);
  async function sendComment() {
    if (saving || !body.trim()) return;
    setSaving(true);
    try {
      await request(commentsUrl,{method:'POST',body:JSON.stringify({body:body.trim()})});
      setBody('');
      setComments(await request<typeof comments>(commentsUrl));
    } catch(e) {setError((e as Error).message);} finally {setSaving(false);}
  }
  const mine = c?.mine;
  const year = c?.observed_on ? Number(c.observed_on.slice(0, 4)) : undefined;
  const memory = c?.observedKind ? c.observedKind === 'memory' : !!year && year < new Date().getFullYear();
  const date = c?.observed_on ? `${Number(c.observed_on.slice(5, 7))}.${Number(c.observed_on.slice(8, 10))}` : '';

  async function editAudience() {
    if (!c) return;
    setSaving(true);
    try {
      const roomIds = c.friends ? await request<number[]>('/discoveries/'+id+'/rooms') : [];
      setAudience({visibility:c.is_public?'public':c.friends?'friends':'private',roomIds});
      setEditing(true);
    } catch(e) {setError((e as Error).message);} finally {setSaving(false);}
  }
  async function saveAudience() {
    setSaving(true);
    try {
      await account.setPublic(id,audience.visibility==='public',audience.visibility==='friends'?audience.roomIds:[]);
      setC(await account.record(id)); setEditing(false);
    } catch(e) {setError((e as Error).message);} finally {setSaving(false);}
  }
  const like = async () => {
    if (!c || saving) return;
    setSaving(true);
    setError(undefined);
    try { setC(await account.like(c.id, !c.likedByMe)); }
    catch (e) { setError((e as Error).message); }
    finally { setSaving(false); }
  };

  const remove = () =>
    Alert.alert('이 기록을 지울까요?', '사진과 이야기가 함께 지워지고, 장소 이야기와 도감에서도 빠져요.', [
      { text: '취소', style: 'cancel' },
      { text: '지우기', style: 'destructive', onPress: () => account.remove(id).then(() => router.back()).catch((e) => Alert.alert('지우지 못했어요', e.message)) },
    ]);

  return (
    <View style={{ flex: 1 }}>
      <PageBackdrop />
      <PageNav title="" kind="back" right={c && !c.is_public ? <View style={st.pill}><View style={st.dot} /><Text style={[T.tag, { color: C.wine }]}>{c.friends?'친구':'나만 보기'}</Text></View> : undefined} />
      {error && <Text style={[T.meta, { color: C.danger, paddingHorizontal: LAYOUT.side }]}>{error}</Text>}
      {c && (
        <ScrollView contentContainerStyle={{ paddingHorizontal: LAYOUT.side, paddingBottom: 140, gap: 14 }}>
          <View style={st.polaroidWrap}>
            <View style={st.polaroid}>
              {c.photo_url && <RecordPhoto src={photoOf(c)!} videoPath={c.video_url} memory={memory} style={st.photo} />}
              <Text style={st.caption} numberOfLines={2}>{recordStory(c).story}</Text>
              <Text style={st.captionMeta}>{date} · {c.spot_name}</Text>
            </View>
            <View style={st.stamp}>
              <Text style={[st.stampTxt, { fontSize: 11 }]}>도감</Text>
              <Text style={[st.stampTxt, { fontSize: 20, lineHeight: 22, color: C.lime }]}>{String(c.spot_id).padStart(2, '0')}</Text>
            </View>
          </View>

          <View style={{ alignItems: 'center', gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={[st.dot, { backgroundColor: C.lime }]} />
              <Text style={T.kicker}>{categoryOf(c.category).label} · {memory ? `${year}년의 기억` : '지금 본 장면'}</Text>
            </View>
            <Text style={[T.meta, { fontSize: 12 }]}>{mine ? `${c.author} (나)` : c.author}의 기록{c.ai_type && c.ai_type !== c.category ? ` · AI 제안 ${categoryOf(c.ai_type).label}` : ''}</Text>
          </View>

          {(recordStory(c).withWhom || recordStory(c).why) && (
            <Text style={T.meta}>{[recordStory(c).withWhom, recordStory(c).why].filter(Boolean).join(' · ')}</Text>
          )}
          {shared && <Pressable accessibilityRole="button" accessibilityState={{ selected: c.likedByMe, disabled: saving }} disabled={saving} onPress={like} style={st.link}>
            <Text style={T.tag}>{c.likedByMe ? '좋아요 취소' : '좋아요'} · {c.likeCount}</Text>
          </Pressable>}
          {shared && <GlassCard radius={18} style={{padding:14,gap:8}}>
            <Text style={T.cardTitle}>댓글 {comments.length}</Text>
            {comments.map(row=><Text key={row.id} style={T.body}>{row.author} · {row.body}</Text>)}
            <TextInput accessibilityLabel="댓글" placeholder="댓글 남기기" maxLength={300} value={body} onChangeText={setBody} style={T.body}/>
            <Pressable disabled={saving || !body.trim()} onPress={sendComment}><Text style={T.tag}>댓글 등록</Text></Pressable>
          </GlassCard>}
          {mine && <GlassCard radius={18} style={{padding:14,gap:12}}>
            {editing ? <><AudiencePicker value={audience} change={setAudience}/>
              <Pressable disabled={saving || (audience.visibility==='friends' && !audience.roomIds.length)} onPress={saveAudience}><Text style={T.tag}>공개 범위 저장</Text></Pressable></>
              : <Pressable disabled={saving} onPress={editAudience}><Text style={T.tag}>공개 범위 변경 · {c.is_public?'이웃':c.friends?'친구':'나'}</Text></Pressable>}
          </GlassCard>}

          <Pressable accessibilityRole="button" onPress={() => router.push(`/place/${c.spot_id}`)} style={st.link}>
            <Text style={[T.tag, { fontSize: 14, color: C.wine }]}>{c.spot_name}에 모인 이야기 모두 보기 ›</Text>
          </Pressable>
          {mine && (
            <Pressable accessibilityRole="button" onPress={remove} style={st.link}>
              <Text style={[T.meta, { color: C.inkSub }]}>이 기록 지우기</Text>
            </Pressable>
          )}
        </ScrollView>
      )}
      {c && mine && (
        <BottomPair
          secondary={{ label: '한 장 더 찍기', onPress: () => router.push({ pathname: '/record/new', params: { placeId: String(c.spot_id) } }) }}
          primary={{ label: '공유 카드 만들기', onPress: () => router.push(`/share/${id}`) }}
        />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  polaroidWrap: { alignItems: 'center', paddingTop: 18, paddingBottom: 6 },
  polaroid: { width: '84%', backgroundColor: '#fff', padding: 12, paddingBottom: 16, borderRadius: 4, transform: [{ rotate: '-3deg' }], boxShadow: '0 14px 30px rgba(42,11,16,0.20)', gap: 4 } as object,
  photo: { width: '100%', aspectRatio: 1.05, borderRadius: 2, backgroundColor: C.wineTint, marginBottom: 10 },
  caption: { fontFamily: F.semibold, fontSize: 16, lineHeight: 23, color: C.ink, letterSpacing: -0.3 },
  captionMeta: { fontFamily: F.medium, fontSize: 12, color: C.inkSub },
  stamp: { position: 'absolute', top: 0, right: 10, width: 66, height: 66, borderRadius: 33, backgroundColor: C.wine, borderWidth: 2, borderColor: C.lime, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '8deg' }] },
  stampTxt: { fontFamily: F.bold, color: '#fff', letterSpacing: -0.3 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 12, borderRadius: R.pill, backgroundColor: C.lime },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.wine },
  link: { alignSelf: 'center', minHeight: 40, justifyContent: 'center' },
});
