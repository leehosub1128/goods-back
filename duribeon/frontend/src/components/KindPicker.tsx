// 기록 종류 고르기: 기본 종류는 여러 개 고를 수 있고, 맞는 게 없으면 '직접 쓰기'로 내 종류를 붙인다(예: 골목 시장, 학교, 버스 정류장).
// 처음 고른 기본 종류가 대표가 된다(서버에 보내는 종류). 대표에는 작은 점이 붙는다.
import { Plus, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { CATEGORIES, type Category } from '@/data/types';
import { useRecordKinds, type Kinds } from '@/lib/recordKinds';
import { C, F, R, T } from '@/theme';

export function KindPicker({ value, onChange, dark }: { value: Kinds; onChange: (k: Kinds) => void; dark?: boolean }) {
  const { myTags, load } = useRecordKinds();
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');
  useEffect(() => { load(); }, [load]);
  const toggle = (c: Category) => onChange({ ...value, kinds: value.kinds.includes(c) ? value.kinds.filter((x) => x !== c) : [...value.kinds, c] });
  const toggleTag = (t: string) => onChange({ ...value, tags: value.tags.includes(t) ? value.tags.filter((x) => x !== t) : [...value.tags, t] });
  const add = () => {
    const t = text.trim().replace(/\s+/g, ' ').slice(0, 12);
    if (t && !value.tags.includes(t)) onChange({ ...value, tags: [...value.tags, t] });
    setText(''); setTyping(false);
  };
  const suggestions = myTags.filter((t) => !value.tags.includes(t)).slice(0, 6);
  return (
    <View style={{ gap: 8 }}>
      <View style={st.wrap}>
        {CATEGORIES.map((c) => {
          const on = value.kinds.includes(c.key);
          const main = value.kinds[0] === c.key;
          return (
            <Pressable key={c.key} onPress={() => toggle(c.key)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`${c.label}${main ? ', 대표 종류' : ''}`} style={[st.chip, on && st.on]}>
              {main && <View style={st.mainDot} />}
              <Text style={[T.tag, { color: on ? C.lime : C.wine }]}>{c.label}</Text>
            </Pressable>
          );
        })}
        {value.tags.map((t) => (
          <Pressable key={'t' + t} onPress={() => toggleTag(t)} accessibilityRole="button" accessibilityLabel={`${t} 빼기`} style={[st.chip, st.tagOn]}>
            <Text style={[T.tag, { color: C.wine }]}>#{t}</Text><X size={12} color={C.wine} />
          </Pressable>
        ))}
        {typing ? (
          <View style={[st.chip, st.input]}>
            <TextInput autoFocus value={text} onChangeText={setText} onSubmitEditing={add} onBlur={add} placeholder="예: 골목 시장" placeholderTextColor={C.inkMute} maxLength={12} returnKeyType="done" style={st.field} accessibilityLabel="내 종류 직접 쓰기" />
          </View>
        ) : (
          <Pressable onPress={() => setTyping(true)} accessibilityRole="button" style={[st.chip, st.add]}>
            <Plus size={13} color={C.wine} /><Text style={[T.tag, { color: C.wine }]}>직접 쓰기</Text>
          </Pressable>
        )}
      </View>
      {suggestions.length > 0 && (
        <View style={st.wrap}>
          {suggestions.map((t) => (
            <Pressable key={'s' + t} onPress={() => toggleTag(t)} accessibilityRole="button" accessibilityLabel={`${t} 붙이기`} style={[st.chip, st.sugg]}>
              <Text style={[T.tag, { color: dark ? '#fff' : C.inkSub, fontFamily: F.medium }]}>#{t}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <Text style={[T.meta, { fontSize: 11.5 }, dark && { color: 'rgba(255,255,255,0.7)' }]}>여러 개 골라도 돼요. 처음 고른 종류가 대표가 돼요.</Text>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 12, borderRadius: R.pill, backgroundColor: 'rgba(96,17,26,0.08)' },
  on: { backgroundColor: C.wine },
  mainDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.lime },
  tagOn: { backgroundColor: 'rgba(197,230,74,0.85)' },
  add: { borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(96,17,26,0.35)', backgroundColor: 'transparent' },
  sugg: { height: 28, backgroundColor: 'rgba(255,255,255,0.5)' },
  input: { backgroundColor: '#fff', paddingHorizontal: 10, minWidth: 120 },
  field: { fontFamily: F.semibold, fontSize: 13, color: C.ink, paddingVertical: 0, minWidth: 100 },
});
