import { describe, it, expect } from 'vitest';
import { selectVersion, groupVariants } from './designVersions';
import { buildCustomization, readCustomization } from './customization';
import { buildProductSummary } from './productSummary';

describe('design persistence', () => {
    it('selects an older version without mutating history', () => {
        const versions = [{ versionNo: 2 }, { versionNo: 1 }];
        expect(selectVersion({ versions }, 1).versionNo).toBe(1);
        expect(selectVersion({ versions }).versionNo).toBe(2);
        expect(versions[0].versionNo).toBe(2);
    });
    it('groups old documents as the default variant with the newest version first', () => {
        expect(groupVariants([{ versionNo: 1 }, { versionNo: 3 }, { versionNo: 2, variantName: '파랑' }])).toEqual([
            { name: '기본 변형', versions: [{ versionNo: 3 }, { versionNo: 1 }] },
            { name: '파랑', versions: [{ versionNo: 2, variantName: '파랑' }] },
        ]);
    });
    it('round-trips every layer, selected version, option and transform', () => {
        const transform = { x: 10, y: -20, scale: 1.5, rotation: 45 };
        const layers = [{ layerId: 'a', design: { aiDesignId: 'design-1', versionNo: 3 } }, { layerId: 'b', design: { aiDesignId: 'design-2', versionNo: 2 } }];
        const saved = readCustomization(buildCustomization('shirt', { color: 'black' }, layers, { a: transform }));
        expect(saved.layers).toHaveLength(2);
        expect(saved.layers[0]).toMatchObject({ aiDesignId: 'design-1', versionNo: 3, transform });
        expect(saved.layers[1].transform.scale).toBe(1);
        expect(saved.options.color).toBe('black');
    });
    it('reads legacy and invalid configuration safely', () => {
        for (const value of [null, '', '{}', '{bad', '{"schemaVersion":1}']) expect(readCustomization(value)).toBeNull();
    });
    it('renders option labels instead of internal option IDs', () => {
        const summary = buildProductSummary({ name: '티셔츠', options: [{ id: 'color', label: '색상', values: [{ value: 'black', label: '블랙' }] }], printArea: { width: '50%', height: '40%' } }, { color: 'black' }, [], { thumbnailUrl: '/shirt.png' });
        expect(summary.options).toBe('색상: 블랙');
        expect(summary.thumbnail).toBe('/shirt.png');
        expect(summary.printArea.width).toBe('50%');
    });
});
