import * as THREE from 'three';

// Half-width and depth are independent: an oval ribcage, not a cylinder.
const PROFILES = {
    male: [
        [-1.55, .69, .31], [-1.15, .73, .33], [-.45, .64, .30],
        [.25, .77, .35], [.75, .84, .34], [1.08, .83, .29],
        [1.27, .62, .25], [1.46, .27, .22],
    ],
    female: [
        [-1.55, .75, .33], [-1.15, .76, .34], [-.45, .55, .27],
        [.25, .66, .32], [.75, .72, .33], [1.08, .73, .27],
        [1.27, .54, .23], [1.46, .24, .20],
    ],
};

export const normalizeModelType = (value) => value === 'female' ? 'female' : 'male';

const BODY_BUILD_SCALES = {
    slim: { width: .9, depth: .86 },
    regular: { width: 1, depth: 1 },
    curvy: { width: 1.13, depth: 1.17 },
};

export const normalizeBodyBuild = (value) => Object.hasOwn(BODY_BUILD_SCALES, value) ? value : 'regular';

export const bodyBuildScale = (value) => BODY_BUILD_SCALES[normalizeBodyBuild(value)];

export function bodySection(modelType, y, clothed = true) {
    const profile = PROFILES[normalizeModelType(modelType)];
    const upper = profile.findIndex((point) => point[0] >= y);
    const a = profile[upper < 0 ? profile.length - 1 : Math.max(0, upper - 1)];
    const b = profile[upper < 0 ? profile.length - 1 : upper];
    const t = THREE.MathUtils.clamp((y - a[0]) / (b[0] - a[0] || 1), 0, 1);
    const previous = profile[Math.max(0, upper - 2)] || a;
    const next = profile[Math.min(profile.length - 1, upper + 1)] || b;
    const interpolate = (axis) => {
        const span = b[0] - a[0];
        const startSlope = (b[axis] - previous[axis]) / (b[0] - previous[0] || 1);
        const endSlope = (next[axis] - a[axis]) / (next[0] - a[0] || 1);
        return (2 * t ** 3 - 3 * t ** 2 + 1) * a[axis]
            + (t ** 3 - 2 * t ** 2 + t) * span * startSlope
            + (-2 * t ** 3 + 3 * t ** 2) * b[axis]
            + (t ** 3 - t ** 2) * span * endSlope;
    };
    const ease = clothed ? .055 : 0;
    return {
        width: interpolate(1) + ease,
        depth: interpolate(2) + ease,
    };
}

export function surfaceDepth(modelType, x, y, front = true, clothed = true) {
    const { width, depth } = bodySection(modelType, y, clothed);
    const radial = Math.sqrt(Math.max(0, 1 - (x / width) ** 2));
    const chest = front ? (normalizeModelType(modelType) === 'female' ? .07 : .025)
        * Math.exp(-(((y - .62) / .35) ** 2))
        * Math.exp(-(((Math.abs(x) - .28) / .23) ** 2)) : 0;
    return (front ? 1 : -1) * (depth * radial + chest * radial);
}

function gridGeometry(columns, rows, sample) {
    const positions = [], uvs = [], indices = [];
    for (let row = 0; row <= rows; row++) {
        for (let col = 0; col <= columns; col++) {
            const u = col / columns, v = row / rows;
            positions.push(...sample(u, v));
            uvs.push(u, v);
            if (row < rows && col < columns) {
                const a = row * (columns + 1) + col, b = a + columns + 1;
                indices.push(a, a + 1, b, a + 1, b + 1, b);
            }
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
}

export function createBodyGeometry(modelType, clothed = true) {
    return gridGeometry(80, 88, (u, v) => {
        const y = THREE.MathUtils.lerp(clothed ? -1.23 : -1.55, 1.46, v);
        const angle = u * Math.PI * 2;
        const x = Math.sin(angle) * bodySection(modelType, y, clothed).width;
        return [x, y, surfaceDepth(modelType, x, y, Math.cos(angle) >= 0, clothed)];
    });
}

export function createPrintGeometry(modelType, placement, aspect = 1) {
    const small = placement === 'left' || placement === 'right';
    const back = placement === 'back';
    const boxWidth = small ? .32 : .95, boxHeight = small ? .34 : 1.05;
    const width = Math.min(boxWidth, boxHeight * aspect);
    const height = width / aspect;
    // Left/right are the wearer's sides; back UVs face the rear camera.
    const centerX = placement === 'left' ? .34 : placement === 'right' ? -.34 : 0;
    const centerY = small ? .63 : .24;
    return gridGeometry(32, 40, (u, v) => {
        const x = centerX + (u - .5) * width * (back ? -1 : 1);
        const y = centerY + (v - .5) * height;
        return [x, y, surfaceDepth(modelType, x, y, !back) + (back ? -.008 : .008)];
    });
}

function limbGeometry(points, radii) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return gridGeometry(40, 44, (u, v) => {
        const center = curve.getPoint(v);
        const tangent = curve.getTangent(v).normalize();
        const across = new THREE.Vector3(0, 0, 1).cross(tangent).normalize();
        const segment = v * (radii.length - 1);
        const index = Math.min(Math.floor(segment), radii.length - 2);
        const radius = THREE.MathUtils.lerp(radii[index], radii[index + 1], segment - index);
        const angle = u * Math.PI * 2;
        center.addScaledVector(across, Math.sin(angle) * radius);
        center.z += Math.cos(angle) * radius * .88;
        return center.toArray();
    });
}

export function createHumanMannequin(modelType) {
    const female = normalizeModelType(modelType) === 'female';
    const shoulder = female ? .71 : .82;
    const group = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: '#c4a58e', roughness: .72, side: THREE.DoubleSide });
    const fabric = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: .88, side: THREE.DoubleSide });
    const add = (geometry, material, name) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = name;
        mesh.userData.isGarmentFabric = material === fabric;
        group.add(mesh);
        return mesh;
    };
    add(createBodyGeometry(modelType, false), skin, 'human-body');
    add(createBodyGeometry(modelType), fabric, 'garment-body');
    const neck = add(new THREE.CylinderGeometry(female ? .20 : .23, female ? .24 : .27, .52, 48), skin, 'neck');
    neck.position.y = 1.61;
    neck.scale.z = .83;
    const collar = add(new THREE.TorusGeometry(female ? .295 : .325, .023, 12, 64), fabric, 'collar');
    collar.rotation.x = Math.PI / 2;
    collar.scale.y = .80;
    collar.position.y = 1.46;
    [-1, 1].forEach((side) => {
        const p = (x, y, z = 0) => [side * x, y, z];
        const radius = female ? .205 : .235;
        add(limbGeometry([
            p(shoulder - .15, .86), p(shoulder + .27, .40),
            p(shoulder + .43, -.26), p(shoulder + .51, -.88, .05),
            p(shoulder + .53, -1.39, .10),
        ], [radius, radius * .97, radius * .77, radius * .75, radius * .47]), skin, `arm-${side}`);
        add(limbGeometry([
            p(shoulder - .19, .95), p(shoulder + .12, .72), p(shoulder + .29, .34),
        ], [radius + .08, radius + .075, radius + .06]), fabric, `sleeve-${side}`);
    });
    // ponytail: static, headless fitting mannequin; no cloth physics or photoreal asset is implied.
    return group;
}

export function disposeObjectTree(root) {
    const geometries = new Set(), materials = new Set(), textures = new Set();
    root.traverse((object) => {
        if (object.geometry) geometries.add(object.geometry);
        const list = Array.isArray(object.material) ? object.material : [object.material];
        list.filter(Boolean).forEach((material) => {
            materials.add(material);
            if (material.map && !material.map.userData.keepAlive) textures.add(material.map);
        });
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    textures.forEach((texture) => texture.dispose());
}
