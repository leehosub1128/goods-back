import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHumanMannequin } from '../src/components/test3d/humanMannequin.js';

const componentTypes = new Map([
    [Int8Array, 5120], [Uint8Array, 5121], [Int16Array, 5122],
    [Uint16Array, 5123], [Uint32Array, 5125], [Float32Array, 5126],
]);
const typeSizes = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

const pad = (bytes, fill = 0) => {
    const padding = (4 - bytes.length % 4) % 4;
    return padding ? Buffer.concat([bytes, Buffer.alloc(padding, fill)]) : bytes;
};

const minMax = (attribute) => {
    const min = Array(attribute.itemSize).fill(Infinity);
    const max = Array(attribute.itemSize).fill(-Infinity);
    for (let index = 0; index < attribute.count; index++) {
        for (let axis = 0; axis < attribute.itemSize; axis++) {
            const value = attribute.getComponent(index, axis);
            min[axis] = Math.min(min[axis], value);
            max[axis] = Math.max(max[axis], value);
        }
    }
    return { min, max };
};

const exportModel = async (modelType) => {
    const model = createHumanMannequin(modelType);
    const chunks = [], bufferViews = [], accessors = [], materials = [], meshes = [], nodes = [];
    const materialIndexes = new Map();
    let byteOffset = 0;
    const append = (array, target) => {
        const byteLength = array.byteLength;
        chunks.push(Buffer.from(array.buffer, array.byteOffset, byteLength));
        const index = bufferViews.push({ buffer: 0, byteOffset, byteLength, target }) - 1;
        byteOffset += byteLength;
        const padding = (4 - byteOffset % 4) % 4;
        if (padding) {
            chunks.push(Buffer.alloc(padding));
            byteOffset += padding;
        }
        return index;
    };
    const materialIndex = (material) => {
        if (materialIndexes.has(material)) return materialIndexes.get(material);
        const index = materials.push({
            name: material === model.getObjectByName('human-body').material ? 'skin' : 'cotton-jersey',
            pbrMetallicRoughness: {
                baseColorFactor: [material.color.r, material.color.g, material.color.b, material.opacity],
                metallicFactor: material.metalness,
                roughnessFactor: material.roughness,
            },
            doubleSided: material.side === 2,
        }) - 1;
        materialIndexes.set(material, index);
        return index;
    };
    model.traverse((object) => {
        if (!object.isMesh) return;
        const attributes = {};
        Object.entries(object.geometry.attributes).forEach(([name, attribute]) => {
            const componentType = componentTypes.get(attribute.array.constructor);
            const type = `VEC${attribute.itemSize}`;
            const view = append(attribute.array, 34962);
            const bounds = name === 'position' ? minMax(attribute) : {};
            attributes[name.toUpperCase() === 'UV' ? 'TEXCOORD_0' : name.toUpperCase()] = accessors.push({
                bufferView: view, componentType, count: attribute.count, type,
                ...bounds,
            }) - 1;
        });
        const index = object.geometry.index;
        const indexView = append(index.array, 34963);
        const indexAccessor = accessors.push({
            bufferView: indexView,
            componentType: componentTypes.get(index.array.constructor),
            count: index.count,
            type: 'SCALAR',
        }) - 1;
        const mesh = meshes.push({
            name: object.name,
            primitives: [{ attributes, indices: indexAccessor, material: materialIndex(object.material), mode: 4 }],
        }) - 1;
        nodes.push({
            name: object.name,
            mesh,
            translation: object.position.toArray(),
            rotation: object.quaternion.toArray(),
            scale: object.scale.toArray(),
        });
    });
    const binary = Buffer.concat(chunks);
    const json = {
        asset: { version: '2.0', generator: 'GoodsPang procedural fitting model exporter' },
        extras: { modelType, modelAssetVersion: 'fitting-v1' },
        scene: 0,
        scenes: [{ nodes: nodes.map((_, index) => index) }],
        nodes, meshes, materials,
        buffers: [{ byteLength: binary.length }], bufferViews, accessors,
    };
    const jsonBytes = pad(Buffer.from(JSON.stringify(json)), 0x20);
    const binaryBytes = pad(binary);
    const totalLength = 12 + 8 + jsonBytes.length + 8 + binaryBytes.length;
    const header = Buffer.alloc(12);
    header.writeUInt32LE(0x46546C67, 0);
    header.writeUInt32LE(2, 4);
    header.writeUInt32LE(totalLength, 8);
    const jsonChunk = Buffer.alloc(8);
    jsonChunk.writeUInt32LE(jsonBytes.length, 0);
    jsonChunk.writeUInt32LE(0x4E4F534A, 4);
    const binaryChunk = Buffer.alloc(8);
    binaryChunk.writeUInt32LE(binaryBytes.length, 0);
    binaryChunk.writeUInt32LE(0x004E4942, 4);
    const destination = resolve('public/models', `${modelType}-fitting-v1.glb`);
    await writeFile(destination, Buffer.concat([header, jsonChunk, jsonBytes, binaryChunk, binaryBytes]));
    console.log(`${destination}: ${totalLength} bytes`);
};

await mkdir(resolve('public/models'), { recursive: true });
await Promise.all(['male', 'female'].map(exportModel));
