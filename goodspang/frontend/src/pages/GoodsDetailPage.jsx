import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Heart } from 'lucide-react';
import ReportButton from '../components/common/ReportButton.jsx';
import { addDemoItem, maxDemoQuantity } from '../utils/demoCart';
import { getMyProductLikes, getProductReviews, toggleProductLike } from '../api/interactionApi';
import { createProductQna, getProduct, getProductQnas } from '../api/productApi';
import { getStoredUser, isAuthenticated, saveLoginRedirect } from '../utils/auth';
import { recordRecentProduct } from '../utils/recentProducts';
import { isDemoSale } from '../utils/retailStatus';
import DemoCartActions from '../components/cart/DemoCartActions';
import PhoneCasePreview from '../components/PhoneCasePreview';
import { phonePackshot } from '../data/phonePackshots';
import './GoodsDetailPage.css';

const GoodsDetailPage = () => {
    const { goodsId } = useParams();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const galleryRef = useRef(null);
    const [quantity, setQuantity] = useState(1);
    const [modelChoice, setModelChoice] = useState(null);
    const [slideSelection, setSlideSelection] = useState({ productId: null, index: 0 });
    const [question, setQuestion] = useState('');
    const memberId = getStoredUser().memberId || '';

    const { data, isLoading, error } = useQuery({
        queryKey: ['product', goodsId],
        queryFn: () => getProduct(goodsId),
        enabled: Boolean(goodsId),
    });

    const product = data?.data || null;
    const print = phonePackshot(product);
    const phoneModel = modelChoice?.productId === product?.productId ? modelChoice?.id || '' : '';
    useEffect(() => {
        if (product?.productId) recordRecentProduct(product.productId);
    }, [product?.productId]);

    const reviewsQuery = useQuery({
        queryKey: ['product-reviews', goodsId],
        queryFn: () => getProductReviews(goodsId),
        enabled: Boolean(product?.productId),
    });
    const qnasQuery = useQuery({
        queryKey: ['product-qnas', goodsId],
        queryFn: () => getProductQnas(goodsId),
        enabled: Boolean(product?.productId),
    });

    const { data: likedData } = useQuery({
        queryKey: ['product-likes', memberId],
        queryFn: getMyProductLikes,
        enabled: Boolean(memberId),
        retry: false,
        staleTime: 60 * 1000,
    });

    const liked = product ? (likedData?.data || []).includes(product.productId) : false;

    const images = useMemo(() => {
        if (!product) return [];

        return [product.thumbnailUrl, ...(product.images || []).map((image) => image.imageUrl)]
            .filter(Boolean)
            .filter((value, index, array) => array.indexOf(value) === index);
    }, [product]);

    const galleryImages = images.length ? images : [''];
    const demoSale = isDemoSale(product);
    const slideCount = galleryImages.length;
    const activeSlide = slideSelection.productId === product?.productId
        ? Math.min(slideSelection.index, slideCount - 1) : 0;
    const goToSlide = (index) => {
        const next = Math.max(0, Math.min(index, slideCount - 1));
        setSlideSelection({ productId: product.productId, index: next });
        galleryRef.current?.scrollTo?.({ left: next * galleryRef.current.clientWidth, behavior: 'smooth' });
    };
    const hashtags = (product?.hashtags || '').split(/\s+/).filter(tag => tag && !(demoSale && tag === '#출시예정'));

    const addToCartMutation = useMutation({
        mutationFn: async () => addDemoItem(memberId, product, phoneModel, quantity),
    });

    const createQnaMutation = useMutation({
        mutationFn: (value) => createProductQna(product.productId, value),
        onSuccess: async () => {
            setQuestion('');
            await queryClient.invalidateQueries({ queryKey: ['product-qnas', goodsId] });
        },
        onError: (err) => alert(err?.customMessage || '문의 등록에 실패했습니다.'),
    });

    const toggleLikeMutation = useMutation({
        mutationFn: toggleProductLike,
        onMutate: async (productId) => {
            await Promise.all([
                queryClient.cancelQueries({ queryKey: ['product-likes', memberId] }),
                queryClient.cancelQueries({ queryKey: ['product', goodsId] }),
                queryClient.cancelQueries({ queryKey: ['products'] }),
            ]);

            const previousLikes = queryClient.getQueryData(['product-likes', memberId]);
            const previousProduct = queryClient.getQueryData(['product', goodsId]);
            const previousProducts = queryClient.getQueryData(['products']);
            const wasLiked = (previousLikes?.data || []).includes(productId);
            const change = wasLiked ? -1 : 1;

            queryClient.setQueryData(['product-likes', memberId], (current) => ({
                ...current,
                data: wasLiked
                    ? (current?.data || []).filter((id) => id !== productId)
                    : [...(current?.data || []), productId],
            }));
            queryClient.setQueryData(['product', goodsId], (current) => current ? {
                ...current,
                data: { ...current.data, likeCount: Math.max(0, Number(current.data?.likeCount || 0) + change) },
            } : current);
            queryClient.setQueryData(['products'], (current) => current ? {
                ...current,
                data: (current.data || []).map((item) => item.productId === productId ? {
                    ...item,
                    likeCount: Math.max(0, Number(item.likeCount || 0) + change),
                } : item),
            } : current);

            return { previousLikes, previousProduct, previousProducts };
        },
        onError: (err, _productId, context) => {
            queryClient.setQueryData(['product-likes', memberId], context?.previousLikes);
            queryClient.setQueryData(['product', goodsId], context?.previousProduct);
            queryClient.setQueryData(['products'], context?.previousProducts);
            alert(err?.customMessage || '좋아요 처리 중 오류가 발생했습니다.');
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: ['product-likes', memberId] });
            void queryClient.invalidateQueries({ queryKey: ['product', goodsId] });
            void queryClient.invalidateQueries({ queryKey: ['products'] });
        },
    });

    const handleQuantityChange = (next) => {
        setQuantity((prev) => Math.min(maxDemoQuantity,Math.max(1, prev + next)));
    };

    const handleToggleLike = () => {
        if (!isAuthenticated()) {
            saveLoginRedirect(`/goods/${goodsId}`);
            alert('로그인이 필요한 서비스입니다.');
            navigate('/login', { viewTransition: true });
            return;
        }

        if (product?.productId) toggleLikeMutation.mutate(product.productId);
    };

    const handleAddToCart = async () => {
        if (product?.status !== 'SALE' || addToCartMutation.isPending) return false;
        if (print && !phoneModel) { alert('케이스 기종을 선택해 주세요.'); return false; }
        if (!isAuthenticated()) {
            saveLoginRedirect('/goods/' + goodsId);
            alert('로그인이 필요한 서비스입니다.');
            navigate('/login', { viewTransition: true });
            return false;
        }

        if (!product?.productId) {
            alert('상품 정보가 올바르지 않습니다.');
            return false;
        }

        try {
            await addToCartMutation.mutateAsync();
            alert('장바구니에 담았습니다.');
            return true;
        } catch (err) {
            if (err?.response?.status === 401) {
                saveLoginRedirect('/goods/' + goodsId);
                alert('다시 로그인한 뒤 장바구니에 담아주세요.');
                navigate('/login', { viewTransition: true });
            } else {
                alert(err?.customMessage || '장바구니에 담지 못했습니다.');
            }
            return false;
        }
    };

    const handleBuyNow = async () => {
        const added = await handleAddToCart();
        if (added) {
            navigate('/cart', { viewTransition: true });
        }
    };

    const handleCreateQna = () => {
        const trimmedQuestion = question.trim();
        if (!trimmedQuestion) return;
        if (!isAuthenticated()) {
            saveLoginRedirect(`/goods/${goodsId}`);
            navigate('/login', { viewTransition: true });
            return;
        }
        createQnaMutation.mutate(trimmedQuestion);
    };

    if (isLoading) {
        return <div className="page goods-detail-page"><div className="empty-box"><p>상품 정보를 불러오는 중입니다.</p></div></div>;
    }

    if (error || !product) {
        return <div className="page goods-detail-page"><div className="empty-box"><p>{error?.customMessage || '상품을 찾을 수 없습니다.'}</p></div></div>;
    }

    return (
        <div className="page goods-detail-page">
            <div className="detail-layout">
                <div className="detail-image-section">
                    <PhoneCasePreview key={product.productId} print={print} name={product.name} model={phoneModel}
                        onChange={id => setModelChoice({ productId: product.productId, id })}>
                    <div className="detail-gallery">
                        <div key={product.productId} ref={galleryRef} className="detail-gallery-track"
                            role="region" aria-roledescription="carousel" aria-label="상품 이미지"
                            onScroll={(event) => {
                                const width = event.currentTarget.clientWidth;
                                if (width) setSlideSelection({ productId: product.productId,
                                    index: Math.min(slideCount - 1, Math.round(event.currentTarget.scrollLeft / width)) });
                            }}>
                            {galleryImages.map((imageUrl, index) => (
                                <div className="detail-gallery-slide" key={imageUrl || 'no-image'} aria-hidden={activeSlide !== index}>
                                    {imageUrl ? <img src={imageUrl} alt={`${product.name} 이미지 ${index + 1}`} className="detail-main-image" />
                                        : <span>상품 상세 이미지가 없습니다.</span>}
                                </div>
                            ))}
                        </div>
                        {slideCount > 1 && <div className="detail-gallery-controls" role="group" aria-label="미리보기 이동">
                            <button type="button" aria-label="이전 미리보기" disabled={activeSlide === 0}
                                onClick={() => goToSlide(activeSlide - 1)}>←</button>
                            <span>{activeSlide + 1} / {slideCount}</span>
                            <button type="button" aria-label="다음 미리보기" disabled={activeSlide === slideCount - 1}
                                onClick={() => goToSlide(activeSlide + 1)}>→</button>
                        </div>}
                    </div>
                    <div className="detail-sub-images">
                        {images.map((imageUrl, index) => (
                            <button
                                type="button"
                                key={`${imageUrl}-${index}`}
                                className={`detail-sub-thumb ${activeSlide === index ? 'is-active' : ''}`}
                                aria-label={`${product.name} 이미지 ${index + 1} 보기`}
                                aria-current={activeSlide === index ? 'true' : undefined}
                                onClick={() => goToSlide(index)}
                            >
                                <img src={imageUrl} alt={`${product.name} 썸네일 ${index + 1}`} className="detail-sub-image" />
                            </button>
                        ))}
                    </div>
                    </PhoneCasePreview>
                </div>

                <div className="detail-info">
                    <span className="detail-badge">{product.categoryName || 'Custom Available'}</span>
                    <h1>{product.name}</h1>
                    <ReportButton targetType="PRODUCT" targetId={product.productId} />
                    <p className="detail-id">상품 ID: {product.productId}</p>
                    <div className="detail-price-row">
                        <p className="detail-price">{Number(product.salePrice || 0).toLocaleString()}원</p>
                        <button
                            type="button"
                            className="detail-like-button"
                            onClick={handleToggleLike}
                            aria-label={`${product.name} 찜 ${liked ? '해제' : '추가'}`}
                            aria-pressed={liked}
                            disabled={toggleLikeMutation.isPending}
                        >
                            <Heart size={20} fill={liked ? 'currentColor' : 'none'} />
                            <span className="detail-like-count">{Number(product.likeCount || 0).toLocaleString()}</span>
                        </button>
                    </div>

                    <p className="detail-description">
                        {product.description || '상품 설명이 아직 등록되지 않았습니다.'}
                    </p>
                    {hashtags.length > 0 && (
                        <div className="detail-hashtag-list">
                            {hashtags.map((tag) => (
                                <span key={`${product.productId}-${tag}`}>{tag}</span>
                            ))}
                        </div>
                    )}

                    {demoSale ? <DemoCartActions key={goodsId} product={product} phoneModel={phoneModel} /> : <>
                    <div className="detail-option-group">
                        <label>수량</label>
                        <div className="quantity-box">
                            <button type="button" disabled={quantity <= 1 || product.status !== 'SALE'} onClick={() => handleQuantityChange(-1)}>-</button>
                            <span>{quantity}</span>
                            <button type="button" disabled={product.status !== 'SALE'} onClick={() => handleQuantityChange(1)}>+</button>
                        </div>
                    </div>

                    <div className="detail-action-buttons">
                        <button className="secondary" type="button" onClick={() => navigate('/goods', { viewTransition: true })}>
                            목록으로
                        </button>
                        <button className="secondary" type="button" onClick={handleBuyNow} disabled={product.status !== 'SALE' || addToCartMutation.isPending}>
                            바로 구매
                        </button>
                        <button className="primary" type="button" onClick={handleAddToCart} disabled={product.status !== 'SALE' || addToCartMutation.isPending}>
                            {product.status !== 'SALE' ? (product.status === 'SOLD_OUT' ? '품절' : '구매 불가') : addToCartMutation.isPending ? '담는 중...' : '장바구니 담기'}
                        </button>
                    </div>
                    </>}
                </div>
            </div>
            <section className="product-feedback-section" aria-labelledby="product-review-heading">
                <h2 id="product-review-heading">구매 후기 <span>{reviewsQuery.data?.data?.reviews?.length || 0}</span></h2>
                {reviewsQuery.isLoading ? <p>후기를 불러오는 중입니다.</p> : reviewsQuery.isError ? (
                    <p role="alert">후기를 불러오지 못했습니다.</p>
                ) : (reviewsQuery.data?.data?.reviews || []).length === 0 ? (
                    <p>등록된 후기가 없습니다.</p>
                ) : (
                    <ul className="product-feedback-list">
                        {reviewsQuery.data.data.reviews.map((review) => (
                            <li key={review.reviewId}>
                                <strong>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</strong>
                                <span>{review.content || '후기가 등록되었습니다.'}</span>
                                <time>{review.createdAt ? new Date(review.createdAt).toLocaleDateString('ko-KR') : ''}</time>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <section className="product-feedback-section" aria-labelledby="product-qna-heading">
                <h2 id="product-qna-heading">상품 문의 <span>{qnasQuery.data?.data?.length || 0}</span></h2>
                {isAuthenticated() && (
                    <div className="product-qna-form">
                        <label htmlFor="product-question">문의 내용</label>
                        <textarea
                            id="product-question"
                            maxLength={500}
                            value={question}
                            onChange={(event) => setQuestion(event.target.value)}
                            placeholder="상품에 대해 궁금한 점을 남겨주세요."
                        />
                        <button type="button" disabled={!question.trim() || createQnaMutation.isPending} onClick={handleCreateQna}>
                            {createQnaMutation.isPending ? '등록 중...' : '문의 등록'}
                        </button>
                    </div>
                )}
                {qnasQuery.isLoading ? <p>문의를 불러오는 중입니다.</p> : qnasQuery.isError ? (
                    <p role="alert">문의를 불러오지 못했습니다.</p>
                ) : (qnasQuery.data?.data || []).length === 0 ? (
                    <p>등록된 문의가 없습니다.</p>
                ) : (
                    <ul className="product-feedback-list">
                        {qnasQuery.data.data.map((qna) => (
                            <li key={qna.qnaId}>
                                <strong>{qna.memberNickname || '회원'} · {qna.answer ? '답변 완료' : '답변 대기'}</strong>
                                <span>{qna.question}</span>
                                {qna.answer && <p className="product-qna-answer">답변: {qna.answer}</p>}
                                <time>{qna.createdAt ? new Date(qna.createdAt).toLocaleDateString('ko-KR') : ''}</time>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </div>
    );
};

export default GoodsDetailPage;
