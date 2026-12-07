import { KeyboardScreen } from '@/components/KeyboardScreen';
// 공유 카드('UI 리프레시' 아티팩트 Share): 220×390 세로 사진 카드, AI 캡션 초안(눌러서 고치기), 위치 공개 알약 탭.
// 서버는 지명 없이 문구를 만들고, 장소 이름은 사용자가 켤 때만 넣는다. 스토리·피드 이미지 저장은 아직 없다.
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { MapPin } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';

import { MascotView } from '@/components/MascotView';
import { BottomPair, GlassCard, LimeTag, P, PageBackdrop, PageNav, PillTabs } from '@/components/Page';
import { account, useSignedIn, photoOf, recordStory, type Card, type ShareCaption } from '@/data/account';
import { categoryOf } from '@/data/types';
import { C, F, LAYOUT, no } from '@/theme';

export default function ShareCard() {
  const { id } = useLocalSearchParams<{ id: string }>();
  useSignedIn();
  const [place, setPlace] = useState<'show' | 'hide'>('hide');
  const [rec, setRec] = useState<Card>();
  const [data, setData] = useState<ShareCaption>();
  const [caption, setCaption] = useState('');
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(true);

  useEffect(() => { account.record(id).then(setRec).catch(() => {}); }, [id]);

  const load = useCallback(() => {
    setLoading(true);
    account
      .shareCaption(id, place === 'show')
      .then((d) => { setData(d); setCaption(d.caption); setError(undefined); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id, place]);
  useEffect(load, [load]);

  const tags = data?.hashtags.join(' ') ?? '';
  const date = rec?.observed_on ? `${Number(rec.observed_on.slice(5, 7))}.${Number(rec.observed_on.slice(8, 10))}` : '';

  return (
    <KeyboardScreen>
      <PageBackdrop cream={0.5} />
      <PageNav title="공유 카드 만들기" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: LAYOUT.side, paddingBottom: 130, gap: 12 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {/* 미리보기 */}
        <View style={st.card}>
          {rec?.photo_url && <Image source={photoOf(rec)} contentFit="cover" style={StyleSheet.absoluteFill} />}
          <LinearGradient colors={['rgba(20,8,12,0)', 'rgba(20,8,12,0.75)']} locations={[0.45, 1]} style={StyleSheet.absoluteFill} />
          <View style={st.brand}>
            <View style={st.brandDot}><MascotView mode="idle" shadow={false} arrows={false} style={{ width: 20, height: 20 }} /></View>
            <Text style={st.brandTxt}>DURIBEON</Text>
          </View>
          <View style={st.cardBottom}>
            <View style={{ flexDirection: 'row', gap: 5 }}>
              {rec?.category && <LimeTag solid label={categoryOf(rec.category).label} style={{ backgroundColor: 'rgba(197,230,74,0.9)' }} />}
              {rec && <View style={st.whiteTag}><Text style={st.whiteTagTxt}>도감 {no(rec.spot_id)}</Text></View>}
            </View>
            <Text style={st.cardTitle} numberOfLines={3}>{recordStory(rec).story || ' '}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              {place === 'show' && <MapPin size={11} color="rgba(255,255,255,0.8)" />}
              <Text style={st.cardMeta}>{place === 'show' ? `${data?.placeName || rec?.spot_name || ''} · ${date}` : date}</Text>
            </View>
          </View>
        </View>

        {/* AI 캡션 초안 */}
        <GlassCard radius={16} style={{ paddingVertical: 10, paddingHorizontal: 12, gap: 6, marginTop: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <LimeTag solid label="AI" />
            <Text style={{ fontFamily: F.semibold, fontSize: 12, color: C.ink }}>캡션 초안 · 눌러서 고치기</Text>
          </View>
          {loading ? (
            <ActivityIndicator color={C.wine} style={{ alignSelf: 'flex-start', marginVertical: 4 }} />
          ) : (
            <TextInput value={caption} onChangeText={setCaption} multiline maxLength={120} style={st.caption} accessibilityLabel="공유 문구" />
          )}
          <Text style={{ fontFamily: F.semibold, fontSize: 12.5, color: C.wine }}>{tags}</Text>
        </GlassCard>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={P.label}>위치 공개</Text>
          <PillTabs size="s" items={[{ key: 'show', label: '장소 이름까지' }, { key: 'hide', label: '숨기기' }]} value={place} onChange={setPlace} />
        </View>
        <Text style={P.small}>숨기면 문구와 카드에 어디인지 드러나지 않아요.</Text>
        {error && <Text style={[P.small, { color: C.danger }]}>{error}</Text>}
      </ScrollView>
      <BottomPair
        secondary={{ label: '문구 다시', onPress: load, disabled: loading }}
        primary={{ label: '공유하기', disabled: !data || !caption.trim(), onPress: () => Share.share({ message: `${caption.trim()}\n${tags}` }) }}
      />
    </KeyboardScreen>
  );
}

const st = StyleSheet.create({
  card: { alignSelf: 'center', width: 220, height: 390, borderRadius: 22, overflow: 'hidden', backgroundColor: C.wineTint, boxShadow: '0 24px 50px rgba(60,10,16,0.3)' } as object,
  brand: { position: 'absolute', top: 12, left: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  brandDot: { width: 22, height: 22, borderRadius: 11, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  brandTxt: { fontFamily: F.semibold, fontSize: 11, color: '#fff' },
  cardBottom: { position: 'absolute', left: 12, right: 12, bottom: 12, gap: 8 },
  whiteTag: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.22)' },
  whiteTagTxt: { fontFamily: F.bold, fontSize: 10, color: '#fff' },
  cardTitle: { fontFamily: F.semibold, fontSize: 16, lineHeight: 21, color: '#fff', letterSpacing: -0.3 },
  cardMeta: { fontFamily: F.medium, fontSize: 10.5, color: 'rgba(255,255,255,0.8)' },
  caption: { fontFamily: F.medium, fontSize: 13.5, lineHeight: 19, color: C.ink, padding: 0, minHeight: 38, textAlignVertical: 'top' },
});
