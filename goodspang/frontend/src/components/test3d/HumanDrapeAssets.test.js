import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { disposeObjectTree } from './humanMannequin';

const frontDepth = (position, height, offset = 0) => {
    const values = [];
    for (let i = 0; i < position.count; i++) {
        if (Math.abs(position.getY(i) - height) < .015
            && Math.abs(Math.abs(position.getX(i)) - offset) < .02
            && position.getZ(i) > .03) values.push(position.getZ(i));
    }
    values.sort((a, b) => a - b);
    return values[Math.floor(values.length * .85)];
};

test.each(['male', 'female'])('%s shirt keeps a relaxed hem and smooth lower chest', async (modelType) => {
    const file = readFileSync(resolve(`public/models/blender-human/${modelType}-base-v1.glb`));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, '');
    try {
        const shirt = scene.getObjectByName('shirt-fitted');
        const position = shirt.geometry.attributes.position;
        expect(frontDepth(position, .95) - frontDepth(position, 1.3)).toBeGreaterThan(.012);
        expect(frontDepth(position, 1.25) - frontDepth(position, 1.25, .15)).toBeGreaterThan(.013);
        expect(scene.getObjectByName('shirt-print')?.geometry.attributes.uv).toBeDefined();
    } finally {
        disposeObjectTree(scene);
    }
});
