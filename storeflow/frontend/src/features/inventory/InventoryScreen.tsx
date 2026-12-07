import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import * as ImagePicker from 'expo-image-picker';
import {Image, Pressable, Text, TextInput, useWindowDimensions, View} from 'react-native';
import {ApiEnvelopeError} from '../../api/core';
import {inventoryApi} from '../../api/inventoryApi';
import {ActionButton, OutlinedField, SegmentedTabs} from '../../components/PdfControls';
import {AppIcon} from '../../components/AppIcon';
import {palette} from '../../theme/palette';
import {MobilePage, StatePanel} from '../../components/PdfLayout';
import type {MemberRole} from '../../types/models';
import {inventoryStyles as styles} from './inventoryStyles';
import {expiryLabel} from './expiry';
import {useReceiptReader} from './ocr/useReceiptReader';
import {readReceiptRecovery, saveReceiptRecovery, clearReceiptRecovery, type ReceiptRequest} from './receiptRecovery';
import {
  CategoryFilterRow,
  CategoryManageSheet,
  CreateInventoryForm,
  InventoryDetail,
  InventoryHeader,
  InventoryRow,
  InventoryTable,
  inventoryInitialFields,
} from './InventoryViews';
import type {InventoryAdjustment, InventoryEditor} from './InventoryViews';
import type {InventoryCategory, InventoryItem, ReceiptInventoryCandidate} from './model';
import type {ReceiptParseResult} from './model';

export type PickedPhoto = {readonly uri: string; readonly name: string; readonly mimeType: string};
export type PickPhoto = () => Promise<{readonly granted: boolean; readonly photo: PickedPhoto | null}>;

type ReceiptDraft = Omit<ReceiptInventoryCandidate, 'receivedDate' | 'expirationDate'> & {
  readonly receivedDate: string;
  readonly expirationDate: string;
  readonly id: string;
  readonly selected: boolean;
};

export type InventoryScreenProps = {
  readonly token: string;
  readonly storeId: number;
  readonly role: MemberRole;
  readonly refreshToken?: number;
  readonly onSelectItem?: (item: InventoryItem) => void;
  readonly onBack?: () => void;
  readonly pickPhoto?: PickPhoto;
};

function integer(value: string): number | undefined {
  if (!/^-?\d+$/.test(value.trim())) return undefined;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
}

async function defaultPickPhoto(): ReturnType<PickPhoto> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return {granted: false, photo: null};
  const result = await ImagePicker.launchImageLibraryAsync({mediaTypes: ['images'], quality: 1});
  if (result.canceled || result.assets.length === 0) return {granted: true, photo: null};
  const asset = result.assets[0];
  return {granted: true, photo: {uri: asset.uri, name: asset.fileName ?? `inventory-${Date.now()}.jpg`, mimeType: asset.mimeType ?? 'image/jpeg'}};
}

async function pickReceiptImage(source: 'camera' | 'library') {
  const permission = source === 'camera'
    ? await ImagePicker.requestCameraPermissionsAsync()
    : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) throw new Error('카메라 또는 사진 접근 권한이 필요합니다.');
  const result = source === 'camera'
    ? await ImagePicker.launchCameraAsync({mediaTypes: ['images'], quality: 0.9})
    : await ImagePicker.launchImageLibraryAsync({mediaTypes: ['images'], quality: 0.9});
  return result.canceled ? null : result.assets[0] ?? null;
}

function isoDateOrNull(value: string): string | null {
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const date = new Date(trimmed + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === trimmed ? trimmed : null;
}

function ReceiptImportPanel({
  busy,
  scanError,
  scanning,
  onRetryPhoto,
  candidates,
  photo,
  text,
  onApply,
  onChangeCandidate,
  onClose,
  onParse,
  onPickPhoto,
  onText,
}: {
  readonly busy: boolean;
  readonly scanError?: string;
  readonly scanning: boolean;
  readonly onRetryPhoto: () => void;
  readonly candidates: readonly ReceiptDraft[];
  readonly photo: ImagePicker.ImagePickerAsset | null;
  readonly text: string;
  readonly onApply: () => void;
  readonly onChangeCandidate: (id: string, patch: Partial<Omit<ReceiptDraft, 'id'>>) => void;
  readonly onClose: () => void;
  readonly onParse: () => void;
  readonly onPickPhoto: (source: 'camera' | 'library') => void;
  readonly onText: (value: string) => void;
}) {
  return (
    <View style={styles.receiptPanel}>
      <View style={styles.rowBetween}>
        <View style={styles.receiptTitleWrap}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>영수증 · 점표 재고 반영</Text>
          <Text style={styles.meta}>사진에서 읽은 품목과 수량을 확인한 뒤 재고에 반영해 주세요.</Text>
        </View>
        <Pressable accessibilityLabel="점표 인식 닫기" accessibilityRole="button" onPress={onClose} style={styles.iconButton}>
          <AppIcon color={palette.muted} name="close-outline" size={20} />
        </Pressable>
      </View>
      <View style={styles.actionRow}>
        <View style={styles.actionCell}><ActionButton disabled={busy} label="카메라 촬영" onPress={() => onPickPhoto('camera')} variant="outline" /></View>
        <View style={styles.actionCell}><ActionButton disabled={busy} label="사진 선택" onPress={() => onPickPhoto('library')} variant="outline" /></View>
      </View>
      {photo && (
        <Image
          accessibilityIgnoresInvertColors
          accessibilityLabel="선택한 점표 전체 사진"
          source={{uri: photo.uri}}
          resizeMode="contain"
          style={[styles.receiptPreview, {aspectRatio: photo.width > 0 && photo.height > 0 ? photo.width / photo.height : 1}]}
        />
      )}
      {scanning && <Text accessibilityLiveRegion="polite" style={styles.meta}>점표에서 글자를 읽고 있어요…</Text>}
      {scanError && <Text accessibilityRole="alert" style={styles.meta}>{scanError}</Text>}
      {scanError && photo && <ActionButton disabled={busy} label="이 사진 다시 인식" variant="outline" onPress={onRetryPhoto} />}
      <OutlinedField
        label="인식된 텍스트"
        editable={!busy}
        maxLength={8000}
        multiline
        placeholder={'예: 우유 6개 2026-09-03\n원두 2봉 2026.10.12'}
        value={text}
        onChangeText={onText}
      />
      <ActionButton disabled={busy || !text.trim()} label={busy ? '분석 중...' : '텍스트 다시 분석'} onPress={onParse} />
      {candidates.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>반영 후보</Text>
          <Text style={styles.meta}>사진과 품목명·수량을 대조한 뒤 반영할 항목에 체크해 주세요.</Text>
          {candidates.map(candidate => (
            <View key={candidate.id} style={[styles.receiptCandidate, candidate.selected && styles.receiptCandidateSelected]}>
              <Pressable
                accessibilityLabel={`${candidate.name} 후보 선택`}
                accessibilityRole="checkbox"
                accessibilityState={{checked: candidate.selected}}
                onPress={() => onChangeCandidate(candidate.id, {selected: !candidate.selected})}
                style={styles.receiptCandidateToggle}>
                <AppIcon color={candidate.selected ? palette.royalBlue : palette.muted} name={candidate.selected ? 'checkmark-circle-outline' : 'ellipse-outline'} size={22} />
                <Text style={styles.meta}>{candidate.confidence < 0.7 ? '인식 결과 확인 필요' : '품목·수량·날짜를 확인해 주세요'}</Text>
              </Pressable>
              <View style={styles.receiptGrid}>
                <ReceiptCandidateField label="재고명" value={candidate.name} onChangeText={name => onChangeCandidate(candidate.id, {name})} />
                <ReceiptCandidateField label="수량" keyboardType="number-pad" value={String(candidate.quantity)} onChangeText={quantity => onChangeCandidate(candidate.id, {quantity: Number(quantity.replace(/\D/g, '') || 0)})} />
                <ReceiptCandidateField label="입고일" value={candidate.receivedDate ?? ''} onChangeText={receivedDate => onChangeCandidate(candidate.id, {receivedDate})} />
                <ReceiptCandidateField label="유통기한" value={candidate.expirationDate ?? ''} onChangeText={expirationDate => onChangeCandidate(candidate.id, {expirationDate})} />
              </View>
              <Text style={styles.meta}>원문: {candidate.rawLine}</Text>
            </View>
          ))}
          <ActionButton disabled={busy || !candidates.some(candidate => candidate.selected)} label={busy ? '반영 중...' : '선택 후보 재고 반영'} onPress={onApply} />
        </View>
      ) : null}
    </View>
  );
}

function ReceiptCandidateField({
  label,
  value,
  keyboardType,
  onChangeText,
}: {
  readonly label: string;
  readonly value: string;
  readonly keyboardType?: 'default' | 'number-pad';
  readonly onChangeText: (value: string) => void;
}) {
  return (
    <View style={styles.receiptField}>
      <Text style={styles.meta}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        keyboardType={keyboardType}
        onChangeText={onChangeText}
        placeholderTextColor={palette.placeholder}
        style={styles.receiptInput}
        value={value}
      />
    </View>
  );
}

async function responseDataUri(response: Response): Promise<string> {
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new TypeError('재고 사진을 표시할 수 없습니다.'));
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new TypeError('재고 사진을 표시할 수 없습니다.'));
    reader.readAsDataURL(blob);
  });
}

function useThumbnails(token: string, storeId: number, items: readonly InventoryItem[]) {
  const [thumbnails, setThumbnails] = useState<Readonly<Record<number, string>>>({});
  // Tracked outside React state so an in-flight fetch isn't re-requested when a sibling
  // fetch's setThumbnails() re-triggers this effect (thumbnails is intentionally not a dep).
  const requested = useRef<Set<number>>(new Set());
  useEffect(() => {
    const pending = items.filter(item => item.hasPhoto && !requested.current.has(item.inventoryItemId));
    if (pending.length === 0) return;
    pending.forEach(item => requested.current.add(item.inventoryItemId));
    let cancelled = false;
    void Promise.all(pending.map(async item => {
      try {
        const uri = await responseDataUri(await inventoryApi.downloadInventoryPhoto(token, storeId, item.inventoryItemId));
        if (!cancelled) setThumbnails(current => ({...current, [item.inventoryItemId]: uri}));
      } catch {
        // ponytail: a single failed thumbnail just stays blank, no retry — add one if this shows up as flaky in practice.
      }
    }));
    return () => { cancelled = true; };
  }, [items, storeId, token]);
  const forgetThumbnail = useCallback((itemId: number) => {
    requested.current.delete(itemId);
    setThumbnails(current => {
      if (!(itemId in current)) return current;
      const next = {...current};
      delete next[itemId];
      return next;
    });
  }, []);
  return {thumbnails, forgetThumbnail};
}

export function InventoryScreen({token, storeId, role, onSelectItem, onBack, refreshToken, pickPhoto = defaultPickPhoto}: InventoryScreenProps) {
  const [items, setItems] = useState<readonly InventoryItem[]>([]);
  const [selected, setSelected] = useState<InventoryItem>();
  const [history, setHistory] = useState<readonly InventoryAdjustment[]>([]);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'low' | 'expiring'>('all');
  const [editor, setEditor] = useState<InventoryEditor>('none');
  const [fields, setFields] = useState(inventoryInitialFields);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [stale, setStale] = useState(false);
  const [categories, setCategories] = useState<readonly InventoryCategory[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<number | null>(null);
  const [managingCategories, setManagingCategories] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptText, setReceiptText] = useState('');
  const [receiptPhoto, setReceiptPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [scanError, setScanError] = useState<string>();
  const [scanning, setScanning] = useState(false);
  const {read, reader} = useReceiptReader();
  const [receiptDrafts, setReceiptDrafts] = useState<readonly ReceiptDraft[]>([]);
  const [receiptBusy, setReceiptBusy] = useState(false);
  const receiptRequest = useRef<ReceiptRequest | null>(null);
  const [receiptReady, setReceiptReady] = useState(false);
  useEffect(() => {
    let current = true;
    setReceiptReady(false);
    if (role !== 'OWNER') return;
    void readReceiptRecovery(storeId).then(pending => {
      if (!current) return;
      if (pending) {
        receiptRequest.current = pending;
        setReceiptDrafts(pending.lines.map((line, index) => ({...line, receivedDate: line.receivedDate ?? '',
          expirationDate: line.expirationDate ?? '', id: `pending:${index}`, selected: true, rawLine: '이전 입고 요청', confidence: 1})));
        setReceiptOpen(true);
        setError('완료 여부를 확인하지 못한 입고가 있습니다. 재고 반영을 다시 누르면 중복 없이 확인합니다.');
      }
      setReceiptReady(true);
    }).catch(() => { if (current) setError('이 기기의 입고 복구 정보를 읽지 못했습니다. 새로고침 후 다시 시도해 주세요.'); });
    return () => { current = false; };
  }, [storeId, role]);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      const [nextItems, nextCategories] = await Promise.all([
        inventoryApi.getInventoryItems(token, storeId),
        inventoryApi.getInventoryCategories(token, storeId),
      ]);
      setItems(nextItems);
      setCategories(nextCategories);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '재고를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [storeId, token]);

  useEffect(() => { void loadItems(); }, [loadItems, refreshToken]);

  const loadPhoto = async (item: InventoryItem) => {
    if (!item.hasPhoto) {
      setPhotoUri(null);
      return;
    }
    try {
      setPhotoUri(await responseDataUri(await inventoryApi.downloadInventoryPhoto(token, storeId, item.inventoryItemId)));
    } catch {
      setPhotoUri(null);
    }
  };

  const openItem = async (item: InventoryItem) => {
    setSelected(item);
    setEditor('none');
    setError(undefined);
    setPhotoUri(null);
    void loadPhoto(item);
    try {
      setHistory(await inventoryApi.getInventoryHistory(token, storeId, item.inventoryItemId));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '조정 이력을 불러오지 못했습니다.');
    }
  };

  const updateItem = (item: InventoryItem) => {
    setSelected(item);
    setItems(current => current.map(candidate =>
      candidate.inventoryItemId === item.inventoryItemId ? item : candidate));
  };

  const handleMutationError = (caught: unknown) => {
    if (caught instanceof ApiEnvelopeError && caught.status === 409) {
      setStale(true);
      setError('재고가 변경되었습니다. 최신 수량을 확인해 주세요.');
      return;
    }
    if (caught instanceof ApiEnvelopeError && caught.status === 403) {
      setError('항목 설정과 재고 조정은 사장 계정만 가능합니다.');
      return;
    }
    setError(caught instanceof Error ? caught.message : '요청을 처리하지 못했습니다.');
  };

  const refreshSelected = async () => {
    if (!selected) return;
    try {
      const latest = await inventoryApi.getInventoryItem(token, storeId, selected.inventoryItemId);
      updateItem(latest);
      setHistory(await inventoryApi.getInventoryHistory(token, storeId, latest.inventoryItemId));
      setStale(false);
      setError(undefined);
    } catch (caught) {
      handleMutationError(caught);
    }
  };

  const changePhoto = async () => {
    if (!selected) return;
    const picked = await pickPhoto();
    if (!picked.granted) {
      setError('사진 접근 권한이 필요합니다.');
      return;
    }
    if (!picked.photo) return;
    try {
      const item = await inventoryApi.uploadInventoryPhoto(token, storeId, selected.inventoryItemId, picked.photo);
      updateItem(item);
      forgetThumbnail(item.inventoryItemId);
      await loadPhoto(item);
      setError(undefined);
    } catch (caught) {
      handleMutationError(caught);
    }
  };

  const removePhoto = async () => {
    if (!selected) return;
    try {
      const item = await inventoryApi.deleteInventoryPhoto(token, storeId, selected.inventoryItemId);
      updateItem(item);
      forgetThumbnail(item.inventoryItemId);
      setPhotoUri(null);
      setError(undefined);
    } catch (caught) {
      handleMutationError(caught);
    }
  };

  const adjust = async (quantityDelta: number, reason: string) => {
    if (!selected) return;
    try {
      const item = await inventoryApi.adjustInventoryItem(token, storeId, selected.inventoryItemId, {
        quantityDelta, reason, version: selected.version,
      });
      updateItem(item);
      setHistory(await inventoryApi.getInventoryHistory(token, storeId, item.inventoryItemId));
      setEditor('none');
      setFields(inventoryInitialFields);
      setError(undefined);
    } catch (caught) {
      handleMutationError(caught);
    }
  };

  const submitAdjustment = async () => {
    if (!selected) return;
    const delta = integer(fields.delta);
    if (delta === undefined || delta === 0) {
      setError('조정 수량은 0이 아닌 정수로 입력해 주세요.');
      return;
    }
    if (selected.currentQuantity + delta < 0) {
      setError('현재 재고보다 많이 차감할 수 없습니다.');
      return;
    }
    if (!fields.reason.trim()) {
      setError('조정 사유를 입력해 주세요.');
      return;
    }
    await adjust(delta, fields.reason.trim());
  };

  const submitConfiguration = async () => {
    if (!selected) return;
    const target = integer(fields.target);
    const reorderPoint = integer(fields.reorder);
    if (!fields.name.trim() || target === undefined || target < 0 || reorderPoint === undefined || reorderPoint < 0) {
      setError('이름과 0 이상의 목표/발주 기준을 입력해 주세요.');
      return;
    }
    try {
      updateItem(await inventoryApi.updateInventoryItem(token, storeId, selected.inventoryItemId, {
        name: fields.name.trim(), targetQuantity: target, reorderPoint,
        version: selected.version, categoryId: fields.categoryId === '' ? null : Number(fields.categoryId),
        lastReceivedDate: isoDateOrNull(fields.lastReceivedDate), expirationDate: isoDateOrNull(fields.expirationDate),
      }));
      setEditor('none');
      setError(undefined);
    } catch (caught) {
      handleMutationError(caught);
    }
  };

  const saveCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) return;
    try {
      const created = await inventoryApi.createInventoryCategory(token, storeId, {name});
      setCategories(current => [...current, created]);
      setNewCategoryName('');
    } catch (caught) {
      handleMutationError(caught);
    }
  };

  const deleteCategory = async (categoryId: number) => {
    try {
      await inventoryApi.deleteInventoryCategory(token, storeId, categoryId);
      setCategories(current => current.filter(category => category.categoryId !== categoryId));
      setCategoryFilter(current => current === categoryId ? null : current);
      setItems(current => current.map(item =>
        item.categoryId === categoryId ? {...item, categoryId: null, categoryName: null} : item));
    } catch (caught) {
      handleMutationError(caught);
    }
  };

  const submitCreate = async () => {
    const currentQuantity = integer(fields.current);
    const targetQuantity = integer(fields.target);
    const reorderPoint = integer(fields.reorder);
    if (!fields.name.trim() || currentQuantity === undefined || currentQuantity < 0 ||
      targetQuantity === undefined || targetQuantity < 0 || reorderPoint === undefined || reorderPoint < 0) {
      setError('이름과 0 이상의 수량을 입력해 주세요.');
      return;
    }
    try {
      const created = await inventoryApi.createInventoryItem(token, storeId, {
        name: fields.name.trim(), currentQuantity, targetQuantity, reorderPoint,
        categoryId: fields.categoryId === '' ? null : Number(fields.categoryId),
        lastReceivedDate: isoDateOrNull(fields.lastReceivedDate), expirationDate: isoDateOrNull(fields.expirationDate),
      });
      setItems(current => [...current, created]);
      setEditor('none');
      setFields(inventoryInitialFields);
      setError(undefined);
    } catch (caught) {
      handleMutationError(caught);
    }
  };

  const setReceiptResult = (result: ReceiptParseResult) => {
    receiptRequest.current = null;
    setReceiptText(result.recognizedText);
    setReceiptDrafts(result.candidates.map((candidate, index) => ({
      ...candidate,
      receivedDate: candidate.receivedDate ?? '',
      expirationDate: candidate.expirationDate ?? '',
      id: `${index}:${candidate.rawLine}`,
      selected: false,
    })));
    if (result.candidates.length === 0) {
      setScanError('재고명과 수량을 찾지 못했습니다. 인식된 텍스트를 확인해 주세요.');
    } else if (result.recognizedText.split(/\r?\n/).some(line =>
      /\d+\s*(개|박스|팩|봉|병|통|캔)/.test(line) &&
      !result.candidates.some(candidate => candidate.rawLine.trim() === line.trim().replace(/\s+/g, ' ')))) {
      setScanError('일부 줄에서 품목명을 확인하지 못했습니다. 아래 텍스트를 고친 뒤 다시 분석해 주세요.');
    }
  };

  const chooseReceiptPhoto = async (source?: 'camera' | 'library') => {
    if (receiptBusy) return;
    if (receiptRequest.current) { setScanError('이전 입고 요청을 먼저 재시도해 완료 여부를 확인해 주세요.'); return; }
    setReceiptBusy(true);
    try {
      const photo = source ? await pickReceiptImage(source) : receiptPhoto;
      if (!photo) return;
      setReceiptPhoto(photo);
      setScanError(undefined);
      setError(undefined);
      setReceiptText('');
      setReceiptDrafts([]);
      setScanning(true);
      const recognizedText = await read(photo);
      setReceiptText(recognizedText);
      setScanning(false);
      const parsed = await inventoryApi.parseReceiptText(token, storeId, recognizedText);
      setReceiptResult({...parsed, recognizedText});
    } catch (caught) {
      setScanError(caught instanceof Error && caught.name === 'TimeoutError'
        ? '재고 분석 응답이 늦어지고 있습니다. 인식된 텍스트로 다시 분석해 주세요.'
        : caught instanceof Error ? caught.message : '점표를 읽지 못했습니다. 다시 시도해 주세요.');
    } finally {
      setScanning(false);
      setReceiptBusy(false);
    }
  };

  const parseReceipt = async () => {
    if (receiptRequest.current) { setError('이전 입고 요청을 먼저 재시도해 완료 여부를 확인해 주세요.'); return; }
    if (!receiptText.trim()) {
      setError('영수증이나 점표에서 인식된 텍스트를 입력해 주세요.');
      return;
    }
    setReceiptBusy(true);
    setError(undefined);
    try {
      const result = await inventoryApi.parseReceiptText(token, storeId, receiptText);
      setScanError(undefined);
      setReceiptResult({...result, recognizedText: result.recognizedText || receiptText});
    } catch (caught) {
      setScanError(caught instanceof Error ? caught.message : '텍스트를 분석하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      setReceiptBusy(false);
    }
  };

  const updateReceiptDraft = (id: string, patch: Partial<Omit<ReceiptDraft, 'id'>>) => {
    if (receiptRequest.current) { setError('이전 입고 요청을 먼저 재시도해 완료 여부를 확인해 주세요.'); return; }
    setReceiptDrafts(current => current.map(candidate => candidate.id === id ? {...candidate, ...patch} : candidate));
  };

  const applyReceiptDrafts = async () => {
    if (!receiptReady || receiptBusy) return;
    const selectedDrafts = receiptDrafts.filter(candidate => candidate.selected);
    if (selectedDrafts.length === 0) {
      setError('반영할 재고 후보를 선택해 주세요.');
      return;
    }
    setReceiptBusy(true);
    setError(undefined);
    try {
      const lines = selectedDrafts.map(draft => {
        if (!draft.name.trim() || !Number.isInteger(draft.quantity) || draft.quantity <= 0) {
          throw new Error('선택한 모든 품목의 이름과 양수 수량을 확인해 주세요.');
        }
        for (const date of [draft.receivedDate, draft.expirationDate]) {
          if (date && !isoDateOrNull(date)) throw new Error('날짜를 YYYY-MM-DD 형식으로 입력해 주세요.');
        }
        return {name: draft.name.trim(), quantity: draft.quantity,
          receivedDate: draft.receivedDate || null, expirationDate: draft.expirationDate || null};
      });
      if (receiptRequest.current && JSON.stringify(receiptRequest.current.lines) !== JSON.stringify(lines)) {
        throw new Error('이전 요청의 처리 여부를 먼저 확인해야 합니다. 입력을 원래대로 돌려 재시도해 주세요.');
      }
      receiptRequest.current ??= {requestId: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2), lines};
      await saveReceiptRecovery(storeId, receiptRequest.current);
      const nextItems = await inventoryApi.applyReceipt(token, storeId, receiptRequest.current);
      await clearReceiptRecovery(storeId);
      setItems(nextItems);
      receiptRequest.current = null;
      setReceiptDrafts([]);
      setReceiptText('');
      setReceiptPhoto(null);
      setScanError(undefined);
      setReceiptOpen(false);
    } catch (caught) {
      if (caught instanceof ApiEnvelopeError && [400, 401, 403, 404, 409, 422].includes(caught.status)) {
        await clearReceiptRecovery(storeId).catch(() => {});
        receiptRequest.current = null;
      }
      handleMutationError(caught);
    } finally {
      setReceiptBusy(false);
    }
  };

  const lowItems = useMemo(() => items.filter(item => item.currentQuantity <= item.reorderPoint), [items]);
  const visibleItems = useMemo(
    () => (filter === 'low' ? lowItems : items).filter(item => (categoryFilter === null || item.categoryId === categoryFilter)
      && (filter !== 'expiring' || expiryLabel(item.expirationDate, item.currentQuantity) !== null)),
    [filter, lowItems, items, categoryFilter],
  );
  const {thumbnails, forgetThumbnail} = useThumbnails(token, storeId, visibleItems);
  const {width} = useWindowDimensions();
  const wide = width >= 768;

  if (selected) {
    return <InventoryDetail item={selected} role={role} history={history} editor={editor}
      fields={fields} error={error} stale={stale} photoUri={photoUri} categories={categories} onFields={setFields} onEditor={setEditor}
      onBack={() => { setSelected(undefined); setError(undefined); setStale(false); setPhotoUri(null); }}
      onSelect={onSelectItem} onAdjust={submitAdjustment} onConfigure={submitConfiguration}
      onRefresh={refreshSelected} onReplenish={() => adjust(selected.recommendedOrderQuantity, '권장 수량 입고')}
      onPickPhoto={changePhoto} onRemovePhoto={removePhoto} />;
  }

  return (
    <MobilePage header={<InventoryHeader title="재고 관리" onBack={onBack} />}>
      {reader}
      <View style={styles.stack}>
        <View style={styles.toolbar}>
          <SegmentedTabs accessibilityLabel="재고 필터" activeKey={filter} onChange={key => setFilter(key === 'low' || key === 'expiring' ? key : 'all')}
            options={[{key: 'all', label: '전체'}, {key: 'low', label: '재고 부족'}, {key: 'expiring', label: '유통기한 임박'}]} />
          {role === 'OWNER' ? (
            <View style={styles.actionRow}>
              <View style={styles.actionCell}><ActionButton label="항목 추가" onPress={() => { setEditor('create'); setFields(inventoryInitialFields); }} /></View>
              <View style={styles.actionCell}><ActionButton label="점표 인식" onPress={() => setReceiptOpen(current => !current)} variant="outline" /></View>
            </View>
          ) : null}
        </View>
        {role === 'OWNER' && receiptOpen ? (
          <ReceiptImportPanel
            busy={receiptBusy}
            candidates={receiptDrafts}
            photo={receiptPhoto}
            scanError={scanError}
            scanning={scanning}
            onRetryPhoto={() => { void chooseReceiptPhoto(); }}
            text={receiptText}
            onApply={() => { void applyReceiptDrafts(); }}
            onChangeCandidate={updateReceiptDraft}
            onClose={() => setReceiptOpen(false)}
            onParse={() => { void parseReceipt(); }}
            onPickPhoto={source => { void chooseReceiptPhoto(source); }}
            onText={value => {
              if (receiptRequest.current) return;
              setReceiptText(value);
              setReceiptDrafts([]);
              setScanError(undefined);
            }}
          />
        ) : null}
        <CategoryFilterRow categories={categories} selectedId={categoryFilter} onSelect={setCategoryFilter}
          onManage={() => setManagingCategories(true)} canManage={role === 'OWNER'} />
        {editor === 'create' ? <CreateInventoryForm fields={fields} onFields={setFields} onSubmit={submitCreate} categories={categories} /> : null}
        {loading ? <StatePanel kind="loading" message="재고를 불러오는 중입니다." /> : null}
        {!loading && error ? <StatePanel kind="error" message={error} actionLabel="다시 시도" onAction={loadItems} /> : null}
        {!loading && !error && visibleItems.length === 0 ? <StatePanel kind="empty"
          message={filter === 'low' ? '재고 부족 항목이 없습니다.' : filter === 'expiring' ? '7일 이내 유통기한이 도래하거나 경과한 재고가 없습니다.' : '등록된 재고 항목이 없습니다.'} /> : null}
        {!loading && !error && wide ? (
          <InventoryTable items={visibleItems} thumbnails={thumbnails} onPress={item => void openItem(item)} />
        ) : null}
        {!loading && !error && !wide ? visibleItems.map(item =>
          <InventoryRow key={item.inventoryItemId} item={item} thumbnailUri={thumbnails[item.inventoryItemId]} onPress={() => void openItem(item)} />
        ) : null}
        {role === 'STAFF' ? <Text style={styles.ownerHint}>항목 설정과 재고 조정은 사장 계정만 가능합니다.</Text> : null}
      </View>
      <CategoryManageSheet visible={managingCategories} categories={categories} newName={newCategoryName}
        onNewName={setNewCategoryName} onSave={saveCategory} onDelete={deleteCategory}
        onClose={() => setManagingCategories(false)} />
    </MobilePage>
  );
}
