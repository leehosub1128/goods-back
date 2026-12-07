import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { createCustomProductFromDesign, getDesignDocuments } from '../api/designApi';
import { getProducts } from '../api/productApi';
import { getStoredUser } from '../utils/auth';
import './ProductRegistrationRequestPage.css';

const TAB_DESIGN = 'design';
const TAB_PRODUCT = 'product';
const DESIGN_REQUEST_PRODUCT_NAME = '디자인 요청 기본 상품';

const parseDesignJson = (value) => {
    if (!value) return null;
    try {
        return JSON.parse(value);
    } catch {
        return null;
    }
};

const ProductRegistrationRequestPage = () => {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const member = getStoredUser() || {};
    const [searchParams] = useSearchParams();
    const initialDesignId = searchParams.get('designId') || '';
    const requestedVersion = searchParams.get('version');
    const initialTab = searchParams.get('tab') === TAB_DESIGN ? TAB_DESIGN : TAB_PRODUCT;

    const [activeTab, setActiveTab] = useState(initialTab);
    const [selectedDesignId, setSelectedDesignId] = useState(initialDesignId);
    const [requestText, setRequestText] = useState('');

    const designsQuery = useQuery({
        queryKey: ['design-documents', member.memberId],
        queryFn: () => getDesignDocuments(member.memberId),
        enabled: Boolean(member.memberId),
    });

    const productsQuery = useQuery({
        queryKey: ['products'],
        queryFn: getProducts,
    });

    const designItems = useMemo(() => {
        const docs = designsQuery.data?.data || [];
        return docs.map((document) => {
            const versions = document.versions || [];
            const latestVersion = document.aiDesignId === initialDesignId && requestedVersion !== null
                ? versions.find(v => String(v.versionNo) === requestedVersion)
                : [...versions].sort((a, b) => (b.versionNo || 0) - (a.versionNo || 0))[0];
            const parsed = parseDesignJson(latestVersion?.designJson);
            const mode = parsed?.mode === 'design' || parsed?.mode === 'ai-design'
                ? TAB_DESIGN
                : parsed?.mode === 'product' || parsed?.mode === 'human-preview'
                    ? TAB_PRODUCT
                    : '';
            return {
                aiDesignId: document.aiDesignId,
                title: parsed?.designName || parsed?.productName || `디자인 #${document.aiDesignId}`,
                latestVersion,
                previewImageUrl: latestVersion?.previewImageUrl || latestVersion?.thumbnailUrl || '',
                mode,
                productId: document.productId || null,
            };
        });
    }, [designsQuery.data?.data, initialDesignId, requestedVersion]);

    const designSelectItems = useMemo(
        () => designItems.filter((item) => item.mode === TAB_DESIGN),
        [designItems]
    );

    const productSelectItems = useMemo(
        () => designItems.filter((item) => item.mode === TAB_PRODUCT),
        [designItems]
    );

    const currentSelectItems = activeTab === TAB_DESIGN ? designSelectItems : productSelectItems;

    const selectedDesign = useMemo(
        () => currentSelectItems.find((item) => item.aiDesignId === selectedDesignId) || null,
        [currentSelectItems, selectedDesignId]
    );

    const products = useMemo(() => productsQuery.data?.data || [], [productsQuery.data?.data]);

    const designRequestProductId = useMemo(() => {
        const matched = products.find((product) => String(product.name || '').trim() === DESIGN_REQUEST_PRODUCT_NAME);
        return matched?.productId ? Number(matched.productId) : null;
    }, [products]);

    const validProductIdSet = useMemo(
        () => new Set(products.map((product) => Number(product.productId))),
        [products]
    );

    const designProductId = selectedDesign?.productId ? Number(selectedDesign.productId) : null;
    const resolvedProductId = activeTab === TAB_DESIGN
        ? designRequestProductId
        : designProductId && validProductIdSet.has(designProductId) ? designProductId : null;

    const submitMutation = useMutation({
        mutationFn: () =>
            createCustomProductFromDesign({
                aiDesignId: selectedDesign.aiDesignId,
                productId: resolvedProductId,
                designName: selectedDesign.title,
                designDescription: `${activeTab === TAB_DESIGN ? '[디자인 등록 신청] ' : '[상품 등록 신청] '}${requestText.trim()}`.trim(),
                currentVersionNo: selectedDesign.latestVersion?.versionNo || 1,
                previewImageUrl: selectedDesign.latestVersion?.previewImageUrl || '',
                thumbnailUrl: selectedDesign.latestVersion?.thumbnailUrl || selectedDesign.latestVersion?.previewImageUrl || '',
                finalImageUrl: selectedDesign.latestVersion?.previewImageUrl || '',
            }),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['my-custom-products', member.memberId] });
            await queryClient.invalidateQueries({ queryKey: ['my-custom-products'] });
            alert(`${activeTab === TAB_DESIGN ? '디자인' : '상품'} 등록 신청이 접수되었습니다.`);
            navigate('/mypage', { viewTransition: true });
        },
        onError: (error) => {
            alert(error?.customMessage || `${activeTab === TAB_DESIGN ? '디자인' : '상품'} 등록 신청에 실패했습니다.`);
        },
    });

    const handleSubmit = (event) => {
        event.preventDefault();
        if (!selectedDesign) {
            alert('디자인을 선택해 주세요.');
            return;
        }
        if (!resolvedProductId) {
            alert('신청할 상품을 찾을 수 없습니다. 관리자에게 해당 기본 상품 등록을 요청해 주세요.');
            return;
        }
        submitMutation.mutate();
    };

    return (
        <div className="page product-registration-request-page">
            <div className="page-header">
                <h1>등록 신청</h1>
                <p>디자인 신청과 상품 신청을 탭에서 선택하고 접수할 수 있습니다.</p>
            </div>

            <div className="request-tabs" role="tablist" aria-label="등록 신청 탭">
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === TAB_DESIGN}
                    className={activeTab === TAB_DESIGN ? 'active' : ''}
                    onClick={() => { setActiveTab(TAB_DESIGN); setSelectedDesignId(''); }}
                >
                    디자인 등록 신청
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === TAB_PRODUCT}
                    className={activeTab === TAB_PRODUCT ? 'active' : ''}
                    onClick={() => { setActiveTab(TAB_PRODUCT); setSelectedDesignId(''); }}
                >
                    상품 등록 신청
                </button>
            </div>

            <div className="request-layout">
                <section className="request-panel">
                    <h2>{activeTab === TAB_DESIGN ? '디자인 등록 신청 정보' : '상품 등록 신청 정보'}</h2>
                    <form className="request-form" onSubmit={handleSubmit}>
                        <label htmlFor="designId">디자인 선택</label>
                        <select id="designId" value={selectedDesignId} onChange={(e) => setSelectedDesignId(e.target.value)}>
                            <option value="">디자인 선택</option>
                            {currentSelectItems.map((item) => (
                                <option key={item.aiDesignId} value={item.aiDesignId}>
                                    {item.title}
                                </option>
                            ))}
                        </select>

                        <p className="field-help-text">
                            {activeTab === TAB_DESIGN
                                ? '디자인 등록 신청은 디자인 요청 기본 상품으로 자동 연결됩니다.'
                                : '상품 등록 신청은 상품 커스텀에서 지정한 기본 상품을 사용합니다.'}
                        </p>

                        <label htmlFor="requestText">요청사항</label>
                        <textarea
                            id="requestText"
                            rows="8"
                            value={requestText}
                            onChange={(e) => setRequestText(e.target.value)}
                            placeholder={activeTab === TAB_DESIGN
                                ? '디자인 컨셉, 톤앤매너, 참고사항 등을 입력해 주세요.'
                                : '원하는 상품 구성, 인쇄 위치, 색상, 마감 등 요청사항을 입력해 주세요.'}
                        />

                        <div className="request-actions">
                            <Link to="/mypage" className="secondary-link">취소</Link>
                            <button type="submit" disabled={submitMutation.isPending || !selectedDesign || !resolvedProductId}>
                                {submitMutation.isPending ? '접수 중...' : `${activeTab === TAB_DESIGN ? '디자인' : '상품'} 등록 신청하기`}
                            </button>
                        </div>
                    </form>
                </section>

                <section className="request-preview">
                    <h2>선택한 디자인 미리보기</h2>
                    {selectedDesign?.previewImageUrl ? (
                        <img src={selectedDesign.previewImageUrl} alt={selectedDesign.title} />
                    ) : (
                        <div className="empty-preview">미리보기 이미지가 없습니다.</div>
                    )}
                    <p>{selectedDesign?.title || '디자인을 선택해 주세요.'}</p>
                    {selectedDesign && <p>신청할 저장 버전: v{selectedDesign.latestVersion.versionNo}</p>}
                    {initialDesignId && selectedDesignId===initialDesignId && !selectedDesign && !designsQuery.isLoading &&
                        <p role="alert">선택한 디자인 또는 버전을 불러오지 못했습니다. 다른 디자인을 선택해 주세요.</p>}
                    {selectedDesign && !productsQuery.isLoading && !resolvedProductId &&
                        <p role="alert">신청에 필요한 기본 상품을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>}
                </section>
            </div>
        </div>
    );
};

export default ProductRegistrationRequestPage;
