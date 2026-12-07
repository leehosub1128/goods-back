import React, {useState} from 'react';
import {Pressable, Text, View} from 'react-native';
import {AppIcon} from '../../components/AppIcon';
import type {AppIconName} from '../../components/AppIcon';
import {ActionButton, Header, OutlinedField} from '../../components/PdfControls';
import {MobilePage} from '../../components/PdfLayout';
import {palette} from '../../theme/palette';
import type {IssuePreset, IssuePresetInput, IssueType} from './model';
import {issueTypes} from './workspaceHelpers';
import {issueStyles} from './workspaceStyles';

type PresetValues = Pick<IssuePreset, 'content' | 'issueType' | 'location'>;
type Mode = 'quick' | 'editor';

const quickPresets = [
  {name: '기기 고장', content: '기기 고장 상태를 확인해 주세요.', issueType: 'FAILURE', location: null, icon: 'construct-outline'},
  {name: '제품 파손', content: '제품 파손 상태를 확인해 주세요.', issueType: 'DAMAGE', location: null, icon: 'hammer-outline'},
  {name: '품질 문제', content: '제품 품질 문제를 확인해 주세요.', issueType: 'QUALITY', location: null, icon: 'cube-outline'},
  {name: '매장 점검', content: '매장 상태를 점검해 주세요.', issueType: 'INSPECTION', location: null, icon: 'shield-checkmark-outline'},
  {name: '기타 이슈', content: '현장 이슈를 확인해 주세요.', issueType: 'OTHER', location: null, icon: 'alert-circle-outline'},
] as const satisfies readonly (PresetValues & {readonly name: string; readonly icon: AppIconName})[];

type Props = {
  readonly presets: readonly IssuePreset[];
  readonly error: string | null;
  readonly busy: boolean;
  readonly onBack: () => void;
  readonly onDelete: (presetId: number) => void;
  readonly onSave: (input: IssuePresetInput, presetId?: number) => void;
  readonly onUse: (preset: PresetValues) => void;
};

export function IssuePresets(props: Props) {
  const [mode, setMode] = useState<Mode>('quick');
  const [selected, setSelected] = useState<PresetValues | null>(null);
  const [editing, setEditing] = useState<IssuePreset | null>(null);
  const [name, setName] = useState('');
  const [content, setContent] = useState('');
  const [type, setType] = useState<IssueType>('FAILURE');
  const begin = (preset?: IssuePreset) => {
    setEditing(preset ?? null);
    setName(preset?.name ?? '');
    setContent(preset?.content ?? '');
    setType(preset?.issueType ?? 'FAILURE');
    setMode('editor');
  };
  const save = () => {
    const title = content.trim().split('\n')[0]?.slice(0, 120) || name.trim();
    props.onSave({name: name.trim(), title, content: content.trim(), issueType: type, location: null}, editing?.presetId);
    setMode('quick');
  };

  if (mode === 'editor') return (
    <MobilePage header={<Header title={editing ? '버튼 수정' : '버튼 추가'} onBack={() => setMode('quick')} />}>
      <View style={issueStyles.section}>
        {props.presets.length ? <Text style={issueStyles.sectionTitle}>저장된 버튼</Text> : null}
        {props.presets.map(preset => <View key={preset.presetId} style={issueStyles.presetManageRow}>
          <Pressable accessibilityLabel={`${preset.name} 수정`} accessibilityRole="button" onPress={() => begin(preset)} style={issueStyles.presetName}><Text style={issueStyles.presetName}>{preset.name}</Text></Pressable>
          <Pressable accessibilityLabel={`${preset.name} 삭제`} accessibilityRole="button" onPress={() => props.onDelete(preset.presetId)} style={issueStyles.quietButton}><Text style={issueStyles.quietButtonText}>삭제</Text></Pressable>
        </View>)}
      </View>
      <View style={issueStyles.section}>
        <OutlinedField label="버튼 이름" value={name} maxLength={80} placeholder="예: 기기 고장" onChangeText={setName} />
        <OutlinedField label="기본 내용" value={content} maxLength={300} multiline placeholder="등록할 내용을 입력해 주세요." onChangeText={setContent} />
        <View style={issueStyles.typeGrid}>{issueTypes.map(option => <Pressable accessibilityLabel={`${option.accessibilityLabel} 프리셋 유형`} accessibilityRole="button" accessibilityState={{selected: type === option.key}} key={option.key} onPress={() => setType(option.key)} style={[issueStyles.typeTile, type === option.key && issueStyles.typeTileActive]}><Text style={issueStyles.typeLabel}>{option.label}</Text></Pressable>)}</View>
        {props.error ? <Text accessibilityRole="alert" style={issueStyles.error}>{props.error}</Text> : null}
        <ActionButton label={editing ? '버튼 수정 저장' : '버튼 저장'} disabled={!name.trim() || !content.trim() || props.busy} onPress={save} />
      </View>
    </MobilePage>
  );

  return (
    <MobilePage header={<Header title="이슈 등록" onBack={props.onBack} />}>
      <View style={issueStyles.section}>
        <Text style={issueStyles.sectionTitle}>빠른 등록</Text>
        <Text style={issueStyles.help}>자주 발생하는 이슈를 버튼으로 한 번에 등록해보세요.</Text>
        <View style={issueStyles.quickPresetList}>
          {quickPresets.map(preset => {
            const active = selected?.content === preset.content;
            return <Pressable accessibilityLabel={`${preset.name} 선택`} accessibilityRole="button" accessibilityState={{selected: active}} key={preset.name} onPress={() => setSelected(preset)} style={[issueStyles.quickPresetRow, active && issueStyles.quickPresetRowActive]}>
              <AppIcon color={palette.royalBlue} name={preset.icon} size={21} />
              <Text style={issueStyles.quickPresetLabel}>{preset.name}</Text>
            </Pressable>;
          })}
          {props.presets.map(preset => <View key={preset.presetId} style={issueStyles.presetManageRow}>
            <Pressable accessibilityLabel={`${preset.name} 사용`} accessibilityRole="button" onPress={() => props.onUse(preset)} style={issueStyles.presetName}><Text style={issueStyles.presetName}>{preset.name}</Text></Pressable>
            <Pressable accessibilityLabel={`${preset.name} 수정`} accessibilityRole="button" onPress={() => begin(preset)} style={issueStyles.quietButton}><Text style={issueStyles.quietButtonText}>수정</Text></Pressable>
            <Pressable accessibilityLabel={`${preset.name} 삭제`} accessibilityRole="button" onPress={() => props.onDelete(preset.presetId)} style={issueStyles.quietButton}><Text style={issueStyles.quietButtonText}>삭제</Text></Pressable>
          </View>)}
          <Pressable accessibilityLabel="버튼 추가" accessibilityRole="button" onPress={() => begin()} style={issueStyles.quickPresetAdd}>
            <AppIcon color={palette.royalBlue} name="add-circle-outline" size={19} />
            <Text style={issueStyles.quickPresetAddText}>버튼 추가</Text>
          </Pressable>
        </View>
        {props.error ? <Text accessibilityRole="alert" style={issueStyles.error}>{props.error}</Text> : null}
      </View>
      <View style={issueStyles.quickPresetNext}>
        <ActionButton label="다음" disabled={!selected} disabledReason={!selected ? '등록할 이슈를 선택해 주세요.' : undefined} onPress={() => selected && props.onUse(selected)} />
      </View>
    </MobilePage>
  );
}
