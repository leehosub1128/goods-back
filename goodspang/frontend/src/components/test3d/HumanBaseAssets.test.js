import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { Box3, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { disposeObjectTree } from './humanMannequin';

test.each(['male', 'female'])('%s shirt has breathing room and smooth openings', async (modelType) => {
    const file = readFileSync(resolve(`public/models/blender-human/${modelType}-base-v1.glb`));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, '');
    try {
        scene.updateMatrixWorld(true);
        const shirt = scene.getObjectByName('shirt-fitted');
        const body = scene.getObjectByName('body');
        const bodyPositions = [];
        const point = new Vector3();
        for (let i = 0; i < body.geometry.attributes.position.count; i++) {
            point.fromBufferAttribute(body.geometry.attributes.position, i).applyMatrix4(body.matrixWorld);
            bodyPositions.push([point.x, point.y, point.z]);
        }
        const shirtPositions = [];
        for (let i = 0; i < shirt.geometry.attributes.position.count; i++) {
            point.fromBufferAttribute(shirt.geometry.attributes.position, i).applyMatrix4(shirt.matrixWorld);
            shirtPositions.push([point.x, point.y, point.z]);
        }
        const distances = [];
        for (let i = 0; i < shirtPositions.length; i += 15) {
            const [x, y, z] = shirtPositions[i];
            if (Math.abs(x) > .16 || y < 1.08 || y > 1.34 || z < 0) continue;
            let nearest = Infinity;
            for (const [bx, by, bz] of bodyPositions) {
                const distance = (x - bx) ** 2 + (y - by) ** 2 + (z - bz) ** 2;
                if (distance < nearest) nearest = distance;
            }
            distances.push(Math.sqrt(nearest));
        }
        distances.sort((a, b) => a - b);
        const medianGap = distances[Math.floor(distances.length / 2)];
        const edges = new Map();
        const indices = shirt.geometry.index.array;
        for (let i = 0; i < indices.length; i += 3) {
            for (const [a, b] of [[indices[i], indices[i + 1]], [indices[i + 1], indices[i + 2]], [indices[i + 2], indices[i]]]) {
                const key = [Math.min(a, b), Math.max(a, b)].join(':');
                edges.set(key, (edges.get(key) ?? 0) + 1);
            }
        }
        const neighbors = new Map();
        for (const [key, count] of edges) {
            if (count !== 1) continue;
            const [a, b] = key.split(':').map(Number);
            neighbors.set(a, [...(neighbors.get(a) ?? []), b]);
            neighbors.set(b, [...(neighbors.get(b) ?? []), a]);
        }
        const turns = { neck: [], cuff: [] };
        for (const [index, adjacent] of neighbors) {
            if (adjacent.length !== 2) continue;
            const [x, y] = shirtPositions[index];
            const kind = y > 1.43 && Math.abs(x) < .18 ? 'neck' : Math.abs(x) > .28 && y > 1.1 && y < 1.43 ? 'cuff' : null;
            if (!kind) continue;
            const center = new Vector3(...shirtPositions[index]);
            const first = new Vector3(...shirtPositions[adjacent[0]]).sub(center).normalize();
            const second = new Vector3(...shirtPositions[adjacent[1]]).sub(center).normalize();
            turns[kind].push(Math.acos(Math.max(-1, Math.min(1, -first.dot(second)))) * 180 / Math.PI);
        }
        for (const values of Object.values(turns)) values.sort((a, b) => a - b);
        const internalSeams = [...neighbors.keys()].filter((index) => {
            const [x, y, z] = shirtPositions[index];
            return Math.abs(x) < .18 && y > 1.07 && y < 1.4 && z > .05;
        });
        expect(internalSeams).toHaveLength(0);
        expect(medianGap).toBeGreaterThan(.015);
        expect(turns.neck[Math.floor(turns.neck.length * .9)]).toBeLessThan(15);
        expect(turns.cuff[Math.floor(turns.cuff.length * .9)]).toBeLessThan(18);
    } finally {
        disposeObjectTree(scene);
    }
});

describe('shipped Blender human GLBs', () => {
    test.each(['male', 'female'])('%s asset is standalone, centered, smooth and web-sized', async (modelType) => {
        const file = readFileSync(resolve(`public/models/blender-human/${modelType}-base-v1.glb`));
        expect(file.toString('ascii', 0, 4)).toBe('glTF');
        expect(file.length).toBeLessThan(2 * 1024 * 1024);
        const jsonLength = file.readUInt32LE(12);
        const gltf = JSON.parse(file.toString('utf8', 20, 20 + jsonLength));
        expect(gltf.images ?? []).toHaveLength(0);
        expect(gltf.buffers.every((buffer) => !buffer.uri)).toBe(true);
        const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, '');
        try {
            const bounds = new Box3().setFromObject(scene);
            const size = bounds.getSize(new Vector3());
            expect(size.y).toBeCloseTo(1.8, 2);
            expect(bounds.min.y).toBeCloseTo(0, 3);
            expect(size.z).toBeGreaterThan(.3);
            expect(size.x).toBeGreaterThan(.8);
            expect(scene.getObjectByName('body')).toBeDefined();
            let triangles = 0;
            scene.traverse((object) => {
                if (!object.isMesh) return;
                expect(object.geometry.attributes.normal).toBeDefined();
                triangles += object.geometry.index.count / 3;
            });
            expect(triangles).toBeGreaterThan(95000);
            const shirt = scene.getObjectByName('shirt-fitted');
            expect(shirt).toBeDefined();
            expect(scene.getObjectByName('shirt-body')).toBeUndefined();
            expect(scene.getObjectByName('shirt-sleeves')).toBeUndefined();
            expect((shirt.geometry.index?.count ?? shirt.geometry.attributes.position.count) / 3).toBeGreaterThan(10000);
        } finally {
            disposeObjectTree(scene);
        }
    });
});

test.each(['male', 'female'])('%s shirt front reads as fabric and artwork is on the garment', async (modelType) => {
    const file = readFileSync(resolve(`public/models/blender-human/${modelType}-base-v1.glb`));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, '');
    try {
        scene.updateMatrixWorld(true);
        const shirt = scene.getObjectByName('shirt-fitted');
        const position = shirt.geometry.attributes.position;
        const point = new Vector3();
        const center = [];
        const lowerChestSide = [];
        for (let i = 0; i < position.count; i++) {
            point.fromBufferAttribute(position, i).applyMatrix4(shirt.matrixWorld);
            if (point.y < 1.18 || point.y > 1.22 || point.z < 0) continue;
            if (Math.abs(point.x) < .025) center.push(point.z);
            if (Math.abs(point.x) > .13 && Math.abs(point.x) < .17) lowerChestSide.push(point.z);
        }
        center.sort((a, b) => a - b);
        lowerChestSide.sort((a, b) => a - b);
        const centerDepth = center[Math.floor(center.length * .8)];
        const sideDepth = lowerChestSide[Math.floor(lowerChestSide.length * .8)];
        expect(centerDepth - sideDepth).toBeLessThan(.025);
        const print = scene.getObjectByName('shirt-print');
        expect(print?.geometry.attributes.uv).toBeDefined();
    } finally {
        disposeObjectTree(scene);
    }
});
