import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bodyBuildScale, createHumanMannequin, createPrintGeometry, disposeObjectTree } from './humanMannequin';

const isGarmentMesh = (object) => /^(garment|sleeve|collar)/.test(object.name) && object.name !== 'garment-print' || object.material?.name === 'cotton-jersey';

const applyGarmentStyle = (root, color) => {
    root.traverse((object) => {
        if (!object.isMesh || !isGarmentMesh(object)) return;
        object.userData.isGarmentFabric = true;
        object.material.color.set(color);
        object.material.roughness = .88;
        object.material.map = null;
        object.material.needsUpdate = true;
    });
};

const TorsoViewer = ({ rotation, shirtColor, designImage, placement, modelType = 'male', bodyBuild = 'regular', onModelStateChange }) => {
    const mountRef = useRef(null);
    const modelRef = useRef(null);
    const shirtColorRef = useRef(shirtColor);

    useEffect(() => {
        const mount = mountRef.current;
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(36, 1, .1, 100);
        const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        mount.appendChild(renderer.domElement);
        scene.add(new THREE.HemisphereLight('#fff5e9', '#697582', 1.5));
        const key = new THREE.DirectionalLight('#fff7ef', 2.5);
        key.position.set(-3, 4, 5);
        scene.add(key);
        const fill = new THREE.DirectionalLight('#dbe7ff', .9);
        fill.position.set(4, 2, -3);
        scene.add(fill);
        const model = new THREE.Group();
        modelRef.current = model;
        scene.add(model);
        const resize = () => {
            const { width, height } = mount.getBoundingClientRect();
            if (!width || !height) return;
            camera.aspect = width / height;
            // Fit the complete upper body even on portrait screens and side views.
            camera.position.set(0, .25, Math.max(6.6, 5.4 / camera.aspect));
            camera.lookAt(0, .15, 0);
            camera.updateProjectionMatrix();
            renderer.setSize(width, height, false);
        };
        const observer = new ResizeObserver(resize);
        observer.observe(mount);
        resize();
        let frame;
        const render = () => {
            renderer.render(scene, camera);
            frame = requestAnimationFrame(render);
        };
        render();
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
            renderer.dispose();
            renderer.domElement.remove();
            modelRef.current = null;
        };
    }, []);

    useEffect(() => {
        const root = modelRef.current;
        if (!root) return undefined;
        let cancelled = false;
        let fallback = createHumanMannequin(modelType);
        let importedModel;
        fallback.name = 'procedural-fallback';
        applyGarmentStyle(fallback, shirtColorRef.current);
        root.add(fallback);
        onModelStateChange?.('loading');
        new GLTFLoader().load(`/models/${modelType}-fitting-v1.glb`, (gltf) => {
            if (cancelled) {
                disposeObjectTree(gltf.scene);
                return;
            }
            importedModel = gltf.scene;
            importedModel.name = 'fitting-model-glb';
            applyGarmentStyle(importedModel, shirtColorRef.current);
            root.add(importedModel);
            root.remove(fallback);
            disposeObjectTree(fallback);
            fallback = null;
            onModelStateChange?.('ready');
        }, undefined, () => {
            if (!cancelled) onModelStateChange?.('fallback');
        });
        return () => {
            cancelled = true;
            if (fallback) {
                root.remove(fallback);
                disposeObjectTree(fallback);
            }
            if (importedModel) {
                root.remove(importedModel);
                disposeObjectTree(importedModel);
            }
        };
    }, [modelType, onModelStateChange]);

    useEffect(() => {
        const model = modelRef.current;
        model.rotation.x = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(rotation.x, -32, 32));
        model.rotation.y = THREE.MathUtils.degToRad(rotation.y);
    }, [rotation]);

    useEffect(() => {
        const model = modelRef.current;
        if (!model) return;
        const { width, depth } = bodyBuildScale(bodyBuild);
        // Keep garment, sleeves and print in one transform so body-shape changes never offset the artwork.
        model.scale.set(width, 1, depth);
    }, [bodyBuild]);

    useEffect(() => {
        shirtColorRef.current = shirtColor;
        if (modelRef.current) applyGarmentStyle(modelRef.current, shirtColor);
    }, [shirtColor]);

    useEffect(() => {
        if (!designImage) return undefined;
        const root = modelRef.current;
        let active = true;
        const material = new THREE.MeshStandardMaterial({
            transparent: true, roughness: .9, depthWrite: false,
            polygonOffset: true, polygonOffsetFactor: -1,
        });
        const print = new THREE.Mesh(createPrintGeometry(modelType, placement), material);
        print.name = 'garment-print';
        print.renderOrder = 1;
        root.add(print);
        let pendingTexture;
        const applyTexture = (texture) => {
            if (!active) { texture.dispose(); return; }
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.anisotropy = 4;
            const aspect = texture.image.width / texture.image.height;
            print.geometry.dispose();
            print.geometry = createPrintGeometry(modelType, placement, aspect);
            material.map = texture;
            material.needsUpdate = true;
        };
        print.visible = false;
        pendingTexture = new THREE.TextureLoader().load(designImage, (texture) => {
            if (active) print.visible = true;
            applyTexture(texture);
        });
        return () => {
            active = false;
            root.remove(print);
            disposeObjectTree(print);
            if (pendingTexture !== material.map) pendingTexture?.dispose();
        };
    }, [designImage, placement, modelType]);

    return <div ref={mountRef} className="torso-viewer" aria-hidden="true" />;
};

export default TorsoViewer;
