import { useEffect, useId, useRef, useState } from 'react';
import DesignArtwork from './DesignArtwork.jsx';
import ApparelArtwork from './ApparelArtwork.jsx';
import CapArtwork from './CapArtwork.jsx';
import PlainCaseArtwork from './PlainCaseArtwork.jsx';
import WorkspacePanelHeading from '../WorkspacePanelHeading';
import { casePlates } from '../../data/phonePackshots';
import { artworkCors } from '../../utils/artworkCors';

const DEFAULT_LAYER_STATE = { x: 0, y: 0, scale: 1, rotation: 0 };
const KEYRING_AUTO_FIT_MAX_SIZE = 310;
const KEYRING_AUTO_FIT_MARGIN = 18;

const getVisibleImageBounds = (image) => {
    const canvas = document.createElement('canvas');
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;

    if (!width || !height) {
        return null;
    }

    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d', { willReadFrequently: true });

    if (!context) {
        return null;
    }

    context.drawImage(image, 0, 0, width, height);

    const { data } = context.getImageData(0, 0, width, height);
    let top = height;
    let right = 0;
    let bottom = 0;
    let left = width;

    for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
            const alpha = data[(y * width + x) * 4 + 3];

            if (alpha > 8) {
                top = Math.min(top, y);
                right = Math.max(right, x);
                bottom = Math.max(bottom, y);
                left = Math.min(left, x);
            }
        }
    }

    if (left > right || top > bottom) {
        return null;
    }

    return {
        width: right - left + 1,
        height: bottom - top + 1,
    };
};

const ProductPreviewPanel = ({
    selectedCatalog,
    productPreviewClassName,
    phoneStageStyle,
    selectedPhoneModel,
    selectedPhoneRenderSpec,
    renderPhoneCamera,
    designLayers,
    layerStates,
    setLayerStates,
    activeLayerId,
    onSelectLayer,
    onRemoveLayer,
    onMoveLayer,
    activePrintAreaStyle,
    variantSelections,
    onPlacementChange,
}) => {
    const apparelClipId = useId().replace(/:/g, '');
    const isApparel = ['shirt', 'long-shirt', 'pants'].includes(selectedCatalog.previewShape);
    const plate = selectedCatalog.previewShape === 'phone' && casePlates.find(p => p.id === selectedPhoneModel?.value);
    const dragStateRef = useRef(null);
    const resizeStateRef = useRef(null);
    const layerDragRef = useRef(null);
    const [keyringFitSize, setKeyringFitSize] = useState(null);
    const frameRef = useRef(null);
    const stageRef = useRef(null);
    const [stageSize, setStageSize] = useState({ scale: 1, height: 500 });

    useEffect(() => {
        const frame = frameRef.current;
        const stage = stageRef.current;
        const resize = () => {
            if (!frame.clientWidth || !stage.offsetWidth) return;
            const scale = Math.min(1, frame.clientWidth / stage.offsetWidth);
            const height = stage.offsetHeight * scale;
            setStageSize((previous) => previous.scale === scale && previous.height === height ? previous : { scale, height });
        };
        const observer = new ResizeObserver(resize);
        observer.observe(frame);
        observer.observe(stage);
        resize();
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        setLayerStates((prev) => {
            const next = {};

            designLayers.forEach((layer) => {
                next[layer.layerId] = prev[layer.layerId] || layer.initialState || DEFAULT_LAYER_STATE;
            });

            return next;
        });
    }, [designLayers, setLayerStates]);

    useEffect(() => {
        const firstImageUrl = designLayers[0]?.design?.previewImageUrl;

        if (
            selectedCatalog.previewShape !== 'keyring' ||
            variantSelections?.shape !== 'auto-fit' ||
            !firstImageUrl
        ) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setKeyringFitSize(null);
            return;
        }

        let isMounted = true;
        let didRetryWithoutCors = false;
        const image = new Image();
        image.crossOrigin = artworkCors(firstImageUrl);

        image.onload = () => {
            if (!isMounted) {
                return;
            }

            let visibleBounds = null;

            try {
                visibleBounds = getVisibleImageBounds(image);
            } catch {
                visibleBounds = null;
            }

            const sourceWidth = visibleBounds?.width || image.naturalWidth || 1;
            const sourceHeight = visibleBounds?.height || image.naturalHeight || 1;
            const scale = KEYRING_AUTO_FIT_MAX_SIZE / Math.max(sourceWidth, sourceHeight);
            const artworkWidth = sourceWidth * scale;
            const artworkHeight = sourceHeight * scale;

            setKeyringFitSize({
                width: Math.round(artworkWidth + KEYRING_AUTO_FIT_MARGIN * 2),
                height: Math.round(artworkHeight + KEYRING_AUTO_FIT_MARGIN * 2),
            });
        };

        image.onerror = () => {
            if (!didRetryWithoutCors && image.crossOrigin === 'anonymous') {
                didRetryWithoutCors = true;
                image.crossOrigin = null;
                image.src = firstImageUrl;
                return;
            }

            if (isMounted) {
                setKeyringFitSize(null);
            }
        };
        image.src = firstImageUrl;

        return () => {
            isMounted = false;
        };
    }, [designLayers, selectedCatalog.previewShape, variantSelections?.shape]);

    const previewStageStyle = {
        ...phoneStageStyle,
        ...(keyringFitSize
            ? {
                  width: `${keyringFitSize.width}px`,
                  height: `${keyringFitSize.height}px`,
              }
            : {}),
    };

    const updateLayerState = (layerId, updater) => {
        setLayerStates((prev) => {
            const nextState = updater(prev[layerId] || DEFAULT_LAYER_STATE);
            return {
                ...prev,
                [layerId]: nextState,
            };
        });
    };

    const activeLayer = designLayers.find((layer) => layer.layerId === activeLayerId);
    const activeLayerState = activeLayer ? layerStates[activeLayer.layerId] || activeLayer.initialState || DEFAULT_LAYER_STATE : null;

    const resetActiveLayer = () => {
        if (activeLayer) {
            updateLayerState(activeLayer.layerId, () => DEFAULT_LAYER_STATE);
        }
    };

    const autoFitActiveLayer = () => {
        if (!activeLayer?.design?.previewImageUrl) {
            return;
        }

        const image = new Image();
        image.crossOrigin = artworkCors(activeLayer.design.previewImageUrl);
        image.onload = () => {
            let visibleBounds = null;
            try {
                visibleBounds = getVisibleImageBounds(image);
            } catch {
                visibleBounds = null;
            }
            const sourceWidth = visibleBounds?.width || image.naturalWidth || 1;
            const sourceHeight = visibleBounds?.height || image.naturalHeight || 1;
            const visibleRatio = Math.max(sourceWidth / (image.naturalWidth || sourceWidth), sourceHeight / (image.naturalHeight || sourceHeight));
            const fitScale = Math.min(2.5, Math.max(0.35, Number((0.86 / visibleRatio).toFixed(2))));

            updateLayerState(activeLayer.layerId, (prev) => ({
                ...prev,
                x: 0,
                y: 0,
                scale: fitScale,
                rotation: 0,
            }));
        };
        image.src = activeLayer.design.previewImageUrl;
    };

    const handleDesignPointerDown = (event, layerId) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        onSelectLayer(layerId);

        const layerState = layerStates[layerId] || DEFAULT_LAYER_STATE;
        dragStateRef.current = {
            pointerId: event.pointerId,
            layerId,
            startX: event.clientX,
            startY: event.clientY,
            initialX: layerState.x,
            initialY: layerState.y,
        };
    };

    const handleDesignPointerMove = (event) => {
        const dragState = dragStateRef.current;

        if (!dragState || dragState.pointerId !== event.pointerId) {
            return;
        }

        updateLayerState(dragState.layerId, (prev) => ({
            ...prev,
            x: dragState.initialX + (event.clientX - dragState.startX) / stageSize.scale,
            y: dragState.initialY + (event.clientY - dragState.startY) / stageSize.scale,
        }));
    };

    const handleDesignPointerEnd = (event) => {
        if (dragStateRef.current?.pointerId === event.pointerId) {
            dragStateRef.current = null;
        }
    };

    const handleResizePointerDown = (event, layerId, xDirection, yDirection) => {
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        onSelectLayer(layerId);

        const layerState = layerStates[layerId] || DEFAULT_LAYER_STATE;
        resizeStateRef.current = {
            pointerId: event.pointerId,
            layerId,
            startX: event.clientX,
            startY: event.clientY,
            initialScale: layerState.scale,
            xDirection,
            yDirection,
        };
    };

    const handleResizePointerMove = (event) => {
        const resizeState = resizeStateRef.current;

        if (!resizeState || resizeState.pointerId !== event.pointerId) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();
        const delta =
            (event.clientX - resizeState.startX) * resizeState.xDirection +
            (event.clientY - resizeState.startY) * resizeState.yDirection;

        updateLayerState(resizeState.layerId, (prev) => ({
            ...prev,
            scale: Math.min(4, Math.max(0.25, Number((resizeState.initialScale + delta / (220 * stageSize.scale)).toFixed(2)))),
        }));
    };

    const handleResizePointerEnd = (event) => {
        if (resizeStateRef.current?.pointerId === event.pointerId) {
            event.stopPropagation();
            resizeStateRef.current = null;
        }
    };

    return (
        <div className="product-custom-preview-card">
            <WorkspacePanelHeading title="상품 미리보기" description={selectedCatalog.description}>
                <span className="catalog-hint-badge">{selectedCatalog.providerHint}</span>
            </WorkspacePanelHeading>

            <div className="product-preview-box">
                {designLayers.length > 0 && (
                    <aside className="product-design-layer-panel">
                        <strong>적용된 디자인</strong>
                        <div className="product-design-layer-list">
                            {designLayers.map((layer, index) => (
                                <button
                                    key={layer.layerId}
                                    type="button"
                                    draggable
                                    className={`product-design-layer-item ${
                                        activeLayerId === layer.layerId ? 'active' : ''
                                    }`}
                                    onClick={() => onSelectLayer(layer.layerId)}
                                    onDragStart={(event) => {
                                        layerDragRef.current = layer.layerId;
                                        event.dataTransfer.effectAllowed = 'move';
                                        event.dataTransfer.setData('text/plain', layer.layerId);
                                    }}
                                    onDragOver={(event) => {
                                        event.preventDefault();
                                        event.dataTransfer.dropEffect = 'move';
                                    }}
                                    onDrop={(event) => {
                                        event.preventDefault();
                                        const sourceLayerId =
                                            layerDragRef.current || event.dataTransfer.getData('text/plain');

                                        if (sourceLayerId) {
                                            onMoveLayer(sourceLayerId, layer.layerId);
                                        }

                                        layerDragRef.current = null;
                                    }}
                                    onDragEnd={() => {
                                        layerDragRef.current = null;
                                    }}
                                >
                                    <span>{index + 1}</span>
                                    <img src={layer.design.previewImageUrl} alt={layer.design.title} />
                                    <em>{layer.design.title}</em>
                                    <div className="product-design-layer-actions">
                                        <b
                                            role="button"
                                            tabIndex={0}
                                            onClick={(event) => {
                                                event.stopPropagation();
                                                onRemoveLayer(layer.layerId);
                                            }}
                                            onKeyDown={(event) => {
                                                if (event.key === 'Enter' || event.key === ' ') {
                                                    event.preventDefault();
                                                    event.stopPropagation();
                                                    onRemoveLayer(layer.layerId);
                                                }
                                            }}
                                            aria-label={`${layer.design.title} 삭제`}
                                        >
                                            삭제
                                        </b>
                                    </div>
                                </button>
                            ))}
                        </div>
                        <p>드래그로 순서를 바꾸고, Delete 키로 선택한 디자인을 삭제할 수 있습니다.</p>
                        {activeLayer && activeLayerState && (
                            <div className="product-design-transform-panel">
                                <strong>선택 레이어 조정</strong>
                                <div className="product-design-transform-actions">
                                    <button type="button" onClick={autoFitActiveLayer}>자동 맞춤</button>
                                    <button type="button" onClick={resetActiveLayer}>초기화</button>
                                </div>
                                {(selectedCatalog.previewShape === 'shirt' || selectedCatalog.previewShape === 'long-shirt') && (
                                    <div className="product-design-surface-tabs" role="group" aria-label="인쇄 surface 선택">
                                        {[
                                            ['front-center', '앞면'],
                                            ['back-center', '뒷면'],
                                            ['left-sleeve', '왼팔'],
                                            ['right-sleeve', '오른팔'],
                                        ].map(([value, label]) => (
                                            <button
                                                key={value}
                                                type="button"
                                                className={variantSelections?.placement === value ? 'active' : ''}
                                                onClick={() => onPlacementChange?.(value)}
                                            >
                                                {label}
                                            </button>
                                        ))}
                                    </div>
                                )}
                                <label>
                                    가로 위치
                                    <input
                                        type="range"
                                        min="-120"
                                        max="120"
                                        value={activeLayerState.x}
                                        onChange={(event) => updateLayerState(activeLayer.layerId, (prev) => ({ ...prev, x: Number(event.target.value) }))}
                                    />
                                </label>
                                <label>
                                    세로 위치
                                    <input
                                        type="range"
                                        min="-120"
                                        max="120"
                                        value={activeLayerState.y}
                                        onChange={(event) => updateLayerState(activeLayer.layerId, (prev) => ({ ...prev, y: Number(event.target.value) }))}
                                    />
                                </label>
                                <label>
                                    크기 {activeLayerState.scale.toFixed(2)}
                                    <input
                                        type="range"
                                        min="0.25"
                                        max="4"
                                        step="0.05"
                                        value={activeLayerState.scale}
                                        onChange={(event) => updateLayerState(activeLayer.layerId, (prev) => ({ ...prev, scale: Number(event.target.value) }))}
                                    />
                                </label>
                                <label>
                                    회전 {activeLayerState.rotation}°
                                    <input
                                        type="range"
                                        min="-180"
                                        max="180"
                                        value={activeLayerState.rotation}
                                        onChange={(event) => updateLayerState(activeLayer.layerId, (prev) => ({ ...prev, rotation: Number(event.target.value) }))}
                                    />
                                </label>
                            </div>
                        )}
                    </aside>
                )}

                <div ref={frameRef} className="product-render-frame" style={{ height: stageSize.height }}>
                <div className="product-render-canvas" style={{ transform: `translateX(-50%) scale(${stageSize.scale})` }}>
                <div ref={stageRef} className={productPreviewClassName} style={previewStageStyle}>
                    {selectedCatalog.previewShape === 'phone' && (
                        <>
                            {plate ? <PlainCaseArtwork plate={plate} clear={variantSelections?.baseColor === 'clear'} /> : <>
                            <div className="phone-backplate" />
                            <div className="phone-case-shell" />
                            <div className="phone-soft-reflection" />
                            <div className="phone-case-rim" />
                            <span className="phone-side-button phone-side-button-left" />
                            <span className="phone-side-button phone-side-button-right" />
                            <div className="phone-bottom-ports">
                                <span />
                                <span />
                                <span className="phone-port-main" />
                                <span />
                                <span />
                            </div>
                            </>}
                            {variantSelections?.finish === 'magsafe' && (
                                <div className="phone-magsafe-mark" aria-hidden="true">
                                    <span className="phone-magsafe-ring" />
                                    <span className="phone-magsafe-stick" />
                                </div>
                            )}
                            {plate ? <PlainCaseArtwork plate={plate} camera /> : renderPhoneCamera(selectedPhoneModel?.layout, selectedPhoneRenderSpec.camera)}
                        </>
                    )}
                    {selectedCatalog.previewShape === 'cap' && <CapArtwork />}
                    {isApparel && <ApparelArtwork clipId={apparelClipId}
                        trousers={selectedCatalog.previewShape === 'pants'}
                        longSleeve={selectedCatalog.previewShape === 'long-shirt'}
                        placement={variantSelections?.placement} />}
                    <div style={isApparel ? { position: 'absolute', inset: 0, clipPath: `url(#${apparelClipId})` } : { display: 'contents' }}>
                    {/* handlers below close over drag/resize refs but only read .current inside their own callbacks, not during render */}
                    {/* eslint-disable-next-line react-hooks/refs */}
                    {designLayers.map((layer) => {
                        const layerState = layerStates[layer.layerId] || layer.initialState || DEFAULT_LAYER_STATE;
                        const isActive = activeLayerId === layer.layerId;

                        return (
                            <div
                                key={layer.layerId}
                                className={`product-design-overlay ${
                                    selectedCatalog.id === 'phone-case' ? 'product-design-overlay-phone-full' : ''
                                } ${
                                    selectedCatalog.previewShape === 'shirt' ||
                                    selectedCatalog.previewShape === 'long-shirt'
                                        ? 'product-design-overlay-apparel-full'
                                        : ''
                                } ${
                                    selectedCatalog.previewShape === 'keyring'
                                        ? 'product-design-overlay-keyring-full'
                                        : ''
                                } ${isActive ? 'active' : ''}`}
                                style={activePrintAreaStyle}
                                onPointerDown={(event) => handleDesignPointerDown(event, layer.layerId)}
                                onPointerMove={handleDesignPointerMove}
                                onPointerUp={handleDesignPointerEnd}
                                onPointerCancel={handleDesignPointerEnd}
                            >
                                <div
                                    className="product-design-overlay-content"
                                    style={{
                                        transform: `translate(${layerState.x}px, ${layerState.y}px) rotate(${layerState.rotation || 0}deg) scale(${layerState.scale})`,
                                        '--resize-handle-scale': `${Number((1 / (layerState.scale * stageSize.scale)).toFixed(3))}`,
                                    }}
                                >
                                    <DesignArtwork
                                        src={layer.design.previewImageUrl}
                                        title={layer.design.title}
                                    >
                                    {isActive &&
                                        [
                                            ['top-left', -1, -1],
                                            ['top-right', 1, -1],
                                            ['bottom-left', -1, 1],
                                            ['bottom-right', 1, 1],
                                        ].map(([position, xDirection, yDirection]) => (
                                            <span
                                                key={position}
                                                className={`product-design-resize-handle ${position}`}
                                                onPointerDown={(event) =>
                                                    handleResizePointerDown(
                                                        event,
                                                        layer.layerId,
                                                        xDirection,
                                                        yDirection
                                                    )
                                                }
                                                onPointerMove={handleResizePointerMove}
                                                onPointerUp={handleResizePointerEnd}
                                                onPointerCancel={handleResizePointerEnd}
                                                aria-label="디자인 크기 조절"
                                                role="button"
                                                tabIndex={0}
                                                onKeyDown={(event) => {
                                                    if (!['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].includes(event.key)) return;
                                                    event.preventDefault();
                                                    event.stopPropagation();
                                                    const step = ['ArrowUp', 'ArrowRight'].includes(event.key) ? 0.05 : -0.05;
                                                    updateLayerState(layer.layerId, (prev) => ({ ...prev, scale: Math.min(4, Math.max(0.25, Number((prev.scale + step).toFixed(2)))) }));
                                                }}
                                            />
                                        ))}
                                    </DesignArtwork>
                                </div>
                            </div>
                        );
                    })}
                    </div>
                </div>
                </div>
                </div>
            </div>
        </div>
    );
};

export default ProductPreviewPanel;
