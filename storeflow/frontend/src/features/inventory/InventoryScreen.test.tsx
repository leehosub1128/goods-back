import React from 'react';
import {act, create} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiEnvelopeError} from '../../api/core';
import {inventoryApi} from '../../api/inventoryApi';
import * as ImagePicker from 'expo-image-picker';
const {readReceipt} = vi.hoisted(() => ({readReceipt: vi.fn()}));
vi.mock('./ocr/useReceiptReader', () => ({useReceiptReader: () => ({read: readReceipt, reader: null})}));
import {InventoryScreen} from './InventoryScreen';
import type {InventoryItem} from './model';

vi.mock('../../api/inventoryApi', () => ({
  inventoryApi: {
    getInventoryItems: vi.fn(), getInventoryItem: vi.fn(), getInventoryHistory: vi.fn(),
    createInventoryItem: vi.fn(), updateInventoryItem: vi.fn(), adjustInventoryItem: vi.fn(),
    applyReceipt: vi.fn(), parseReceiptText: vi.fn(), scanReceiptPhoto: vi.fn(),
    uploadInventoryPhoto: vi.fn(), downloadInventoryPhoto: vi.fn(), deleteInventoryPhoto: vi.fn(),
    getInventoryCategories: vi.fn(), createInventoryCategory: vi.fn(), deleteInventoryCategory: vi.fn(),
  },
}));
vi.mock('react-native', () => ({
  ActivityIndicator: 'ActivityIndicator', Image: 'Image', Modal: 'Modal', Pressable: 'Pressable', ScrollView: 'ScrollView',
  Platform: {OS: 'web'},
  StyleSheet: {create: (styles: Readonly<Record<string, unknown>>) => styles},
  Text: 'Text', TextInput: 'TextInput', View: 'View',
  useWindowDimensions: () => ({width: 375, height: 812, scale: 1, fontScale: 1}),
}));

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {configurable: true, value: true});

class MockFileReader {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  result: string | null = null;
  readAsDataURL(blob: Blob): void {
    void blob.arrayBuffer().then(buffer => {
      this.result = `data:${blob.type};base64,${Buffer.from(buffer).toString('base64')}`;
      this.onload?.();
    });
  }
}
vi.stubGlobal('FileReader', MockFileReader);

async function renderScreen(element: React.ReactElement): Promise<ReactTestRenderer> {
  let renderer: ReactTestRenderer | undefined;
  await act(async () => { renderer = create(element); });
  if (!renderer) throw new Error('Component renderer was not created.');
  return renderer;
}

function getByRole(root: ReactTestInstance, role: string, name: string): ReactTestInstance {
  return root.find(node => node.props?.accessibilityRole === role && node.props?.accessibilityLabel === name);
}
function queryByRole(root: ReactTestInstance, role: string, name: string): ReactTestInstance | undefined {
  return root.findAll(node => node.props?.accessibilityRole === role && node.props?.accessibilityLabel === name)[0];
}
function getByText(root: ReactTestInstance, text: string): ReactTestInstance {
  return root.find(node => String(node.type) === 'Text' && node.children.join('') === text);
}
function getByLabel(root: ReactTestInstance, label: string): ReactTestInstance {
  return root.find(node => node.props?.accessibilityLabel === label);
}
async function press(node: ReactTestInstance): Promise<void> {
  await act(async () => node.props.onPress());
}
async function changeText(node: ReactTestInstance, value: string): Promise<void> {
  await act(async () => node.props.onChangeText(value));
}

const stocked: InventoryItem = {
  inventoryItemId: 1, storeId: 2, name: '종이컵', currentQuantity: 8,
  targetQuantity: 10, reorderPoint: 3, recommendedOrderQuantity: 0, hasPhoto: false, version: 0,
  createdAt: '2026-08-03T10:00:00', updatedAt: '2026-08-03T10:00:00',
  categoryId: null, categoryName: null, lastReceivedDate: null, expirationDate: null,
};
const low = {...stocked, currentQuantity: 2, recommendedOrderQuantity: 8, version: 1};
const replenished = {...stocked, currentQuantity: 10, version: 2};

describe('InventoryScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(inventoryApi.getInventoryItems).mockResolvedValue([stocked]);
    vi.mocked(inventoryApi.getInventoryItem).mockResolvedValue(stocked);
    vi.mocked(inventoryApi.getInventoryHistory).mockResolvedValue([]);
    vi.mocked(inventoryApi.getInventoryCategories).mockResolvedValue([]);
  });

  it('consumes stock, exposes the exact recommendation, and records replenishment', async () => {
    vi.mocked(inventoryApi.adjustInventoryItem).mockResolvedValueOnce(low).mockResolvedValueOnce(replenished);
    vi.mocked(inventoryApi.getInventoryHistory).mockResolvedValue([{
      inventoryAdjustmentId: 9, inventoryItemId: 1, actorMemberId: 7, actorName: '김직원',
      previousQuantity: 8, quantityDelta: -6, resultingQuantity: 2,
      reason: '판매 소진', createdAt: '2026-08-03T11:00:00',
    }]);
    const screen = await renderScreen(<InventoryScreen role="OWNER" storeId={2} token="token" />);
    await press(getByRole(screen.root, 'button', '종이컵 상세 보기'));

    await press(getByRole(screen.root, 'button', '재고 조정'));
    await changeText(getByLabel(screen.root, '조정 수량'), '-6');
    await changeText(getByLabel(screen.root, '조정 사유'), '판매 소진');
    await press(getByRole(screen.root, 'button', '조정 저장'));

    expect(getByText(screen.root, '권장 발주 8개')).toBeTruthy();
    expect(getByText(screen.root, '담당자 김직원')).toBeTruthy();
    expect(getByText(screen.root, '판매 소진')).toBeTruthy();
    await press(getByRole(screen.root, 'button', '권장 수량 8개 입고 반영'));
    expect(getByText(screen.root, '발주 불필요')).toBeTruthy();
    expect(inventoryApi.adjustInventoryItem).toHaveBeenLastCalledWith(
      'token', 2, 1, {quantityDelta: 8, reason: '권장 수량 입고', version: 1},
    );
  });

  it('blocks a negative result and recovers from a stale adjustment', async () => {
    vi.mocked(inventoryApi.getInventoryItems).mockResolvedValue([low]);
    vi.mocked(inventoryApi.adjustInventoryItem).mockRejectedValue(
      new ApiEnvelopeError(409, '다른 사용자가 재고를 변경했습니다.'),
    );
    vi.mocked(inventoryApi.getInventoryItem).mockResolvedValue({...low, version: 2});
    const screen = await renderScreen(<InventoryScreen role="OWNER" storeId={2} token="token" />);
    await press(getByRole(screen.root, 'button', '종이컵 상세 보기'));
    await press(getByRole(screen.root, 'button', '재고 조정'));

    await changeText(getByLabel(screen.root, '조정 수량'), '-3');
    await changeText(getByLabel(screen.root, '조정 사유'), '파손');
    await press(getByRole(screen.root, 'button', '조정 저장'));
    expect(getByText(screen.root, '현재 재고보다 많이 차감할 수 없습니다.')).toBeTruthy();
    expect(inventoryApi.adjustInventoryItem).not.toHaveBeenCalled();
    await changeText(getByLabel(screen.root, '조정 수량'), '-1');
    await press(getByRole(screen.root, 'button', '조정 저장'));

    expect(getByText(screen.root, '재고가 변경되었습니다. 최신 수량을 확인해 주세요.')).toBeTruthy();
    await press(getByRole(screen.root, 'button', '최신 재고 다시 불러오기'));
    expect(inventoryApi.getInventoryItem).toHaveBeenCalledWith('token', 2, 1);
  });

  it('keeps STAFF read-only and renders the low-stock empty state', async () => {
    const onSelectItem = vi.fn<(item: InventoryItem) => void>();
    const screen = await renderScreen(
      <InventoryScreen onSelectItem={onSelectItem} role="STAFF" storeId={2} token="token" />,
    );
    await press(getByRole(screen.root, 'button', '종이컵 상세 보기'));

    await press(getByRole(screen.root, 'button', '이슈에 재고 항목 선택'));
    expect(onSelectItem).toHaveBeenCalledWith(stocked);
    expect(queryByRole(screen.root, 'button', '재고 조정')).toBeUndefined();
    expect(queryByRole(screen.root, 'button', '항목 설정')).toBeUndefined();
    await press(getByRole(screen.root, 'button', '목록으로'));
    await press(getByRole(screen.root, 'tab', '재고 부족'));

    expect(getByText(screen.root, '재고 부족 항목이 없습니다.')).toBeTruthy();
    expect(queryByRole(screen.root, 'button', '항목 추가')).toBeUndefined();
  });

  it('uploads and removes an item photo as OWNER', async () => {
    const withPhoto = {...stocked, hasPhoto: true, version: 1};
    vi.mocked(inventoryApi.uploadInventoryPhoto).mockResolvedValue(withPhoto);
    vi.mocked(inventoryApi.downloadInventoryPhoto).mockResolvedValue(new Response(new Blob(['x'], {type: 'image/jpeg'})));
    vi.mocked(inventoryApi.deleteInventoryPhoto).mockResolvedValue({...stocked, hasPhoto: false, version: 2});
    const pickPhoto = vi.fn(async () => ({granted: true, photo: {uri: 'file://photo.jpg', name: 'photo.jpg', mimeType: 'image/jpeg'}}));
    const screen = await renderScreen(<InventoryScreen pickPhoto={pickPhoto} role="OWNER" storeId={2} token="token" />);
    await press(getByRole(screen.root, 'button', '종이컵 상세 보기'));

    await press(getByLabel(screen.root, '재고 사진 추가'));
    expect(inventoryApi.uploadInventoryPhoto).toHaveBeenCalledWith('token', 2, 1, {uri: 'file://photo.jpg', name: 'photo.jpg', mimeType: 'image/jpeg'});
    expect(inventoryApi.downloadInventoryPhoto).toHaveBeenCalledWith('token', 2, 1);
    expect(getByLabel(screen.root, '재고 사진 보기')).toBeTruthy();

    await press(getByLabel(screen.root, '재고 사진 삭제'));
    expect(inventoryApi.deleteInventoryPhoto).toHaveBeenCalledWith('token', 2, 1);
    expect(getByLabel(screen.root, '재고 사진 추가')).toBeTruthy();
  });

  it('creates a category, filters the list by it, assigns it to an item, and deletes it', async () => {
    vi.mocked(inventoryApi.createInventoryCategory).mockResolvedValue({categoryId: 5, name: '음료'});
    vi.mocked(inventoryApi.updateInventoryItem).mockResolvedValue({...stocked, categoryId: 5, categoryName: '음료', version: 1});
    vi.mocked(inventoryApi.deleteInventoryCategory).mockResolvedValue(undefined);
    const screen = await renderScreen(<InventoryScreen role="OWNER" storeId={2} token="token" />);

    await press(getByRole(screen.root, 'button', '카테고리 관리'));
    await changeText(getByLabel(screen.root, '새 카테고리 이름'), '음료');
    await press(getByRole(screen.root, 'button', '카테고리 추가'));
    expect(inventoryApi.createInventoryCategory).toHaveBeenCalledWith('token', 2, {name: '음료'});
    await press(getByRole(screen.root, 'button', '닫기'));

    await press(getByRole(screen.root, 'button', '종이컵 상세 보기'));
    await press(getByRole(screen.root, 'button', '항목 설정'));
    await press(getByRole(screen.root, 'button', '음료 선택'));
    await press(getByRole(screen.root, 'button', '설정 저장'));
    expect(inventoryApi.updateInventoryItem).toHaveBeenCalledWith('token', 2, 1, {
      name: '종이컵', targetQuantity: 10, reorderPoint: 3, version: 0, categoryId: 5,
      lastReceivedDate: null, expirationDate: null,
    });

    await press(getByRole(screen.root, 'button', '목록으로'));
    await press(getByRole(screen.root, 'button', '음료 카테고리만 보기'));
    expect(getByText(screen.root, '종이컵')).toBeTruthy();
    await press(getByRole(screen.root, 'button', '전체 카테고리 보기'));

    await press(getByRole(screen.root, 'button', '카테고리 관리'));
    await press(getByRole(screen.root, 'button', '음료 삭제'));
    expect(inventoryApi.deleteInventoryCategory).toHaveBeenCalledWith('token', 2, 5);
    expect(queryByRole(screen.root, 'button', '음료 카테고리만 보기')).toBeUndefined();
  });

  it('retries the selected photo after an OCR error and fills the recognized text', async () => {
    const photo = {uri: 'file:///receipt.jpg', width: 1200, height: 3600};
    vi.mocked(ImagePicker.requestMediaLibraryPermissionsAsync).mockResolvedValue({
      granted: true, status: 'granted' as ImagePicker.PermissionStatus, canAskAgain: true, expires: 'never',
    });
    vi.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({assets: [photo], canceled: false});
    const recognizedText = '우유 6개\n달걀 20개';
    readReceipt.mockRejectedValueOnce(new Error('사진 인식 실패')).mockResolvedValueOnce(recognizedText);
    vi.mocked(inventoryApi.parseReceiptText).mockResolvedValueOnce({recognizedText, candidates: [
        {name: '우유', quantity: 6, expirationDate: null, receivedDate: null, confidence: 0.9, rawLine: '우유 6개'},
        {name: '달걀', quantity: 20, expirationDate: null, receivedDate: null, confidence: 0.9, rawLine: '달걀 20개'},
      ]});
    const screen = await renderScreen(<InventoryScreen role="OWNER" storeId={2} token="token" />);
    await press(getByRole(screen.root, 'button', '점표 인식'));
    await press(getByRole(screen.root, 'button', '사진 선택'));
    expect(getByText(screen.root, '사진 인식 실패')).toBeTruthy();
    const preview = getByLabel(screen.root, '선택한 점표 전체 사진');
    expect(preview.props.source.uri).toBe(photo.uri);
    expect(preview.props.resizeMode).toBe('contain');
    expect(Object.assign({}, ...preview.props.style)).toMatchObject({width: '100%', aspectRatio: 1 / 3});
    expect(Object.assign({}, ...preview.props.style)).not.toHaveProperty('height');
    await press(getByRole(screen.root, 'button', '이 사진 다시 인식'));
    expect(readReceipt).toHaveBeenLastCalledWith(photo);
    expect(inventoryApi.scanReceiptPhoto).not.toHaveBeenCalled();
    expect(inventoryApi.parseReceiptText).toHaveBeenCalledWith('token', 2, recognizedText);
    expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledTimes(1);
    expect(getByLabel(screen.root, '인식된 텍스트').props.value).toBe(recognizedText);
    expect(getByRole(screen.root, 'checkbox', '달걀 후보 선택').props.accessibilityState.checked).toBe(false);
    expect(inventoryApi.applyReceipt).not.toHaveBeenCalled();
  });

  it('parses receipt text and applies selected candidates to inventory', async () => {
    vi.mocked(inventoryApi.parseReceiptText).mockResolvedValue({recognizedText: '종이컵 4개 2026-09-30', candidates: [{
      name: '종이컵',
      quantity: 4,
      receivedDate: '2026-08-19',
      expirationDate: '2026-09-30',
      rawLine: '종이컵 4개 2026-09-30',
      confidence: 0.9,
    }]});
    const adjusted = {...stocked, currentQuantity: 12, version: 1};
    const configured = {...adjusted, targetQuantity: 12, version: 2, lastReceivedDate: '2026-08-19', expirationDate: '2026-09-30'};
    vi.mocked(inventoryApi.adjustInventoryItem).mockResolvedValue(adjusted);
    vi.mocked(inventoryApi.updateInventoryItem).mockResolvedValue(configured);
    vi.mocked(inventoryApi.applyReceipt).mockResolvedValue([configured]);
    const screen = await renderScreen(<InventoryScreen role="OWNER" storeId={2} token="token" />);

    await press(getByRole(screen.root, 'button', '점표 인식'));
    await changeText(getByLabel(screen.root, '인식된 텍스트'), '종이컵 4개 2026-09-30');
    await press(getByRole(screen.root, 'button', '텍스트 다시 분석'));
    expect(inventoryApi.parseReceiptText).toHaveBeenCalledWith('token', 2, '종이컵 4개 2026-09-30');
    await press(getByRole(screen.root, 'checkbox', '종이컵 후보 선택'));

    await press(getByRole(screen.root, 'button', '선택 후보 재고 반영'));
    expect(inventoryApi.applyReceipt).toHaveBeenCalledWith('token', 2, {
      requestId: expect.any(String), lines: [{name: '종이컵', quantity: 4, receivedDate: '2026-08-19', expirationDate: '2026-09-30'}],
    });
    expect(inventoryApi.adjustInventoryItem).not.toHaveBeenCalled();
    expect(inventoryApi.updateInventoryItem).not.toHaveBeenCalled();
  });
});
