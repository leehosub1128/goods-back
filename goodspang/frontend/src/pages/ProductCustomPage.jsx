import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import CustomWorkspaceHeader from '../components/CustomWorkspaceHeader';
import {
    createCustomProductFromDesign,
    createDesignDocument,
    getDesignDocuments,
    getMyCustomProducts,
    getDesignDocument,
    resolveImageUrl,
    uploadDesignImage,
} from '../api/designApi';
import { usePurchasedDesigns } from '../hooks/usePurchasedDesigns';
import { getProducts } from '../api/productApi';
import { getMyInfo } from '../api/memberApi';
import {
    CUSTOM_PRODUCT_CATALOG,
    findMatchingBackendProduct,
    getCatalogItemById,
    getInitialOptionState,
    getPhoneCaseModelByValue,
} from '../data/customProductCatalog';
import { getStoredUser, saveAuthSession, saveLoginRedirect } from '../utils/auth';
import ProductBuildPanel from '../components/product-custom/ProductBuildPanel.jsx';
import SavedDesignPanel from '../components/product-custom/SavedDesignPanel.jsx';
import DesignLibraryModal from '../components/product-custom/DesignLibraryModal.jsx';
import { composeProductArtwork } from '../utils/composeProductArtwork.js';
import './ProductCustomPage.css';
import './CustomWorkspace.css';
import { buildCustomization, readCustomization } from '../utils/customization';
import { selectVersion } from '../utils/designVersions';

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

const RECENT_SAVED_DESIGN_LIMIT = 8;
const RECENT_SAVED_DESIGN_VISIBLE_COUNT = 4;
const TEST3D_DRAFT_STORAGE_KEY = 'goodsboys:test3d-preview';

const readTest3dDraft = () => {
    try {
        const value = localStorage.getItem(TEST3D_DRAFT_STORAGE_KEY);
        return value ? JSON.parse(value) : null;
    } catch {
        return null;
    }
};

const dataUrlToFile = (dataUrl, filename) => {
    const [header, encoded] = String(dataUrl).split(',');
    const mimeType = header.match(/data:(.*?);base64/)?.[1] || 'image/png';
    const binary = atob(encoded || '');
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));

    return new File([bytes], filename, { type: mimeType });
};

const mapTest3dPlacement = (placement) => ({
    front: 'front-center',
    back: 'back-center',
    left: 'front-center',
    right: 'front-center',
}[placement] || 'front-center');
const DESIGN_SOURCE_TABS = [
    { key: 'mine', label: '내 디자인' },
    { key: 'purchased', label: '구매한 디자인' },
];
const shirtPrintStart = catalog => ['short-sleeve', 'long-sleeve'].includes(catalog)
    ? { x: 0, y: 0, scale: .4, rotation: 0 } : undefined;

const PHONE_CASE_COLOR_STYLES = {
    clear: {
        '--case-shell-bg': 'linear-gradient(180deg, rgba(255,255,255,0.72), rgba(241,245,249,0.55))',
        '--case-shell-border': 'rgba(203, 213, 225, 0.68)',
        '--case-shell-inner': 'rgba(255,255,255,0.9)',
        '--case-highlight': 'rgba(255,255,255,0.92)',
        '--case-shadow': 'rgba(148, 163, 184, 0.35)',
    },
    red: {
        '--case-shell-bg': 'linear-gradient(180deg, rgba(255,205,210,0.92), rgba(239,68,68,0.56))',
        '--case-shell-border': 'rgba(185, 28, 28, 0.42)',
        '--case-shell-inner': 'rgba(255, 236, 236, 0.78)',
        '--case-highlight': 'rgba(255, 245, 245, 0.88)',
        '--case-shadow': 'rgba(153, 27, 27, 0.28)',
    },
    orange: {
        '--case-shell-bg': 'linear-gradient(180deg, rgba(254,215,170,0.92), rgba(249,115,22,0.52))',
        '--case-shell-border': 'rgba(194, 65, 12, 0.4)',
        '--case-shell-inner': 'rgba(255, 243, 224, 0.8)',
        '--case-highlight': 'rgba(255, 247, 237, 0.88)',
        '--case-shadow': 'rgba(194, 65, 12, 0.26)',
    },
    yellow: {
        '--case-shell-bg': 'linear-gradient(180deg, rgba(254,249,195,0.94), rgba(250,204,21,0.48))',
        '--case-shell-border': 'rgba(161, 98, 7, 0.34)',
        '--case-shell-inner': 'rgba(255, 251, 235, 0.82)',
        '--case-highlight': 'rgba(255, 255, 255, 0.9)',
        '--case-shadow': 'rgba(161, 98, 7, 0.2)',
    },
    green: {
        '--case-shell-bg': 'linear-gradient(180deg, rgba(220,252,231,0.94), rgba(34,197,94,0.46))',
        '--case-shell-border': 'rgba(21, 128, 61, 0.36)',
        '--case-shell-inner': 'rgba(240, 253, 244, 0.82)',
        '--case-highlight': 'rgba(255, 255, 255, 0.9)',
        '--case-shadow': 'rgba(21, 128, 61, 0.22)',
    },
    blue: {
        '--case-shell-bg': 'linear-gradient(180deg, rgba(219,234,254,0.94), rgba(59,130,246,0.5))',
        '--case-shell-border': 'rgba(29, 78, 216, 0.36)',
        '--case-shell-inner': 'rgba(239, 246, 255, 0.82)',
        '--case-highlight': 'rgba(255, 255, 255, 0.92)',
        '--case-shadow': 'rgba(30, 64, 175, 0.22)',
    },
    navy: {
        '--case-shell-bg': 'linear-gradient(180deg, rgba(191,219,254,0.76), rgba(30,41,59,0.72))',
        '--case-shell-border': 'rgba(15, 23, 42, 0.44)',
        '--case-shell-inner': 'rgba(219, 234, 254, 0.42)',
        '--case-highlight': 'rgba(226, 232, 240, 0.58)',
        '--case-shadow': 'rgba(15, 23, 42, 0.28)',
    },
    purple: {
        '--case-shell-bg': 'linear-gradient(180deg, rgba(233,213,255,0.94), rgba(147,51,234,0.52))',
        '--case-shell-border': 'rgba(107, 33, 168, 0.38)',
        '--case-shell-inner': 'rgba(250, 245, 255, 0.8)',
        '--case-highlight': 'rgba(255, 255, 255, 0.9)',
        '--case-shadow': 'rgba(107, 33, 168, 0.24)',
    },
};

const CASE_SWATCH_COLORS = {
    black: '#202124',
    white: '#ffffff',
    melange: '#a7a9af',
    clear: 'linear-gradient(135deg, #ffffff 0%, #eef2f7 55%, #cbd5e1 100%)',
    red: '#ef4444',
    orange: '#f97316',
    yellow: '#facc15',
    green: '#22c55e',
    blue: '#3b82f6',
    navy: '#1e293b',
    purple: '#9333ea',
};


const PHONE_MODEL_RENDER_SPECS = {
    default: {
        width: 258,
        height: 510,
        radius: 38,
        printArea: { top: '15%', left: '14%', width: '72%', height: '69%', radius: '26px' },
        camera: { top: 34, left: 24, scale: 1 },
    },
    'iphone-13-mini': {
        width: 240,
        height: 468,
        radius: 34,
        printArea: { top: '15%', left: '13%', width: '74%', height: '68%', radius: '24px' },
        camera: { top: 30, left: 22, scale: 0.94 },
    },
    'iphone-se-3': {
        width: 236,
        height: 470,
        radius: 34,
        printArea: { top: '15%', left: '13%', width: '74%', height: '69%', radius: '24px' },
        camera: { top: 28, left: 22, scale: 0.88 },
    },
    'iphone-14-plus': {
        width: 270,
        height: 525,
        radius: 40,
        printArea: { top: '15%', left: '14%', width: '72%', height: '70%', radius: '26px' },
        camera: { top: 34, left: 24, scale: 1 },
    },
    'iphone-15-plus': {
        width: 270,
        height: 525,
        radius: 40,
        printArea: { top: '15%', left: '14%', width: '72%', height: '70%', radius: '26px' },
        camera: { top: 34, left: 24, scale: 1 },
    },
    'iphone-16-plus': {
        width: 272,
        height: 530,
        radius: 40,
        printArea: { top: '15%', left: '14%', width: '72%', height: '70%', radius: '26px' },
        camera: { top: 34, left: 24, scale: 0.96 },
    },
    'iphone-13-pro-max': {
        width: 274,
        height: 532,
        radius: 42,
        printArea: { top: '14%', left: '14%', width: '72%', height: '70%', radius: '28px' },
        camera: { top: 28, left: 20, scale: 1.04 },
    },
    'iphone-14-pro-max': {
        width: 276,
        height: 536,
        radius: 42,
        printArea: { top: '14%', left: '14%', width: '72%', height: '70%', radius: '28px' },
        camera: { top: 28, left: 20, scale: 1.04 },
    },
    'iphone-15-pro-max': {
        width: 276,
        height: 536,
        radius: 42,
        printArea: { top: '14%', left: '14%', width: '72%', height: '70%', radius: '28px' },
        camera: { top: 28, left: 20, scale: 1.04 },
    },
    'iphone-16-pro-max': {
        width: 278,
        height: 540,
        radius: 42,
        printArea: { top: '14%', left: '14%', width: '72%', height: '70%', radius: '28px' },
        camera: { top: 28, left: 20, scale: 1.04 },
    },
    'galaxy-s24': {
        width: 250,
        height: 508,
        radius: 32,
        printArea: { top: '15%', left: '13%', width: '74%', height: '69%', radius: '22px' },
        camera: { top: 34, left: 22, scale: 1 },
    },
    'galaxy-s24-plus': {
        width: 262,
        height: 520,
        radius: 32,
        printArea: { top: '15%', left: '13%', width: '74%', height: '69%', radius: '22px' },
        camera: { top: 34, left: 22, scale: 1 },
    },
    'galaxy-s24-ultra': {
        width: 272,
        height: 540,
        radius: 24,
        printArea: { top: '14%', left: '12%', width: '76%', height: '71%', radius: '18px' },
        camera: { top: 30, left: 18, scale: 1.02 },
    },
    'galaxy-s25': {
        width: 250,
        height: 508,
        radius: 32,
        printArea: { top: '15%', left: '13%', width: '74%', height: '69%', radius: '22px' },
        camera: { top: 34, left: 22, scale: 1 },
    },
    'galaxy-s25-plus': {
        width: 264,
        height: 522,
        radius: 32,
        printArea: { top: '15%', left: '13%', width: '74%', height: '69%', radius: '22px' },
        camera: { top: 34, left: 22, scale: 1 },
    },
    'galaxy-s25-ultra': {
        width: 274,
        height: 542,
        radius: 24,
        printArea: { top: '14%', left: '12%', width: '76%', height: '71%', radius: '18px' },
        camera: { top: 30, left: 18, scale: 1.02 },
    },
    'galaxy-z-flip-5': {
        width: 246,
        height: 494,
        radius: 28,
        printArea: { top: '20%', left: '14%', width: '72%', height: '64%', radius: '20px' },
        camera: { top: 26, left: 20, scale: 0.96 },
    },
    'galaxy-z-flip-6': {
        width: 248,
        height: 500,
        radius: 28,
        printArea: { top: '20%', left: '14%', width: '72%', height: '64%', radius: '20px' },
        camera: { top: 26, left: 20, scale: 0.96 },
    },
    'pixel-9-pro-xl': {
        width: 270,
        height: 530,
        radius: 36,
        printArea: { top: '18%', left: '13%', width: '74%', height: '66%', radius: '24px' },
        camera: { top: 48, left: 26, scale: 1.02 },
    },
};

const renderPhoneCamera = (layout, cameraSpec) => {
    switch (layout) {
        case 'single':
            return (
                <div
                    className="phone-camera-cluster camera-single"
                    style={{
                        top: cameraSpec?.top,
                        left: cameraSpec?.left,
                        transform: `scale(${cameraSpec?.scale || 1})`,
                    }}
                >
                    <span className="camera-lens lens-lg" />
                    <span className="camera-flash" />
                </div>
            );
        case 'iphone-dual':
            return (
                <div
                    className="phone-camera-cluster camera-iphone-dual"
                    style={{
                        top: cameraSpec?.top,
                        left: cameraSpec?.left,
                        transform: `scale(${cameraSpec?.scale || 1})`,
                    }}
                >
                    <span className="camera-lens lens-md lens-top-left" />
                    <span className="camera-lens lens-md lens-bottom-right" />
                    <span className="camera-flash flash-top-right" />
                </div>
            );
        case 'iphone-vertical-dual':
            return (
                <div
                    className="phone-camera-cluster camera-iphone-vertical-dual"
                    style={{
                        top: cameraSpec?.top,
                        left: cameraSpec?.left,
                        transform: `scale(${cameraSpec?.scale || 1})`,
                    }}
                >
                    <span className="camera-lens lens-md lens-top-center" />
                    <span className="camera-lens lens-md lens-bottom-center" />
                    <span className="camera-flash flash-side-small" />
                </div>
            );
        case 'iphone-triple':
            return (
                <div
                    className="phone-camera-cluster camera-iphone-triple"
                    style={{
                        top: cameraSpec?.top,
                        left: cameraSpec?.left,
                        transform: `scale(${cameraSpec?.scale || 1})`,
                    }}
                >
                    <span className="camera-lens lens-md lens-top-left" />
                    <span className="camera-lens lens-md lens-top-right" />
                    <span className="camera-lens lens-md lens-bottom-left" />
                    <span className="camera-flash flash-bottom-right" />
                    <span className="camera-sensor sensor-bottom-right" />
                </div>
            );
        case 'samsung-contour-triple':
            return (
                <div
                    className="phone-camera-cluster camera-samsung-contour"
                    style={{
                        top: cameraSpec?.top,
                        left: cameraSpec?.left,
                        transform: `scale(${cameraSpec?.scale || 1})`,
                    }}
                >
                    <span className="camera-lens lens-md lens-vertical-1" />
                    <span className="camera-lens lens-md lens-vertical-2" />
                    <span className="camera-lens lens-md lens-vertical-3" />
                    <span className="camera-flash flash-side" />
                </div>
            );
        case 'samsung-ultra':
            return (
                <div
                    className="phone-camera-cluster camera-samsung-ultra"
                    style={{
                        top: cameraSpec?.top,
                        left: cameraSpec?.left,
                        transform: `scale(${cameraSpec?.scale || 1})`,
                    }}
                >
                    <span className="camera-lens lens-lg lens-ultra-1" />
                    <span className="camera-lens lens-lg lens-ultra-2" />
                    <span className="camera-lens lens-md lens-ultra-3" />
                    <span className="camera-lens lens-md lens-ultra-4" />
                    <span className="camera-flash flash-ultra" />
                    <span className="camera-sensor sensor-ultra" />
                </div>
            );
        case 'samsung-a-quad':
            return (
                <div
                    className="phone-camera-cluster camera-samsung-aquad"
                    style={{
                        top: cameraSpec?.top,
                        left: cameraSpec?.left,
                        transform: `scale(${cameraSpec?.scale || 1})`,
                    }}
                >
                    <span className="camera-lens lens-md lens-vertical-1" />
                    <span className="camera-lens lens-md lens-vertical-2" />
                    <span className="camera-lens lens-md lens-vertical-3" />
                    <span className="camera-lens lens-sm lens-vertical-4" />
                    <span className="camera-flash flash-side" />
                </div>
            );
        case 'pixel-bar':
            return (
                <div
                    className="phone-camera-cluster camera-pixel-bar"
                    style={{
                        top: cameraSpec?.top,
                        left: cameraSpec?.left,
                        transform: `scale(${cameraSpec?.scale || 1})`,
                    }}
                >
                    <span className="camera-lens lens-md lens-bar-left" />
                    <span className="camera-lens lens-md lens-bar-right" />
                    <span className="camera-flash flash-bar" />
                </div>
            );
        case 'pixel-pill':
            return (
                <div
                    className="phone-camera-cluster camera-pixel-pill"
                    style={{
                        top: cameraSpec?.top,
                        left: cameraSpec?.left,
                        transform: `scale(${cameraSpec?.scale || 1})`,
                    }}
                >
                    <span className="camera-lens lens-md lens-bar-left" />
                    <span className="camera-lens lens-md lens-bar-right" />
                    <span className="camera-flash flash-bar" />
                </div>
            );
        case 'flip-dual':
            return (
                <div
                    className="phone-camera-cluster camera-flip-dual"
                    style={{
                        top: cameraSpec?.top,
                        left: cameraSpec?.left,
                        transform: `scale(${cameraSpec?.scale || 1})`,
                    }}
                >
                    <span className="camera-lens lens-md lens-flip-1" />
                    <span className="camera-lens lens-md lens-flip-2" />
                </div>
            );
        case 'samsung-floating-triple':
        default:
            return (
                <div
                    className="phone-camera-cluster camera-samsung-floating"
                    style={{
                        top: cameraSpec?.top,
                        left: cameraSpec?.left,
                        transform: `scale(${cameraSpec?.scale || 1})`,
                    }}
                >
                    <span className="camera-lens lens-md lens-vertical-1" />
                    <span className="camera-lens lens-md lens-vertical-2" />
                    <span className="camera-lens lens-md lens-vertical-3" />
                    <span className="camera-flash flash-side" />
                </div>
            );
    }
};

const ProductCustomPage = () => {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [member, setMember] = useState(() => getStoredUser());
    const [searchParams] = useSearchParams();
    const [test3dDraft] = useState(readTest3dDraft);
    const [test3dImportStatus, setTest3dImportStatus] = useState('idle');
    const [test3dImportAttempt, setTest3dImportAttempt] = useState(0);
    const test3dImportStartedRef = useRef(null);
    const isFrom3d = searchParams.get('source') === '3d';
    const has3dDraft = isFrom3d && Boolean(test3dDraft);
    const isFromHuman = searchParams.get('source') === 'human';
    const humanDesignId = isFromHuman ? searchParams.get('designId') : null;
    const productDesignId = !isFromHuman && !isFrom3d ? searchParams.get('designId') : null;
    const humanImportRef = useRef('');
    const [humanImportStatus, setHumanImportStatus] = useState('idle');
    const productRestoreRef = useRef('');
    const productRestoreAppliedRef = useRef('');
    const restoredProductCatalogRef = useRef('');
    const [pendingProductRestore, setPendingProductRestore] = useState(null);
    const [productRestoreStatus, setProductRestoreStatus] = useState('idle');

    // The session lives only in memory (auth.js cachedMember), so a hard refresh
    // on this page loses memberId even though the cookie is still valid. Rehydrate
    // from the server when it's missing so save/load isn't wrongly gated behind login.
    useEffect(() => {
        if (member.memberId) {
            return;
        }

        let active = true;
        getMyInfo()
            .then((result) => {
                const nextMember = result?.data;
                if (active && nextMember?.memberId) {
                    saveAuthSession({ member: nextMember });
                    setMember(nextMember);
                }
            })
            .catch(() => {});

        return () => {
            active = false;
        };
    }, [member.memberId]);
    const [isNavigating, startNavigationTransition] = useTransition();

    const initialCatalogId = isFrom3d || isFromHuman ? 'short-sleeve' : searchParams.get('catalog') || CUSTOM_PRODUCT_CATALOG[0].id;
    const [catalogId, setCatalogId] = useState(initialCatalogId);
    const [variantSelections, setVariantSelections] = useState(
        getInitialOptionState(getCatalogItemById(initialCatalogId))
    );
    const [form, setForm] = useState({
        backendProductId: '',
    });
    const { designs: purchasedDesigns, query: ordersQuery } = usePurchasedDesigns(member.memberId);
    const initialCharacter = !isFrom3d && !isFromHuman && !searchParams.has('designId') && !searchParams.has('customProductId')
        ? purchasedDesigns.find(item => item.slug && item.slug === searchParams.get('character')) : null;
    const [designLayers, setDesignLayers] = useState(() => initialCharacter
        ? [{ layerId: initialCharacter.aiDesignId, design: initialCharacter, initialState: shirtPrintStart(initialCatalogId) }] : []);
    const [layerStates, setLayerStates] = useState({});
    const restoredSelection = useRef('');
    const [restoreError, setRestoreError] = useState('');
    const pendingSubmissionRef = useRef(null);
    const [activeLayerId, setActiveLayerId] = useState(initialCharacter?.aiDesignId || '');
    const [isDesignLibraryOpen, setIsDesignLibraryOpen] = useState(false);
    const [designLibraryPage, setDesignLibraryPage] = useState(1);
    const [recentDesignPage, setRecentDesignPage] = useState(0);
    const [activeDesignSource, setActiveDesignSource] = useState(initialCharacter || searchParams.get('library') === 'purchased' ? 'purchased' : 'mine');

    const { data: productResponse } = useQuery({
        queryKey: ['products'],
        queryFn: getProducts,
    });

    const designDocumentsQuery = useQuery({
        queryKey: ['design-documents', member.memberId],
        queryFn: () => getDesignDocuments(),
        enabled: Boolean(member.memberId),
    });
    const humanDocumentQuery = useQuery({
        queryKey: ['design-document', humanDesignId],
        queryFn: () => getDesignDocument(humanDesignId),
        enabled: Boolean(humanDesignId && member.memberId),
    });

    const requestId = searchParams.get('customProductId');
    const selectedDocumentId = searchParams.get('designId');
    const selectedVersion = searchParams.get('version');
    const requestsQuery = useQuery({ queryKey: ['my-custom-products', member.memberId], queryFn: getMyCustomProducts, enabled: Boolean(requestId && member.memberId) });
    const storedRequest = requestsQuery.data?.data?.find((item) => String(item.customProductId) === requestId);
    const storedSpecification = useMemo(() => {
        const saved = readCustomization(storedRequest?.customizationJson);
        if (['left-chest', 'right-chest'].includes(saved?.options?.placement)) {
            return { ...saved, options: { ...saved.options, placement: 'front-center' } };
        }
        return saved;
    }, [storedRequest?.customizationJson]);

    const products = useMemo(() => productResponse?.data || [], [productResponse?.data]);
    const savedDesigns = useMemo(() => {
        return (designDocumentsQuery.data?.data || [])
            .map((document) => {
                const latestVersion = [...(document.versions || [])].sort(
                    (a, b) => (b.versionNo || 0) - (a.versionNo || 0)
                )[0];
                const parsed = parseDesignJson(latestVersion?.designJson);

                return {
                    aiDesignId: document.aiDesignId,
                    versionNo: latestVersion?.versionNo || 1,
                    title:
                        parsed?.designName ||
                        parsed?.productName ||
                        parsed?.designType || `디자인 #${document.aiDesignId}`,
                    previewImageUrl:
                        latestVersion?.previewImageUrl ||
                        latestVersion?.thumbnailUrl ||
                        document.versions?.[0]?.previewImageUrl ||
                        '',
                    designJson: parsed,
                    updatedAt: document.updatedAt,
                };
            })
            .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
    }, [designDocumentsQuery.data?.data]);

    const currentSavedDesigns = activeDesignSource === 'purchased' ? purchasedDesigns : savedDesigns;
    const designSourceTabs = useMemo(
        () =>
            DESIGN_SOURCE_TABS.map((tab) => ({
                ...tab,
                count: tab.key === 'purchased' ? purchasedDesigns.length : savedDesigns.length,
            })),
        [purchasedDesigns.length, savedDesigns.length]
    );

    const recentSavedDesigns = useMemo(
        () => currentSavedDesigns.slice(0, RECENT_SAVED_DESIGN_LIMIT),
        [currentSavedDesigns]
    );
    const recentDesignTotalPages = Math.max(
        1,
        Math.ceil(recentSavedDesigns.length / RECENT_SAVED_DESIGN_VISIBLE_COUNT)
    );
    const visibleRecentSavedDesigns = useMemo(() => {
        const startIndex = recentDesignPage * RECENT_SAVED_DESIGN_VISIBLE_COUNT;
        return recentSavedDesigns.slice(
            startIndex,
            startIndex + RECENT_SAVED_DESIGN_VISIBLE_COUNT
        );
    }, [recentDesignPage, recentSavedDesigns]);
    const designLibraryTotalPages = Math.max(1, Math.ceil(currentSavedDesigns.length / 8));
    const designLibraryPageNumbers = useMemo(
        () => Array.from({ length: designLibraryTotalPages }, (_, index) => index + 1),
        [designLibraryTotalPages]
    );
    const pagedSavedDesigns = useMemo(() => {
        const startIndex = (designLibraryPage - 1) * 8;
        return currentSavedDesigns.slice(startIndex, startIndex + 8);
    }, [currentSavedDesigns, designLibraryPage]);

    const selectedCatalog = useMemo(() => getCatalogItemById(catalogId), [catalogId]);
    const selectedPhoneModel = useMemo(() => {
        if (selectedCatalog.id !== 'phone-case') {
            return null;
        }

        return getPhoneCaseModelByValue(variantSelections.model);
    }, [selectedCatalog.id, variantSelections.model]);
    const selectedPhoneRenderSpec = useMemo(() => {
        if (!selectedPhoneModel) {
            return PHONE_MODEL_RENDER_SPECS.default;
        }

        return PHONE_MODEL_RENDER_SPECS[selectedPhoneModel.value] || PHONE_MODEL_RENDER_SPECS.default;
    }, [selectedPhoneModel]);
    const selectedCaseColorStyle = useMemo(() => {
        if (selectedCatalog.id !== 'phone-case') {
            return {};
        }

        return {
            ...(PHONE_CASE_COLOR_STYLES[variantSelections.baseColor] || PHONE_CASE_COLOR_STYLES.clear),
            '--product-solid-color': variantSelections.baseColor === 'clear' ? '#ffffff' : CASE_SWATCH_COLORS[variantSelections.baseColor] || '#ffffff',
        };
    }, [selectedCatalog.id, variantSelections.baseColor]);
    const selectedApparelColorStyle = useMemo(() => {
        if (!['shirt', 'long-shirt', 'pants', 'keyring', 'cap'].includes(selectedCatalog.previewShape)) {
            return {};
        }

        return {
            '--apparel-border': variantSelections.color === 'navy' ? '#536071' : 'rgba(42, 47, 52, .28)',
            '--product-solid-color': variantSelections.color === 'clear' ? '#ffffff' : CASE_SWATCH_COLORS[variantSelections.color] || '#ffffff',
        };
    }, [selectedCatalog.previewShape, variantSelections.color]);
    const phoneStageStyle = useMemo(() => {
        if (selectedCatalog.id !== 'phone-case') {
            return selectedApparelColorStyle;
        }

        return {
            ...selectedCaseColorStyle,
            width: `${selectedPhoneRenderSpec.width}px`,
            height: `${selectedPhoneRenderSpec.height}px`,
            borderRadius: `${selectedPhoneRenderSpec.radius}px`,
        };
    }, [selectedApparelColorStyle, selectedCaseColorStyle, selectedCatalog.id, selectedPhoneRenderSpec]);
    const activePrintAreaStyle = useMemo(() => {
        if (selectedCatalog.id === 'phone-case') {
            return selectedPhoneRenderSpec.printArea;
        }

        if (selectedCatalog.printAreaByPlacement) {
            return (
                selectedCatalog.printAreaByPlacement[variantSelections.placement] ||
                selectedCatalog.printArea
            );
        }

        return selectedCatalog.printArea;
    }, [selectedCatalog, selectedPhoneRenderSpec, variantSelections.placement]);
    const productPreviewClassName = useMemo(() => {
        const placementClass = selectedCatalog.printAreaByPlacement
            ? `apparel-view-${variantSelections.placement || 'front-center'}`
            : '';
        const keyringShapeClass =
            selectedCatalog.previewShape === 'keyring'
                ? `keyring-shape-${variantSelections.shape || 'round'}`
                : '';

        return [
            'product-preview-stage',
            `shape-${selectedCatalog.previewShape}`,
            placementClass,
            keyringShapeClass,
        ]
            .filter(Boolean)
            .join(' ');
    }, [
        selectedCatalog.previewShape,
        selectedCatalog.printAreaByPlacement,
        variantSelections.placement,
        variantSelections.shape,
    ]);
    const autoMatchedProduct = useMemo(
        () => findMatchingBackendProduct(products, selectedCatalog),
        [products, selectedCatalog]
    );

    useEffect(() => {
        const document = humanDocumentQuery.data?.data;
        const version = [...(document?.versions || [])].sort((a, b) => b.versionNo - a.versionNo)[0];
        const saved = parseDesignJson(version?.designJson);
        const versionKey = version ? `${document.aiDesignId}:${version.versionNo}` : '';
        if (!versionKey || humanImportRef.current === versionKey) return;
        humanImportRef.current = versionKey;
        if (saved?.mode !== 'human-preview' || !version.previewImageUrl) {
            queueMicrotask(() => setHumanImportStatus('error'));
            return;
        }
        queueMicrotask(() => {
            setCatalogId('short-sleeve');
            setVariantSelections((previous) => ({
                ...previous,
                placement: 'front-center',
                color: ({ '#f8fafc': 'clear', '#18202c': 'navy', '#3458e8': 'blue', '#f06a53': 'red' })[saved.shirtColor] || 'clear',
            }));
            const layerId = `${document.aiDesignId}-human-preview`;
            setDesignLayers([{
                layerId,
                design: {
                    aiDesignId: document.aiDesignId,
                    title: saved.designName || document.designName || '사람형 티셔츠 디자인',
                    previewImageUrl: version.previewImageUrl,
                    thumbnailUrl: version.thumbnailUrl || version.previewImageUrl,
                    sourceLabel: '사람형 3D 미리보기',
                },
            }]);
            setActiveLayerId(layerId);
            setHumanImportStatus('done');
        });
    }, [humanDocumentQuery.data?.data]);

    useEffect(() => {
        if (!isFrom3d || !test3dDraft) {
            return;
        }

        let active = true;
        queueMicrotask(() => {
            if (!active || test3dImportStartedRef.current === test3dImportAttempt) {
                return;
            }

            test3dImportStartedRef.current = test3dImportAttempt;
            setTest3dImportStatus('loading');

            const importDraft = async () => {
            const localPreviewUrl = test3dDraft.designImage || '';
            let previewImageUrl = localPreviewUrl;
            let aiDesignId = `3d-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
            let isPersisted = false;
            let persistError = false;
            const productId = Number(test3dDraft.productId) || Number(autoMatchedProduct?.productId) || 0;

            if (member.memberId && productId > 0) {
                try {
                    if (localPreviewUrl) {
                        const uploadedImage = await uploadDesignImage(
                            dataUrlToFile(localPreviewUrl, `${aiDesignId}-preview.png`)
                        );
                        previewImageUrl = uploadedImage?.data?.imageUrl || localPreviewUrl;
                    }

                    const createdDocument = await createDesignDocument({
                        aiDesignId,
                        productId,
                        designJson: JSON.stringify({
                            mode: '3d-prototype',
                            modelAssetVersion: test3dDraft.modelAssetVersion || 'fitting-v1',
                            modelType: test3dDraft.modelType === 'female' ? 'female' : 'male',
                            bodyBuild: ['slim', 'regular', 'curvy'].includes(test3dDraft.bodyBuild) ? test3dDraft.bodyBuild : 'regular',
                            source: 'test3d',
                            preset: test3dDraft.preset,
                            shirtColor: test3dDraft.shirtColor,
                            placement: test3dDraft.placement,
                            size: test3dDraft.size,
                            rotation: test3dDraft.rotation,
                        }),
                        designName: '3D 프로토타입 디자인',
                        previewImageUrl,
                        thumbnailUrl: previewImageUrl,
                        saveType: 'MANUAL',
                    });
                    aiDesignId = createdDocument?.data?.aiDesignId || aiDesignId;
                    isPersisted = Boolean(createdDocument?.data?.aiDesignId);
                } catch {
                    persistError = true;
                }
            } else if (member.memberId) {
                persistError = true;
            }

            if (!active) {
                return;
            }

            setVariantSelections((prev) => ({
                ...prev,
                placement: mapTest3dPlacement(test3dDraft.placement),
                size: String(test3dDraft.size || 'M').toLowerCase(),
                color: test3dDraft.shirtColor || prev.color,
            }));
            if (previewImageUrl) {
                const layerId = `${aiDesignId}-3d-preview`;
                setDesignLayers([{
                    layerId,
                    design: {
                        aiDesignId,
                        title: '3D 프로토타입 디자인',
                        previewImageUrl,
                        thumbnailUrl: previewImageUrl,
                        sourceLabel: '3D 프로토타입',
                        isLocalOnly: Boolean(member.memberId) && !isPersisted,
                    },
                }]);
                setActiveLayerId(layerId);
            } else {
                setDesignLayers([]);
                setActiveLayerId(null);
            }
            setTest3dImportStatus(persistError ? 'unsaved' : previewImageUrl ? 'done' : 'settings-only');
            if (!persistError) {
                localStorage.removeItem(TEST3D_DRAFT_STORAGE_KEY);
            }
            };

            importDraft().catch(() => {
                if (active) {
                    setTest3dImportStatus('error');
                }
            });
        });

        return () => {
            active = false;
        };
    }, [autoMatchedProduct?.productId, isFrom3d, member.memberId, test3dDraft, test3dImportAttempt]);

    useEffect(() => {
        setVariantSelections((previous) => {
            if (storedSpecification?.catalogId === selectedCatalog.id && restoredSelection.current === `request:${requestId}`) return storedSpecification.options;
            const nextSelections = getInitialOptionState(selectedCatalog);

            if (selectedCatalog.previewShape === 'shirt' || selectedCatalog.previewShape === 'long-shirt') {
                nextSelections.color = 'clear';
            }

            if (restoredProductCatalogRef.current === selectedCatalog.id) {
                return previous;
            }
            if (isFromHuman && humanImportStatus === 'done' && selectedCatalog.id === 'short-sleeve') {
                nextSelections.color = previous.color;
                nextSelections.placement = previous.placement;
            }

            return nextSelections;
        });
        setForm((prev) => ({
            ...prev,
            backendProductId: restoredProductCatalogRef.current === selectedCatalog.id
                ? prev.backendProductId
                : autoMatchedProduct ? String(autoMatchedProduct.productId) : '',
        }));
    }, [autoMatchedProduct, selectedCatalog, storedSpecification, requestId, isFromHuman, humanImportStatus]);

    useEffect(() => {
        const documents = designDocumentsQuery.data?.data;
        const selectedDocument = documents?.find((item) => item.aiDesignId === selectedDocumentId);
        if (!requestId && parseDesignJson(selectVersion(selectedDocument, selectedVersion)?.designJson)?.mode === 'product') return;
        const key = requestId ? `request:${requestId}` : `${selectedDocumentId}:${selectedVersion}`;
        if (!documents || restoredSelection.current === key || (!selectedDocumentId && !storedSpecification)) return;
        const layers = storedSpecification?.layers || [{ aiDesignId: selectedDocumentId, versionNo: selectedVersion }];
        const restored = layers.map((layer, index) => {
            const document = documents.find((item) => item.aiDesignId === layer.aiDesignId);
            const version = selectVersion(document, layer.versionNo);
            if (!version && !layer.previewImageUrl) return null;
            return { layerId: `restored-${index}`, initialState: layer.transform,
                design: { aiDesignId: layer.aiDesignId, versionNo: version?.versionNo || layer.versionNo, title: version?.designName || layer.title || layer.aiDesignId,
                    previewImageUrl: version?.previewImageUrl || version?.thumbnailUrl || layer.previewImageUrl, designJson: parseDesignJson(version?.designJson) } };
        }).filter(Boolean);
        restoredSelection.current = key;
        // Hydrate an external saved specification once; subsequent edits remain local.
        setRestoreError(restored.length !== layers.length ? '일부 디자인이 삭제되어 이 설정을 복원할 수 없습니다. 새 디자인을 직접 선택해 주세요.' : '');
        if (restored.length !== layers.length) return;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setDesignLayers(restored);
        setActiveLayerId(restored[0].layerId);
        setLayerStates(Object.fromEntries(restored.filter((layer) => layer.initialState).map((layer) => [layer.layerId, layer.initialState])));
        if (storedSpecification) {
            setCatalogId(storedSpecification.catalogId);
            setVariantSelections(storedSpecification.options);
        }
    }, [designDocumentsQuery.data?.data, requestId, selectedDocumentId, selectedVersion, storedSpecification]);

    useEffect(() => {
        if (!productDesignId || !member.memberId || !designDocumentsQuery.data) return;
        const document = (designDocumentsQuery.data.data || []).find((item) => item.aiDesignId === productDesignId);
        const version = selectVersion(document, selectedVersion);
        const key = `${productDesignId}:${version?.versionNo || 'missing'}`;
        if (productRestoreRef.current === key) return;
        productRestoreRef.current = key;
        const saved = parseDesignJson(version?.designJson);
        if (document && saved?.mode !== 'product') return;
        const catalog = CUSTOM_PRODUCT_CATALOG.find((item) => item.id === saved?.catalogId);
        queueMicrotask(() => {
            if (!document || saved?.mode !== 'product' || !catalog || !Array.isArray(saved.layers)
                || saved.layers.length === 0 || saved.layers.some((layer) => !layer?.imageUrl)) {
                setProductRestoreStatus('error');
                return;
            }
            setProductRestoreStatus('loading');
            setPendingProductRestore({ key, document, saved, catalog });
            setCatalogId(catalog.id);
        });
    }, [productDesignId, member.memberId, designDocumentsQuery.data, selectedVersion]);

    useEffect(() => {
        if (!pendingProductRestore || selectedCatalog.id !== pendingProductRestore.catalog.id
            || productRestoreAppliedRef.current === pendingProductRestore.key) return;
        productRestoreAppliedRef.current = pendingProductRestore.key;
        const { document, saved, catalog } = pendingProductRestore;
        const defaults = getInitialOptionState(catalog);
        const options = Object.fromEntries(catalog.options.map((option) => [
            option.id,
            option.values.some((value) => value.value === saved.variantSelections?.[option.id])
                ? saved.variantSelections[option.id] : defaults[option.id],
        ]));
        const layers = saved.layers.map((layer, index) => {
            const source = purchasedDesigns.find(item => item.aiDesignId === layer.sourceDesignId)
                || savedDesigns.find(item => item.aiDesignId === layer.sourceDesignId);
            return {
                layerId: `restored-${document.aiDesignId}-${index}`,
                design: {
                    aiDesignId: layer.sourceDesignId || `restored-${index}`,
                    title: source?.title || `저장된 레이어 ${index + 1}`,
                    previewImageUrl: resolveImageUrl(layer.imageUrl),
                    thumbnailUrl: resolveImageUrl(layer.imageUrl),
                    sourceLabel: '저장된 상품 시안',
                },
            };
        });
        queueMicrotask(() => {
            restoredProductCatalogRef.current = catalog.id;
            setVariantSelections(options);
            setForm({ backendProductId: String(document.productId) });
            setDesignLayers(layers);
            setActiveLayerId(layers.at(-1)?.layerId || '');
        });
    }, [pendingProductRestore, selectedCatalog.id, savedDesigns, purchasedDesigns]);

    useEffect(() => {
        if (!pendingProductRestore || productRestoreAppliedRef.current !== pendingProductRestore.key
            || designLayers.length !== pendingProductRestore.saved.layers.length) return;
        const overlay = document.querySelector('.product-design-overlay');
        if (!overlay) return;
        let observer;
        const applyPosition = () => {
            const area = { width: overlay.offsetWidth, height: overlay.offsetHeight };
            if (!area.width || !area.height) return;
            const states = Object.fromEntries(pendingProductRestore.saved.layers.map((layer, index) => {
                const numberOr = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;
                return [`restored-${pendingProductRestore.document.aiDesignId}-${index}`, {
                    x: numberOr(layer.x, 0) * area.width,
                    y: numberOr(layer.y, 0) * area.height,
                    scale: Math.min(4, Math.max(.25, numberOr(layer.scale, 1))),
                    rotation: numberOr(layer.rotation, 0),
                }];
            }));
            setLayerStates(states);
            setProductRestoreStatus('done');
            setPendingProductRestore(null);
            observer?.disconnect();
        };
        applyPosition();
        if (typeof ResizeObserver !== 'undefined') {
            observer = new ResizeObserver(applyPosition);
            observer.observe(overlay);
        }
        return () => observer?.disconnect();
    }, [pendingProductRestore, designLayers]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setRecentDesignPage((prev) => Math.min(prev, recentDesignTotalPages - 1));
    }, [recentDesignTotalPages]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setDesignLibraryPage((prev) => Math.min(prev, designLibraryTotalPages));
    }, [designLibraryTotalPages]);

    const selectedBackendProduct = useMemo(
        () =>
            products.find((product) => String(product.productId) === String(form.backendProductId)) ||
            autoMatchedProduct ||
            null,
        [autoMatchedProduct, form.backendProductId, products]
    );

    const submitMutation = useMutation({
        mutationFn: async () => {
            const resolvedProductId =
                Number(form.backendProductId) || Number(selectedBackendProduct?.productId) || 0;
            if (!resolvedProductId) throw new Error('등록할 기본 상품을 선택해 주세요.');
            const overlay = document.querySelector('.product-design-overlay');
            const previewArea = { width: overlay?.offsetWidth, height: overlay?.offsetHeight };
            if (!previewArea?.width || !previewArea?.height) throw new Error('상품 미리보기를 확인해 주세요.');

            const layers = designLayers.map((layer) => ({
                sourceDesignId: layer.design.aiDesignId,
                imageUrl: layer.design.previewImageUrl,
                x: (layerStates[layer.layerId]?.x || 0) / previewArea.width,
                y: (layerStates[layer.layerId]?.y || 0) / previewArea.height,
                scale: layerStates[layer.layerId]?.scale ?? 1,
                rotation: layerStates[layer.layerId]?.rotation || 0,
            }));
            const designJson = JSON.stringify({
                schemaVersion: 1,
                mode: 'product',
                productId: resolvedProductId,
                catalogId: selectedCatalog.id,
                variantSelections,
                layers,
            });
            if (pendingSubmissionRef.current?.designJson !== designJson) {
                pendingSubmissionRef.current = {
                    aiDesignId: crypto.randomUUID(),
                    designJson,
                    imageUrl: '',
                    documentCreated: false,
                };
            }
            const submission = pendingSubmissionRef.current;
            if (!submission.imageUrl) {
                const artwork = await composeProductArtwork(designLayers, layerStates, previewArea);
                const upload = await uploadDesignImage(artwork);
                submission.imageUrl = upload.data.imageUrl;
            }
            if (!submission.documentCreated) {
                try {
                    await createDesignDocument({
                        aiDesignId: submission.aiDesignId,
                        productId: resolvedProductId,
                        designJson,
                        designName: `${selectedCatalog.name} 커스텀 ${submission.aiDesignId.slice(0, 8)}`,
                        previewImageUrl: submission.imageUrl,
                        thumbnailUrl: submission.imageUrl,
                    });
                } catch (error) {
                    // A lost response may follow a successful save; only continue if this member owns the document.
                    const saved = await getDesignDocument(submission.aiDesignId).catch(() => null);
                    if (!saved?.data) throw error;
                }
                submission.documentCreated = true;
            }
            return createCustomProductFromDesign({
                aiDesignId: submission.aiDesignId,
                productId: resolvedProductId,
                designName: `${selectedCatalog.name} 커스텀`,
                designDescription: '상품 커스텀 편집 결과',
                currentVersionNo: 1,
                previewImageUrl: submission.imageUrl,
                thumbnailUrl: submission.imageUrl,
                finalImageUrl: submission.imageUrl,
                submissionKey: submission.aiDesignId,
                customizationJson: buildCustomization(catalogId, variantSelections, designLayers, layerStates),
            });
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['design-documents', member.memberId] });
            await queryClient.invalidateQueries({ queryKey: ['design-documents'] });
            await queryClient.invalidateQueries({ queryKey: ['my-custom-products', member.memberId] });
            await queryClient.invalidateQueries({ queryKey: ['my-custom-products'] });
            await queryClient.invalidateQueries({ queryKey: ['my-info'] });
            alert('상품 커스텀 요청이 저장되었습니다.');
            startNavigationTransition(() => {
                navigate('/mypage', { viewTransition: true });
            });
        },
        onError: async (error) => {
            alert(error?.customMessage || error?.message || '상품 커스텀 요청 저장에 실패했습니다.');
        },
    });

    const handleCatalogChange = (event) => {
        setLayerStates({});
        restoredProductCatalogRef.current = '';
        setCatalogId(event.target.value);
    };

    const handleVariantChange = (optionId, value) => {
        if (optionId === 'model') setLayerStates({});
        setVariantSelections((prev) => ({
            ...prev,
            [optionId]: value,
        }));
    };

    const handleDesignSelect = (aiDesignId) => {
        const design = [...savedDesigns, ...purchasedDesigns].find(
            (item) => item.aiDesignId === aiDesignId
        );

        if (!design) {
            return;
        }

        const layerId = `${aiDesignId}-${Date.now()}`;

        setDesignLayers((prev) => [
            ...prev,
            {
                layerId,
                design,
                initialState: design.slug ? shirtPrintStart(catalogId) : undefined,
            },
        ]);
        setActiveLayerId(layerId);
    };

    const handleDesignSourceChange = (source) => {
        setActiveDesignSource(source);
        setRecentDesignPage(0);
        setDesignLibraryPage(1);
    };

    const handleLayerSelect = (layerId) => {
        setActiveLayerId(layerId);
    };

    const handleLayerRemove = useCallback((layerId) => {
        setDesignLayers((prev) => {
            const nextLayers = prev.filter((layer) => layer.layerId !== layerId);

            if (activeLayerId === layerId) {
                setActiveLayerId(nextLayers.at(-1)?.layerId || '');
            }

            return nextLayers;
        });
    }, [activeLayerId]);

    useEffect(() => {
        const handleDeleteKey = (event) => {
            const tagName = event.target?.tagName?.toLowerCase();

            if (tagName === 'input' || tagName === 'textarea' || tagName === 'select' || !activeLayerId) {
                return;
            }

            if (event.key === 'Delete') {
                event.preventDefault();
                handleLayerRemove(activeLayerId);
            }
        };

        window.addEventListener('keydown', handleDeleteKey);

        return () => window.removeEventListener('keydown', handleDeleteKey);
    }, [activeLayerId, handleLayerRemove]);

    const handleLayerMove = (layerId, targetLayerId) => {
        setDesignLayers((prev) => {
            const currentIndex = prev.findIndex((layer) => layer.layerId === layerId);
            const targetIndex = prev.findIndex((layer) => layer.layerId === targetLayerId);

            if (currentIndex < 0 || targetIndex < 0 || currentIndex === targetIndex) {
                return prev;
            }

            const nextLayers = [...prev];
            const [movingLayer] = nextLayers.splice(currentIndex, 1);
            nextLayers.splice(targetIndex, 0, movingLayer);
            return nextLayers;
        });
    };

    const openDesignLibrary = () => {
        setDesignLibraryPage(1);
        setIsDesignLibraryOpen(true);
    };

    const moveDesignLibraryPage = (direction) => {
        setDesignLibraryPage((prev) => {
            const nextPage = direction === 'next' ? prev + 1 : prev - 1;
            return Math.min(Math.max(nextPage, 1), designLibraryTotalPages);
        });
    };

    const moveRecentDesignPage = (direction) => {
        if (recentDesignTotalPages <= 1) {
            return;
        }

        setRecentDesignPage((prev) => {
            if (direction === 'next') {
                return (prev + 1) % recentDesignTotalPages;
            }

            return (prev - 1 + recentDesignTotalPages) % recentDesignTotalPages;
        });
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!member.memberId) {
            saveLoginRedirect('/custom/product' + window.location.search);
            alert('로그인이 필요합니다.');
            navigate('/login', { viewTransition: true });
            return;
        }

        if (designLayers.length === 0) {
            alert('먼저 저장된 디자인을 하나 이상 추가해 주세요.');
            return;
        }

        if (designLayers.some((layer) => layer.design.isLocalOnly)) {
            alert('3D 디자인을 서버에 저장하지 못했습니다. 잠시 후 다시 불러오거나 저장된 디자인을 선택해 주세요.');
            return;
        }

        if (!submitMutation.isPending) submitMutation.mutate();
    };

    return (
        <div className="page product-custom-page custom-workspace">
            <CustomWorkspaceHeader page="product"/>

            {has3dDraft && (
                <div className="product-custom-source-notice" role="status">
                    {test3dImportStatus === 'loading'
                        ? '3D 프로토타입을 상품 커스텀 레이어로 불러오는 중입니다.'
                        : test3dImportStatus === 'unsaved'
                        ? '미리보기와 옵션은 적용했지만 서버 저장에 실패했습니다. 다시 시도해 주세요.'
                        : test3dImportStatus === 'settings-only'
                        ? '3D 옵션은 적용했습니다. 인쇄 이미지가 없는 초안이라 디자인 레이어는 추가되지 않았습니다.'
                        : test3dImportStatus === 'error'
                        ? '3D 프로토타입을 자동으로 불러오지 못했습니다. 저장된 디자인을 직접 선택해 주세요.'
                        : '3D 프로토타입 설정과 미리보기를 불러왔습니다. 위치와 크기를 조정한 뒤 저장하세요.'}
                    {['unsaved', 'error'].includes(test3dImportStatus) && (
                        <button type="button" onClick={() => setTest3dImportAttempt((attempt) => attempt + 1)}>
                            다시 시도
                        </button>
                    )}
                </div>
            )}
            {isFromHuman && (
                <div className="product-custom-source-notice" role="status">
                    {humanDocumentQuery.isError || humanImportStatus === 'error'
                        ? '사람형 3D 디자인을 불러오지 못했습니다. 내 디자인에서 다시 선택해 주세요.'
                        : humanImportStatus === 'done'
                        ? '사람형 3D 디자인의 앞면 그래픽을 불러왔습니다. 상품 옵션과 인쇄 위치를 확인해 주세요.'
                        : '사람형 3D 디자인을 불러오는 중입니다.'}
                </div>
            )}
            {productDesignId && (
                <div className="product-custom-source-notice" role="status">
                    {designDocumentsQuery.isError || productRestoreStatus === 'error'
                        ? '저장된 상품 시안을 불러오지 못했습니다. 내 디자인에서 다시 열어 주세요.'
                        : productRestoreStatus === 'done'
                        ? '저장된 레이어와 상품 옵션을 불러왔습니다. 다시 신청하면 새 제작 요청으로 접수됩니다.'
                        : '저장된 상품 시안을 불러오는 중입니다.'}
                </div>
            )}


            <div className="product-custom-layout">
                {restoreError && <p role="alert">{restoreError}</p>}
                <section className="product-custom-main">
                    <ProductBuildPanel
                        previewProps={{
                            layerStates,
                            setLayerStates,
                            selectedCatalog,
                            productPreviewClassName,
                            selectedBackendProduct,
                            phoneStageStyle,
                            selectedPhoneModel,
                            selectedPhoneRenderSpec,
                            renderPhoneCamera,
                            designLayers,
                            activeLayerId,
                            onSelectLayer: handleLayerSelect,
                            onRemoveLayer: handleLayerRemove,
                            onMoveLayer: handleLayerMove,
                            activePrintAreaStyle,
                            variantSelections,
                            onPlacementChange: (placement) => handleVariantChange('placement', placement),
                        }}
                        formProps={{
                            catalogId,
                            onCatalogChange: handleCatalogChange,
                            catalogItems: CUSTOM_PRODUCT_CATALOG,
                            selectedCatalog,
                            variantSelections,
                            onVariantChange: handleVariantChange,
                            caseSwatchColors: CASE_SWATCH_COLORS,
                            onSubmit: handleSubmit,
                            isSubmitting: submitMutation.isPending,
                            isNavigating,
                        }}
                    />
                    <SavedDesignPanel
                        memberId={member.memberId}
                        isLoading={activeDesignSource === 'purchased'
                            ? ordersQuery.isLoading && purchasedDesigns.length === 0
                            : designDocumentsQuery.isLoading}
                        activeDesignSource={activeDesignSource}
                        designSourceTabs={designSourceTabs}
                        onChangeDesignSource={handleDesignSourceChange}
                        savedDesigns={currentSavedDesigns}
                        selectedDesignIds={designLayers.map((layer) => layer.design.aiDesignId)}
                        visibleRecentSavedDesigns={visibleRecentSavedDesigns}
                        recentDesignTotalPages={recentDesignTotalPages}
                        onMoveRecentDesignPage={moveRecentDesignPage}
                        onSelectDesign={handleDesignSelect}
                        onOpenLibrary={openDesignLibrary}
                    />
                </section>

                <DesignLibraryModal
                    isOpen={isDesignLibraryOpen}
                    pagedSavedDesigns={pagedSavedDesigns}
                    selectedDesignIds={designLayers.map((layer) => layer.design.aiDesignId)}
                    designLibraryPage={designLibraryPage}
                    designLibraryPageNumbers={designLibraryPageNumbers}
                    designLibraryTotalPages={designLibraryTotalPages}
                    onClose={() => setIsDesignLibraryOpen(false)}
                    onSelectDesign={handleDesignSelect}
                    onMovePage={moveDesignLibraryPage}
                    onSetPage={setDesignLibraryPage}
                />
            </div>
        </div>
    );
};

export default ProductCustomPage;

