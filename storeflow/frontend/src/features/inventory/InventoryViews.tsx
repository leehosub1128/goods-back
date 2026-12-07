import React from 'react';
import {palette} from '../../theme/palette';
import {Image, Modal, Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {KeyboardViewport} from '../../components/KeyboardViewport';
import {inventoryApi} from '../../api/inventoryApi';
import {ActionButton, Header, OutlinedField, PhotoTile} from '../../components/PdfControls';
import {StatusPill} from '../../components/PdfData';
import {MobilePage} from '../../components/PdfLayout';
import type {MemberRole} from '../../types/models';
import {inventoryStyles as styles} from './inventoryStyles';
import type {InventoryCategory, InventoryItem} from './model';
import {expiryLabel} from './expiry';

export type InventoryAdjustment = Awaited<ReturnType<typeof inventoryApi.getInventoryHistory>>[number];
export type InventoryEditor = 'none' | 'adjust' | 'configure' | 'create';
export type InventoryFields = {
  readonly name: string; readonly current: string; readonly target: string;
  readonly reorder: string; readonly delta: string; readonly reason: string; readonly categoryId: string;
  readonly lastReceivedDate: string; readonly expirationDate: string;
};
export const inventoryInitialFields: InventoryFields = {
  name: '', current: '', target: '', reorder: '', delta: '', reason: '', categoryId: '', lastReceivedDate: '', expirationDate: '',
};

export const InventoryHeader = React.memo(function InventoryHeader({title, onBack}: {readonly title: string; readonly onBack?: () => void}) {
  return onBack ? <Header title={title} onBack={onBack} /> : <View accessibilityLabel={title} accessibilityRole="header" style={styles.headerFrame}>
    <Text numberOfLines={1} style={styles.headerTitle}>{title}</Text>
  </View>;
});

export function CategoryFilterRow({categories, selectedId, onSelect, onManage, canManage}: {
  readonly categories: readonly InventoryCategory[];
  readonly selectedId: number | null;
  readonly onSelect: (categoryId: number | null) => void;
  readonly onManage: () => void;
  readonly canManage: boolean;
}) {
  return <View style={styles.categoryRow}>
    <Pressable accessibilityLabel="전체 카테고리 보기" accessibilityRole="button"
      accessibilityState={{selected: selectedId === null}} onPress={() => onSelect(null)}
      style={[styles.categoryChip, selectedId === null && styles.categoryChipActive]}>
      <Text style={[styles.categoryChipText, selectedId === null && styles.categoryChipTextActive]}>전체</Text>
    </Pressable>
    {categories.map(category => (
      <Pressable accessibilityLabel={`${category.name} 카테고리만 보기`} accessibilityRole="button"
        accessibilityState={{selected: selectedId === category.categoryId}} key={category.categoryId}
        onPress={() => onSelect(category.categoryId)}
        style={[styles.categoryChip, selectedId === category.categoryId && styles.categoryChipActive]}>
        <Text style={[styles.categoryChipText, selectedId === category.categoryId && styles.categoryChipTextActive]}>{category.name}</Text>
      </Pressable>
    ))}
    {canManage ? (
      <Pressable accessibilityLabel="카테고리 관리" accessibilityRole="button" onPress={onManage} style={styles.categoryChip}>
        <Text style={styles.categoryChipText}>관리</Text>
      </Pressable>
    ) : null}
  </View>;
}

export function CategoryManageSheet({visible, categories, newName, onNewName, onSave, onDelete, onClose}: {
  readonly visible: boolean;
  readonly categories: readonly InventoryCategory[];
  readonly newName: string;
  readonly onNewName: (value: string) => void;
  readonly onSave: () => void;
  readonly onDelete: (categoryId: number) => void;
  readonly onClose: () => void;
}) {
  return <Modal animationType="slide" transparent visible={visible} onRequestClose={onClose}>
    <KeyboardViewport>
      <Pressable accessibilityLabel="카테고리 관리 닫기" onPress={onClose} style={styles.sheetScrim}>
        <Pressable onPress={event => event.stopPropagation()} style={styles.sheetPanel}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap: 8}}>
            <Text style={styles.sheetTitle}>카테고리 관리</Text>
            {categories.length === 0 ? <Text style={styles.meta}>등록된 카테고리가 없습니다.</Text> : null}
            {categories.map(category => (
              <View key={category.categoryId} style={styles.categoryManageRow}>
                <Text style={styles.categoryManageName}>{category.name}</Text>
                <Pressable accessibilityLabel={`${category.name} 삭제`} accessibilityRole="button"
                  onPress={() => onDelete(category.categoryId)} style={styles.quietButton}>
                  <Text style={styles.quietButtonText}>삭제</Text>
                </Pressable>
              </View>
            ))}
            <TextInput accessibilityLabel="새 카테고리 이름" maxLength={40} placeholder="새 카테고리 이름"
              placeholderTextColor={palette.placeholder} style={styles.newCategoryInput} value={newName} onChangeText={onNewName} />
            <ActionButton label="카테고리 추가" disabled={!newName.trim()} onPress={onSave} />
            <Pressable accessibilityLabel="닫기" accessibilityRole="button" onPress={onClose} style={styles.quietButton}>
              <Text style={styles.quietButtonText}>닫기</Text>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </KeyboardViewport>
  </Modal>;
}

export function CategoryPickerRow({categories, selectedId, onSelect}: {
  readonly categories: readonly InventoryCategory[];
  readonly selectedId: string;
  readonly onSelect: (categoryId: string) => void;
}) {
  return <View style={styles.categoryRow}>
    <Pressable accessibilityLabel="카테고리 없음" accessibilityRole="button"
      accessibilityState={{selected: selectedId === ''}} onPress={() => onSelect('')}
      style={[styles.categoryChip, selectedId === '' && styles.categoryChipActive]}>
      <Text style={[styles.categoryChipText, selectedId === '' && styles.categoryChipTextActive]}>없음</Text>
    </Pressable>
    {categories.map(category => (
      <Pressable accessibilityLabel={`${category.name} 선택`} accessibilityRole="button"
        accessibilityState={{selected: selectedId === String(category.categoryId)}} key={category.categoryId}
        onPress={() => onSelect(String(category.categoryId))}
        style={[styles.categoryChip, selectedId === String(category.categoryId) && styles.categoryChipActive]}>
        <Text style={[styles.categoryChipText, selectedId === String(category.categoryId) && styles.categoryChipTextActive]}>{category.name}</Text>
      </Pressable>
    ))}
  </View>;
}

export function InventoryRow({item, thumbnailUri, onPress}: {
  readonly item: InventoryItem; readonly thumbnailUri?: string; readonly onPress: () => void;
}) {
  const lowStock = item.currentQuantity <= item.reorderPoint;
  return <Pressable accessibilityLabel={`${item.name} 상세 보기`} accessibilityRole="button" onPress={onPress}
    style={[styles.card, lowStock && styles.cardLow]}>
    <View style={styles.rowWithThumb}>
      {item.hasPhoto ? (
        thumbnailUri ? <Image accessibilityIgnoresInvertColors source={{uri: thumbnailUri}} style={styles.rowThumb} /> : <View style={styles.rowThumbPlaceholder} />
      ) : null}
      <View style={styles.rowThumbColumn}>
        <View style={styles.rowBetween}><Text style={styles.title}>{item.name}</Text>
          <StatusPill tone={lowStock ? 'pending' : 'done'} label={lowStock ? '재고 부족' : '재고 충분'} /></View>
        {item.categoryName ? <Text style={styles.categoryBadge}>{item.categoryName}</Text> : null}
        <Text style={styles.body}>현재 {item.currentQuantity.toLocaleString('ko-KR')}개 · 발주 기준 {item.reorderPoint.toLocaleString('ko-KR')}개</Text>
        {item.expirationDate ? <Text style={styles.meta}>유통기한 {item.expirationDate}</Text> : null}
        {expiryLabel(item.expirationDate, item.currentQuantity) ? <Text style={styles.error}>{expiryLabel(item.expirationDate, item.currentQuantity)}</Text> : null}
        <Text style={styles.recommendation}>{item.recommendedOrderQuantity > 0 ? `권장 발주 ${item.recommendedOrderQuantity.toLocaleString('ko-KR')}개` : '발주 불필요'}</Text>
      </View>
    </View>
  </Pressable>;
}

export function InventoryTable({items, thumbnails, onPress}: {
  readonly items: readonly InventoryItem[];
  readonly thumbnails: Readonly<Record<number, string>>;
  readonly onPress: (item: InventoryItem) => void;
}) {
  return <View style={styles.table}>
    <View style={styles.tableHeaderRow}>
      <Text style={[styles.tableHeaderCell, styles.tableCellPhoto]}>사진</Text>
      <Text style={[styles.tableHeaderCell, styles.tableCellName]}>이름</Text>
      <Text style={[styles.tableHeaderCell, styles.tableCellCategory]}>카테고리</Text>
      <Text style={[styles.tableHeaderCell, styles.tableCellNumber]}>현재</Text>
      <Text style={[styles.tableHeaderCell, styles.tableCellNumber]}>발주기준</Text>
      <Text style={[styles.tableHeaderCell, styles.tableCellStatus]}>상태</Text>
    </View>
    {items.map(item => {
      const lowStock = item.currentQuantity <= item.reorderPoint;
      const thumbnailUri = thumbnails[item.inventoryItemId];
      return <Pressable accessibilityLabel={`${item.name} 상세 보기`} accessibilityRole="button" key={item.inventoryItemId}
        onPress={() => onPress(item)} style={[styles.tableRow, lowStock && styles.tableRowLow]}>
        <View style={styles.tableCellPhoto}>
          {item.hasPhoto && thumbnailUri ? <Image accessibilityIgnoresInvertColors source={{uri: thumbnailUri}} style={styles.tableThumb} /> : null}
        </View>
        <Text numberOfLines={1} style={[styles.tableCellName, styles.body]}>{item.name}</Text>
        <Text numberOfLines={1} style={[styles.tableCellCategory, styles.meta]}>{item.categoryName ?? '—'}</Text>
        <Text style={styles.tableCellNumber}>{item.currentQuantity.toLocaleString('ko-KR')}</Text>
        <Text style={styles.tableCellNumber}>{item.reorderPoint.toLocaleString('ko-KR')}</Text>
        <View style={styles.tableCellStatus}>
          <StatusPill tone={lowStock ? 'pending' : 'done'} label={lowStock ? '재고 부족' : '재고 충분'} />
          {expiryLabel(item.expirationDate, item.currentQuantity) ? <Text style={styles.error}>{expiryLabel(item.expirationDate, item.currentQuantity)}</Text> : null}
        </View>
      </Pressable>;
    })}
  </View>;
}

type DetailProps = {
  readonly item: InventoryItem; readonly role: MemberRole; readonly history: readonly InventoryAdjustment[];
  readonly editor: InventoryEditor; readonly fields: InventoryFields; readonly error?: string; readonly stale: boolean;
  readonly photoUri: string | null; readonly categories: readonly InventoryCategory[];
  readonly onFields: React.Dispatch<React.SetStateAction<InventoryFields>>; readonly onEditor: (editor: InventoryEditor) => void;
  readonly onBack: () => void; readonly onSelect?: (item: InventoryItem) => void; readonly onAdjust: () => void;
  readonly onConfigure: () => void; readonly onRefresh: () => void; readonly onReplenish: () => void;
  readonly onPickPhoto: () => void; readonly onRemovePhoto: () => void;
};

export function InventoryDetail(props: DetailProps) {
  const {item, role, history, editor, fields, error, stale, photoUri} = props;
  const lowStock = item.currentQuantity <= item.reorderPoint;
  return <MobilePage header={<InventoryHeader title="재고 상세" onBack={props.onBack} />}><View style={styles.stack}>
    <ActionButton label="목록으로" onPress={props.onBack} variant="outline" />
    <View style={styles.rowBetween}><Text style={styles.sectionTitle}>{item.name}</Text>
      <StatusPill tone={lowStock ? 'pending' : 'done'} label={lowStock ? '재고 부족' : '재고 충분'} /></View>
    {role === 'OWNER' ? (
      <PhotoTile label="재고 사진" onPress={props.onPickPhoto} onRemove={item.hasPhoto ? props.onRemovePhoto : undefined}
        source={photoUri ? {uri: photoUri} : undefined} />
    ) : item.hasPhoto && photoUri ? (
      <PhotoTile label="재고 사진" onPress={() => undefined} source={{uri: photoUri}} />
    ) : null}
    <View style={styles.metricRow}>
      <InventoryMetric label="현재 재고" value={`${item.currentQuantity.toLocaleString('ko-KR')}개`} />
      <InventoryMetric label="발주 기준" value={`${item.reorderPoint.toLocaleString('ko-KR')}개`} />
      <InventoryMetric label="목표 재고" value={`${item.targetQuantity.toLocaleString('ko-KR')}개`} />
    </View>
    {item.lastReceivedDate || item.expirationDate ? (
      <Text style={styles.meta}>
        {item.lastReceivedDate ? `최근 입고 ${item.lastReceivedDate}` : '최근 입고일 없음'}
        {' · '}
        {item.expirationDate ? `유통기한 ${item.expirationDate}` : '유통기한 없음'}
      </Text>
    ) : null}
    <Text style={styles.recommendation}>{item.recommendedOrderQuantity > 0 ? `권장 발주 ${item.recommendedOrderQuantity.toLocaleString('ko-KR')}개` : '발주 불필요'}</Text>
    {props.onSelect ? <ActionButton label="이슈에 재고 항목 선택" onPress={() => props.onSelect?.(item)} variant="outline" /> : null}
    {role === 'OWNER' ? <View style={styles.actionRow}>
      <View style={styles.actionCell}><ActionButton label="재고 조정" onPress={() => props.onEditor('adjust')} variant="outline" /></View>
      <View style={styles.actionCell}><ActionButton label="항목 설정" onPress={() => {
        props.onFields(current => ({...current, name: item.name, target: String(item.targetQuantity), reorder: String(item.reorderPoint), categoryId: item.categoryId === null ? '' : String(item.categoryId), lastReceivedDate: item.lastReceivedDate ?? '', expirationDate: item.expirationDate ?? ''}));
        props.onEditor('configure');
      }} variant="outline" /></View>
    </View> : <Text style={styles.ownerHint}>항목 설정과 재고 조정은 사장 계정만 가능합니다.</Text>}
    {role === 'OWNER' && item.recommendedOrderQuantity > 0 ? <ActionButton label={`권장 수량 ${item.recommendedOrderQuantity}개 입고 반영`} onPress={props.onReplenish} /> : null}
    {editor === 'adjust' ? <AdjustmentForm fields={fields} onFields={props.onFields} onSubmit={props.onAdjust} /> : null}
    {editor === 'configure' ? <ConfigurationForm fields={fields} onFields={props.onFields} onSubmit={props.onConfigure} categories={props.categories} /> : null}
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {stale ? <ActionButton label="최신 재고 다시 불러오기" onPress={props.onRefresh} variant="outline" /> : null}
    <View style={styles.section}><Text style={styles.sectionTitle}>조정 이력</Text>
      {history.length === 0 ? <Text style={styles.meta}>조정 이력이 없습니다.</Text> : history.map(entry => <HistoryRow key={entry.inventoryAdjustmentId} entry={entry} />)}
    </View>
  </View></MobilePage>;
}

function InventoryMetric({label, value}: {readonly label: string; readonly value: string}) {
  return <View style={styles.metric}><Text style={styles.metricValue}>{value}</Text><Text style={styles.metricLabel}>{label}</Text></View>;
}

function HistoryRow({entry}: {readonly entry: InventoryAdjustment}) {
  return <View style={styles.history}><View style={styles.rowBetween}>
    <Text style={entry.quantityDelta >= 0 ? styles.deltaPositive : styles.deltaNegative}>{entry.quantityDelta > 0 ? '+' : ''}{entry.quantityDelta.toLocaleString('ko-KR')}개</Text>
    <Text style={styles.meta}>{entry.previousQuantity}개 → {entry.resultingQuantity}개</Text></View>
    <Text style={styles.body}>{entry.reason}</Text><Text style={styles.meta}>담당자 {entry.actorName}</Text>
  </View>;
}

type FormProps = {
  readonly fields: InventoryFields;
  readonly onFields: React.Dispatch<React.SetStateAction<InventoryFields>>;
  readonly onSubmit: () => void;
};
function AdjustmentForm({fields, onFields, onSubmit}: FormProps) {
  return <View style={styles.section}><Text style={styles.sectionTitle}>재고 조정</Text>
    <OutlinedField label="조정 수량" value={fields.delta} keyboardType="numbers-and-punctuation" onChangeText={delta => onFields(current => ({...current, delta}))} />
    <OutlinedField label="조정 사유" value={fields.reason} onChangeText={reason => onFields(current => ({...current, reason}))} />
    <ActionButton label="조정 저장" onPress={onSubmit} /></View>;
}
function ConfigurationForm({fields, onFields, onSubmit, categories}: FormProps & {readonly categories: readonly InventoryCategory[]}) {
  return <View style={styles.section}><Text style={styles.sectionTitle}>항목 설정</Text>
    <OutlinedField label="항목 이름" value={fields.name} onChangeText={name => onFields(current => ({...current, name}))} />
    <OutlinedField label="목표 재고" value={fields.target} keyboardType="number-pad" onChangeText={target => onFields(current => ({...current, target}))} />
    <OutlinedField label="발주 기준" value={fields.reorder} keyboardType="number-pad" onChangeText={reorder => onFields(current => ({...current, reorder}))} />
    <OutlinedField label="최근 입고일" value={fields.lastReceivedDate} placeholder="YYYY-MM-DD" onChangeText={lastReceivedDate => onFields(current => ({...current, lastReceivedDate}))} />
    <OutlinedField label="유통기한" value={fields.expirationDate} placeholder="YYYY-MM-DD" onChangeText={expirationDate => onFields(current => ({...current, expirationDate}))} />
    <CategoryPickerRow categories={categories} selectedId={fields.categoryId} onSelect={categoryId => onFields(current => ({...current, categoryId}))} />
    <ActionButton label="설정 저장" onPress={onSubmit} /></View>;
}
export function CreateInventoryForm({fields, onFields, onSubmit, categories}: FormProps & {readonly categories: readonly InventoryCategory[]}) {
  return <View style={styles.section}><Text style={styles.sectionTitle}>재고 항목 추가</Text>
    <OutlinedField label="항목 이름" value={fields.name} onChangeText={name => onFields(current => ({...current, name}))} />
    <OutlinedField label="현재 재고" value={fields.current} keyboardType="number-pad" onChangeText={current => onFields(values => ({...values, current}))} />
    <OutlinedField label="목표 재고" value={fields.target} keyboardType="number-pad" onChangeText={target => onFields(current => ({...current, target}))} />
    <OutlinedField label="발주 기준" value={fields.reorder} keyboardType="number-pad" onChangeText={reorder => onFields(current => ({...current, reorder}))} />
    <OutlinedField label="최근 입고일" value={fields.lastReceivedDate} placeholder="YYYY-MM-DD" onChangeText={lastReceivedDate => onFields(current => ({...current, lastReceivedDate}))} />
    <OutlinedField label="유통기한" value={fields.expirationDate} placeholder="YYYY-MM-DD" onChangeText={expirationDate => onFields(current => ({...current, expirationDate}))} />
    <CategoryPickerRow categories={categories} selectedId={fields.categoryId} onSelect={categoryId => onFields(current => ({...current, categoryId}))} />
    <ActionButton label="항목 저장" onPress={onSubmit} /></View>;
}
