import React, {useState} from 'react';
import {Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {AppIcon} from '../../components/AppIcon';
import type {AppIconName} from '../../components/AppIcon';
import {pdfStyles} from '../../components/pdfStyles';
import {ActionButton, Header, OutlinedField, PhotoTile} from '../../components/PdfControls';
import {MobilePage} from '../../components/PdfLayout';
import {palette} from '../../theme/palette';
import type {CreateIssue, IssueCategory, IssueType} from './model';
import {PhotoViewer} from './PhotoViewer';
import {issueTypes} from './workspaceHelpers';
import {issueStyles} from './workspaceStyles';
import type {PickedImage} from './workspaceTypes';
import type {DraftResult} from '../../api/assistanceApi';
import {DraftAssistant} from './DraftAssistant';

type Props = {
  readonly suggest?: (content: string) => Promise<DraftResult>;
  readonly categories: readonly IssueCategory[];
  readonly categoryId: number | null;
  readonly content: string;
  readonly error: string | null;
  readonly issueType: IssueType | null;
  readonly location: string;
  readonly photos: readonly PickedImage[];
  readonly role: 'OWNER' | 'STAFF';
  readonly submitting: boolean;
  readonly onBack: () => void;
  readonly onChangeContent: (value: string) => void;
  readonly onChangeLocation: (value: string) => void;
  readonly onPickPhotos: () => void;
  readonly onRemovePhoto: (index: number) => void;
  readonly onRetry: () => void;
  readonly onSaveCategory: (name: string) => void;
  readonly onSelectCategory: (categoryId: number | null) => void;
  readonly onSelectType: (value: IssueType) => void;
  readonly onSubmit: (input: CreateIssue) => void;
};

const priorities = [
  {key: 'HIGH', label: '긴급', detail: '바로 확인 필요', icon: 'alert', color: '#E5484D', fill: palette.paleRed},
  {key: 'NORMAL', label: '보통', detail: '빠른 확인 권장', icon: 'alert', color: '#F5A524', fill: palette.paleOrange},
  {key: 'LOW', label: '낮음', detail: '여유있게 처리', icon: 'time-outline', color: '#7C8AA0', fill: palette.softFill},
] as const;

function Label({text, required, optional}: {readonly text: string; readonly required?: boolean; readonly optional?: boolean}) {
  return (
    <Text style={issueStyles.formLabel}>
      {text}
      {required ? <Text style={issueStyles.formRequired}> *</Text> : null}
      {optional ? <Text style={issueStyles.formOptional}> (선택)</Text> : null}
    </Text>
  );
}

export function IssueRegistration(props: Props) {
  const [viewer, setViewer] = useState<string | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<'HIGH' | 'NORMAL' | 'LOW'>('NORMAL');
  const trimmedTitle = title.trim();
  const trimmedContent = props.content.trim();
  const valid = props.issueType !== null && (trimmedTitle.length > 0 || trimmedContent.length > 0) && props.content.length <= 300;
  const submit = () => {
    if (!props.issueType) return;
    return props.onSubmit({
      title: trimmedTitle || trimmedContent.split('\n')[0]?.slice(0, 120) || '현장 이슈',
      content: trimmedContent || trimmedTitle,
      issueType: props.issueType,
      priority,
      location: props.location.trim() || undefined,
      images: props.photos.map(({uri, name, mimeType}) => ({uri, name, mimeType})),
    });
  };
  const footer = (
    <View style={pdfStyles.footerCell}>
      <ActionButton icon="checkmark-circle" label={props.submitting ? '등록 중...' : '이슈 등록하기'} disabled={!valid || props.submitting} disabledReason={!valid ? '유형과 제목 또는 내용을 입력해 주세요.' : undefined} onPress={submit} />
    </View>
  );
  return (
    <MobilePage footer={footer} header={<Header title="이슈 등록" onBack={props.onBack} />}>
      <View style={issueStyles.formSection}>
        <View style={issueStyles.formLabelRow}>
          <Text style={issueStyles.formLabel}>사진 첨부<Text style={issueStyles.formOptional}> (최대 5장)</Text></Text>
          <Text style={issueStyles.counter}>{props.photos.length}/5</Text>
        </View>
        {props.photos.length === 0 ? (
          <Pressable accessibilityLabel="현장 사진 추가" accessibilityRole="button" onPress={props.onPickPhotos} style={issueStyles.photoBanner}>
            <AppIcon color={palette.royalBlue} name="camera-outline" size={24} />
            <Text style={issueStyles.photoBannerTitle}>사진 추가하기</Text>
            <Text style={issueStyles.photoBannerDetail}>사진은 현장 확인용으로 보관되며 AI에 전송하지 않아요</Text>
          </Pressable>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={issueStyles.photoRow}>
              {props.photos.map((photo, index) => (
                <PhotoTile key={`${photo.uri}-${index}`} label={`현장 사진 ${index + 1}`} source={{uri: photo.uri}} onPress={() => setViewer(photo.uri)} onRemove={() => props.onRemovePhoto(index)} />
              ))}
              {props.photos.length < 5 ? <PhotoTile label="현장 사진" onPress={props.onPickPhotos} /> : null}
            </View>
          </ScrollView>
        )}
      </View>

      <View style={issueStyles.formSection}>
        <Label required text="이슈 유형" />
        <View style={issueStyles.typeGrid}>
          {issueTypes.map(type => {
            const active = type.key === props.issueType;
            return (
              <Pressable
                accessibilityLabel={`${type.accessibilityLabel} 선택`}
                accessibilityRole="button"
                accessibilityState={{selected: active}}
                key={type.key}
                onPress={() => props.onSelectType(type.key)}
                style={[issueStyles.typeTile, active && issueStyles.typeTileActive]}>
                <AppIcon color={active ? palette.royalBlue : palette.navy} name={type.icon} size={20} />
                <Text style={[issueStyles.typeLabel, active && issueStyles.typeLabelActive]}>{type.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={issueStyles.formSection}>
        <Label required text="긴급도" />
        <View style={issueStyles.priorityRow}>
          {priorities.map(option => {
            const active = priority === option.key;
            return (
              <Pressable
                accessibilityLabel={`긴급도 ${option.label}`}
                accessibilityRole="radio"
                accessibilityState={{checked: active}}
                aria-checked={active}
                key={option.key}
                onPress={() => setPriority(option.key)}
                style={[issueStyles.priorityTile, {backgroundColor: option.fill}, active && {borderColor: option.color}]}>
                <View style={[issueStyles.priorityDot, {backgroundColor: option.color}]}><AppIcon color={palette.surface} name={option.icon} size={14} /></View>
                <View style={issueStyles.priorityCopy}>
                  <Text style={[issueStyles.priorityLabel, option.key === 'HIGH' && {color: palette.danger}]}>{option.label}</Text>
                  <Text style={issueStyles.priorityDetail}>{option.detail}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={issueStyles.formSection}>
        <Label required text="제목" />
        <IconField icon="pencil-outline" label="제목" maxLength={50} placeholder="어떤 문제가 발생했나요?" trailing={`${title.length}/50`} value={title} onChangeText={setTitle} />
      </View>

      <View style={issueStyles.formSection}>
        <Label optional text="상세 내용" />
        <OutlinedField hideLabel label="상세 내용" value={props.content} maxLength={300} multiline placeholder="추가로 설명이 필요하다면 입력해주세요." onChangeText={props.onChangeContent} />
        <Text accessibilityLabel={`내용 ${props.content.length}자 최대 300자`} style={issueStyles.counter}>{props.content.length} / 300</Text>
        {props.suggest && trimmedContent ? <DraftAssistant content={props.content} suggest={props.suggest} onApply={draft => {
          props.onSelectType(draft.issueType); setPriority(draft.priority);
          setTitle(current => current || draft.title.slice(0, 50));
        }} /> : null}
      </View>

      <View style={issueStyles.formSection}>
        <Label optional text="위치" />
        <IconField icon="location-outline" label="발생 위치" placeholder="예: 주방, 창고, 계산대" value={props.location} onChangeText={props.onChangeLocation} />
      </View>

      {props.categories.length > 0 || props.role === 'OWNER' ? (
        <View style={issueStyles.formSection}>
          <Label optional text="관련 태그" />
          <View style={issueStyles.buttonRow}>
            {props.categories.map(category => {
              const active = props.categoryId === category.categoryId;
              return (
                <Pressable
                  accessibilityLabel={category.name}
                  accessibilityRole="button"
                  accessibilityState={{selected: active}}
                  key={category.categoryId}
                  onPress={() => props.onSelectCategory(active ? null : category.categoryId)}
                  style={[issueStyles.chip, active && issueStyles.chipActive]}>
                  <Text style={[issueStyles.chipText, active && issueStyles.chipTextActive]}>{category.name}</Text>
                </Pressable>
              );
            })}
            {props.role === 'OWNER' ? (
              <Pressable accessibilityLabel="태그 추가" accessibilityRole="button" onPress={() => setAddingCategory(current => !current)} style={issueStyles.chipOutline}>
                <AppIcon color={palette.royalBlue} name="add" size={13} />
                <Text style={issueStyles.chipOutlineText}>태그 추가</Text>
              </Pressable>
            ) : null}
          </View>
          {addingCategory ? (
            <>
              <OutlinedField label="새 태그 이름" value={newCategoryName} placeholder="예: 주방" onChangeText={setNewCategoryName} />
              <ActionButton label="태그 등록" variant="outline" disabled={!newCategoryName.trim()} onPress={() => {
                props.onSaveCategory(newCategoryName.trim());
                setNewCategoryName('');
                setAddingCategory(false);
              }} />
            </>
          ) : null}
        </View>
      ) : null}

      {props.error ? (
        <View style={issueStyles.formSection}>
          <Text accessibilityRole="alert" style={issueStyles.error}>{props.error}</Text>
          <ActionButton label="다시 시도" variant="outline" onPress={props.onRetry} />
        </View>
      ) : null}
      <PhotoViewer uri={viewer} onClose={() => setViewer(null)} />
    </MobilePage>
  );
}

function IconField({icon, label, trailing, ...input}: {
  readonly icon: AppIconName;
  readonly label: string;
  readonly trailing?: string;
  readonly value: string;
  readonly maxLength?: number;
  readonly placeholder: string;
  readonly onChangeText: (value: string) => void;
}) {
  return (
    <View style={issueStyles.iconField}>
      <AppIcon color={palette.muted} name={icon} size={16} />
      <TextInput accessibilityLabel={label} placeholderTextColor={palette.placeholder} style={issueStyles.iconFieldInput} {...input} />
      {trailing ? <Text style={issueStyles.iconFieldCounter}>{trailing}</Text> : null}
    </View>
  );
}
