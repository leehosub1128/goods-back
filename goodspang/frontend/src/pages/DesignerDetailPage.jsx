import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import ReportButton from '../components/common/ReportButton.jsx';
import { trackDesignerEvent } from '../api/communityApi';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getDesignerDetail } from '../api/designerApi';
import './DesignerDetailPage.css';
import ProductPhoto from '../components/ProductPhoto';
import FollowButton from '../components/common/FollowButton';
import SafetyDialog from '../components/common/SafetyDialog';

const DesignerDetailPage = () => {
    const { designerId } = useParams();
    const navigate = useNavigate();

    const { data, isLoading, error } = useQuery({
        queryKey: ['designer', designerId],
        queryFn: () => getDesignerDetail(designerId),
        enabled: Boolean(designerId),
    });

    const designer = data?.data || null;
    const trackedDesigner = useRef(null);
    const [preview, setPreview] = useState(null);
    useEffect(() => {
        if (designer?.memberId && trackedDesigner.current !== designer.memberId) {
            trackedDesigner.current = designer.memberId;
            void trackDesignerEvent(designer.memberId, 'STORE_VIEW', designer.memberId);
        }
    }, [designer?.memberId]);

    const stats = useMemo(() => {
        if (!designer) {
            return [];
        }

        return [
            ['제작 굿즈', `${designer.goodsCount || 0}개`],
            ['디자인 수', `${designer.designCount || 0}개`],
            ['팔로워', `${designer.followerCount || 0}명`],
        ];
    }, [designer]);

    if (isLoading) {
        return <div className="page designer-detail-page"><div className="empty-box"><p>디자이너 정보를 불러오는 중입니다.</p></div></div>;
    }

    if (error || !designer) {
        return <div className="page designer-detail-page"><div className="empty-box"><p>{error?.customMessage || '디자이너 정보를 찾을 수 없습니다.'}</p></div></div>;
    }

    return (
        <div className="page designer-detail-page" style={{ '--designer-accent': designer.accentColor || '#111827' }}>
            <div className="designer-profile-card">
                <button type="button" className="designer-back-button" onClick={() => navigate(-1)}>
                    이전으로
                </button>

                {designer.bannerImageUrl && <img className="designer-detail-banner" src={designer.bannerImageUrl} alt={`${designer.nickname} 스토어 배너`} style={{ objectPosition: designer.bannerPosition || '50% 50%' }} />}

                <div className="designer-profile-main">
                    <div className="designer-profile-avatar">
                        {designer.profileImageUrl ? (
                            <img src={designer.profileImageUrl} alt={designer.nickname} className="designer-avatar-image" />
                        ) : (
                            <span>{designer.nickname?.slice(0, 1) || 'D'}</span>
                        )}
                    </div>

                    <div className="designer-profile-copy">
                        <span className="designer-profile-label">DESIGNER</span>
                        <h1>{designer.nickname}</h1>
                        <FollowButton memberId={designer.memberId} nickname={designer.nickname} />
                        <ReportButton targetType="DESIGNER" targetId={designer.memberId} ownerId={designer.memberId} />
                        <p>{designer.bio || designer.headline || '커스텀 굿즈와 시안을 작업하는 디자이너입니다.'}</p>
                    </div>
                </div>

                <div className="designer-stat-grid">
                    {stats.map(([label, value]) => (
                        <div key={label} className="designer-stat-card">
                            <span>{label}</span>
                            <strong>{value}</strong>
                        </div>
                    ))}
                </div>
            </div>

            {designer.showProducts !== false && <section className="designer-section-block">
                <div className="designer-section-head">
                    <h2>제작한 굿즈</h2>
                    <button type="button" onClick={() => navigate('/goods')}>
                        굿즈샵 보기
                    </button>
                </div>

                {designer.products?.length > 0 ? (
                    <div className="designer-product-grid">
                        {designer.products.map((product) => (
                            <Link key={product.productId} to={`/goods/${product.productId}`} className="designer-product-card"
                                onClick={() => void trackDesignerEvent(designerId, 'PRODUCT_CLICK', product.productId)}>
                                <div className="designer-product-thumb">
                                    {product.thumbnailUrl ? (
                                        <ProductPhoto product={product} className="designer-thumb-image" />
                                    ) : (
                                        <span>상품 이미지</span>
                                    )}
                                </div>
                                <div className="designer-card-body">
                                    <span className="designer-card-tag">{product.categoryName || '굿즈'}</span>
                                    <h3>{product.name}</h3>
                                    <p>{product.description || '커스텀에 활용된 상품입니다.'}</p>
                                </div>
                            </Link>
                        ))}
                    </div>
                ) : (
                    <div className="empty-box"><p>등록된 굿즈가 없습니다.</p></div>
                )}
            </section>}

            {designer.showDesigns !== false && <section className="designer-section-block">
                <div className="designer-section-head">
                    <h2>제작한 디자인</h2>
                </div>

                {designer.designs?.length > 0 ? (
                    <div className="designer-design-grid">
                        {designer.designs.map((design) => {
                            const designImage = design.thumbnailUrl || design.previewImageUrl;

                            return (
                                <article key={design.aiDesignId} className="designer-design-card">
                                    <button type="button" className="designer-design-thumb" aria-label="디자인 원본 미리보기" disabled={!designImage}
                                        onClick={() => { void trackDesignerEvent(designerId, 'DESIGN_CLICK', design.aiDesignId);
                                            setPreview({src:design.previewImageUrl || designImage, fallback:design.thumbnailUrl, title:design.productName || '디자인'}); }}>
                                        {designImage ? (
                                            <img src={designImage} alt={design.productName || design.aiDesignId} className="designer-thumb-image" />
                                        ) : (
                                            <span>디자인 미리보기</span>
                                        )}
                                    </button>
                                    <div className="designer-card-body">
                                        <span className="designer-card-tag">{design.categoryName || '디자인'}</span>
                                        <h3>{design.productName || '연결된 상품 없음'}</h3>
                                        <p>디자인 문서 ID: {design.aiDesignId}</p>
                                        <strong>최신 버전 {design.latestVersionNo || 1}</strong>
                                        <ReportButton targetType="DESIGN" targetId={design.aiDesignId} ownerId={designer.memberId} />
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                ) : (
                    <div className="empty-box"><p>등록된 디자인이 없습니다.</p></div>
                )}
            </section>}
            {preview && <SafetyDialog title="디자인 미리보기" className="design-art-dialog" onClose={()=>setPreview(null)}>
                <figure>{preview.src ? <img src={preview.src} alt={preview.title} onError={()=>
                    setPreview(p=>p && ({...p,src:p.fallback!==p.src ? p.fallback : '',fallback:''}))}/>
                    : <p role="status">이미지를 불러올 수 없습니다.</p>}
                    <figcaption>{preview.title}</figcaption>
                </figure>
            </SafetyDialog>}
        </div>
    );
};

export default DesignerDetailPage;
