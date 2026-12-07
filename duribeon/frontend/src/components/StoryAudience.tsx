import { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { Chip } from './ui';
import { groups, type Group } from '@/data/groups';
import type { Visibility } from '@/data/types';
import { useSession } from '@/store';
import { T } from '@/theme';

export type Audience = { visibility: Visibility; roomIds: number[] };
export const onlyMe: Audience = { visibility: 'private', roomIds: [] };
export function useStoryAudience() {
  const uid = useSession(s => s.user?.id);
  const key = uid && 'story.scope.' + uid;
  const [value, change] = useState<Audience>(onlyMe);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    setLoaded(false); change(onlyMe);
    (async () => {
      if (!key) return;
      const raw = Platform.OS === 'web' ? localStorage.getItem(key) : await SecureStore.getItemAsync(key);
      if (!raw) return;
      const last: Audience = JSON.parse(raw);
      if (!['public','friends','private'].includes(last.visibility) || !Array.isArray(last.roomIds)) return;
      if (last.visibility === 'friends') {
        const current = await groups.list();
        last.roomIds = last.roomIds.filter(id => current.some(room => room.id === id));
      }
      if (active) change(last);
    })().catch(() => {}).finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, [key]);
  function remember() {
    if (!key) return;
    const raw = JSON.stringify(value);
    if (Platform.OS === 'web') { try { localStorage.setItem(key,raw); } catch {} }
    else void SecureStore.setItemAsync(key,raw).catch(() => {});
  }
  return { value, change, remember, ready: loaded && (value.visibility !== 'friends' || value.roomIds.length > 0) };
}

export function AudiencePicker({value,change}: {value: Audience; change:(v:Audience)=>void}) {
  const [rooms,setRooms] = useState<Group[]>([]);
  const [error,setError] = useState('');
  useEffect(() => {
    if (value.visibility !== 'friends') return;
    const ctrl = new AbortController();
    groups.list(ctrl.signal).then(rs => { if (!ctrl.signal.aborted) setRooms(rs); }).catch(e => {if (!ctrl.signal.aborted) setError(e.message);});
    return () => ctrl.abort();
  },[value.visibility]);
  return <View style={{gap:8}}><Text style={T.tag}>공개 범위</Text>
    <View style={{flexDirection:'row',gap:8}}>{(['public','friends','private'] as const).map((v,i)=>
      <Chip key={v} label={['이웃','친구','나'][i]} selected={value.visibility===v} onPress={()=>change({visibility:v,roomIds:v==='friends'?value.roomIds:[]})}/>)}</View>
    {value.visibility==='friends' && <><Text style={T.meta}>{error || '이 스토리를 볼 방을 선택해요.'}</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{rooms.map(r=><Chip key={r.id} label={r.name} selected={value.roomIds.includes(r.id)}
        onPress={()=>change({...value,roomIds:value.roomIds.includes(r.id)?value.roomIds.filter(id=>id!==r.id):[...value.roomIds,r.id]})}/>)}</View></>}
  </View>;
}
