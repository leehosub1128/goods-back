import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useTransition } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    Canvas,
    Circle,
    PencilBrush,
    Rect,
    StaticCanvas,
    Textbox,
    Triangle,
    FabricImage,
} from 'fabric';
import {
    MousePointer2,
    Pencil,
    Type,
    Square,
    Circle as CircleIcon,
    Triangle as TriangleIcon,
    ImagePlus,
    Trash2,
    Download,
    FolderOpen,
    Layers3,
    ChevronUp,
    ChevronDown,
    Undo2,
    Redo2,
    FilePlus2,
    Eraser,
    PaintBucket,
} from 'lucide-react';
import {
    createDesignDocument,
    deleteDesignDocument,
    getDesignDocument,
    getDesignDocuments,
    saveDesignVersion,
    uploadDesignImage,
} from '../api/designApi';
import { getProducts } from '../api/productApi';
import { useModal } from '../hooks/useModal.jsx';
import { getStoredUser, saveLoginRedirect } from '../utils/auth';
import { sanitizeTextValue } from '../utils/inputFilters';
import LayerPanel from '../components/design-custom/LayerPanel.jsx';
import SaveLoadPanel from '../components/design-custom/SaveLoadPanel.jsx';
import SaveNameDialog from '../components/design-custom/SaveNameDialog.jsx';
import './DesignCustomPage.css';
import './CustomWorkspace.css';
import CustomWorkspaceHeader from '../components/CustomWorkspaceHeader';
import WorkspacePanelHeading from '../components/WorkspacePanelHeading';
import { usePurchasedDesigns } from '../hooks/usePurchasedDesigns';
import { artworkCors } from '../utils/artworkCors';
import { selectVersion } from '../utils/designVersions';
import VersionBrowser from '../components/design-custom/VersionBrowser';
import CanvasBackdrop from '../components/design-custom/CanvasBackdrop';
import { fillDesignObject } from '../utils/fillDesignObject';
import { canvasContentBounds } from '../utils/artworkBounds';
import { VECTOR_EDITOR } from '../utils/vectorDesign';

const CANVAS_WIDTH = 860;
const CANVAS_HEIGHT = 560;
const CANVAS_HISTORY_LIMIT = 60;

const GOODS_TYPE_MATCHERS = {
    '폰케이스': ['phone-case', '폰케이스', '케이스'],
    '키링': ['keyring', '키링'],
    '그립톡': ['griptok', '그립톡'],
    '스티커': ['sticker', '스티커'],
    '티셔츠': ['t-shirt', '티셔츠', '반팔'],
    '모자': ['cap', '모자'],
    '가방': ['bag', '가방'],
};

const createObjectId = () =>
    `layer-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

const createDesignId = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }

    return `design-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
};

const readFileAsDataURL = (file) =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });

const createFabricImage = (dataUrl) =>
    new Promise((resolve, reject) => {
        const imageEl = new Image();
        if (artworkCors(dataUrl) === 'use-credentials') imageEl.crossOrigin = 'use-credentials';
        imageEl.onload = () => resolve(new FabricImage(imageEl));
        imageEl.onerror = reject;
        imageEl.src = dataUrl;
    });

const dataUrlToFile = async (dataUrl, fileName) => {
    const response = await fetch(dataUrl);
    const blob = await response.blob();

    return new File([blob], fileName, {
        type: blob.type || 'image/png',
    });
};

const cloneFabricObject = async (object) => {
    const cloneResult = object.clone(['customId', 'displayName']);

    if (cloneResult && typeof cloneResult.then === 'function') {
        return cloneResult;
    }

    return new Promise((resolve) => {
        object.clone((cloned) => resolve(cloned), ['customId', 'displayName']);
    });
};

const getDefaultDisplayName = (object) => {
    switch (object?.type) {
        case 'textbox':
        case 'i-text':
        case 'text':
            return '텍스트';
        case 'rect':
            return '사각형';
        case 'circle':
            return '원형';
        case 'triangle':
            return '삼각형';
        case 'image':
            return '이미지';
        case 'path':
            return '브러시';
        default:
            return '요소';
    }
};

const getDisplayName = (object) => {
    if (typeof object?.displayName === 'string') {
        return object.displayName;
    }
    return getDefaultDisplayName(object);
};

const getLayerLabel = (object) => {
    const name = getDisplayName(object);
    return name.trim() ? name : '(이름 없음)';
};

const getLayerIcon = (type) => {
    switch (type) {
        case 'textbox':
        case 'i-text':
        case 'text':
            return <Type size={16} />;
        case 'rect':
            return <Square size={16} />;
        case 'circle':
            return <CircleIcon size={16} />;
        case 'triangle':
            return <TriangleIcon size={16} />;
        case 'image':
            return <ImagePlus size={16} />;
        case 'path':
            return <Pencil size={16} />;
        default:
            return <Layers3 size={16} />;
    }
};

const isTextObject = (object) =>
    object?.type === 'textbox' || object?.type === 'i-text' || object?.type === 'text';

const getObjectBounds = (object) => object?.getBoundingRect?.() || null;

const boundsIntersect = (first, second) => {
    if (!first || !second) {
        return false;
    }

    return !(
        first.left + first.width < second.left ||
        second.left + second.width < first.left ||
        first.top + first.height < second.top ||
        second.top + second.height < first.top
    );
};

const parseDesignJson = (value) => {
    if (!value) {
        return null;
    }

    try {
        return JSON.parse(value);
    } catch {
        return null;
    }
};

const buildDefaultDesignName = (meta) =>
    sanitizeTextValue(
        meta?.designName || meta?.headline || meta?.productName || meta?.designType || '내 디자인'
    ).trim() || '내 디자인';

const normalizeDesignType = (value) => {
    const trimmed = sanitizeTextValue(value).trim();

    if (!trimmed || trimmed === '캐릭터 디자인') {
        return '커스텀 디자인';
    }

    return trimmed;
};

const formatSavedDesignDate = (value) => {
    if (!value) {
        return '저장 시각 없음';
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        return '저장 시각 없음';
    }

    return date.toLocaleString('ko-KR', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
    });
};

const resolveProductByGoodsType = (products, goodsType) => {
    const keywords = GOODS_TYPE_MATCHERS[goodsType] || [goodsType];

    return (
        products.find((product) => {
            const haystack = `${product?.name || ''} ${product?.categoryName || ''}`.toLowerCase();
            return keywords.some((keyword) => haystack.includes(String(keyword).toLowerCase()));
        }) || products[0] || null
    );
};

const normalizeDesignName = (value) => sanitizeTextValue(value).trim().toLowerCase();

const DesignCustomPage = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const queryClient = useQueryClient();
    const member = useMemo(() => getStoredUser(), []);
    const { alert } = useModal();
    const [, startSubmitTransition] = useTransition();
    const isDesignMode = location.pathname.includes('/custom/design');
    const designIdFromQuery = searchParams.get('designId') || '';
    const { designs: purchasedDesigns } = usePurchasedDesigns(member.memberId);
    const starter = !designIdFromQuery && isDesignMode
        ? purchasedDesigns.find(item => item.slug && item.slug === searchParams.get('character')) : null;
    const starterSlug = starter?.slug;
    const selectedVersionNo = searchParams.get('version');

    const htmlCanvasRef = useRef(null);
    const fabricCanvasRef = useRef(null);
    const uploadInputRef = useRef(null);
    const canvasViewportRef = useRef(null);
    const hydratedDesignIdRef = useRef('');
    const copiedObjectRef = useRef(null);
    const pasteOffsetRef = useRef(0);

    const brushStateRef = useRef({
        color: '#000000',
        size: 8,
    });

    const toolRef = useRef('select');

    const shapeStyleRef = useRef({
        fillColor: '#000000',
        strokeColor: '#000000',
        noStroke: false,
    });

    const shapeDrawingStateRef = useRef({
        isDrawing: false,
        originX: 0,
        originY: 0,
        shape: null,
    });
    const historyStackRef = useRef([]);
    const redoStackRef = useRef([]);
    const isHistoryRestoringRef = useRef(false);

    const [canvasReady, setCanvasReady] = useState(false);
    const [backdrop, setBackdrop] = useState('');
    const [toolsOpen, setToolsOpen] = useState(() => window.innerWidth > 768);
    const [layers, setLayers] = useState([]);
    const [selectedLayerId, setSelectedLayerId] = useState('');
    const [savedPreview, setSavedPreview] = useState('');
    const [statusMessage, setStatusMessage] = useState('편집기를 준비하는 중입니다.');
    const [canvasScale, setCanvasScale] = useState(1);
    const [showSavedDesignList, setShowSavedDesignList] = useState(false);
    const [isSaveNameDialogOpen, setIsSaveNameDialogOpen] = useState(false);
    const [saveNameInput, setSaveNameInput] = useState('');
    const [saveDialogMode, setSaveDialogMode] = useState('save');
    const [isCheckingSaveName, setIsCheckingSaveName] = useState(false);
    const saveNameConfirmRef = useRef(false);
    const [canUndo, setCanUndo] = useState(false);
    const [canRedo, setCanRedo] = useState(false);

    const [tool, setTool] = useState('select');
    const [brushColor, setBrushColor] = useState('#000000');
    const [brushSize, setBrushSize] = useState(8);
    const [fillColor, setFillColor] = useState('#000000');
    const [opacity, setOpacity] = useState(100);
    const [strokeColor, setStrokeColor] = useState('#000000');
    const [noStroke, setNoStroke] = useState(false);

    const DEFAULT_TEXT_VALUE = '굿즈 텍스트';
    const [fontSize, setFontSize] = useState(32);

    const [layerName, setLayerName] = useState('');
    const [draggingLayerId, setDraggingLayerId] = useState('');
    const [dragOverLayerId, setDragOverLayerId] = useState('');

    const [productForm, setProductForm] = useState({
        goodsType: '폰케이스',
        requestText: '',
    });

    const [designForm, setDesignForm] = useState({
        designType: '커스텀 디자인',
        mood: '',
        requestText: '',
    });

    const productsQuery = useQuery({
        queryKey: ['products'],
        queryFn: getProducts,
    });

    const designDocumentQuery = useQuery({
        queryKey: ['design-document', designIdFromQuery],
        queryFn: () => getDesignDocument(designIdFromQuery),
        enabled: Boolean(designIdFromQuery),
    });

    const savedDesignDocumentsQuery = useQuery({
        queryKey: ['design-documents', member.memberId],
        queryFn: () => getDesignDocuments(member.memberId),
        enabled: Boolean(member.memberId) && showSavedDesignList,
    });

    const products = useMemo(() => productsQuery.data?.data || [], [productsQuery.data?.data]);
    const currentDesignMeta = useMemo(() => {
        const latestVersion = selectVersion(designDocumentQuery.data?.data, selectedVersionNo);
        return parseDesignJson(latestVersion?.designJson);
    }, [designDocumentQuery.data?.data, selectedVersionNo]);
    const savedDesigns = useMemo(() => {
        return (savedDesignDocumentsQuery.data?.data || [])
            .map((document) => {
                const latestVersion = [...(document.versions || [])].sort(
                    (a, b) => (b.versionNo || 0) - (a.versionNo || 0)
                )[0];
                const parsed = parseDesignJson(latestVersion?.designJson);

                return {
                    aiDesignId: document.aiDesignId,
                    title:
                        parsed?.designName ||
                        parsed?.productName ||
                        parsed?.designType ||
                        `디자인 ${document.aiDesignId}`,
                    updatedAt: document.updatedAt,
                };
            })
            .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
    }, [savedDesignDocumentsQuery.data?.data]);
    const selectedProduct = useMemo(
        () => resolveProductByGoodsType(products, productForm.goodsType),
        [productForm.goodsType, products]
    );

    const syncLayers = useCallback(() => {
        const canvas = fabricCanvasRef.current;
        if (!canvas) return;

        const objects = canvas.getObjects();
        objects.forEach((obj) => ensureLayerMetadata(obj));

        const nextLayers = [...objects]
            .reverse()
            .map((obj) => ({
                id: obj.customId,
                name: getLayerLabel(obj),
                rawName: getDisplayName(obj),
                type: obj.type || 'object',
            }));

        setLayers(nextLayers);

        const activeObject = canvas.getActiveObject();
        setSelectedLayerId(activeObject?.customId || '');

        if (activeObject) {
            setOpacity(Math.round((activeObject.opacity ?? 1) * 100));
            setLayerName(getDisplayName(activeObject));

            if (isTextObject(activeObject)) {
                setFontSize(Number(activeObject.fontSize) || 32);
            }

            if (toolRef.current !== 'fill' && typeof activeObject.fill === 'string' && /^#[0-9a-f]{6}$/i.test(activeObject.fill)) {
                setFillColor(activeObject.fill);
            }

            if (
                (activeObject.type === 'rect' ||
                    activeObject.type === 'circle' ||
                    activeObject.type === 'triangle') &&
                (activeObject.stroke || activeObject.strokeWidth === 0)
            ) {
                setStrokeColor(activeObject.stroke || '#000000');
                setNoStroke(!activeObject.stroke || activeObject.strokeWidth === 0);
            }

            if (activeObject.type === 'path') {
                if (activeObject.stroke) {
                    setBrushColor(activeObject.stroke);
                }
                if (activeObject.strokeWidth) {
                    setBrushSize(Number(activeObject.strokeWidth));
                }
            }
        } else {
            setLayerName('');
        }
    }, []);

    const decorateObject = (object, displayName) => {
        object.set({
            customId: createObjectId(),
            displayName,
            cornerColor: '#7c3aed',
            borderColor: '#7c3aed',
            transparentCorners: false,
            cornerSize: 10,
            perPixelTargetFind: toolRef.current !== 'fill',
            padding: 4,
        });

        return object;
    };

    const ensureLayerMetadata = (object) => {
        if (!object) {
            return object;
        }

        if (!object.customId) {
            object.set('customId', createObjectId());
        }

        if (typeof object.displayName !== 'string' || !object.displayName.trim()) {
            if (isTextObject(object) && typeof object.text === 'string' && object.text.trim()) {
                object.set('displayName', object.text.trim());
            } else {
                object.set('displayName', getDefaultDisplayName(object));
            }
        }

        object.set({
            cornerColor: '#7c3aed',
            borderColor: '#7c3aed',
            transparentCorners: false,
            cornerSize: 10,
            perPixelTargetFind: toolRef.current !== 'fill',
            padding: 4,
        });

        return object;
    };

    const isShapeTool = (currentTool) =>
        currentTool === 'shape-rect' ||
        currentTool === 'shape-sharp-rect' ||
        currentTool === 'shape-circle' ||
        currentTool === 'shape-triangle';

    const getCanvasPoint = (canvas, event) => {
        if (event?.scenePoint) {
            return event.scenePoint;
        }

        if (event?.e && typeof canvas.getScenePoint === 'function') {
            return canvas.getScenePoint(event.e);
        }

        return { x: 0, y: 0 };
    };

    const createShapePreview = useEffectEvent((shapeTool, x, y) => {
        const {
            fillColor: nextFillColor,
            strokeColor: nextStrokeColor,
            noStroke: nextNoStroke,
        } = shapeStyleRef.current;

        const commonOptions = {
            left: x,
            top: y,
            fill: nextFillColor,
            stroke: nextNoStroke ? null : nextStrokeColor,
            strokeWidth: nextNoStroke ? 0 : 2,
            selectable: false,
            evented: false,
            objectCaching: false,
        };

        if (shapeTool === 'shape-rect') {
            return decorateObject(
                new Rect({
                    ...commonOptions,
                    width: 1,
                    height: 1,
                    rx: 18,
                    ry: 18,
                }),
                '사각형'
            );
        }

        if (shapeTool === 'shape-sharp-rect') {
            return decorateObject(
                new Rect({
                    ...commonOptions,
                    width: 1,
                    height: 1,
                    rx: 0,
                    ry: 0,
                }),
                '각진 사각형'
            );
        }

        if (shapeTool === 'shape-circle') {
            return decorateObject(
                new Circle({
                    ...commonOptions,
                    radius: 1,
                    originX: 'left',
                    originY: 'top',
                }),
                '원형'
            );
        }

        return decorateObject(
            new Triangle({
                ...commonOptions,
                width: 1,
                height: 1,
            }),
            '삼각형'
        );
    });

    const applyShapeSize = (shapeTool, shape, originX, originY, currentX, currentY) => {
        const width = Math.abs(currentX - originX);
        const height = Math.abs(currentY - originY);
        const left = Math.min(originX, currentX);
        const top = Math.min(originY, currentY);

        if (shapeTool === 'shape-circle') {
            const size = Math.max(width, height, 1);
            shape.set({
                left,
                top,
                radius: size / 2,
                scaleX: 1,
                scaleY: 1,
            });
            return;
        }

        shape.set({
            left,
            top,
            width: Math.max(width, 1),
            height: Math.max(height, 1),
            scaleX: 1,
            scaleY: 1,
        });
    };

    const changeOpacity = (value) => {
        const canvas = fabricCanvasRef.current;
        const activeObject = canvas?.getActiveObject();
        if (!activeObject) return;
        const percent = Math.min(100, Math.max(0, Number(value)));
        activeObject.set({ opacity: percent / 100 });
        setOpacity(percent);
        canvas.requestRenderAll();
        pushCanvasHistory(canvas);
    };

    const commitLayerNameToActiveObject = () => {
        const canvas = fabricCanvasRef.current;
        const activeObject = canvas?.getActiveObject();

        if (!canvas || !activeObject) {
            return;
        }

        activeObject.set({
            displayName: layerName,
        });

        if (isTextObject(activeObject)) {
            const nextText = sanitizeTextValue(layerName).trim() || '(빈 텍스트)';
            activeObject.set({
                text: nextText,
                displayName: nextText,
            });
            setLayerName(nextText);
        }

        canvas.requestRenderAll();
        syncLayers();
        pushCanvasHistory(canvas);
        setStatusMessage(
            isTextObject(activeObject)
                ? '텍스트 내용과 레이어 이름을 함께 변경했습니다.'
                : '레이어 이름을 변경했습니다.'
        );
    };

    const removeSelectedObject = () => {
        const canvas = fabricCanvasRef.current;
        const activeObject = canvas?.getActiveObject();

        if (!canvas || !activeObject) {
            return false;
        }

        canvas.remove(activeObject);
        canvas.discardActiveObject();
        canvas.requestRenderAll();
        syncLayers();
        pushCanvasHistory(canvas);
        setStatusMessage('선택한 요소를 삭제했습니다.');
        return true;
    };

    const refreshPastedObjectMetadata = (object) => {
        if (!object) {
            return;
        }

        const objects = [];

        if (object.type === 'activeSelection' && typeof object.forEachObject === 'function') {
            object.forEachObject((child) => objects.push(child));
        } else {
            objects.push(object);
        }

        objects.forEach((target) => {
            const originalName = getDisplayName(target);
            const nextName = originalName.includes('복사') ? originalName : `${originalName} 복사`;
            decorateObject(target, nextName);
            target.set({
                selectable: true,
                evented: true,
            });
            target.setCoords?.();
        });
    };

    const copySelectedObject = async () => {
        const canvas = fabricCanvasRef.current;
        const activeObject = canvas?.getActiveObject();

        if (!canvas || !activeObject || activeObject.isEditing) {
            return false;
        }

        copiedObjectRef.current = await cloneFabricObject(activeObject);
        pasteOffsetRef.current = 0;
        setStatusMessage(`${getLayerLabel(activeObject)}을(를) 복사했습니다. Ctrl+V로 붙여넣을 수 있습니다.`);
        return true;
    };

    const pasteCopiedObject = async () => {
        const canvas = fabricCanvasRef.current;
        const copiedObject = copiedObjectRef.current;

        if (!canvas || !copiedObject) {
            setStatusMessage('복사된 요소가 없습니다. 먼저 요소를 선택하고 Ctrl+C를 눌러주세요.');
            return false;
        }

        const clonedObject = await cloneFabricObject(copiedObject);
        pasteOffsetRef.current += 22;
        const offset = pasteOffsetRef.current;

        clonedObject.set({
            left: (clonedObject.left || 0) + offset,
            top: (clonedObject.top || 0) + offset,
            evented: true,
        });

        refreshPastedObjectMetadata(clonedObject);
        canvas.discardActiveObject();

        if (clonedObject.type === 'activeSelection' && typeof clonedObject.forEachObject === 'function') {
            clonedObject.canvas = canvas;
            clonedObject.forEachObject((child) => canvas.add(child));
            clonedObject.setCoords();
        } else {
            canvas.add(clonedObject);
        }

        canvas.setActiveObject(clonedObject);
        canvas.requestRenderAll();
        syncLayers();
        pushCanvasHistory(canvas);
        setStatusMessage('복사한 요소를 붙여넣었습니다.');
        return true;
    };

    const updateHistoryAvailability = () => {
        setCanUndo(historyStackRef.current.length > 1);
        setCanRedo(redoStackRef.current.length > 0);
    };

    const serializeCanvas = (canvas) =>
        JSON.stringify(
            canvas.toJSON(['customId', 'displayName'])
        );

    const pushCanvasHistory = useCallback((canvasArg = fabricCanvasRef.current) => {
        if (!canvasArg || isHistoryRestoringRef.current) {
            return;
        }

        const snapshot = serializeCanvas(canvasArg);
        const stack = historyStackRef.current;

        if (stack[stack.length - 1] === snapshot) {
            updateHistoryAvailability();
            return;
        }

        historyStackRef.current = [...stack, snapshot].slice(-CANVAS_HISTORY_LIMIT);
        redoStackRef.current = [];
        updateHistoryAvailability();
    }, []);

    const restoreCanvasSnapshot = async (snapshot) => {
        const canvas = fabricCanvasRef.current;
        if (!canvas || !snapshot) {
            return;
        }

        isHistoryRestoringRef.current = true;
        await canvas.loadFromJSON(JSON.parse(snapshot));
        canvas.getObjects().forEach((obj) => ensureLayerMetadata(obj));
        canvas.backgroundColor = '';
        canvas.discardActiveObject();
        canvas.renderAll();
        syncLayers();
        isHistoryRestoringRef.current = false;
        updateHistoryAvailability();
    };

    const replaceObjectWithErasedImage = async (canvas, target, eraserPath) => {
        const bounds = getObjectBounds(target);
        const eraserBounds = getObjectBounds(eraserPath);

        if (!bounds || !boundsIntersect(bounds, eraserBounds)) {
            return false;
        }

        const region = {
            left: Math.floor(bounds.left),
            top: Math.floor(bounds.top),
            width: Math.ceil(bounds.width),
            height: Math.ceil(bounds.height),
        };

        if (region.width <= 0 || region.height <= 0) {
            return false;
        }

        const objectIndex = canvas.getObjects().indexOf(target);
        const targetClone = await target.clone(['customId', 'displayName']);
        const eraserClone = await eraserPath.clone();
        const tempCanvas = new StaticCanvas(undefined, {
            width: region.width,
            height: region.height,
            backgroundColor: 'rgba(0,0,0,0)',
        });

        targetClone.set({
            left: (targetClone.left || 0) - region.left,
            top: (targetClone.top || 0) - region.top,
            selectable: false,
            evented: false,
        });
        eraserClone.set({
            left: (eraserClone.left || 0) - region.left,
            top: (eraserClone.top || 0) - region.top,
            stroke: '#000000',
            strokeWidth: brushStateRef.current.size,
            fill: null,
            selectable: false,
            evented: false,
            globalCompositeOperation: 'destination-out',
        });

        tempCanvas.add(targetClone);
        tempCanvas.add(eraserClone);
        tempCanvas.renderAll();

        const erasedDataUrl = tempCanvas.toDataURL({
            format: 'png',
            multiplier: 1,
        });
        tempCanvas.dispose();

        const erasedImage = await createFabricImage(erasedDataUrl);
        erasedImage.set({
            left: region.left,
            top: region.top,
            customId: target.customId || createObjectId(),
            displayName: getDisplayName(target),
            selectable: true,
            evented: true,
            cornerColor: '#7c3aed',
            borderColor: '#7c3aed',
            transparentCorners: false,
            cornerSize: 10,
            perPixelTargetFind: true,
            padding: 4,
        });

        canvas.remove(target);
        canvas.insertAt(Math.max(objectIndex, 0), erasedImage);
        return true;
    };

    const eraseObjectsWithPath = useEffectEvent(async (canvas, eraserPath) => {
        const candidates = canvas
            .getObjects()
            .filter((object) => object !== eraserPath && boundsIntersect(getObjectBounds(object), getObjectBounds(eraserPath)));

        let erasedCount = 0;

        for (const target of candidates) {
            const erased = await replaceObjectWithErasedImage(canvas, target, eraserPath);
            if (erased) {
                erasedCount += 1;
            }
        }

        canvas.remove(eraserPath);
        canvas.discardActiveObject();
        canvas.requestRenderAll();
        syncLayers();

        if (erasedCount > 0) {
            pushCanvasHistory(canvas);
            setStatusMessage(`${erasedCount}개 레이어의 일부를 지웠습니다.`);
        } else {
            setStatusMessage('지울 수 있는 요소 위에서 지우개를 사용해주세요.');
        }
    });

    const undoCanvas = async () => {
        if (historyStackRef.current.length <= 1) {
            setStatusMessage('되돌릴 작업이 없습니다.');
            return;
        }

        const nextStack = [...historyStackRef.current];
        const currentSnapshot = nextStack.pop();
        const previousSnapshot = nextStack[nextStack.length - 1];

        historyStackRef.current = nextStack;
        redoStackRef.current = currentSnapshot
            ? [...redoStackRef.current, currentSnapshot].slice(-CANVAS_HISTORY_LIMIT)
            : redoStackRef.current;

        await restoreCanvasSnapshot(previousSnapshot);
        setStatusMessage('이전 작업으로 되돌렸습니다.');
    };

    const redoCanvas = async () => {
        if (redoStackRef.current.length === 0) {
            setStatusMessage('다시 실행할 작업이 없습니다.');
            return;
        }

        const nextRedoStack = [...redoStackRef.current];
        const snapshot = nextRedoStack.pop();

        redoStackRef.current = nextRedoStack;
        historyStackRef.current = [...historyStackRef.current, snapshot].slice(-CANVAS_HISTORY_LIMIT);

        await restoreCanvasSnapshot(snapshot);
        setStatusMessage('되돌린 작업을 다시 실행했습니다.');
    };

    const resetCanvasForNewDesign = () => {
        const canvas = fabricCanvasRef.current;
        if (!canvas) {
            return;
        }

        isHistoryRestoringRef.current = true;
        canvas.clear();
        canvas.backgroundColor = '';
        canvas.discardActiveObject();
        canvas.renderAll();
        isHistoryRestoringRef.current = false;

        syncLayers();
        historyStackRef.current = [];
        redoStackRef.current = [];
        pushCanvasHistory(canvas);
    };

    const createNewDesign = () => {
        const canvas = fabricCanvasRef.current;
        if (!canvas) {
            return;
        }

        const hasWorkInProgress =
            canvas.getObjects().length > 0 ||
            Boolean(designIdFromQuery) ||
            Boolean(savedPreview) ||
            Boolean(productForm.requestText.trim()) ||
            Boolean(designForm.mood.trim()) ||
            Boolean(designForm.requestText.trim());

        if (
            hasWorkInProgress &&
            !window.confirm('현재 작업 화면을 비우고 새 디자인을 만들까요? 저장하지 않은 내용은 사라집니다.')
        ) {
            return;
        }

        resetCanvasForNewDesign();
        hydratedDesignIdRef.current = '';
        setSavedPreview('');
        setShowSavedDesignList(false);
        setIsSaveNameDialogOpen(false);
        setSaveNameInput('');
        setSaveDialogMode('save');
        setSelectedLayerId('');
        setLayerName('');
        setTool('select');
        setProductForm({
            goodsType: '폰케이스',
            requestText: '',
        });
        setDesignForm({
            designType: '커스텀 디자인',
            mood: '',
            requestText: '',
        });

        if (uploadInputRef.current) {
            uploadInputRef.current.value = '';
        }

        if (designIdFromQuery || starter) {
            navigate(location.pathname, {
                replace: true,
                viewTransition: true,
            });
        }

        setStatusMessage('새 디자인을 만들 준비가 됐습니다.');
    };

    useEffect(() => {
        if (!htmlCanvasRef.current) return;

        const canvas = new Canvas(htmlCanvasRef.current, {
            width: CANVAS_WIDTH,
            height: CANVAS_HEIGHT,
            backgroundColor: '',
            preserveObjectStacking: true,
            selection: true,
            targetFindTolerance: 10,
        });

        const brush = new PencilBrush(canvas);
        brush.color = brushStateRef.current.color;
        brush.width = brushStateRef.current.size;
        canvas.freeDrawingBrush = brush;

        fabricCanvasRef.current = canvas;

        const handleSelection = () => syncLayers();
        const handleChange = () => syncLayers();
        const handleHistoryChange = () => {
            syncLayers();
            pushCanvasHistory(canvas);
        };

        const handleMouseDown = (event) => {
            if (toolRef.current === 'fill') {
                try {
                    const point = getCanvasPoint(canvas, event);
                    const target = event?.target;
                    if (!target) {
                        setStatusMessage('색을 채울 기존 레이어를 클릭해주세요. 빈 배경에는 레이어를 추가하지 않습니다.');
                        return;
                    }
                    if (!fillDesignObject(target, point, shapeStyleRef.current.fillColor)) return;
                    canvas.setActiveObject(target);
                    canvas.requestRenderAll();
                    syncLayers();
                    pushCanvasHistory(canvas);
                    setStatusMessage('기존 레이어에 색을 채웠습니다. 레이어 수와 순서는 유지되며 실행 취소가 가능합니다.');
                } catch {
                    setStatusMessage('색 채우기에 실패했습니다. 외부 이미지는 다운로드 후 업로드해서 다시 시도해주세요.');
                }
                return;
            }
            if (!isShapeTool(toolRef.current)) {
                return;
            }

            if (event?.target) {
                return;
            }

            const point = getCanvasPoint(canvas, event);
            const shape = createShapePreview(toolRef.current, point.x, point.y);

            shapeDrawingStateRef.current = {
                isDrawing: true,
                originX: point.x,
                originY: point.y,
                shape,
            };

            canvas.add(shape);
            canvas.setActiveObject(shape);
            canvas.requestRenderAll();
        };

        const handleMouseMove = (event) => {
            if (!isShapeTool(toolRef.current) || !shapeDrawingStateRef.current.isDrawing) {
                return;
            }

            const point = getCanvasPoint(canvas, event);
            const { originX, originY, shape } = shapeDrawingStateRef.current;

            if (!shape) {
                return;
            }

            applyShapeSize(toolRef.current, shape, originX, originY, point.x, point.y);
            shape.setCoords();
            canvas.requestRenderAll();
        };

        const finalizeShapeDrawing = (cancelled = false) => {
            const { shape } = shapeDrawingStateRef.current;

            if (shape) {
                shape.set({
                    selectable: !cancelled,
                    evented: !cancelled,
                });
                shape.setCoords();

                if (cancelled) {
                    canvas.remove(shape);
                }
            }

            shapeDrawingStateRef.current = {
                isDrawing: false,
                originX: 0,
                originY: 0,
                shape: null,
            };
        };

        const handleMouseUp = () => {
            if (!isShapeTool(toolRef.current) || !shapeDrawingStateRef.current.isDrawing) {
                return;
            }

            const { shape } = shapeDrawingStateRef.current;
            const tooSmall =
                !shape ||
                (shape.getScaledWidth?.() ?? 0) < 6 ||
                (shape.getScaledHeight?.() ?? 0) < 6;

            finalizeShapeDrawing(tooSmall);

            if (tooSmall) {
                canvas.discardActiveObject();
                canvas.requestRenderAll();
                syncLayers();
            setStatusMessage('도형은 캔버스에서 클릭 후 드래그해서 그려주세요.');
                return;
            }

            if (shape) {
                canvas.setActiveObject(shape);
            }

            canvas.requestRenderAll();
            syncLayers();
            pushCanvasHistory(canvas);
            setStatusMessage('도형을 추가했습니다. 같은 도구로 계속 그릴 수 있습니다.');
        };

        const handlePathCreated = (event) => {
            const path = event?.path;
            if (!path) {
                return;
            }

            const isEraserPath = toolRef.current === 'eraser';

            if (isEraserPath) {
                void eraseObjectsWithPath(canvas, path);
                return;
            }

            if (!path.customId) {
                decorateObject(path, '브러시');
            }

            path.set({
                stroke: brushStateRef.current.color,
                strokeWidth: brushStateRef.current.size,
                fill: null,
            });

            canvas.requestRenderAll();
            syncLayers();
            pushCanvasHistory(canvas);
        };

        const handleTextChanged = (event) => {
            const target = event?.target;

            if (!target || !isTextObject(target)) {
                return;
            }

            target.set({
                displayName: (target.text || '').trim() || '(빈 텍스트)',
            });

            canvas.requestRenderAll();
            syncLayers();
            pushCanvasHistory(canvas);
        };

        canvas.on('selection:created', handleSelection);
        canvas.on('selection:updated', handleSelection);
        canvas.on('selection:cleared', handleSelection);
        canvas.on('object:added', handleChange);
        canvas.on('object:removed', handleChange);
        canvas.on('object:modified', handleHistoryChange);
        canvas.on('mouse:down', handleMouseDown);
        canvas.on('mouse:move', handleMouseMove);
        canvas.on('mouse:up', handleMouseUp);
        canvas.on('path:created', handlePathCreated);
        canvas.on('text:changed', handleTextChanged);

        setCanvasReady(true);
        setStatusMessage('도형, 텍스트, 이미지로 굿즈용 디자인을 만들어보세요.');
        syncLayers();
        pushCanvasHistory(canvas);

        return () => {
            canvas.off('selection:created', handleSelection);
            canvas.off('selection:updated', handleSelection);
            canvas.off('selection:cleared', handleSelection);
            canvas.off('object:added', handleChange);
            canvas.off('object:removed', handleChange);
            canvas.off('object:modified', handleHistoryChange);
            canvas.off('mouse:down', handleMouseDown);
            canvas.off('mouse:move', handleMouseMove);
            canvas.off('mouse:up', handleMouseUp);
            canvas.off('path:created', handlePathCreated);
            canvas.off('text:changed', handleTextChanged);
            canvas.dispose();
            fabricCanvasRef.current = null;
        };
    }, [pushCanvasHistory, syncLayers]);

    useEffect(() => {
        const viewport = canvasViewportRef.current;
        if (!viewport) return undefined;

        const updateCanvasScale = () => {
            const nextScale = Math.min(1, viewport.clientWidth / CANVAS_WIDTH);
            setCanvasScale((prev) => (Math.abs(prev - nextScale) < 0.01 ? prev : nextScale));
        };

        updateCanvasScale();

        const resizeObserver = new ResizeObserver(() => {
            updateCanvasScale();
        });

        resizeObserver.observe(viewport);
        window.addEventListener('resize', updateCanvasScale);

        return () => {
            resizeObserver.disconnect();
            window.removeEventListener('resize', updateCanvasScale);
        };
    }, []);

    useEffect(() => {
        toolRef.current = tool;
        shapeStyleRef.current = {
            fillColor,
            strokeColor,
            noStroke,
        };
    }, [tool, fillColor, strokeColor, noStroke]);

    useEffect(() => {
        const canvas = fabricCanvasRef.current;
        if (!canvas) return;

        brushStateRef.current = {
            color: brushColor,
            size: Number(brushSize),
        };

        if (!canvas.freeDrawingBrush) {
            canvas.freeDrawingBrush = new PencilBrush(canvas);
        }

        canvas.freeDrawingBrush.color = tool === 'eraser' ? '#000000' : brushStateRef.current.color;
        canvas.freeDrawingBrush.width = brushStateRef.current.size;

        const shapeToolActive = isShapeTool(tool);
        const drawToolActive = tool === 'draw' || tool === 'eraser';
        const fillToolActive = tool === 'fill';

        canvas.isDrawingMode = drawToolActive;
        canvas.selection = !drawToolActive && !shapeToolActive && !fillToolActive;
        canvas.skipTargetFind = false;
        canvas.defaultCursor = drawToolActive || shapeToolActive || fillToolActive ? 'crosshair' : 'default';
        canvas.hoverCursor = drawToolActive || shapeToolActive || fillToolActive ? 'crosshair' : 'move';

        canvas.forEachObject((obj) => {
            obj.selectable = !shapeToolActive && !fillToolActive;
            obj.evented = !shapeToolActive;
            obj.perPixelTargetFind = !fillToolActive;
        });

        if (drawToolActive || shapeToolActive) {
            canvas.discardActiveObject();
            canvas.requestRenderAll();
        }
    }, [tool, brushColor, brushSize]);

    useEffect(() => {
        if (toolRef.current === 'fill') return;
        const canvas = fabricCanvasRef.current;
        const activeObject = canvas?.getActiveObject();
        if (!activeObject) return;

        if (activeObject.type === 'path') {
            activeObject.set({ stroke: brushColor, strokeWidth: Number(brushSize) });
        } else {
            const patch = {};
            if ('fill' in activeObject || isTextObject(activeObject)) patch.fill = fillColor;
            if (['rect', 'circle', 'triangle'].includes(activeObject.type)) {
                patch.stroke = noStroke ? null : strokeColor;
                patch.strokeWidth = noStroke ? 0 : 2;
            }
            if (isTextObject(activeObject)) patch.fontSize = Number(fontSize);
            activeObject.set(patch);
        }
        activeObject.setCoords();
        canvas.requestRenderAll();
        syncLayers();
        pushCanvasHistory(canvas);
    }, [fillColor, strokeColor, noStroke, brushColor, brushSize, fontSize, syncLayers, pushCanvasHistory]);

    useEffect(() => {
        const canvas = fabricCanvasRef.current;
        const document = designDocumentQuery.data?.data;

        const hydrationKey = document?.aiDesignId + ':' + (selectedVersionNo || 'latest');
        if (!canvas || !document || hydratedDesignIdRef.current === hydrationKey) {
            return;
        }

        const latestVersion = selectVersion(document, selectedVersionNo);
        const parsed = parseDesignJson(latestVersion?.designJson) || (latestVersion?.canvasJson ? {} : null);

        if (!parsed) {
            hydratedDesignIdRef.current = hydrationKey;
            return;
        }
        if (parsed.editor === VECTOR_EDITOR) {
            navigate('/custom/design?designId='+encodeURIComponent(document.aiDesignId)+'&version='+latestVersion.versionNo,{replace:true});
            return;
        }

        const nextGoodsType =
            productForm.goodsType ||
            Object.keys(GOODS_TYPE_MATCHERS).find((label) =>
                GOODS_TYPE_MATCHERS[label].some((keyword) =>
                    `${parsed.productName || ''} ${document.productId || ''}`
                        .toLowerCase()
                        .includes(String(keyword).toLowerCase())
                )
            ) ||
            '폰케이스';

        const controller = new AbortController();
        let restoring = false;
        const releaseHistory = () => {
            if (!restoring) return;
            restoring = false;
            isHistoryRestoringRef.current = false;
        };
        const loadCanvas = async () => {
            await Promise.resolve();
            if (controller.signal.aborted) return;
            restoring = true;
            isHistoryRestoringRef.current = true;
            const savedCanvas = parsed.canvasJson || latestVersion.canvasJson;
            if (savedCanvas) {
                await canvas.loadFromJSON(savedCanvas, undefined, { signal: controller.signal });
                if (controller.signal.aborted) return;
                canvas.getObjects().forEach((obj) => ensureLayerMetadata(obj));
            } else {
                canvas.clear();
                canvas.backgroundColor = '';
            }

            setProductForm({ goodsType: nextGoodsType, requestText: parsed.requestMessage || '' });
            setDesignForm({ designType: normalizeDesignType(parsed.designType), mood: parsed.toneAndMood || parsed.mood || '', requestText: parsed.requestMessage || '' });
            setSavedPreview(latestVersion?.previewImageUrl || latestVersion?.thumbnailUrl || '');
            canvas.renderAll();
            syncLayers();
            releaseHistory();
            historyStackRef.current = [];
            redoStackRef.current = [];
            pushCanvasHistory(canvas);
            hydratedDesignIdRef.current = hydrationKey;
            setStatusMessage(
                `저장된 디자인을 불러왔습니다. 현재 버전 v${
                    latestVersion?.versionNo || 1
                }`
            );
        };

        void loadCanvas().catch(() => {
            if (!controller.signal.aborted) {
                releaseHistory();
                setStatusMessage('디자인 버전을 불러오지 못했습니다. 다시 선택해 주세요.');
            }
        });
        return () => {
            controller.abort();
            releaseHistory();
        };
    }, [designDocumentQuery.data?.data, productForm.goodsType, selectedVersionNo, canvasReady, syncLayers, pushCanvasHistory,navigate]);

    useEffect(() => {
        const handleKeyDown = (event) => {
            const target = event.target;
            const tagName = target?.tagName?.toLowerCase?.();
            const key = event.key?.toLowerCase?.() || '';
            const hasModifier = event.ctrlKey || event.metaKey;
            const isComposing = event.isComposing || event.keyCode === 229;

            if (isComposing) {
                return;
            }

            if (
                tagName === 'input' ||
                tagName === 'textarea' ||
                tagName === 'select' ||
                target?.isContentEditable
            ) {
                return;
            }

            if (hasModifier && key === 'z') {
                event.preventDefault();
                if (event.shiftKey) {
                    void redoCanvas();
                    return;
                }

                void undoCanvas();
                return;
            }

            if (hasModifier && key === 'y') {
                event.preventDefault();
                void redoCanvas();
                return;
            }

            if (hasModifier && key === 's') {
                event.preventDefault();
                if (event.shiftKey) {
                    setSaveDialogMode('saveAs');
                    setSaveNameInput(buildDefaultDesignName(currentDesignMeta));
                    setIsSaveNameDialogOpen(true);
                    return;
                }

                void saveDesignToServer();
                return;
            }

            if (hasModifier && key === 'o') {
                event.preventDefault();
                void loadSavedDesign();
                return;
            }

            if (hasModifier && key === 'c') {
                event.preventDefault();
                void copySelectedObject();
                return;
            }

            if (hasModifier && key === 'v') {
                event.preventDefault();
                void pasteCopiedObject();
                return;
            }

            if (event.key !== 'Delete' && event.key !== 'Backspace') {
                if (hasModifier) {
                    return;
                }

                switch (key) {
                    case 'v':
                        event.preventDefault();
                        selectTool('select');
                        return;
                    case 'b':
                        event.preventDefault();
                        selectTool('draw');
                        return;
                    case 'e':
                        event.preventDefault();
                        selectTool('eraser');
                        return;
                    case 't':
                        event.preventDefault();
                        addText();
                        return;
                    case 'r':
                        event.preventDefault();
                        addRectangle();
                        return;
                    case 'o':
                        event.preventDefault();
                        addCircle();
                        return;
                    case 'y':
                        event.preventDefault();
                        addTriangle();
                        return;
                    default:
                        return;
                }
            }

            const canvas = fabricCanvasRef.current;
            const activeObject = canvas?.getActiveObject();

            if (!canvas || !activeObject) {
                return;
            }

            if (activeObject.isEditing) {
                return;
            }

            event.preventDefault();
            removeSelectedObject();
        };

        window.addEventListener('keydown', handleKeyDown);

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
        // This effect only initializes the Fabric canvas once on mount.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentDesignMeta]);

    function selectTool(nextTool) {
        toolRef.current = nextTool;
        setTool(nextTool);

        if (nextTool === 'fill') {
            setStatusMessage('채우기 색상을 고른 뒤 기존 레이어를 클릭하세요. 도형·텍스트는 채우기 색을, 이미지는 연결된 색 영역을 변경합니다.');
            return;
        }

        if (nextTool === 'draw') {
            setStatusMessage('드래그해서 자유 곡선을 그릴 수 있습니다.');
            return;
        }

        if (nextTool === 'eraser') {
            setStatusMessage('드래그해서 브러시나 도형의 일부를 지울 수 있습니다.');
            return;
        }

        if (nextTool === 'shape-rect') {
            setStatusMessage('캔버스에서 클릭 후 드래그해서 사각형을 그려주세요.');
            return;
        }

        if (nextTool === 'shape-sharp-rect') {
            setStatusMessage('캔버스에서 클릭 후 드래그해서 각진 사각형을 그려주세요.');
            return;
        }

        if (nextTool === 'shape-circle') {
            setStatusMessage('캔버스에서 클릭 후 드래그해서 원형을 그려주세요.');
            return;
        }

        if (nextTool === 'shape-triangle') {
            setStatusMessage('캔버스에서 클릭 후 드래그해서 삼각형을 그려주세요.');
            return;
        }

        setStatusMessage('요소를 선택하고 이동, 크기 변경, 회전할 수 있습니다.');
    };

    function addRectangle() {
        selectTool('shape-rect');
    };

    const addSharpRectangle = () => {
        selectTool('shape-sharp-rect');
    };

    function addCircle() {
        selectTool('shape-circle');
    };

    function addTriangle() {
        selectTool('shape-triangle');
    };

    function addText() {
        const canvas = fabricCanvasRef.current;
        if (!canvas) return;

        const defaultText = DEFAULT_TEXT_VALUE;

        const textbox = decorateObject(
            new Textbox(defaultText, {
                left: 160,
                top: 160,
                width: 260,
                fontSize: Number(fontSize),
                fill: fillColor,
                fontWeight: 700,
                editable: true,
            }),
            defaultText
        );

        canvas.add(textbox);
        canvas.setActiveObject(textbox);
        canvas.requestRenderAll();
        syncLayers();
        pushCanvasHistory(canvas);
        setStatusMessage('텍스트를 추가했습니다.');
    };

    const handleLayerNameChange = (e) => {
        const nextName = sanitizeTextValue(e.target.value);
        const canvas = fabricCanvasRef.current;
        const activeObject = canvas?.getActiveObject();

        setLayerName(nextName);

        if (!canvas || !activeObject || !isTextObject(activeObject)) {
            return;
        }

        activeObject.set({
            text: nextName,
            displayName: nextName,
        });
        activeObject.setCoords();
        canvas.requestRenderAll();
        syncLayers();
    };

    const handleLayerNameBlur = () => {
        commitLayerNameToActiveObject();
    };

    const handleLayerNameKeyDown = (e) => {
        if (e.nativeEvent?.isComposing || e.isComposing) {
            return;
        }

        if (e.key === 'Enter') {
            e.preventDefault();
            commitLayerNameToActiveObject();
            e.currentTarget.blur();
        }
    };

    const addImageLayer = async (src, title, character = false, signal) => {
        const canvas = fabricCanvasRef.current;
        if (!canvas) return;
        const image = await createFabricImage(src);
        if (fabricCanvasRef.current !== canvas || signal?.aborted) return;
        if (character) {
            image.set({ srcFromAttribute: true });
            image.scale(Math.min(canvas.getWidth() / image.width, canvas.getHeight() / image.height, 1) * .55);
        } else {
            image.set({ left: 150, top: 110, scaleX: .4, scaleY: .4 });
        }
        decorateObject(image, title);
        canvas.add(image);
        if (character) canvas.centerObject(image);
        canvas.setActiveObject(image);
        canvas.requestRenderAll();
        syncLayers();
        pushCanvasHistory(canvas);
        setStatusMessage(`${title} 레이어를 추가했습니다.`);
    };

    const loadStarter = useEffectEvent((signal) => {
        addImageLayer(starter.previewImageUrl, starter.title, true, signal).catch(() => {
            if (!signal.aborted) setStatusMessage('캐릭터를 불러오지 못했습니다. 구매한 디자인에서 다시 선택해 주세요.');
        });
    });
    useEffect(() => {
        if (!canvasReady || !starterSlug) return;
        const controller = new AbortController();
        loadStarter(controller.signal);
        return () => controller.abort();
    }, [canvasReady, starterSlug]);

    const handleUploadImage = async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        try {
            await addImageLayer(await readFileAsDataURL(file), '업로드 이미지');
        } catch (error) {
            console.error('이미지 업로드 실패:', error);
            alert('이미지를 불러오지 못했습니다.');
        } finally {
            event.target.value = '';
        }
    };

    const moveLayerUp = () => {
        const canvas = fabricCanvasRef.current;
        const activeObject = canvas?.getActiveObject();

        if (!canvas || !activeObject) {
            alert('레이어를 먼저 선택해주세요.');
            return;
        }

        canvas.bringObjectForward(activeObject);
        canvas.requestRenderAll();
        syncLayers();
        pushCanvasHistory(canvas);
        setStatusMessage('레이어를 한 단계 앞으로 이동했습니다.');
    };

    const moveLayerDown = () => {
        const canvas = fabricCanvasRef.current;
        const activeObject = canvas?.getActiveObject();

        if (!canvas || !activeObject) {
            alert('레이어를 먼저 선택해주세요.');
            return;
        }

        canvas.sendObjectBackwards(activeObject);
        canvas.requestRenderAll();
        syncLayers();
        pushCanvasHistory(canvas);
        setStatusMessage('레이어를 한 단계 뒤로 이동했습니다.');
    };

    const selectLayer = (layerId) => {
        const canvas = fabricCanvasRef.current;
        if (!canvas) return;

        const target = canvas.getObjects().find((obj) => obj.customId === layerId);
        if (!target) return;

        canvas.setActiveObject(target);
        canvas.requestRenderAll();
        syncLayers();
        setStatusMessage(`${getLayerLabel(target)}을(를) 선택했습니다.`);
    };

    const handleLayerDragStart = (layerId) => {
        setDraggingLayerId(layerId);
    };

    const handleLayerDragOver = (event, layerId) => {
        event.preventDefault();
        setDragOverLayerId(layerId);
    };

    const handleLayerDrop = (targetLayerId) => {
        const canvas = fabricCanvasRef.current;
        if (!canvas || !draggingLayerId || draggingLayerId === targetLayerId) {
            setDraggingLayerId('');
            setDragOverLayerId('');
            return;
        }

        const currentDisplayLayers = [...layers];
        const fromIndex = currentDisplayLayers.findIndex((layer) => layer.id === draggingLayerId);
        const toIndex = currentDisplayLayers.findIndex((layer) => layer.id === targetLayerId);

        if (fromIndex === -1 || toIndex === -1) {
            setDraggingLayerId('');
            setDragOverLayerId('');
            return;
        }

        const [movedLayer] = currentDisplayLayers.splice(fromIndex, 1);
        currentDisplayLayers.splice(toIndex, 0, movedLayer);

        const objectMap = new Map(canvas.getObjects().map((obj) => [obj.customId, obj]));

        const reorderedCanvasObjects = [...currentDisplayLayers]
            .reverse()
            .map((layer) => objectMap.get(layer.id))
            .filter(Boolean);

        reorderedCanvasObjects.forEach((obj, index) => {
            canvas.moveObjectTo(obj, index);
        });

        const targetObject = objectMap.get(movedLayer.id);
        if (targetObject) {
            canvas.setActiveObject(targetObject);
        }

        canvas.requestRenderAll();
        syncLayers();
        pushCanvasHistory(canvas);
        setDraggingLayerId('');
        setDragOverLayerId('');
        setStatusMessage('레이어 순서를 변경했습니다.');
    };

    const handleLayerDragEnd = () => {
        setDraggingLayerId('');
        setDragOverLayerId('');
    };

    const getCanvasSnapshot = () => {
        const canvas = fabricCanvasRef.current;
        if (!canvas) {
            return null;
        }

        canvas.discardActiveObject();
        canvas.requestRenderAll();

        const bounds = canvasContentBounds(canvas.getObjects(), canvas.getWidth(), canvas.getHeight());
        const originalBackgroundColor = canvas.backgroundColor;
        let previewImageUrl;
        try {
            canvas.backgroundColor = 'rgba(0,0,0,0)';
            canvas.renderAll();
            previewImageUrl = canvas.toDataURL({
                format: 'png',
                multiplier: 2,
                ...(bounds || { left: 0, top: 0, width: canvas.getWidth(), height: canvas.getHeight() }),
            });
        } finally {
            canvas.backgroundColor = originalBackgroundColor;
            canvas.renderAll();
        }

        return {
            canvasJson: canvas.toJSON(['customId', 'displayName']),
            previewImageUrl,
        };
    };

    const resolveProductForSave = async () => {
        const selectedProductId = Number(selectedProduct?.productId);
        if (selectedProductId > 0) {
            return {
                productId: selectedProductId,
                productName: selectedProduct?.name || productForm.goodsType,
            };
        }

        const documentProductId = Number(designDocumentQuery.data?.data?.productId);
        if (documentProductId > 0) {
            return {
                productId: documentProductId,
                productName: selectedProduct?.name || productForm.goodsType,
            };
        }

        let productList = products;
        if (!productList.length) {
            const refetched = await productsQuery.refetch();
            productList = refetched?.data?.data || [];
        }

        const fallback = productList[0];
        const fallbackProductId = Number(fallback?.productId);
        if (fallbackProductId > 0) {
            return {
                productId: fallbackProductId,
                productName: fallback?.name || productForm.goodsType,
            };
        }

        // 콘텐츠 문서는 productId(Long)만 저장하므로 최후 폴백으로 1을 사용한다.
        // (관리자 동기화는 별도 API에서 실제 상품 존재 여부를 다시 검증함)
        return {
            productId: 1,
            productName: productForm.goodsType || '커스텀 디자인',
        };
    };

    const persistDesignDocument = async ({ designName, forceDuplicate = false, saveAsVariant = false }) => {
            const snapshot = getCanvasSnapshot();
            if (!snapshot) {
                throw new Error('캔버스를 준비하지 못했습니다.');
            }

            const nextDesignName =
                sanitizeTextValue(designName).trim() || buildDefaultDesignName(currentDesignMeta);
            const { productId, productName } = await resolveProductForSave();

            const requestPayload = !isDesignMode
                ? {
                    mode: 'product',
                    productId,
                    goodsType: productForm.goodsType,
                    requestMessage: sanitizeTextValue(productForm.requestText).trim(),
                    productName,
                    designName: nextDesignName,
                    canvasJson: snapshot.canvasJson,
                    savedAt: new Date().toISOString(),
                }
                : {
                    mode: 'design',
                    productId,
                    designType: normalizeDesignType(designForm.designType),
                    toneAndMood: sanitizeTextValue(designForm.mood).trim(),
                    mood: sanitizeTextValue(designForm.mood).trim(),
                    requestMessage: sanitizeTextValue(designForm.requestText).trim(),
                    productName,
                    designName: nextDesignName,
                    canvasJson: snapshot.canvasJson,
                    savedAt: new Date().toISOString(),
                };

            const nextDesignId = !forceDuplicate && designIdFromQuery ? designIdFromQuery : createDesignId();
            const exportedPreviewFile = await dataUrlToFile(
                snapshot.previewImageUrl,
                `${nextDesignId}-preview.png`
            );
            const completedDesignResult = await uploadDesignImage(exportedPreviewFile);
            const storedPreviewImageUrl =
                completedDesignResult?.data?.imageUrl || snapshot.previewImageUrl;

            if (!forceDuplicate && designIdFromQuery) {
                let savedVersionResult;
                try {
                    savedVersionResult = await saveDesignVersion(designIdFromQuery, {
                        designJson: JSON.stringify(requestPayload),
                        previewImageUrl: storedPreviewImageUrl,
                        thumbnailUrl: storedPreviewImageUrl,
                        variantName: saveAsVariant ? nextDesignName : selectVersion(designDocumentQuery.data?.data, selectedVersionNo)?.variantName,
                        parentVersionId: selectVersion(designDocumentQuery.data?.data, selectedVersionNo)?.aiDesignVersionId,
                        saveType: 'MANUAL',
                    });
                } catch (saveError) {
                    const isContentNotFound =
                        saveError?.response?.status === 404 ||
                        String(saveError?.customMessage || '').includes('콘텐츠를 찾을 수 없습니다');

                    if (!isContentNotFound) {
                        throw saveError;
                    }

                    // URL의 designId는 남아있지만 문서가 지워진 경우, 같은 ID로 새 문서를 재생성한다.
                    const recreatedDocumentResult = await createDesignDocument({
                        aiDesignId: designIdFromQuery,
                        memberId: member.memberId,
                        productId,
                        designJson: JSON.stringify(requestPayload),
                        previewImageUrl: storedPreviewImageUrl,
                        thumbnailUrl: storedPreviewImageUrl,
                        saveType: 'MANUAL',
                    });

                    savedVersionResult = {
                        ...recreatedDocumentResult,
                        data: {
                            ...recreatedDocumentResult?.data,
                            versionNo: recreatedDocumentResult?.data?.latestVersionNo || 1,
                        },
                    };
                }

                return savedVersionResult;
            }

            const createdDocumentResult = await createDesignDocument({
                aiDesignId: nextDesignId,
                memberId: member.memberId,
                productId,
                designJson: JSON.stringify(requestPayload),
                previewImageUrl: storedPreviewImageUrl,
                thumbnailUrl: storedPreviewImageUrl,
                saveType: 'MANUAL',
            });

            return createdDocumentResult;
    };

    const saveRequestMutation = useMutation({
        mutationFn: persistDesignDocument,
        onSuccess: async (result, variables) => {
            const isOverwriteSave = !variables?.forceDuplicate && Boolean(designIdFromQuery);
            const nextDesignId = isOverwriteSave ? designIdFromQuery : result?.data?.aiDesignId || '';
            setSavedPreview(result?.data?.previewImageUrl || result?.data?.thumbnailUrl || savedPreview);
            setStatusMessage(
                variables?.saveAsVariant
                    ? `새 변형을 저장했습니다. 현재 버전 v${result?.data?.versionNo || '?'}`
                    : isOverwriteSave
                    ? `새 버전을 저장했습니다. 현재 버전 v${result?.data?.versionNo || '?'}`
                    : '새 디자인 문서를 저장했습니다. 이어서 버전 관리할 수 있어요.'
            );

            await queryClient.invalidateQueries({
                queryKey: ['design-documents', member.memberId],
            });
            await queryClient.invalidateQueries({ queryKey: ['design-documents'] });
            await queryClient.invalidateQueries({ queryKey: ['my-info'] });
            await queryClient.invalidateQueries({ queryKey: ['design-document', designIdFromQuery] });

            if (nextDesignId) {
                hydratedDesignIdRef.current = '';
                startSubmitTransition(() => {
                    navigate(`${location.pathname}?designId=${encodeURIComponent(nextDesignId)}&version=${result?.data?.versionNo || result?.data?.latestVersionNo || 1}`, {
                        replace: true,
                        viewTransition: true,
                    });
                });
            }

            setIsSaveNameDialogOpen(false);
            setSaveNameInput('');
            setSaveDialogMode('save');

            await alert(
                isOverwriteSave
                    ? '디자인 새 버전을 저장했습니다.'
                    : '디자인 요청을 저장했습니다.'
            );
        },
        onError: async (error) => {
            await alert(error?.customMessage || error?.message || '디자인 저장에 실패했습니다.');
        },
    });

    const deleteDesignMutation = useMutation({
        mutationFn: deleteDesignDocument,
        onSuccess: async (_, aiDesignId) => {
            await queryClient.invalidateQueries({
                queryKey: ['design-documents', member.memberId],
            });
            await queryClient.invalidateQueries({ queryKey: ['design-documents'] });

            if (aiDesignId === designIdFromQuery) {
                hydratedDesignIdRef.current = '';
                setSavedPreview('');
                navigate(location.pathname, {
                    replace: true,
                    viewTransition: true,
                });
            }

            await alert('저장된 디자인을 삭제했습니다.');
        },
        onError: async (error) => {
            await alert(error?.customMessage || error?.message || '디자인 삭제에 실패했습니다.');
        },
    });

    async function saveDesignToServer() {
        if (!member.memberId) {
            saveLoginRedirect(location.pathname + location.search);
            await alert('로그인이 필요한 서비스입니다.');
            navigate('/login', { viewTransition: true });
            return;
        }

        const defaultName = buildDefaultDesignName(currentDesignMeta);

        if (designIdFromQuery) {
            saveRequestMutation.mutate({
                designName: defaultName,
                forceDuplicate: false,
            });
            return;
        }

        setSaveDialogMode('save');
        setSaveNameInput(defaultName);
        setIsSaveNameDialogOpen(true);
    };

    const saveDesignAsNewCopy = async () => {
        if (!member.memberId) {
            saveLoginRedirect(location.pathname + location.search);
            await alert('로그인이 필요한 서비스입니다.');
            navigate('/login', { viewTransition: true });
            return;
        }

        setSaveDialogMode('saveAs');
        setSaveNameInput(buildDefaultDesignName(currentDesignMeta));
        setIsSaveNameDialogOpen(true);
    };

    const saveDesignAsVariant = async () => {
        if (!member.memberId) {
            saveLoginRedirect(location.pathname + location.search);
            await alert('로그인이 필요한 서비스입니다.');
            navigate('/login', { viewTransition: true });
            return;
        }
        setSaveDialogMode('variant');
        setSaveNameInput(`${buildDefaultDesignName(currentDesignMeta)} 변형`);
        setIsSaveNameDialogOpen(true);
    };

    const handleSaveNameConfirm = async () => {
        if (saveNameConfirmRef.current || saveRequestMutation.isPending) return;
        const trimmedName = sanitizeTextValue(saveNameInput).trim();

        if (!trimmedName) {
            await alert('저장할 디자인 이름을 입력해주세요.');
            return;
        }

        saveNameConfirmRef.current = true;
        setIsCheckingSaveName(true);
        try {
            let documentsResult;
            try {
                documentsResult = await queryClient.fetchQuery({
                    queryKey: ['design-documents', member.memberId],
                    queryFn: () => getDesignDocuments(member.memberId),
                    retry: false,
                });
            } catch (error) {
                await alert(error?.customMessage || error?.message || '디자인 이름을 확인하지 못했습니다. 서버 연결을 확인한 뒤 다시 저장해주세요.');
                return;
            }
            const normalizedInputName = normalizeDesignName(trimmedName);
            const duplicated = (documentsResult?.data || []).some((document) => {
                if (saveDialogMode === 'save' && designIdFromQuery && document?.aiDesignId === designIdFromQuery) {
                    return false;
                }

                const latestVersion = [...(document?.versions || [])].sort(
                    (a, b) => (b.versionNo || 0) - (a.versionNo || 0)
                )[0];
                const existingName = normalizeDesignName(latestVersion?.designName || '');
                return existingName && existingName === normalizedInputName;
            });

            if (duplicated) {
                await alert('이미 사용중인 디자인 이름입니다. 다른 이름으로 저장해주세요.');
                return;
            }

            try {
                await saveRequestMutation.mutateAsync({
                    designName: trimmedName,
                    forceDuplicate: saveDialogMode === 'saveAs',
                    saveAsVariant: saveDialogMode === 'variant',
                });
            } catch {
                // The mutation's onError displays the save failure and keeps the dialog open.
            }
        } finally {
            saveNameConfirmRef.current = false;
            setIsCheckingSaveName(false);
        }
    };

    const handleSaveNameCancel = () => {
        if (saveRequestMutation.isPending || saveNameConfirmRef.current) {
            return;
        }

        setIsSaveNameDialogOpen(false);
        setSaveNameInput('');
        setSaveDialogMode('save');
    };

    const handleSaveNameKeyDown = async (event) => {
        if (event.nativeEvent?.isComposing || event.isComposing) {
            return;
        }

        if (event.key === 'Enter') {
            event.preventDefault();
            await handleSaveNameConfirm();
        }
    };

    async function loadSavedDesign() {
        if (!member.memberId) {
            saveLoginRedirect(location.pathname + location.search);
            await alert('로그인이 필요한 서비스입니다.');
            navigate('/login', { viewTransition: true });
            return;
        }

        setShowSavedDesignList((prev) => !prev);
    };

    const handleLoadSavedDesignItem = async (aiDesignId) => {
        if (!aiDesignId) {
            return;
        }

        setShowSavedDesignList(false);

        if (aiDesignId === designIdFromQuery) {
            hydratedDesignIdRef.current = '';
            await designDocumentQuery.refetch();
            return;
        }

        navigate(`${location.pathname}?designId=${aiDesignId}`, {
            replace: false,
            viewTransition: true,
        });
    };

    const handleDeleteSavedDesignItem = async (event, aiDesignId) => {
        event.stopPropagation();

        if (!aiDesignId) {
            return;
        }

        const shouldDelete = window.confirm('선택한 커스텀 디자인을 삭제할까요?');
        if (!shouldDelete) {
            return;
        }

        deleteDesignMutation.mutate(aiDesignId);
    };

    return (
        <div className="page custom-page custom-workspace">
            <CustomWorkspaceHeader page="design"/>

            <section className="workspace-card">
            <WorkspacePanelHeading title="이미지 작업실" description="이미지와 텍스트를 배치하고, 레이어 순서를 조정해 도안을 완성하세요." />
            <div className="custom-layout">
                <details className="custom-assets-panel" open={toolsOpen} onToggle={(event) => setToolsOpen(event.currentTarget.open)}>
                    <summary>에디터 도구 <span>펼치기 / 접기</span></summary>
                    <p className="custom-assets-desc">
                        자유곡선, 텍스트, 도형, 이미지, 레이어 정렬까지 한 화면에서 작업할 수 있어요.
                    </p>

                    <div className="tool-icon-grid">
                        <button type="button" className={`tool-icon-button ${tool === 'fill' ? 'active' : ''}`}
                            onClick={() => selectTool('fill')} title="색 채우기" aria-label="색 채우기" aria-pressed={tool === 'fill'}>
                            <PaintBucket size={20} />
                        </button>
                        <button
                            type="button"
                            className={`tool-icon-button ${tool === 'select' ? 'active' : ''}`}
                            onClick={() => selectTool('select')}
                            title="선택"
                        >
                            <MousePointer2 size={20} />
                        </button>

                        <button
                            type="button"
                            className={`tool-icon-button ${tool === 'draw' ? 'active' : ''}`}
                            onClick={() => selectTool('draw')}
                            title="자유곡선"
                        >
                            <Pencil size={20} />
                        </button>

                        <button
                            type="button"
                            className={`tool-icon-button ${tool === 'eraser' ? 'active' : ''}`}
                            onClick={() => selectTool('eraser')}
                            title="지우개"
                        >
                            <Eraser size={20} />
                        </button>

                        <button
                            type="button"
                            className="tool-icon-button"
                            onClick={addText}
                            title="텍스트"
                        >
                            <Type size={20} />
                        </button>

                        <button
                            type="button"
                            className={`tool-icon-button ${tool === 'shape-rect' ? 'active' : ''}`}
                            onClick={addRectangle}
                            title="사각형 도구"
                        >
                            <Square size={20} />
                        </button>

                        <button
                            type="button"
                            className={`tool-icon-button ${tool === 'shape-sharp-rect' ? 'active' : ''}`}
                            onClick={addSharpRectangle}
                            title="각진 사각형 도구"
                        >
                            <span className="sharp-rect-tool-icon" aria-hidden="true" />
                        </button>

                        <button
                            type="button"
                            className={`tool-icon-button ${tool === 'shape-circle' ? 'active' : ''}`}
                            onClick={addCircle}
                            title="원형 도구"
                        >
                            <CircleIcon size={20} />
                        </button>

                        <button
                            type="button"
                            className={`tool-icon-button ${tool === 'shape-triangle' ? 'active' : ''}`}
                            onClick={addTriangle}
                            title="삼각형 도구"
                        >
                            <TriangleIcon size={20} />
                        </button>
                    </div>

                    <div className="editor-group">
                        <label className="asset-upload-title">브러시 색상</label>
                        <input
                            type="color"
                            value={brushColor}
                            onChange={(e) => setBrushColor(e.target.value)}
                            className="color-input"
                        />
                    </div>

                    <div className="editor-group">
                        <label className="asset-upload-title">채우기 색상</label>
                        <input
                            type="color"
                            value={fillColor}
                            aria-label="채우기 색상"
                            onChange={(e) => setFillColor(e.target.value)}
                            className="color-input"
                        />
                    </div>

                    <div className="editor-group">
                        <label className="asset-upload-title" htmlFor="layer-opacity">레이어 불투명도 {opacity}%</label>
                        <input id="layer-opacity" type="range" min="0" max="100" step="1" value={opacity}
                            disabled={!selectedLayerId} onChange={(event) => changeOpacity(event.target.value)} />
                        <span className="range-value">0%는 완전 투명, 100%는 불투명 · 레이어를 선택하세요.</span>
                    </div>

                    <div className="editor-group">
                        <label className="asset-upload-title">테두리 색상</label>
                        <input
                            type="color"
                            value={strokeColor}
                            onChange={(e) => setStrokeColor(e.target.value)}
                            className="color-input"
                        />

                        <label className="stroke-toggle-row">
                            <input
                                type="checkbox"
                                checked={noStroke}
                                onChange={(e) => setNoStroke(e.target.checked)}
                            />
                            <span>테두리 없음</span>
                        </label>
                    </div>

                    <div className="editor-group">
                        <label className="asset-upload-title">브러시 두께</label>
                        <input
                            type="range"
                            min="1"
                            max="40"
                            value={brushSize}
                            onChange={(e) => setBrushSize(Number(e.target.value))}
                        />
                        <span className="range-value">{brushSize}px</span>
                    </div>

                    <div className="editor-group">
                        <label className="asset-upload-title">텍스트 크기</label>
                        <input
                            type="range"
                            min="14"
                            max="96"
                            value={fontSize}
                            onChange={(e) => setFontSize(Number(e.target.value))}
                        />
                        <span className="range-value">{fontSize}px</span>
                    </div>

                    <div className="asset-upload-box">
                        <strong className="asset-upload-title">구매한 디자인</strong>
                        <Link to="/goods?category=design">디자인 둘러보기</Link>
                        <div className="editor-character-picks">
                            {purchasedDesigns.map(item => <button type="button" key={item.aiDesignId}
                                aria-label={item.title + ' 레이어 추가'} title={item.title}
                                onClick={() => addImageLayer(item.previewImageUrl, item.title, true).catch(() => setStatusMessage('캐릭터 이미지를 불러오지 못했습니다.'))}>
                                <img src={item.previewImageUrl} alt="" loading="lazy" />
                            </button>)}
                        </div>
                    </div>
                    <div className="asset-upload-box">
                        <label className="asset-upload-title">이미지 업로드</label>
                        <button
                            type="button"
                            className="secondary-action"
                            onClick={() => uploadInputRef.current?.click()}
                        >
                            이미지 추가하기
                        </button>
                        <input
                            ref={uploadInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden-input"
                            onChange={handleUploadImage}
                        />
                    </div>

                    <div className="asset-help-box">
                        <p>PNG 투명 배경 이미지를 사용하면 굿즈 시안 배치가 더 깔끔해집니다.</p>
                    </div>
                </details>

                <section className="custom-main-content">
                    <div className="custom-box">
                        <div className="custom-editor-shell">
                            <div className="editor-toolbar">
                                <button
                                    type="button"
                                    className="toolbar-icon-button"
                                    onClick={undoCanvas}
                                    disabled={!canUndo}
                                    title="실행 취소 Ctrl+Z"
                                >
                                    <Undo2 size={18} />
                                </button>
                                <button
                                    type="button"
                                    className="toolbar-icon-button"
                                    onClick={redoCanvas}
                                    disabled={!canRedo}
                                    title="다시 실행 Ctrl+Y"
                                >
                                    <Redo2 size={18} />
                                </button>
                                <button
                                    type="button"
                                    className="toolbar-icon-button danger"
                                    onClick={() => {
                                        const deleted = removeSelectedObject();
                                        if (!deleted) {
                                            alert('삭제할 요소를 먼저 선택해주세요.');
                                        }
                                    }}
                                    title="선택한 레이어 삭제"
                                >
                                    <Trash2 size={18} />
                                </button>
                            </div>

                            <CanvasBackdrop value={backdrop} onChange={setBackdrop}/>
                            <div className="custom-preview large fabric-preview" style={{ '--artboard-preview': backdrop || undefined }}>
                                <div
                                    ref={canvasViewportRef}
                                    className="fabric-canvas-viewport"
                                    style={{ height: `${CANVAS_HEIGHT * canvasScale}px` }}
                                >
                                    <div
                                        className="fabric-canvas-stage"
                                        style={{
                                            width: `${CANVAS_WIDTH}px`,
                                            height: `${CANVAS_HEIGHT}px`,
                                            transform: `scale(${canvasScale})`,
                                        }}
                                    >
                                        <canvas ref={htmlCanvasRef} />
                                    </div>
                                </div>
                            </div>

                            <div className="editor-status-bar">
                                <span className={`status-dot ${canvasReady ? 'ready' : ''}`} />
                                <p>{statusMessage}</p>
                            </div>
                        </div>

                        <div className="custom-form editor-side-panel">
                            <LayerPanel
                                layers={layers}
                                selectedLayerId={selectedLayerId}
                                layerName={layerName}
                                dragOverLayerId={dragOverLayerId}
                                onLayerNameChange={handleLayerNameChange}
                                onLayerNameBlur={handleLayerNameBlur}
                                onLayerNameKeyDown={handleLayerNameKeyDown}
                                onMoveLayerUp={moveLayerUp}
                                onMoveLayerDown={moveLayerDown}
                                onSelectLayer={selectLayer}
                                onLayerDragStart={handleLayerDragStart}
                                onLayerDragOver={handleLayerDragOver}
                                onLayerDrop={handleLayerDrop}
                                onLayerDragEnd={handleLayerDragEnd}
                                getLayerIcon={getLayerIcon}
                            />

                            <VersionBrowser versions={designDocumentQuery.data?.data?.versions}
                                onSelect={(version) => navigate(location.pathname + '?designId=' + designIdFromQuery + '&version=' + version)} />
                            <SaveLoadPanel
                                designIdFromQuery={designIdFromQuery}
                                savedPreview={savedPreview}
                                showSavedDesignList={showSavedDesignList}
                                isSavedDesignsLoading={savedDesignDocumentsQuery.isLoading}
                                savedDesigns={savedDesigns}
                                isDeleting={deleteDesignMutation.isPending}
                                onCreateNewDesign={createNewDesign}
                                onSaveDesign={saveDesignToServer}
                                onSaveAsNew={saveDesignAsNewCopy}
                                onSaveAsVariant={saveDesignAsVariant}
                                onLoadSavedList={loadSavedDesign}
                                onLoadSavedItem={handleLoadSavedDesignItem}
                                onDeleteSavedItem={handleDeleteSavedDesignItem}
                                formatSavedDesignDate={formatSavedDesignDate}
                            />
                        </div>
                    </div>
                    <SaveNameDialog
                        isOpen={isSaveNameDialogOpen}
                        saveDialogMode={saveDialogMode}
                        designIdFromQuery={designIdFromQuery}
                        saveNameInput={saveNameInput}
                        isSaving={saveRequestMutation.isPending || isCheckingSaveName}
                        onCancel={handleSaveNameCancel}
                        onChangeName={(event) => setSaveNameInput(sanitizeTextValue(event.target.value))}
                        onKeyDown={handleSaveNameKeyDown}
                        onConfirm={handleSaveNameConfirm}
                    />
                </section>
            </div>
            </section>
        </div>
    );
};

export default DesignCustomPage;
