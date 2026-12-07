import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { getProducts } from '../api/productApi';
import TorsoViewer from '../components/test3d/TorsoViewer.jsx';
import { normalizeBodyBuild, normalizeModelType } from '../components/test3d/humanMannequin';
import './Test3dPage.css';

const PRESETS = [
    { key: 'studio', label: 'Studio', note: '상품 상세 페이지에 어울리는 정돈된 무드' },
    { key: 'editorial', label: 'Editorial', note: '착용샷처럼 보이는 따뜻한 에디토리얼 무드' },
    { key: 'night', label: 'Night', note: '브랜드 캠페인에 어울리는 대비감 있는 무드' },
];

const SHIRT_COLORS = [
    { key: 'white', label: 'White', value: '#f8fafc' },
    { key: 'black', label: 'Black', value: '#18202c' },
    { key: 'cobalt', label: 'Cobalt', value: '#3458e8' },
    { key: 'coral', label: 'Coral', value: '#f06a53' },
];

const PLACEMENTS = [
    { key: 'front', label: '앞면 중앙' },
    { key: 'left', label: '왼쪽 가슴' },
    { key: 'right', label: '오른쪽 가슴' },
    { key: 'back', label: '뒷면 중앙' },
];

const BODY_BUILDS = [
    { key: 'slim', label: '마름' },
    { key: 'regular', label: '평균' },
    { key: 'curvy', label: '통통' },
];

const POSE_PRESETS = [
    { key: 'front', label: '정면', note: '기본 상품 컷', rotation: { x: -4, y: -8 } },
    { key: 'three-quarter', label: '45도', note: '어깨와 소매가 보이는 컷', rotation: { x: -6, y: -32 } },
    { key: 'side', label: '측면', note: '옆선과 소매 확인', rotation: { x: -4, y: -76 } },
    { key: 'back', label: '후면', note: '뒷면 그래픽 확인', rotation: { x: -4, y: -168 } },
];

const TEST3D_DRAFT_STORAGE_KEY = 'goodsboys:test3d-preview';
const MODEL_ASSET_VERSION = 'fitting-v1';

const readSavedDraft = () => {
    try {
        const draft = JSON.parse(localStorage.getItem(TEST3D_DRAFT_STORAGE_KEY));
        return draft && typeof draft === 'object' ? draft : {};
    } catch {
        return {};
    }
};

const hasKey = (items, value) => items.some((item) => item.key === value);
const savedSettings = (settings) => JSON.stringify({
    modelAssetVersion: MODEL_ASSET_VERSION,
    modelType: normalizeModelType(settings.modelType),
    bodyBuild: normalizeBodyBuild(settings.bodyBuild),
    productId: String(settings.productId || ''),
    preset: hasKey(PRESETS, settings.preset) ? settings.preset : 'studio',
    shirtColor: hasKey(SHIRT_COLORS, settings.shirtColor) ? settings.shirtColor : 'white',
    placement: hasKey(PLACEMENTS, settings.placement) ? settings.placement : 'front',
    size: ['S', 'M', 'L', 'XL', '2XL'].includes(settings.size) ? settings.size : 'M',
    rotation: Number.isFinite(settings.rotation?.x) && Number.isFinite(settings.rotation?.y)
        ? settings.rotation : POSE_PRESETS[0].rotation,
    pose: hasKey(POSE_PRESETS, settings.pose) ? settings.pose : 'front',
    designImage: typeof settings.designImage === 'string' ? settings.designImage : null,
    shirtImage: typeof settings.shirtImage === 'string' ? settings.shirtImage : null,
    splineUrl: typeof settings.splineUrl === 'string' ? settings.splineUrl : '',
});

const readImageFile = (file, onLoad) => {
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => onLoad(String(reader.result));
    reader.readAsDataURL(file);
};

const isTshirtProduct = (product) => {
    const searchable = `${product?.name || ''} ${product?.categoryName || ''} ${product?.description || ''}`;
    if ([2, 910001].includes(Number(product?.productId))) return true;
    return /(티셔츠|반팔|t-shirt|tshirt|tee)/i.test(searchable);
};

const isShortSleeveTshirt = (product) => {
    if (!isTshirtProduct(product)) return false;

    const searchable = `${product?.name || ''} ${product?.categoryName || ''} ${product?.description || ''}`;
    return !/(긴팔|long\s*sleeve)/i.test(searchable);
};

const Test3dPage = () => {
    const stageRef = useRef(null);
    const dragRef = useRef(null);
    const [savedDraft] = useState(readSavedDraft);
    const [preset, setPreset] = useState(() => hasKey(PRESETS, savedDraft.preset) ? savedDraft.preset : 'studio');
    const [modelType, setModelType] = useState(() => normalizeModelType(savedDraft.modelType));
    const [bodyBuild, setBodyBuild] = useState(() => normalizeBodyBuild(savedDraft.bodyBuild));
    const [shirtColor, setShirtColor] = useState(() => hasKey(SHIRT_COLORS, savedDraft.shirtColor) ? savedDraft.shirtColor : 'white');
    const [placement, setPlacement] = useState(() => hasKey(PLACEMENTS, savedDraft.placement) ? savedDraft.placement : 'front');
    const [size, setSize] = useState(() => ['S', 'M', 'L', 'XL', '2XL'].includes(savedDraft.size) ? savedDraft.size : 'M');
    const [rotation, setRotation] = useState(() => Number.isFinite(savedDraft.rotation?.x) && Number.isFinite(savedDraft.rotation?.y) ? savedDraft.rotation : POSE_PRESETS[0].rotation);
    const [pose, setPose] = useState(() => hasKey(POSE_PRESETS, savedDraft.pose) ? savedDraft.pose : 'front');
    const [designImage, setDesignImage] = useState(() => typeof savedDraft.designImage === 'string' ? savedDraft.designImage : null);
    const [shirtImage, setShirtImage] = useState(() => typeof savedDraft.shirtImage === 'string' ? savedDraft.shirtImage : null);
    const [splineUrl, setSplineUrl] = useState(() => typeof savedDraft.splineUrl === 'string' ? savedDraft.splineUrl : '');
    const [previewMode, setPreviewMode] = useState('mockup');
    const [modelState, setModelState] = useState('loading');
    const [selectedProductId, setSelectedProductId] = useState(() => String(savedDraft.productId || ''));
    const [savedConfiguration, setSavedConfiguration] = useState(() => savedSettings(savedDraft));
    const inertiaFrameRef = useRef(null);

    const productQuery = useQuery({
        queryKey: ['test3d-products'],
        queryFn: getProducts,
        staleTime: 60 * 1000,
    });
    const tshirtProducts = (productQuery.data?.data || []).filter(isShortSleeveTshirt);
    const activeProductId = tshirtProducts.some((product) => String(product.productId) === selectedProductId)
        ? selectedProductId : String(tshirtProducts[0]?.productId || selectedProductId);
    const selectedProduct = tshirtProducts.find((product) => String(product.productId) === activeProductId);

    const selectedPreset = PRESETS.find((item) => item.key === preset) || PRESETS[0];
    const selectedColor = SHIRT_COLORS.find((item) => item.key === shirtColor) || SHIRT_COLORS[0];
    const currentConfiguration = savedSettings({
        modelType, bodyBuild, productId: selectedProductId, preset, shirtColor, placement, size,
        rotation, pose, designImage, shirtImage, splineUrl,
    });
    const isAdded = savedConfiguration === currentConfiguration;

    const handleSave3dDraft = () => {
        const draft = {
            version: 3,
            modelAssetVersion: MODEL_ASSET_VERSION,
            modelType,
            bodyBuild,
            savedAt: new Date().toISOString(),
            productId: activeProductId,
            preset,
            shirtColor,
            placement,
            size,
            rotation,
            pose,
            designImage,
            shirtImage,
            splineUrl,
        };

        try {
            localStorage.setItem(TEST3D_DRAFT_STORAGE_KEY, JSON.stringify(draft));
            setSavedConfiguration(currentConfiguration);
        } catch {
            window.alert('이미지가 너무 커서 3D 설정을 저장하지 못했습니다. 이미지 크기를 줄인 뒤 다시 시도해 주세요.');
        }
    };

    useEffect(() => () => {
        if (inertiaFrameRef.current) cancelAnimationFrame(inertiaFrameRef.current);
    }, []);

    const stopInertia = () => {
        if (inertiaFrameRef.current) {
            cancelAnimationFrame(inertiaFrameRef.current);
            inertiaFrameRef.current = null;
        }
    };

    const startInertia = ({ yaw, pitch }) => {
        const velocity = { yaw, pitch };
        const tick = () => {
            velocity.yaw *= 0.94;
            velocity.pitch *= 0.94;

            if (Math.max(Math.abs(velocity.yaw), Math.abs(velocity.pitch)) < 0.08) {
                inertiaFrameRef.current = null;
                return;
            }

            setRotation((current) => ({
                y: current.y + velocity.yaw,
                x: Math.max(-32, Math.min(32, current.x + velocity.pitch)),
            }));
            inertiaFrameRef.current = requestAnimationFrame(tick);
        };

        inertiaFrameRef.current = requestAnimationFrame(tick);
    };

    const handlePointerDown = (event) => {
        if (previewMode !== 'mockup') return;

        stopInertia();
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            lastX: event.clientX,
            lastY: event.clientY,
            startRotation: rotation,
            velocityYaw: 0,
            velocityPitch: 0,
        };
    };

    const handlePointerMove = (event) => {
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== event.pointerId) return;

        const deltaX = event.clientX - drag.lastX;
        const deltaY = event.clientY - drag.lastY;
        drag.lastX = event.clientX;
        drag.lastY = event.clientY;
        drag.velocityYaw = deltaX * 0.55;
        drag.velocityPitch = -deltaY * 0.35;

        setRotation({
            y: drag.startRotation.y + (event.clientX - drag.startX) * 0.55,
            x: Math.max(-32, Math.min(32, drag.startRotation.x - (event.clientY - drag.startY) * 0.35)),
        });
        setPose('custom');
    };

    const handlePointerEnd = (event) => {
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== event.pointerId) return;

        dragRef.current = null;
        startInertia({ yaw: drag.velocityYaw, pitch: drag.velocityPitch });
    };

    const resetRotation = () => {
        stopInertia();
        handlePoseChange('front');
    };

    const handleImageUpload = (event, setter) => {
        readImageFile(event.target.files?.[0], setter);
        event.target.value = '';
    };

    const handlePresetChange = (nextPreset) => {
        setPreset(nextPreset);
    };

    const handlePoseChange = (nextPose) => {
        const nextPreset = POSE_PRESETS.find((item) => item.key === nextPose);
        if (!nextPreset) {
            return;
        }

        stopInertia();
        setPose(nextPose);
        setRotation(nextPreset.rotation);
    };

    const handleProductSelect = (product) => {
        setSelectedProductId(String(product.productId));
        setShirtImage(product.thumbnailUrl || null);
    };

    return (
        <div className={`test3d-page test3d-theme-${preset}`}>
            <header className="test3d-header">
                <Link to="/" className="test3d-brand" aria-label="GoodsBoys 홈으로">
                    <span className="test3d-brand-mark">G</span>
                    <span>GOODSBoys</span>
                </Link>
                <div className="test3d-header-meta">
                    <span>3D TORSO MANNEQUIN</span>
                    <span className="test3d-prototype-badge">TEST ROUTE</span>
                </div>
            </header>

            <main>
                <section className="test3d-hero">
                    <div className="test3d-copy">
                        <p className="test3d-kicker">OBJECT / 001 — SHORT SLEEVE</p>
                        <h1>토르소에 옷을 입히고<br /><em>모든 각도에서 확인하세요.</em></h1>
                        <p className="test3d-intro">
                            의류 디자인을 토르소에 적용하고, 마우스나 손가락으로 상하좌우를
                            드래그해 남성형·여성형 마네킹의 실루엣과 그래픽을 확인하는 화면입니다.
                        </p>
                        <div className="test3d-copy-actions">
                            <a href="#customize" className="test3d-primary-button">티셔츠 적용하기 <span>↘</span></a>
                            <Link to="/human-preview" className="test3d-caption">새 인체 모델 비교하기 ↗</Link>
                            <span className="test3d-caption">이미지 업로드 후 바로 반영됩니다</span>
                        </div>
                    </div>

                    <div className="test3d-status-card" aria-live="polite">
                        <span className="test3d-live-dot" />
                        <div>
                            <strong>LIVE PREVIEW</strong>
                            <p>{modelType === 'female' ? '여성형' : '남성형'} · {BODY_BUILDS.find((item) => item.key === bodyBuild)?.label} · {selectedPreset.label} · {selectedColor.label} · {PLACEMENTS.find((item) => item.key === placement)?.label} · {size}</p>
                        </div>
                    </div>
                </section>

                <section className="test3d-workspace" id="customize">
                    <div className="test3d-stage-panel">
                        <div className="test3d-stage-toolbar">
                            <div>
                                <p className="test3d-overline">PRODUCT VISUALIZER</p>
                                <h2>{selectedProduct?.name || '반팔 티셔츠 / Apparel Fit'}</h2>
                            </div>
                            <div className="test3d-mode-toggle" role="group" aria-label="미리보기 방식">
                                <button type="button" className={previewMode === 'mockup' ? 'active' : ''} onClick={() => setPreviewMode('mockup')}>3D Model</button>
                                <button type="button" className={previewMode === 'spline' ? 'active' : ''} onClick={() => setPreviewMode('spline')}>Spline</button>
                            </div>
                            <button type="button" className="test3d-reset-button" onClick={resetRotation}>정면</button>
                        </div>

                        <div className="test3d-fitting-toolbar">
                            <div className="test3d-fitting-options" role="group" aria-label="피팅 모델 선택">
                                {[{ key: 'male', label: '남성형' }, { key: 'female', label: '여성형' }].map((model) => (
                                    <button type="button" key={model.key} aria-pressed={modelType === model.key}
                                        disabled={previewMode !== 'mockup'}
                                        onClick={() => setModelType(model.key)}>
                                        {model.label}
                                    </button>
                                ))}
                            </div>
                            <div className="test3d-fitting-options test3d-build-options" role="group" aria-label="체형 선택">
                                {BODY_BUILDS.map((build) => (
                                    <button type="button" key={build.key} aria-pressed={bodyBuild === build.key}
                                        disabled={previewMode !== 'mockup'}
                                        onClick={() => setBodyBuild(build.key)}>
                                        {build.label}
                                    </button>
                                ))}
                            </div>
                            <p>{previewMode === 'spline' ? '외부 Spline 씬은 모델 선택이 적용되지 않습니다.' : '생성한 GLB 피팅 마네킹 · 실제 치수 피팅 전 미리보기'}</p>
                        </div>

                        {previewMode === 'spline' ? (
                            <div className="test3d-spline-shell">
                                {splineUrl ? (
                                    <iframe title="Spline 3D product preview" src={splineUrl} allow="fullscreen" />
                                ) : (
                                    <div className="test3d-spline-empty">
                                        <span className="test3d-spline-icon">✦</span>
                                        <strong>Spline 씬을 연결하세요</strong>
                                        <p>오른쪽 설정 패널에 Spline 공개 URL을 붙여 넣으면 이 영역에 표시됩니다.</p>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div
                                ref={stageRef}
                                className="test3d-stage"
                                onPointerDown={handlePointerDown}
                                onPointerMove={handlePointerMove}
                                onPointerUp={handlePointerEnd}
                                onPointerCancel={handlePointerEnd}
                                role="img"
                                aria-label={`의류 디자인용 ${BODY_BUILDS.find((item) => item.key === bodyBuild)?.label} 체형 3D 토르소. 드래그해서 상하좌우로 회전할 수 있습니다.`}
                            >
                                <div className="test3d-stage-grid" />
                                <div className="test3d-stage-note">DRAG TO ROTATE <span>↕ ↔</span></div>
                                <TorsoViewer
                                    modelType={modelType}
                                    bodyBuild={bodyBuild}
                                    rotation={rotation}
                                    shirtColor={selectedColor.value}
                                    designImage={designImage}
                                    placement={placement}
                                    onModelStateChange={setModelState}
                                />
                                <span className="test3d-axis axis-x">X</span>
                                <span className="test3d-axis axis-y">Y</span>
                                <span className="test3d-axis axis-z">Z</span>
                            </div>
                        )}

                        <div className="test3d-stage-footer">
                            <span>YAW <strong>{Math.round(rotation.y)}°</strong></span>
                            <span>PITCH <strong>{rotation.x > 0 ? '+' : ''}{Math.round(rotation.x)}°</strong></span>
                            <span>ASSET <strong>{selectedProduct ? 'SHORT SLEEVE TEE' : 'BASE MOCKUP'}</strong></span>
                            <span>STATUS <strong className={modelState === 'fallback' ? 'is-fallback' : modelState === 'loading' ? 'is-loading' : 'is-ready'}>{modelState === 'fallback' ? 'FALLBACK' : modelState === 'loading' ? 'LOADING' : 'GLB READY'}</strong></span>
                        </div>
                        <p className="test3d-fitting-notice">두 가지 대표 체형의 시각 미리보기입니다. 사이즈 선택은 저장용이며 실제 치수·착용감이나 원단 물리 시뮬레이션을 제공하지 않습니다.</p>
                    </div>

                    <aside className="test3d-controls" aria-label="티셔츠 미리보기 설정">
                        <div className="test3d-control-section test3d-source-section">
                            <p className="test3d-overline">01 / GOODSBOYS DATA</p>
                            <div className="test3d-source-heading">
                                <strong>반팔 티셔츠 선택</strong>
                                <span>{productQuery.isLoading ? '불러오는 중' : `${tshirtProducts.length}개 상품`}</span>
                            </div>
                            <div className="test3d-product-list">
                                {tshirtProducts.length > 0 ? tshirtProducts.map((product) => (
                                    <button type="button" key={product.productId} className={activeProductId === String(product.productId) ? 'active' : ''} onClick={() => handleProductSelect(product)}>
                                        <span className="test3d-product-thumb">
                                            {product.thumbnailUrl && <img src={product.thumbnailUrl} alt="" onError={(event) => { event.currentTarget.style.display = 'none'; event.currentTarget.nextElementSibling.style.display = 'inline'; }} />}
                                            <span style={{ display: product.thumbnailUrl ? 'none' : 'inline' }}>TEE</span>
                                        </span>
                                        <span className="test3d-product-copy"><strong>{product.name}</strong><small>{Number(product.salePrice || 0).toLocaleString()}원 · 상품 #{product.productId}</small></span>
                                        <span className="test3d-check">{activeProductId === String(product.productId) ? '✓' : '＋'}</span>
                                    </button>
                                )) : (
                                    <p className="test3d-source-empty">상품 API에 티셔츠가 없습니다. 아래 이미지 업로드로 테스트할 수 있습니다.</p>
                                )}
                            </div>
                            {selectedProduct && <p className="test3d-source-selected">현재 상품: {selectedProduct.name}</p>}
                        </div>

                        <div className="test3d-control-section">
                            <p className="test3d-overline">02 / SCENE MOOD</p>
                            <div className="test3d-preset-list">
                                {PRESETS.map((item) => (
                                    <button type="button" key={item.key} className={preset === item.key ? 'active' : ''} onClick={() => handlePresetChange(item.key)}>
                                        <span className="test3d-preset-index">0{PRESETS.indexOf(item) + 1}</span>
                                        <span><strong>{item.label}</strong><small>{item.note}</small></span>
                                        <span className="test3d-arrow">↗</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="test3d-control-section">
                            <p className="test3d-overline">03 / POSE PRESET</p>
                            <div className="test3d-pose-list">
                                {POSE_PRESETS.map((item) => (
                                    <button
                                        type="button"
                                        key={item.key}
                                        className={pose === item.key ? 'active' : ''}
                                        onClick={() => handlePoseChange(item.key)}
                                    >
                                        <strong>{item.label}</strong>
                                        <small>{item.note}</small>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="test3d-control-section">
                            <p className="test3d-overline">04 / ACTUAL TEE ASSET</p>
                            <label className="test3d-upload-box">
                                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => handleImageUpload(event, setShirtImage)} />
                                <span className="test3d-upload-icon">＋</span>
                                <strong>{shirtImage ? '티셔츠 이미지 교체' : '실제 반팔 티셔츠 업로드'}</strong>
                                <small>참고 이미지로 저장됩니다. 인쇄할 이미지는 아래 그래픽 업로드를 사용하세요.</small>
                            </label>
                            {shirtImage && <img className="test3d-reference-image" src={shirtImage} alt="티셔츠 참고 이미지" />}
                            {shirtImage && <button type="button" className="test3d-remove-button" onClick={() => setShirtImage(null)}>업로드 이미지 제거</button>}
                        </div>

                        <div className="test3d-control-section">
                            <p className="test3d-overline">05 / PRINT DESIGN</p>
                            <label className="test3d-file-row">
                                <span>그래픽 이미지</span>
                                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => handleImageUpload(event, setDesignImage)} />
                                <span className="test3d-file-button">{designImage ? '교체' : '업로드'}</span>
                            </label>
                            <div className="test3d-color-row">
                                {SHIRT_COLORS.map((color) => (
                                    <button type="button" key={color.key} title={`${color.label} 색상`} aria-label={`${color.label} 색상`} className={shirtColor === color.key ? 'active' : ''} onClick={() => setShirtColor(color.key)}>
                                        <span style={{ background: color.value }} />
                                    </button>
                                ))}
                            </div>
                            <div className="test3d-select-row">
                                <label>인쇄 위치<select value={placement} onChange={(event) => setPlacement(event.target.value)}>{PLACEMENTS.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}</select></label>
                                <label>사이즈<select value={size} onChange={(event) => setSize(event.target.value)}>{['S', 'M', 'L', 'XL', '2XL'].map((item) => <option key={item}>{item}</option>)}</select></label>
                            </div>
                        </div>

                        <div className="test3d-control-section test3d-spline-control">
                            <p className="test3d-overline">06 / SPLINE SCENE URL</p>
                            <input type="url" value={splineUrl} onChange={(event) => setSplineUrl(event.target.value)} placeholder="https://my.spline.design/..." />
                            <small>Spline 공개 URL을 넣고 위에서 Spline 모드로 전환하세요.</small>
                        </div>

                        <button type="button" className={`test3d-add-button ${isAdded ? 'added' : ''}`} onClick={handleSave3dDraft}>
                            {isAdded ? '✓ 미리보기 설정 저장됨' : '이 설정으로 미리보기 저장'} <span>↗</span>
                        </button>
                        {isAdded && (
                            <Link className="test3d-custom-link" to="/custom/product?source=3d">
                                상품 커스텀에서 이어서 작업하기 ↗
                            </Link>
                        )}
                    </aside>
                </section>

                <section className="test3d-bottom-section">
                    <div>
                        <p className="test3d-overline">CURRENT STATE</p>
                        <h2>상품 상세 페이지에 넣을<br /><em>시각 언어를 먼저 확인합니다.</em></h2>
                    </div>
                    <div className="test3d-state-grid">
                        <div><span>PRESET</span><strong>{selectedPreset.label}</strong></div>
                        <div><span>PRODUCT</span><strong>{shirtImage ? '내 티셔츠 이미지' : 'Basic Tee'}</strong></div>
                        <div><span>PRINT</span><strong>{designImage ? '내 그래픽' : '무지'}</strong></div>
                        <div><span>MODEL</span><strong>{modelType === 'female' ? '여성형' : '남성형'} / {BODY_BUILDS.find((item) => item.key === bodyBuild)?.label}</strong></div>
                    </div>
                </section>
            </main>

            <div className="test3d-floating-nav" aria-label="테스트 페이지 바로가기">
                <span>PROTOTYPE</span>
                {PRESETS.map((item) => <button type="button" key={item.key} className={preset === item.key ? 'active' : ''} onClick={() => handlePresetChange(item.key)}>{item.label}</button>)}
            </div>
        </div>
    );
};

export default Test3dPage;
