import { describe, expect, it } from 'vitest';
import { productRequestEditPath } from './customization';

const docs = [{ aiDesignId: 'original', editPath: '/custom/product?designId=original' }];
const request = { aiDesignId: 'original', customProductId: 27, designVersionNo: 2 };

describe('상품 신청에서 이어서 수정', () => {
    it('신청 번호 대신 원본 도안과 신청한 버전을 연다', () => {
        expect(productRequestEditPath(request, docs)).toBe('/custom/product?designId=original&version=2');
    });
    it('버전 없는 문서는 최신 도안을 연다', () => {
        expect(productRequestEditPath({ ...request, designVersionNo: null }, docs)).toBe(docs[0].editPath);
    });
    it('원본이 없는 이전 신청은 제작 설정이 있을 때만 편집한다', () => {
        const customizationJson = JSON.stringify({ schemaVersion: 1, catalogId: 'shirt', options: {}, layers: [{ aiDesignId: 'old', transform: {} }] });
        expect(productRequestEditPath({ ...request, customizationJson }, [])).toBe('/custom/product?customProductId=27');
        expect(productRequestEditPath(request, [])).toBeNull();
    });
});
