import { describe, expect, test } from 'vitest';
import { bodyBuildScale, bodySection, createBodyGeometry, createHumanMannequin, createPrintGeometry, disposeObjectTree, normalizeBodyBuild, normalizeModelType, surfaceDepth } from './humanMannequin';

describe('human fitting geometry', () => {
    test('legacy and invalid model choices safely use male', () => {
        expect(normalizeModelType(undefined)).toBe('male');
        expect(normalizeModelType('unknown')).toBe('male');
        expect(normalizeModelType('female')).toBe('female');
    });

    test('body builds keep a regular default and scale width and depth together', () => {
        expect(normalizeBodyBuild()).toBe('regular');
        expect(normalizeBodyBuild('invalid')).toBe('regular');
        expect(bodyBuildScale('slim')).toEqual({ width: .9, depth: .86 });
        expect(bodyBuildScale('curvy')).toEqual({ width: 1.13, depth: 1.17 });
    });

    test('models differ in shoulder and waist shape without cylinder-like depth', () => {
        expect(bodySection('male', 1.08).width).toBeGreaterThan(bodySection('female', 1.08).width);
        expect(bodySection('female', -.45).width).toBeLessThan(bodySection('male', -.45).width);
        expect(bodySection('female', -1.15).width).toBeGreaterThan(bodySection('female', -.45).width);
        for (const type of ['male', 'female']) {
            const section = bodySection(type, .75);
            expect(section.depth / section.width).toBeLessThan(.55);
            expect(bodySection(type, .25).depth).toBeGreaterThan(bodySection(type, .25, false).depth);
        }
    });

    test.each(['male', 'female'])('%s has finite geometry, separate fabric and skin, and no cartoon head', (type) => {
        const model = createHumanMannequin(type);
        expect(model.getObjectByName('head')).toBeUndefined();
        expect(model.getObjectByName('garment-body').userData.isGarmentFabric).toBe(true);
        expect(model.getObjectByName('arm-1').userData.isGarmentFabric).toBe(false);
        model.traverse((object) => {
            if (!object.geometry) return;
            for (const attr of ['position', 'normal']) {
                expect([...object.geometry.getAttribute(attr).array].every(Number.isFinite)).toBe(true);
            }
        });
        disposeObjectTree(model);
    });

    test.each(['male', 'female'])('%s print follows its garment surface on all four placements', (type) => {
        for (const placement of ['front', 'back', 'left', 'right']) {
            const geometry = createPrintGeometry(type, placement);
            const positions = geometry.getAttribute('position');
            const front = placement !== 'back';
            for (let i = 0; i < positions.count; i++) {
                const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
                expect(z - surfaceDepth(type, x, y, front)).toBeCloseTo(front ? .008 : -.008, 5);
            }
            geometry.computeBoundingBox();
            const bounds = geometry.boundingBox;
            const center = (bounds.min.x + bounds.max.x) / 2;
            if (placement === 'front' || placement === 'back') expect(center).toBeCloseTo(0);
            else expect(Math.sign(center)).toBe(placement === 'left' ? 1 : -1);
            // Outward normals ensure front and back artwork is actually visible.
            expect(Math.sign(geometry.getAttribute('normal').getZ(500))).toBe(front ? 1 : -1);
            geometry.dispose();
        }
    });

    test('wide artwork keeps its proportions', () => {
        const geometry = createPrintGeometry('female', 'front', 3);
        geometry.computeBoundingBox();
        const { min, max } = geometry.boundingBox;
        expect((max.x - min.x) / (max.y - min.y)).toBeCloseTo(3);
        geometry.dispose();
        const body = createBodyGeometry('female');
        body.dispose();
    });
});
