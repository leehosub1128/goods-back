import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { disposeObjectTree, normalizeModelType } from './humanMannequin';

const ANGLES = { front: 0, quarter: Math.PI / 5, side: Math.PI / 2, back: Math.PI };

const HumanBaseViewer = ({ modelType, color, shirtColor, designImage, artworkTransform, onArtworkTransformChange, wireframe, autoRotate, cameraRequest, attempt, onStateChange }) => {
    const mountRef = useRef(null);
    const runtimeRef = useRef(null);
    const settingsRef = useRef({ color, shirtColor, designImage, artworkTransform, onArtworkTransformChange, wireframe, autoRotate, cameraRequest });
    const shirtTextureRef = useRef(null);
    const artworkRef = useRef(null);

    useEffect(() => {
        settingsRef.current = { color, shirtColor, designImage, artworkTransform, onArtworkTransformChange, wireframe, autoRotate, cameraRequest };
        runtimeRef.current?.style();
    }, [color, shirtColor, designImage, artworkTransform, onArtworkTransformChange, wireframe, autoRotate, cameraRequest]);

    useEffect(() => {
        runtimeRef.current?.setCamera(cameraRequest);
    }, [cameraRequest]);

    useEffect(() => {
        const mount = mountRef.current;
        let renderer;
        onStateChange({ phase: 'loading' });
        try {
            renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        } catch {
            onStateChange({ phase: 'error', message: '3D 화면을 시작할 수 없습니다. 브라우저의 하드웨어 가속 설정을 확인해 주세요.' });
            return undefined;
        }
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFShadowMap;
        mount.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(32, 1, .01, 30);
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.enablePan = false;
        controls.minDistance = .65;
        controls.maxDistance = 8;
        controls.minPolarAngle = Math.PI * .18;
        controls.maxPolarAngle = Math.PI * .8;
        controls.autoRotateSpeed = .75;
        scene.add(new THREE.HemisphereLight('#fff7eb', '#c7bbaa', 1.5));
        const key = new THREE.DirectionalLight('#fff5e6', 2);
        key.position.set(-2.5, 4, 3.5);
        key.castShadow = true;
        key.shadow.mapSize.set(1024, 1024);
        key.shadow.camera.left = key.shadow.camera.bottom = -2;
        key.shadow.camera.right = key.shadow.camera.top = 2;
        key.shadow.normalBias = .015;
        scene.add(key);
        const rim = new THREE.DirectionalLight('#e3eeff', 1.2);
        rim.position.set(2, 3, -3);
        scene.add(rim);
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: .18 }));
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -.006;
        floor.receiveShadow = true;
        scene.add(floor);
        const pedestal = new THREE.Mesh(
            new THREE.CylinderGeometry(.49, .51, .035, 64),
            new THREE.MeshStandardMaterial({ color: '#d5d5cf', roughness: .9 }),
        );
        pedestal.position.y = -.025;
        pedestal.receiveShadow = true;
        scene.add(pedestal);

        let active = true;
        let model;
        let bounds;
        let artworkDragPointerId = null;
        let artworkDragOffset = { x: 0, y: 0 };
        const raycaster = new THREE.Raycaster();
        const pointer = new THREE.Vector2();
        const getArtworkHit = (event) => {
            const print = model?.getObjectByName('shirt-print');
            if (!print) return null;
            const rect = renderer.domElement.getBoundingClientRect();
            pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
            raycaster.setFromCamera(pointer, camera);
            const hit = raycaster.intersectObject(print, false)[0];
            if (!hit?.uv || !hit.face) return null;
            const normal = hit.face.normal.clone().transformDirection(print.matrixWorld);
            return normal.dot(camera.position.clone().sub(hit.point).normalize()) > .05 ? hit : null;
        };
        const startArtworkDrag = (event) => {
            if (!settingsRef.current.onArtworkTransformChange) return;
            const hit = event.button === 0 ? getArtworkHit(event) : null;
            if (!hit) return;
            const transform = settingsRef.current.artworkTransform || { x: 0, y: 0 };
            artworkDragOffset = {
                x: hit.uv.x - (.5 + transform.x * 2.2 / 1024),
                y: hit.uv.y - (1 - (405 + transform.y * 2) / 1024),
            };
            artworkDragPointerId = event.pointerId;
            renderer.domElement.style.cursor = 'grabbing';
            renderer.domElement.setPointerCapture(event.pointerId);
            event.preventDefault();
            event.stopImmediatePropagation();
        };
        const moveArtwork = (event) => {
            if (event.pointerId !== artworkDragPointerId) return;
            const hit = getArtworkHit(event);
            if (hit?.uv) {
                const x = THREE.MathUtils.clamp(Math.round((hit.uv.x - artworkDragOffset.x - .5) * 1024 / 2.2), -100, 100);
                const y = THREE.MathUtils.clamp(Math.round(((1 - (hit.uv.y - artworkDragOffset.y)) * 1024 - 405) / 2), -100, 100);
                settingsRef.current.onArtworkTransformChange?.((current) => ({ ...current, x, y }));
            }
            event.preventDefault();
            event.stopImmediatePropagation();
        };
        const endArtworkDrag = (event) => {
            if (event.pointerId !== artworkDragPointerId) return;
            artworkDragPointerId = null;
            renderer.domElement.style.cursor = 'grab';
            event.preventDefault();
            event.stopImmediatePropagation();
        };
        const style = () => {
            const settings = settingsRef.current;
            controls.autoRotate = settings.autoRotate;
            if (!shirtTextureRef.current) {
                const canvas = document.createElement('canvas');
                canvas.width = canvas.height = 1024;
                const context = canvas.getContext('2d');
                context.clearRect(0, 0, canvas.width, canvas.height);
                shirtTextureRef.current = new THREE.CanvasTexture(canvas);
                shirtTextureRef.current.colorSpace = THREE.SRGBColorSpace;
                shirtTextureRef.current.flipY = false;
                shirtTextureRef.current.anisotropy = renderer.capabilities.getMaxAnisotropy();
            }
            const texture = shirtTextureRef.current;
            const context = texture.image.getContext('2d');
            context.clearRect(0, 0, 1024, 1024);
            const artwork = settings.designImage ? artworkRef.current : null;
            if (artwork?.src !== settings.designImage) {
                artworkRef.current = null;
                if (settings.designImage) {
                    const image = new Image();
                    const nextArtwork = { src: settings.designImage, image };
                    artworkRef.current = nextArtwork;
                    image.onload = () => { if (artworkRef.current === nextArtwork) style(); };
                    image.src = settings.designImage;
                }
            }
            const image = artworkRef.current?.src === settings.designImage ? artworkRef.current?.image : null;
            const transform = settings.artworkTransform || { x: 0, y: 0, scale: 1, rotation: 0 };
            context.save();
            context.translate(512 + transform.x * 2.2, 405 + transform.y * 2);
            context.rotate(THREE.MathUtils.degToRad(transform.rotation));
            context.scale(transform.scale, transform.scale);
            if (image?.complete && image.naturalWidth) {
                const scale = Math.min(720 / image.naturalWidth, 700 / image.naturalHeight);
                const width = image.naturalWidth * scale;
                const height = image.naturalHeight * scale;
                context.drawImage(image, -width / 2, -height / 2, width, height);
            }
            context.restore();
            texture.needsUpdate = true;
            model?.traverse((object) => {
                if (!object.isMesh) return;
                const materials = Array.isArray(object.material) ? object.material : [object.material];
                materials.forEach((material) => {
                    material.wireframe = settings.wireframe;
                    if (object.name === 'shirt-print') {
                        object.visible = Boolean(image?.complete && image.naturalWidth);
                        material.color.set('#ffffff');
                        material.map = texture;
                        material.transparent = true;
                        material.depthWrite = false;
                        material.side = THREE.DoubleSide;
                        material.needsUpdate = true;
                    } else if (object.name === 'shirt-fitted') {
                        material.color.set(settings.shirtColor);
                        material.map = null;
                        material.side = THREE.DoubleSide;
                        material.needsUpdate = true;
                    } else {
                        material.color.set(settings.color);
                    }
                });
            });
        };
        const frameCamera = (request) => {
            if (!bounds) return;
            const framed = bounds.clone();
            if (request.framing === 'upper') framed.min.y = bounds.max.y - (bounds.max.y - bounds.min.y) * .47;
            if (request.framing === 'shirt') {
                const shirtBounds = new THREE.Box3().setFromObject(model.getObjectByName('shirt-fitted'));
                framed.min.y = shirtBounds.min.y - .03;
                framed.max.y = shirtBounds.max.y + .06;
            }
            const size = framed.getSize(new THREE.Vector3());
            const center = framed.getCenter(new THREE.Vector3());
            const halfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
            const distance = Math.max(size.y / (2 * halfFov), Math.max(size.x, size.z) / (2 * halfFov * camera.aspect)) * 1.18 + size.z / 2;
            const angle = ANGLES[request.view] ?? ANGLES.quarter;
            controls.target.copy(center);
            camera.position.set(center.x + Math.sin(angle) * distance, center.y + distance * .045, center.z + Math.cos(angle) * distance);
            camera.lookAt(center);
            controls.update();
        };
        const setCamera = (request) => {
            if (request.zoom) {
                const offset = camera.position.clone().sub(controls.target);
                const distance = THREE.MathUtils.clamp(offset.length() * request.zoom, controls.minDistance, controls.maxDistance);
                camera.position.copy(controls.target).add(offset.setLength(distance));
                controls.update();
            } else frameCamera(request);
        };
        runtimeRef.current = { style, setCamera };
        const resize = () => {
            const { width, height } = mount.getBoundingClientRect();
            if (!width || !height) return;
            camera.aspect = width / height;
            camera.updateProjectionMatrix();
            renderer.setSize(width, height, false);
            frameCamera(settingsRef.current.cameraRequest);
        };
        const observer = new ResizeObserver(resize);
        observer.observe(mount);
        resize();
        const contextLost = (event) => {
            event.preventDefault();
            active = false;
            renderer.setAnimationLoop(null);
            onStateChange({ phase: 'error', message: '그래픽 연결이 끊겼습니다. 다시 불러오기를 눌러 주세요.' });
        };
        renderer.domElement.addEventListener('webglcontextlost', contextLost);
        renderer.domElement.addEventListener('pointerdown', startArtworkDrag, true);
        renderer.domElement.addEventListener('pointermove', moveArtwork, true);
        renderer.domElement.addEventListener('pointerup', endArtworkDrag, true);
        renderer.domElement.addEventListener('pointercancel', endArtworkDrag, true);

        new GLTFLoader().load(`/models/blender-human/${normalizeModelType(modelType)}-base-v1.glb`, (gltf) => {
            if (!active) { disposeObjectTree(gltf.scene); return; }
            model = gltf.scene;
            let triangles = 0;
            let shirtTriangles = 0;
            model.traverse((object) => {
                if (!object.isMesh) return;
                object.castShadow = object.name !== 'shirt-print';
                object.receiveShadow = object.name !== 'shirt-print';
                const count = (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3;
                triangles += count;
                if (object.name === 'shirt-fitted') shirtTriangles += count;
            });
            const print = model.getObjectByName('shirt-print');
            if (print) print.renderOrder = 2;
            scene.add(model);
            bounds = new THREE.Box3().setFromObject(model);
            style();
            frameCamera(settingsRef.current.cameraRequest);
            onStateChange({ phase: 'ready', triangles, shirtTriangles });
        }, undefined, () => {
            if (active) onStateChange({ phase: 'error', message: '인체 모델을 불러오지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.' });
        });

        let previousTime;
        renderer.setAnimationLoop((time) => {
            const delta = previousTime === undefined ? 0 : Math.min((time - previousTime) / 1000, .1);
            previousTime = time;
            if (document.hidden) return;
            controls.update(delta);
            renderer.render(scene, camera);
        });
        return () => {
            active = false;
            runtimeRef.current = null;
            observer.disconnect();
            renderer.setAnimationLoop(null);
            renderer.domElement.removeEventListener('webglcontextlost', contextLost);
            renderer.domElement.removeEventListener('pointerdown', startArtworkDrag, true);
            renderer.domElement.removeEventListener('pointermove', moveArtwork, true);
            renderer.domElement.removeEventListener('pointerup', endArtworkDrag, true);
            renderer.domElement.removeEventListener('pointercancel', endArtworkDrag, true);
            controls.dispose();
            disposeObjectTree(scene);
            shirtTextureRef.current?.dispose();
            shirtTextureRef.current = null;
            artworkRef.current = null;
            key.shadow.dispose();
            renderer.dispose();
            renderer.domElement.remove();
        };
    }, [modelType, attempt, onStateChange]);

    return <div ref={mountRef} className="human-lab-canvas" aria-hidden="true" />;
};

export default HumanBaseViewer;
