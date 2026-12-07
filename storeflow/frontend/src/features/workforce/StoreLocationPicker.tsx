import React, {useState} from 'react';
import {Modal, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {attendancesApi} from '../../api/attendancesApi';
import {currentLocation} from './currentLocation';
import {LocationMap} from './LocationMap';
import type {MapPoint} from './locationMapHtml';
import {palette} from '../../theme/palette';

export function StoreLocationPicker({token, storeId}: {token:string; storeId:number}) {
  const [open,setOpen]=useState(false);
  const [center,setCenter]=useState<MapPoint>({latitude:37.5665,longitude:126.978});
  const [selected,setSelected]=useState<MapPoint|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [saved,setSaved]=useState(false);
  async function locate() {
    setBusy(true); setMessage('');
    try {setCenter(await currentLocation(false)); setSelected(null); setMessage('현재 위치 부근입니다. 지도를 눌러 정확한 매장 지점을 선택해 주세요.');}
    catch {setMessage('현재 위치를 확인할 수 없습니다. 지도를 이동·확대해 매장을 직접 선택해 주세요.');}
    finally {setBusy(false);}
  }
  async function save() {
    if (!selected || busy) return;
    setBusy(true); setMessage('');
    try {await attendancesApi.setLocation(token,storeId,selected); setCenter(selected);setSaved(true);setOpen(false);}
    catch(e) {setMessage(e instanceof Error ? e.message : '위치를 저장하지 못했습니다. 다시 시도해 주세요.');}
    finally {setBusy(false);}
  }
  return <View style={s.card}>
    <Text style={s.title}>위치 기반 출퇴근</Text><Text style={s.description}>매장 기준 반경 100m · 출근과 퇴근 시에만 위치 확인</Text>
    {saved ? <Text style={s.description}>매장 위치를 저장했습니다.</Text> : null}
    <Pressable accessibilityRole="button" style={s.button} onPress={()=>{setSelected(null);setMessage('');setOpen(true);}}><Text style={s.buttonText}>지도에서 매장 위치 등록·변경</Text></Pressable>
    <Modal visible={open} transparent animationType="fade" onRequestClose={()=>{if(!busy)setOpen(false);}}>
      <View style={s.overlay}><ScrollView style={s.dialog} contentContainerStyle={{padding:20,gap:14}}>
        <Text style={s.title}>매장 위치 설정</Text><Text>지도를 이동·확대하고 매장 건물을 눌러 주세요. 파란 원이 출퇴근 허용 반경 100m입니다.</Text>
        <Pressable accessibilityRole="button" disabled={busy} style={s.secondary} onPress={()=>void locate()}><Text>내 현재 위치 부근으로 이동</Text></Pressable>
        {open ? <LocationMap center={center} onSelect={setSelected}/> : null}
        <Text>{selected ? '매장 지점을 선택했습니다. 위치를 확인하고 저장해 주세요.' : '아직 선택한 위치가 없습니다.'}</Text>
        {message ? <Text accessibilityLiveRegion="polite">{message}</Text> : null}
        <Pressable accessibilityRole="button" disabled={!selected||busy} style={[s.button,(!selected||busy)&&{opacity:.4}]} onPress={()=>void save()}><Text style={s.buttonText}>{busy?'처리 중…':'선택한 매장 위치 저장'}</Text></Pressable>
        <Pressable accessibilityRole="button" disabled={busy} style={s.secondary} onPress={()=>setOpen(false)}><Text>닫기</Text></Pressable>
      </ScrollView></View>
    </Modal>
  </View>;
}
const s=StyleSheet.create({card:{padding:18,gap:12,backgroundColor:'#fff',borderWidth:1,borderColor:palette.line,borderRadius:16},title:{fontSize:17,fontWeight:'700',color:palette.navy},description:{fontSize:13.5,color:palette.muted},button:{backgroundColor:palette.royalBlue,padding:14,borderRadius:12,alignItems:'center',minHeight:48},buttonText:{color:palette.navy,fontWeight:'700',fontSize:14},secondary:{padding:12,alignItems:'center',borderWidth:1,borderColor:palette.line,borderRadius:12},overlay:{flex:1,backgroundColor:'rgba(0,0,0,.4)',justifyContent:'center',alignItems:'center',padding:16},dialog:{backgroundColor:'#fff',borderRadius:18,width:'100%',maxWidth:700,maxHeight:'95%',flexGrow:0}});
