import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, MoveUpRight, RotateCcw, Plus, Minus } from 'lucide-react';
import HumanBaseViewer from '../components/test3d/HumanBaseViewer.jsx';
import { createDesignDocument, getDesignDocument, getGpuRender, requestGpuRender, saveDesignVersion, uploadDesignImage } from '../api/designApi';
import { getMyInfo } from '../api/memberApi';
import { getProducts } from '../api/productApi';
import { findMatchingBackendProduct, getCatalogItemById } from '../data/customProductCatalog';
import { composeHumanArtwork } from '../utils/composeHumanArtwork';
import './HumanPreviewPage.css';

const FINISHES = [
    { name: '포슬린', color: '#d4c8b7' },
    { name: '클레이', color: '#bd876b' },
    { name: '그라파이트', color: '#58616a' },
];
const SHIRT_COLORS = [
    { name: '화이트', color: '#f8fafc' }, { name: '블랙', color: '#18202c' },
    { name: '코발트', color: '#3458e8' }, { name: '코랄', color: '#f06a53' },
];
const VIEWS = [{ key: 'front', label: '정면' }, { key: 'quarter', label: '사선' }, { key: 'side', label: '측면' }, { key: 'back', label: '후면' }];
const DEFAULT_ARTWORK_TRANSFORM = { x: 0, y: 0, scale: 1, rotation: 0 };

const HumanPreviewPage = () => {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const designId = searchParams.get('designId');
    const loadedVersionRef = useRef('');
    const savedDraftRef = useRef(null);
    const myInfoQuery = useQuery({ queryKey: ['my-info'], queryFn: getMyInfo, retry: false });
    const memberId = myInfoQuery.data?.data?.memberId;
    const productsQuery = useQuery({ queryKey: ['products'], queryFn: getProducts });
    const shirtProduct = useMemo(() => findMatchingBackendProduct(
        productsQuery.data?.data || [], getCatalogItemById('short-sleeve')
    ), [productsQuery.data?.data]);
    const savedDocumentQuery = useQuery({
        queryKey: ['design-document', designId],
        queryFn: () => getDesignDocument(designId),
        enabled: Boolean(designId && memberId),
    });
    const [modelType, setModelType] = useState('male');
    const [finish, setFinish] = useState(FINISHES[0]);
    const [shirtColor, setShirtColor] = useState(SHIRT_COLORS[0].color);
    const [designImage, setDesignImage] = useState('');
    const [designName, setDesignName] = useState('');
    const [artworkTransform, setArtworkTransform] = useState(DEFAULT_ARTWORK_TRANSFORM);
    const [designError, setDesignError] = useState('');
    const [wireframe, setWireframe] = useState(false);
    const [autoRotate, setAutoRotate] = useState(false);
    const [cameraRequest, setCameraRequest] = useState({ view: 'quarter', framing: 'upper' });
    const [modelState, setModelState] = useState({ phase: 'loading' });
    const [attempt, setAttempt] = useState(0);
    const [isSaving, setIsSaving] = useState(false);
    const [saveMessage, setSaveMessage] = useState('');
    const [renderJob, setRenderJob] = useState(null);
    const [renderError, setRenderError] = useState('');
    const [isRequestingRender, setIsRequestingRender] = useState(false);
    const isReady = modelState.phase === 'ready';
    const modelLabel = modelType === 'male' ? '남성형' : '여성형';

    useEffect(() => {
        const document = savedDocumentQuery.data?.data;
        const version = [...(document?.versions || [])].sort((a, b) => b.versionNo - a.versionNo)[0];
        const versionKey = version ? `${document.aiDesignId}:${version.versionNo}` : '';
        if (!versionKey || loadedVersionRef.current === versionKey) return;
        let saved;
        try { saved = JSON.parse(version.designJson); } catch { saved = null; }
        if (saved?.mode !== 'human-preview') return;
        loadedVersionRef.current = versionKey;
        savedDraftRef.current = {
            id: document.aiDesignId,
            fingerprint: JSON.stringify({
                modelType: saved.modelType === 'female' ? 'female' : 'male',
                shirtColor: saved.shirtColor || SHIRT_COLORS[0].color,
                designImage: saved.imageUrl || '',
                artworkTransform: { ...DEFAULT_ARTWORK_TRANSFORM, ...saved.artworkTransform },
            }),
        };
        queueMicrotask(() => {
            setModelType(saved.modelType === 'female' ? 'female' : 'male');
            setShirtColor(saved.shirtColor || SHIRT_COLORS[0].color);
            setDesignImage(saved.imageUrl || '');
            setDesignName(saved.designName || document.designName || '저장된 디자인');
            setArtworkTransform({ ...DEFAULT_ARTWORK_TRANSFORM, ...saved.artworkTransform });
            setSaveMessage('저장된 디자인을 불러왔습니다.');
        });
    }, [savedDocumentQuery.data?.data]);

    const handleSave = async (continueToProduct = false) => {
        if (isSaving) return;
        if (!memberId) {
            setSaveMessage('디자인을 저장하려면 로그인해 주세요.');
            return;
        }
        if (!shirtProduct?.productId) {
            setSaveMessage('기본 반팔 티셔츠 상품을 찾지 못해 저장할 수 없습니다.');
            return;
        }
        if (!designImage) {
            setSaveMessage('먼저 그래픽 이미지를 업로드해 주세요.');
            return;
        }
        if (designId && !savedDocumentQuery.data?.data) {
            setSaveMessage('저장된 디자인을 불러온 뒤 다시 시도해 주세요.');
            return;
        }
        if (designId) {
            const versions = savedDocumentQuery.data.data.versions || [];
            const latest = [...versions].sort((a, b) => b.versionNo - a.versionNo)[0];
            let savedMode;
            try { savedMode = JSON.parse(latest?.designJson || '{}').mode; } catch { savedMode = null; }
            if (savedMode !== 'human-preview') {
                setSaveMessage('사람형 3D 디자인만 이 화면에서 수정할 수 있습니다.');
                return;
            }
        }
        const fingerprint = JSON.stringify({ modelType, shirtColor, designImage, artworkTransform });
        if (savedDraftRef.current?.fingerprint === fingerprint) {
            if (continueToProduct) navigate(`/custom/product?source=human&designId=${savedDraftRef.current.id}`);
            else setSaveMessage('현재 디자인이 저장되어 있습니다.');
            return savedDraftRef.current.id;
        }

        setIsSaving(true);
        setSaveMessage('');
        try {
            let sourceUrl = designImage;
            if (designImage.startsWith('data:')) {
                const blob = await (await fetch(designImage)).blob();
                const extension = blob.type === 'image/jpeg' ? 'jpg' : blob.type === 'image/webp' ? 'webp' : 'png';
                const sourceFile = new File([blob], `human-preview-source.${extension}`, { type: blob.type });
                sourceUrl = (await uploadDesignImage(sourceFile)).data.imageUrl;
            }
            const composite = await composeHumanArtwork({ url: sourceUrl, transform: artworkTransform });
            const previewUrl = (await uploadDesignImage(composite)).data.imageUrl;
            const designJson = JSON.stringify({
                schemaVersion: 1,
                mode: 'human-preview',
                catalogId: 'short-sleeve',
                productId: shirtProduct.productId,
                designName: designName || '사람형 티셔츠 디자인',
                imageUrl: sourceUrl,
                modelType,
                shirtColor,
                artworkTransform,
            });
            let savedId = designId;
            if (savedId) {
                await saveDesignVersion(savedId, { designJson, designName: designName || '사람형 티셔츠 디자인', previewImageUrl: previewUrl, thumbnailUrl: previewUrl, saveType: 'MANUAL' });
            } else {
                savedId = crypto.randomUUID();
                await createDesignDocument({ aiDesignId: savedId, productId: shirtProduct.productId,
                    designJson, designName: designName || '사람형 티셔츠 디자인', previewImageUrl: previewUrl,
                    thumbnailUrl: previewUrl, saveType: 'MANUAL' });
                setSearchParams({ designId: savedId }, { replace: true });
            }
            setDesignImage(sourceUrl);
            savedDraftRef.current = {
                id: savedId,
                fingerprint: JSON.stringify({ modelType, shirtColor, designImage: sourceUrl, artworkTransform }),
            };
            setSaveMessage('디자인을 저장했습니다.');
            if (continueToProduct) navigate(`/custom/product?source=human&designId=${savedId}`);
            return savedId;
        } catch (error) {
            setSaveMessage(error?.customMessage || error?.message || '디자인 저장에 실패했습니다.');
        } finally {
            setIsSaving(false);
        }
    };
    const handleGpuRender = async () => {
        if (isSaving || isRequestingRender) return;
        setIsRequestingRender(true);
        setRenderError('');
        try {
            const savedId = await handleSave();
            if (!savedId) return;
            const job = await requestGpuRender(savedId, cameraRequest.view);
            setRenderJob(job);
        } catch (error) {
            setRenderError(error?.customMessage || 'GPU 렌더링을 요청하지 못했습니다.');
        } finally {
            setIsRequestingRender(false);
        }
    };
    useEffect(() => {
        if (!renderJob?.id || !['QUEUED', 'RUNNING'].includes(renderJob.status)) return undefined;
        let active = true;
        const timer = setInterval(() => {
            getGpuRender(renderJob.id).then((job) => {
                if (active && job) setRenderJob(job);
            }).catch((error) => {
                if (active) setRenderError(error?.customMessage || '렌더링 상태를 확인하지 못했습니다.');
            });
        }, 4000);
        return () => { active = false; clearInterval(timer); };
    }, [renderJob?.id, renderJob?.status]);
    const selectView = (view, framing = cameraRequest.framing) => {
        setAutoRotate(false);
        setCameraRequest({ view, framing });
    };
    const uploadDesign = (event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
            setDesignError('PNG, JPG, WebP 파일을 5MB 이하로 선택해 주세요.');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            setDesignImage(String(reader.result));
            setDesignName(file.name);
            setDesignError('');
        };
        reader.onerror = () => setDesignError('이미지를 읽지 못했습니다. 다른 파일을 선택해 주세요.');
        reader.readAsDataURL(file);
    };

    return (
        <div className="human-lab">
            <div className="human-lab-inner">
                <header className="human-lab-heading">
                    <div>
                        <p className="human-lab-eyebrow">GOODSBOYS / FORM STUDY 002</p>
                        <h1>사람의 형태에,<br /><span>내 티셔츠를 입혀보세요.</span></h1>
                        <p className="human-lab-intro">남녀 인체 모델에 티셔츠 색상과 그래픽을 적용해 여러 각도에서 확인하세요.</p>
                    </div>
                    <Link to="/test3d#customize" className="human-lab-back">기존 의류 스튜디오 <ArrowUpRight size={17} /></Link>
                </header>

                <section className="human-lab-workspace" aria-label="인체 모델 미리보기">
                    <div className="human-lab-display">
                        <div className="human-lab-stage" aria-label={`${modelLabel} 인체 모델. 그래픽을 드래그해 위치를 바꾸고, 빈 곳을 드래그해 모델을 회전할 수 있습니다.`}>
                            <div className="human-lab-stage-top">
                                <span><i /> HUMAN BASE / {modelType.toUpperCase()}</span>
                                <span>BLENDER STUDIO · CC0</span>
                            </div>
                            <HumanBaseViewer modelType={modelType} color={finish.color} shirtColor={shirtColor} designImage={designImage}
                                artworkTransform={artworkTransform} onArtworkTransformChange={setArtworkTransform} wireframe={wireframe}
                                autoRotate={autoRotate} cameraRequest={cameraRequest} attempt={attempt} onStateChange={setModelState} />
                            {modelState.phase !== 'ready' && (
                                <div className="human-lab-overlay" role={modelState.phase === 'error' ? 'alert' : 'status'}>
                                    {modelState.phase === 'loading' ? <><span className="human-lab-loader" />인체 모델 불러오는 중</> : <>
                                        <strong>미리보기를 표시할 수 없습니다</strong>
                                        <p>{modelState.message}</p>
                                        <button type="button" onClick={() => setAttempt((value) => value + 1)}>다시 불러오기</button>
                                    </>}
                                </div>
                            )}
                            <div className="human-lab-stage-bottom">
                                <span>그래픽 드래그로 이동 · 빈 곳 드래그로 회전</span>
                                <div className="human-lab-zoom">
                                    <button type="button" aria-label="모델 축소" disabled={!isReady} onClick={() => setCameraRequest((current) => ({ ...current, zoom: 1.2 }))}><Minus size={17} /></button>
                                    <button type="button" aria-label="모델 확대" disabled={!isReady} onClick={() => setCameraRequest((current) => ({ ...current, zoom: .8 }))}><Plus size={17} /></button>
                                </div>
                            </div>
                        </div>
                        <div className="human-lab-views" role="group" aria-label="모델 시점">
                            {VIEWS.map((view) => <button type="button" key={view.key} disabled={!isReady} onClick={() => selectView(view.key)}>{view.label}<MoveUpRight size={13} /></button>)}
                            <button type="button" disabled={!isReady} onClick={() => selectView('quarter', 'upper')}><RotateCcw size={14} /> 시점 초기화</button>
                        </div>
                    </div>

                    <aside className="human-lab-controls" aria-label="인체 모델 설정">
                        <section>
                            <p className="human-lab-step">01 / MODEL</p>
                            <h2>모델 선택</h2>
                            <div className="human-lab-models" role="group" aria-label="성별 모델 선택">
                                {[{ key: 'male', label: '남성형', english: 'Male' }, { key: 'female', label: '여성형', english: 'Female' }].map((model) => (
                                    <button type="button" key={model.key} aria-pressed={modelType === model.key} onClick={() => setModelType(model.key)}>
                                        <span>{model.english}</span><strong>{model.label}</strong><i aria-hidden="true">{modelType === model.key ? '●' : '○'}</i>
                                    </button>
                                ))}
                            </div>
                            <p className="human-lab-hint">같은 화면 높이로 맞춘 남녀 모델의 자연스러운 인체 실루엣을 비교합니다.</p>
                        </section>
                        <section>
                            <p className="human-lab-step">02 / FRAME</p>
                            <h2>보여줄 범위</h2>
                            <div className="human-lab-segment" role="group" aria-label="모델 표시 범위">
                                {[{ key: 'upper', label: '상반신' }, { key: 'full', label: '전신' }].map((frame) => (
                                    <button type="button" key={frame.key} aria-pressed={cameraRequest.framing === frame.key} onClick={() => selectView(cameraRequest.view, frame.key)}>{frame.label}</button>
                                ))}
                            </div>
                        </section>
                        <section>
                            <p className="human-lab-step">03 / T-SHIRT</p>
                            <h2>티셔츠 디자인</h2>
                            <p className="human-lab-hint">그래픽을 모델 앞판에서 끌어 옮기거나 아래 설정으로 조절하세요.</p>
                            <div className="human-lab-shirt-colors" role="group" aria-label="티셔츠 색상">
                                {SHIRT_COLORS.map((item) => <button type="button" key={item.name}
                                    aria-label={`${item.name} 티셔츠 색상`} aria-pressed={shirtColor === item.color}
                                    onClick={() => setShirtColor(item.color)}>
                                    <span style={{ backgroundColor: item.color }} />
                                </button>)}
                            </div>
                            <label className="human-lab-upload">
                                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadDesign} />
                                <span>그래픽 업로드 <small>PNG · JPG · WEBP</small></span><strong>파일 선택</strong>
                            </label>
                            {designName && <div className="human-lab-design-file"><span>{designName}</span><button type="button" onClick={() => { setDesignImage(''); setDesignName(''); }}>제거</button></div>}
                            {designError && <p className="human-lab-upload-error" role="alert">{designError}</p>}
                            {savedDocumentQuery.isError && <p className="human-lab-upload-error" role="alert">저장된 디자인을 불러오지 못했습니다.</p>}
                            <div className="human-lab-artwork-controls" aria-label="그래픽 배치 조절">
                                <label><span>가로 위치 <output>{artworkTransform.x}%</output></span>
                                    <input aria-label="그래픽 가로 위치" type="range" min="-100" max="100" value={artworkTransform.x}
                                        onChange={(event) => setArtworkTransform((current) => ({ ...current, x: Number(event.target.value) }))} />
                                </label>
                                <label><span>세로 위치 <output>{artworkTransform.y}%</output></span>
                                    <input aria-label="그래픽 세로 위치" type="range" min="-100" max="100" value={artworkTransform.y}
                                        onChange={(event) => setArtworkTransform((current) => ({ ...current, y: Number(event.target.value) }))} />
                                </label>
                                <label><span>크기 <output>{Math.round(artworkTransform.scale * 100)}%</output></span>
                                    <input aria-label="그래픽 크기" type="range" min="0.4" max="1.6" step="0.05" value={artworkTransform.scale}
                                        onChange={(event) => setArtworkTransform((current) => ({ ...current, scale: Number(event.target.value) }))} />
                                </label>
                                <label><span>회전 <output>{artworkTransform.rotation}°</output></span>
                                    <input aria-label="그래픽 회전" type="range" min="-180" max="180" value={artworkTransform.rotation}
                                        onChange={(event) => setArtworkTransform((current) => ({ ...current, rotation: Number(event.target.value) }))} />
                                </label>
                                <button type="button" onClick={() => setArtworkTransform(DEFAULT_ARTWORK_TRANSFORM)}>배치 초기화</button>
                            </div>
                            <div className="human-lab-save-actions">
                                <button type="button" disabled={isSaving} onClick={() => void handleSave()}>{isSaving ? '저장 중…' : '디자인 저장'}</button>
                                <button type="button" disabled={isSaving} onClick={() => void handleSave(true)}>저장 후 상품 커스텀</button>
                            </div>
                            {saveMessage && <p role="status">{saveMessage}</p>}
                            <div className="human-lab-gpu-render">
                                <button type="button" disabled={isSaving || isRequestingRender}
                                    onClick={() => void handleGpuRender()}>
                                    {isRequestingRender ? '렌더링 요청 중…' : 'RTX 6000 고화질 이미지 만들기'}
                                </button>
                                {renderJob && <p role="status">{renderJob.status === 'DONE' ? 'GPU 렌더링이 완료됐습니다.'
                                    : renderJob.status === 'FAILED' ? 'GPU 렌더링에 실패했습니다. 다시 요청할 수 있습니다.'
                                        : 'RTX 6000에서 이미지를 렌더링 중입니다.'}</p>}
                                {renderError && <p role="alert">{renderError}</p>}
                                {renderJob?.status === 'DONE' && renderJob.resultUrl &&
                                    <a href={renderJob.resultUrl} download="goodspang-3d-render.png" target="_blank" rel="noreferrer">
                                        <img src={renderJob.resultUrl} alt="RTX 6000으로 렌더링한 티셔츠" />
                                        <span>렌더링 이미지 열기</span>
                                    </a>}
                            </div>
                        </section>
                        <section>
                            <p className="human-lab-step">04 / SURFACE</p>
                            <h2>마네킹 재질</h2>
                            <div className="human-lab-finishes" role="group" aria-label="마네킹 색상">
                                {FINISHES.map((item) => <button type="button" key={item.name} aria-pressed={finish.name === item.name} onClick={() => setFinish(item)}>
                                    <span style={{ backgroundColor: item.color }} />{item.name}
                                </button>)}
                            </div>
                            <label className="human-lab-check"><span>자동 회전</span><input type="checkbox" checked={autoRotate} onChange={(event) => setAutoRotate(event.target.checked)} /></label>
                            <label className="human-lab-check"><span>와이어프레임</span><input type="checkbox" checked={wireframe} onChange={(event) => setWireframe(event.target.checked)} /></label>
                        </section>
                        <div className="human-lab-asset-info" role="status">
                            <span className={`human-lab-asset-dot ${isReady ? 'ready' : ''}`} />
                            <div><strong>{isReady ? 'GLB 준비 완료' : modelState.phase === 'error' ? '모델 연결 확인 필요' : '모델 로딩 중'}</strong>
                                <p>{isReady ? `${modelState.shirtTriangles.toLocaleString()} shirt triangles · ${modelLabel}` : '로컬 에셋 · 외부 서비스 연결 없음'}</p></div>
                        </div>
                    </aside>
                </section>

                <footer className="human-lab-notes">
                    <div><span>ABOUT THIS STUDY</span><p>Blender 공식 베이스에 티셔츠 메시와 그래픽을 적용한 시각 미리보기입니다. 원단 물리 시뮬레이션, 사이즈별 실제 착용감, 체형 변형은 제공하지 않습니다. 로그인 후 업로드한 그래픽과 배치를 디자인으로 저장할 수 있습니다.</p></div>
                    <a href="https://www.blender.org/download/demo-files/" target="_blank" rel="noreferrer">Human Base Meshes v1.4.1 · CC0 <ArrowUpRight size={15} /></a>
                </footer>
            </div>
        </div>
    );
};

export default HumanPreviewPage;
