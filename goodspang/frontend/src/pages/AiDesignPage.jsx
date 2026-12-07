import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import CustomWorkspaceHeader from '../components/CustomWorkspaceHeader';
import WorkspacePanelHeading from '../components/WorkspacePanelHeading';
import { Loader2, Save, Sparkles } from 'lucide-react';
import { generateAiDesignImage } from '../api/aiDesignApi';
import { createDesignDocument, getDesignDocument, resolveImageUrl, saveDesignVersion } from '../api/designApi';
import { selectVersion } from '../utils/designVersions';
import { getMyInfo } from '../api/memberApi';
import { getStoredUser, saveAuthSession } from '../utils/auth';
import './AiDesignPage.css';

const TEXT = {
    pageTitle: 'AI \ub514\uc790\uc778 \uc81c\uc791',
    pageDesc: 'Prompt\ub85c \uad7f\uc988\uc6a9 AI \uc774\ubbf8\uc9c0\ub97c \uc0dd\uc131\ud558\uace0 \uc800\uc7a5\ud569\ub2c8\ub2e4.',
    productCustom: '\uc0c1\ud488 \ucee4\uc2a4\ud140',
    designCustom: '\ub514\uc790\uc778 \uc81c\uc791',
    promptTitle: '\ud504\ub86c\ud504\ud2b8 \uc785\ub825',
    promptHelp: '예: 키링에 넣을 강아지 캐릭터를 파스텔톤으로 그려 줘.',
    designDesc: '\ub514\uc790\uc778 \uc124\uba85',
    promptPlaceholder: '\ub9cc\ub4e4\uace0 \uc2f6\uc740 \ub514\uc790\uc778\uc744 \uc790\uc138\ud788 \uc801\uc5b4\uc8fc\uc138\uc694.',
    style: '\uc2a4\ud0c0\uc77c',
    size: '\ud06c\uae30',
    emptyPrompt: '\uc0dd\uc131\ud560 \ub514\uc790\uc778 \uc124\uba85\uc744 \uc785\ub825\ud574 \uc8fc\uc138\uc694.',
    generateFail: 'AI \uc774\ubbf8\uc9c0 \uc0dd\uc131\uc5d0 \uc2e4\ud328\ud588\uc2b5\ub2c8\ub2e4.',
    generateTimeout: '이미지 생성 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.',
    needImage: '\uba3c\uc800 AI \uc774\ubbf8\uc9c0\ub97c \uc0dd\uc131\ud574 \uc8fc\uc138\uc694.',
    needLogin: '\ub85c\uadf8\uc778\uc774 \ud544\uc694\ud55c \uc11c\ube44\uc2a4\uc785\ub2c8\ub2e4.',
    needName: '\uc800\uc7a5\ud560 \ub514\uc790\uc778 \uc774\ub984\uc744 \uc785\ub825\ud574 \uc8fc\uc138\uc694.',
    designName: 'AI \ub514\uc790\uc778',
    designNameLabel: '\uc800\uc7a5 \uc774\ub984',
    designNamePlaceholder: '\uc608: \ud558\uc580 \uace0\uc591\uc774 \ud0a4\ub9c1 \ub514\uc790\uc778',
    saveModalTitle: '\ub514\uc790\uc778 \uc774\ub984 \uc785\ub825',
    saveModalDesc: '\ub9c8\uc774\ud398\uc774\uc9c0\uc640 \uc0c1\ud488 \ucee4\uc2a4\ud140\uc5d0\uc11c \ubcf4\uc774\ub294 \uc774\ub984\uc785\ub2c8\ub2e4.',
    cancel: '\ucde8\uc18c',
    confirmSave: '\uc800\uc7a5\ud558\uae30',
    designType: 'AI \uc774\ubbf8\uc9c0 \uc0dd\uc131',
    layerName: 'AI \uc0dd\uc131 \uc774\ubbf8\uc9c0',
    saveSuccess: 'AI \ub514\uc790\uc778\uc774 \uc800\uc7a5\ub418\uc5c8\uc2b5\ub2c8\ub2e4. \uc0c1\ud488 \ucee4\uc2a4\ud140\uc5d0\uc11c \ubd88\ub7ec\uc62c \uc218 \uc788\uc2b5\ub2c8\ub2e4.',
    saveFail: 'AI \ub514\uc790\uc778 \uc800\uc7a5\uc5d0 \uc2e4\ud328\ud588\uc2b5\ub2c8\ub2e4.',
    generating: '\uc0dd\uc131 \uc911...',
    generate: 'AI \uc774\ubbf8\uc9c0 \uc0dd\uc131',
    resultTitle: '\uc0dd\uc131 \uacb0\uacfc',
    resultDesc: '\uc800\uc7a5\ud558\uba74 \uc0c1\ud488 \ucee4\uc2a4\ud140\uc5d0\uc11c \ub514\uc790\uc778 \ub808\uc774\uc5b4\ub85c \ubd88\ub7ec\uc62c \uc218 \uc788\uc2b5\ub2c8\ub2e4.',
    save: '\uc800\uc7a5',
    noImage: '\uc544\uc9c1 \uc0dd\uc131\ub41c \uc774\ubbf8\uc9c0\uac00 \uc5c6\uc2b5\ub2c8\ub2e4.',
    noImageHelp: '디자인 설명을 입력하고 ‘AI 이미지 생성’을 눌러주세요.',
};

const STYLE_OPTIONS = [
    { value: 'die-cut sticker, single cute character, clean vector illustration', label: 'Sticker / Goods' },
    { value: 'cute mascot character, simple bold shape, front view', label: 'Cute Character' },
    { value: 'minimal logo mascot, simple iconic mark, one subject', label: 'Minimal Logo' },
    { value: 'retro pop mascot sticker, one centered subject, colorful', label: 'Retro Pop' },
    { value: 'soft watercolor mascot, one centered subject, gentle pastel', label: 'Watercolor' },
];

const SIZE_OPTIONS = [
    { value: 1024, label: '1K' },
];

const getGenerateErrorMessage = (error) => {
    const message = error?.customMessage || error?.message || '';

    if (error?.code === 'ECONNABORTED' || message.includes('not responding') || message.includes('timeout')) {
        return TEXT.generateTimeout;
    }

    return message || TEXT.generateFail;
};

const getActiveMember = async () => {
    const storedMember = getStoredUser();

    if (storedMember?.memberId) {
        return storedMember;
    }

    const result = await getMyInfo();
    const member = result?.data;

    if (member?.memberId) {
        saveAuthSession({ member });
        return member;
    }

    return null;
};

const createDesignId = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }

    return `ai-design-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
};

const buildDefaultDesignName = () => {
    const dateText = new Date().toLocaleString('ko-KR', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
    });

    return `${TEXT.designName} ${dateText}`;
};

function readAiVersion(version) {
    if (!version) return null;
    let meta;
    try { meta = JSON.parse(version.designJson); } catch { return null; }
    if (meta?.mode !== 'ai-design') return null;
    const rawImageUrl = meta.previewImageUrl || version.previewImageUrl || meta.thumbnailUrl || version.thumbnailUrl;
    if (typeof rawImageUrl !== 'string' || !rawImageUrl) return null;
    const prompt = meta.requestMessage || version.designDescription || '';
    return { prompt, name: version.designName || meta.designName || '', style: meta.style,
        result: { rawImageUrl, imageUrl: resolveImageUrl(rawImageUrl), prompt: meta.imagePrompt || prompt,
            width: meta.canvasWidth || 1024, height: meta.canvasHeight || 1024 } };
}

const AiDesignPage = () => {
    const [params] = useSearchParams();
    const id = params.get('designId'), number = params.get('version');
    const query = useQuery({ queryKey: ['design-document', id], queryFn: () => getDesignDocument(id), enabled: Boolean(id) });
    const doc = id ? query.data?.data : null;
    const version = selectVersion(doc, number);
    const saved = readAiVersion(version);
    if (id && (query.isPending || !saved || (number !== null && Number(number) !== version?.versionNo))) {
        return <div className="page custom-workspace"><CustomWorkspaceHeader page="ai-design"/>
            {query.isPending ? <p role="status">저장한 AI 도안을 불러오는 중입니다.</p> : <section className="workspace-card" role="alert">
                <p>해당 AI 도안을 열 수 없습니다. 원본은 변경되지 않았습니다.</p>
                {query.isError && <button type="button" onClick={() => query.refetch()}>다시 시도</button>} <Link to="/mypage">마이페이지로</Link>
            </section>}</div>;
    }
    return <AiEditor key={id ? id + ':' + version.versionNo : 'new'} doc={doc} version={version} saved={saved}/>;
};

function AiEditor({ doc, version, saved }) {
    const client = useQueryClient(), navigate = useNavigate(), location = useLocation();
    const [prompt, setPrompt] = useState(saved?.prompt || '');
    const [defaultDesignName, setDefaultDesignName] = useState(saved?.name || '');
    const [saveNameInput, setSaveNameInput] = useState(saved?.name || '');
    const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
    const [style, setStyle] = useState(STYLE_OPTIONS.find(option => option.value === saved?.style)?.value || STYLE_OPTIONS[0].value);
    const [size, setSize] = useState(1024);
    const [result, setResult] = useState(saved?.result || null);
    const [errorMessage, setErrorMessage] = useState('');
    const [statusMessage, setStatusMessage] = useState(location.state?.aiSaved ? TEXT.saveSuccess : '');
    const [isGenerating, setIsGenerating] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    const handleGenerate = async (event) => {
        event.preventDefault();

        if (!prompt.trim()) {
            setErrorMessage(TEXT.emptyPrompt);
            return;
        }

        try {
            setIsGenerating(true);
            setErrorMessage('');
            setStatusMessage('');

            const response = await generateAiDesignImage({
                prompt: prompt.trim(),
                width: Number(size),
                height: Number(size),
                style,
            });

            setResult({ ...response.data, prompt: response.data?.prompt || prompt.trim() });
            setDefaultDesignName(prompt.trim().slice(0, 30) || buildDefaultDesignName());
            setSaveNameInput(prompt.trim().slice(0, 30) || buildDefaultDesignName());
        } catch (error) {
            setErrorMessage(getGenerateErrorMessage(error));
        } finally {
            setIsGenerating(false);
        }
    };

    const handleSave = async () => {
        if (!result?.imageUrl) {
            setErrorMessage(TEXT.needImage);
            return;
        }

        setSaveNameInput((prev) => prev.trim() || defaultDesignName || buildDefaultDesignName());
        setErrorMessage('');
        setIsSaveModalOpen(true);
    };

    const handleConfirmSave = async () => {
        const trimmedDesignName = saveNameInput.trim();
        if (!trimmedDesignName) {
            setErrorMessage(TEXT.needName);
            return;
        }

        try {
            setIsSaving(true);
            setErrorMessage('');
            setStatusMessage('');

            const member = await getActiveMember();
            if (!member?.memberId) {
                setErrorMessage(TEXT.needLogin);
                return;
            }

            const storedImageUrl = result.rawImageUrl || result.imageUrl;
            const designJson = {
                mode: 'ai-design',
                designName: trimmedDesignName,
                designType: TEXT.designType,
                goodsType: TEXT.designName,
                productId: 0,
                productName: TEXT.designName,
                requestMessage: prompt.trim(),
                imagePrompt: result.prompt,
                style,
                previewImageUrl: storedImageUrl,
                thumbnailUrl: storedImageUrl,
                canvasWidth: result.width,
                canvasHeight: result.height,
                objectCount: 1,
                imageObjectCount: 1,
                layerCount: 1,
                layerNames: TEXT.layerName,
                objectTypes: 'image',
                savedAt: new Date().toISOString(),
            };

            const payload = {
                designJson: JSON.stringify(designJson),
                designName: trimmedDesignName,
                designDescription: prompt.trim(),
                previewImageUrl: storedImageUrl,
                thumbnailUrl: storedImageUrl,
                saveType: 'MANUAL',
            };
            let updated;
            if (doc) {
                const { data: next } = await saveDesignVersion(doc.aiDesignId, {
                    ...payload, parentVersionId: version.aiDesignVersionId, variantName: version.variantName,
                });
                updated = { ...doc, latestVersionNo: next.versionNo, versions: [...doc.versions, next] };
            } else {
                const response = await createDesignDocument({
                    ...payload, aiDesignId: createDesignId(), memberId: member.memberId, productId: 0,
                });
                updated = response.data;
            }
            client.setQueryData(['design-document', updated.aiDesignId], { data: updated });
            void client.invalidateQueries({ queryKey: ['design-documents'] });

            setIsSaveModalOpen(false);
            setStatusMessage(TEXT.saveSuccess);
            navigate('/custom/ai-design?designId=' + encodeURIComponent(updated.aiDesignId) + '&version=' + updated.latestVersionNo,
                { replace: true, state: { aiSaved: true } });
        } catch (error) {
            setErrorMessage(error?.customMessage || error?.message || TEXT.saveFail);
        } finally {
            setIsSaving(false);
        }
    };

    const handleCloseSaveModal = () => {
        if (!isSaving) {
            setIsSaveModalOpen(false);
        }
    };

    return (
        <div className="page ai-design-page custom-workspace">
            <CustomWorkspaceHeader page="ai-design"/>

            <section className="workspace-card ai-design-workspace">
                <div className="ai-design-result-card">
                    <WorkspacePanelHeading title={TEXT.resultTitle} description={TEXT.resultDesc}>
                        <button className="ai-result-save" type="button" onClick={handleSave} disabled={!result?.imageUrl || isSaving || isGenerating}>
                            {isSaving ? <Loader2 size={17} className="spin-icon" /> : <Save size={17} />}
                            {TEXT.save}
                        </button>
                    </WorkspacePanelHeading>

                    <div className={`ai-design-preview ${result?.imageUrl ? 'has-image' : ''}`}>
                        {result?.imageUrl ? (
                            <img src={result.imageUrl} alt={result.prompt || prompt} />
                        ) : (
                            <div>
                                <Sparkles size={42} />
                                <strong>{TEXT.noImage}</strong>
                                <span>{TEXT.noImageHelp}</span>
                            </div>
                        )}
                    </div>

                    {result && (
                        <dl className="ai-design-meta">
                            <div>
                                <dt>Size</dt>
                                <dd>
                                    {result.width} x {result.height}
                                </dd>
                            </div>
                            <div>
                                <dt>Type</dt>
                                <dd>AI Image</dd>
                            </div>
                        </dl>
                    )}
                </div>

                <form className="ai-design-form" onSubmit={handleGenerate}>
                    <div className="ai-design-form-title">
                        <div>
                            <h2>{TEXT.promptTitle}</h2>
                            <p>{TEXT.promptHelp}</p>
                        </div>
                    </div>

                    <label className="ai-design-field">
                        <span>{TEXT.designDesc}</span>
                        <textarea
                            value={prompt}
                            onChange={(event) => setPrompt(event.target.value)}
                            placeholder={TEXT.promptPlaceholder}
                            rows={7}
                            maxLength={600}
                        />
                    </label>

                    <div className="ai-design-grid">
                        <label className="ai-design-field">
                            <span>{TEXT.style}</span>
                            <select value={style} onChange={(event) => setStyle(event.target.value)}>
                                {STYLE_OPTIONS.map((option) => (
                                    <option key={option.value} value={option.value}>
                                        {option.label}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label className="ai-design-field">
                            <span>{TEXT.size}</span>
                            <select value={size} onChange={(event) => setSize(event.target.value)}>
                                {SIZE_OPTIONS.map((option) => (
                                    <option key={option.value} value={option.value}>
                                        {option.label}
                                    </option>
                                ))}
                            </select>
                        </label>
                    </div>

                    {errorMessage && <p className="ai-design-error">{errorMessage}</p>}
                    {statusMessage && <p className="ai-design-success">{statusMessage}</p>}

                    <button type="submit" className="ai-generate-button" disabled={isGenerating}>
                        {isGenerating ? (
                            <>
                                <Loader2 size={18} className="spin-icon" />
                                {TEXT.generating}
                            </>
                        ) : (
                            <>
                                <Sparkles size={18} />
                                {TEXT.generate}
                            </>
                        )}
                    </button>
                </form>
            </section>

            {isSaveModalOpen && (
                <div className="ai-save-modal-backdrop" onMouseDown={handleCloseSaveModal}>
                    <div className="ai-save-modal" onMouseDown={(event) => event.stopPropagation()}>
                        <div className="ai-save-modal-header">
                            <h2>{TEXT.saveModalTitle}</h2>
                            <p>{TEXT.saveModalDesc}</p>
                        </div>

                        <label className="ai-design-field">
                            <span>{TEXT.designNameLabel}</span>
                            <input
                                type="text"
                                value={saveNameInput}
                                onChange={(event) => setSaveNameInput(event.target.value)}
                                placeholder={TEXT.designNamePlaceholder}
                                maxLength={50}
                                autoFocus
                            />
                        </label>

                        <div className="ai-save-modal-actions">
                            <button type="button" className="ai-save-cancel-button" onClick={handleCloseSaveModal}>
                                {TEXT.cancel}
                            </button>
                            <button type="button" className="ai-save-confirm-button" onClick={handleConfirmSave} disabled={isSaving}>
                                {isSaving ? <Loader2 size={17} className="spin-icon" /> : <Save size={17} />}
                                {TEXT.confirmSave}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default AiDesignPage;
