import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getDesigners } from '../api/designerApi';
import { getProducts } from '../api/productApi';
import { isDemoSale } from '../utils/retailStatus';
import ProductPhoto from '../components/ProductPhoto';
import './HomePage.css';

const categoryImageFiles = [
    'design',
    'phone-case',
    'keyring',
    'griptok',
    'sticker',
    't-shirt',
    'bag',
    'cap',
    'crocs-beads',
    'pants',
];

const categoryMetaMap = {
    design: {
        title: 'Design',
        desc: '디자이너의 개성이 담긴 승인 디자인을 만나보세요',
        href: '/goods?category=design',
    },
    'phone-case': {
        title: 'Phone Case',
        desc: '사진과 일러스트를 담기 좋은 대표 커스텀 굿즈',
        href: '/goods?category=phonecase',
    },
    keyring: {
        title: 'Keyring',
        desc: '가볍고 선물하기 좋은 아크릴 키링',
        href: '/goods?category=keyring',
    },
    griptok: {
        title: 'GripTok',
        desc: '실용성과 포인트를 함께 챙기는 그립톡',
        href: '/goods?category=griptok',
    },
    sticker: {
        title: 'Sticker',
        desc: '다꾸와 포장에 잘 어울리는 스티커',
        href: '/goods?category=sticker',
    },
    't-shirt': {
        title: 'T-Shirt',
        desc: '브랜드 무드가 살아나는 커스텀 티셔츠',
        href: '/goods?category=tshirt',
    },
    bag: {
        title: 'Bag',
        desc: '일상에서 자주 쓰기 좋은 에코백과 파우치',
        href: '/goods?category=bag',
    },
    cap: {
        title: 'Cap',
        desc: '포인트 아이템으로 쓰기 좋은 커스텀 모자',
        href: '/goods?category=cap',
    },
    'crocs-beads': {
        title: 'Crocs Beads',
        desc: '가볍게 포인트를 줄 수 있는 크록스 비즈 커스텀',
        href: '/goods?category=crocs',
    },
    pants: {
        title: 'Pants',
        desc: '색상으로 고르는 기본 무지 바지',
        href: '/goods?category=pants',
    },
};

const categories = categoryImageFiles.map((fileName) => ({
    ...categoryMetaMap[fileName],
    key: fileName,
    imageUrl: `/images/categories/${['pants', 't-shirt'].includes(fileName) ? fileName + '-plain' : fileName}.${fileName === 'design' ? 'svg' : 'jpg'}`,
}));

const makerSteps = [
    ['01', '상품 선택', '폰케이스, 키링, 티셔츠처럼 제작할 굿즈를 먼저 고릅니다.'],
    ['02', '디자인 배치', '저장한 디자인을 불러와 위치와 크기를 직접 조절합니다.'],
    ['03', '요청 저장', '상품값과 디자인값을 합산해 주문 흐름까지 확인합니다.'],
];

const getVisibleCount = () => {
    if (typeof window === 'undefined') {
        return 4;
    }

    if (window.innerWidth <= 560) {
        return 1;
    }

    if (window.innerWidth <= 900) {
        return 2;
    }

    if (window.innerWidth <= 1280) {
        return 3;
    }

    return 4;
};

const HomePage = () => {
    const navigate = useNavigate();
    const touchStartXRef = useRef(0);
    const [startIndex, setStartIndex] = useState(0);
    const [visibleCount, setVisibleCount] = useState(getVisibleCount);

    const productQuery = useQuery({
        queryKey: ['products', 'home'],
        queryFn: () => getProducts({ page: 0, size: 6, popular: true }),
        staleTime: 60 * 1000,
    });

    const designerQuery = useQuery({
        queryKey: ['designers', 'home'],
        queryFn: () => getDesigners({ page: 0, size: 3 }),
        staleTime: 60 * 1000,
    });

    const featuredProducts = useMemo(() => {
        const products = productQuery.data?.data || [];
        return products.filter(item => Number(item.salePrice) > 0).slice(0, 6).map((item) => ({
            id: item.productId,
            name: item.name,
            price: `${Number(item.salePrice).toLocaleString()}원 · ${item.status === 'SALE' || isDemoSale(item) ? '판매 중' : '품절'}`,
            thumbnailUrl: item.thumbnailUrl || '',
        }));
    }, [productQuery.data?.data]);

    const bestDesigners = useMemo(() => {
        return (designerQuery.data?.data || []).slice(0, 3);
    }, [designerQuery.data?.data]);

    useEffect(() => {
        const onResize = () => {
            const nextVisibleCount = getVisibleCount();
            setVisibleCount((prev) => (prev === nextVisibleCount ? prev : nextVisibleCount));
        };

        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    const totalCount = categories.length;
    const activeDotIndex = startIndex % totalCount;

    const visibleCategories = useMemo(() => {
        return Array.from({ length: Math.min(visibleCount, totalCount) }, (_, offset) => {
            return categories[(startIndex + offset) % totalCount];
        });
    }, [startIndex, totalCount, visibleCount]);

    const handlePrevCategory = () => {
        setStartIndex((prev) => (prev - 1 + totalCount) % totalCount);
    };

    const handleNextCategory = () => {
        setStartIndex((prev) => (prev + 1) % totalCount);
    };

    const handleTouchStart = (event) => {
        touchStartXRef.current = event.touches[0].clientX;
    };

    const handleTouchEnd = (event) => {
        const diff = event.changedTouches[0].clientX - touchStartXRef.current;

        if (diff > 40) {
            handlePrevCategory();
        }

        if (diff < -40) {
            handleNextCategory();
        }
    };

    return (
        <div className="home-page-v2">
            <section className="hero-v2">
                <div className="hero-v2-text">
                    <span className="hero-label">굿즈팡 커스텀 스튜디오</span>
                    <h1>
                        내 디자인으로
                        <br />
                        <span>굿즈 만들기</span>
                    </h1>
                    <p>
                        폰케이스, 키링, 티셔츠에 내 이미지와 문구를 올려보세요.
                        완성될 모습을 미리 보고 시안을 저장할 수 있어요.
                    </p>

                    <div className="hero-v2-buttons">
                        <button className="btn-dark" onClick={() => navigate('/custom/product')}>
                            내 굿즈 만들기
                        </button>
                        <button className="btn-light" onClick={() => navigate('/goods')}>
                            상품 둘러보기
                        </button>
                    </div>

                    <div className="hero-proof-row">
                        <span>실시간 미리보기</span>
                        <span>위치·크기 조절</span>
                        <span>시안 저장</span>
                    </div>
                </div>

                <div className="hero-v2-visual">
                    <div className="hero-main-card large hero-product-showcase">
                        <div className="hero-editor-topbar">
                            <span className="editor-dot blue" />
                            <span className="editor-dot coral" />
                            <strong>GoodsPang Studio</strong>
                            <em>Preview mode</em>
                        </div>
                        <div className="hero-card-image pink">
                            <img src="/images/categories/phone-case.jpg" alt="커스텀 폰케이스" />
                            <div className="hero-editor-frame" aria-hidden="true">
                                <span className="resize-handle handle-1" />
                                <span className="resize-handle handle-2" />
                                <span className="resize-handle handle-3" />
                                <span className="resize-handle handle-4" />
                                <div className="editor-art-layer">GP</div>
                            </div>
                            <span className="hero-floating-label top">Drag & Resize</span>
                            <span className="hero-floating-label bottom">Preview Ready</span>
                        </div>
                        <div className="hero-card-info">
                            <div>
                                <h3>Custom Phone Case</h3>
                                <p>카메라 영역과 안전 여백까지 확인하는 상품별 미리보기</p>
                            </div>
                            <div className="hero-card-status">
                                <span />
                                Saved
                            </div>
                        </div>
                    </div>

                    <div className="hero-sub-grid">
                        <div className="hero-main-card small">
                            <div className="hero-mini-toolbar">Layer 02</div>
                            <div className="hero-card-image lavender">
                                <img src="/images/categories/keyring.jpg" alt="커스텀 키링" />
                            </div>
                        </div>
                        <div className="hero-main-card small">
                            <div className="hero-mini-toolbar">Asset Kit</div>
                            <div className="hero-card-image sky">
                                <img src="/images/categories/griptok.jpg" alt="커스텀 그립톡" />
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section className="maker-flow-section">
                {makerSteps.map(([step, title, desc]) => (
                    <div key={step} className="maker-flow-card">
                        <span>{step}</span>
                        <h3>{title}</h3>
                        <p>{desc}</p>
                    </div>
                ))}
            </section>

            <section className="category-section-v2">
                <div className="section-head">
                    <h2>Shop by Category</h2>
                    <div className="category-head-actions">
                        <button type="button" onClick={() => navigate('/goods')}>
                            전체 보기
                        </button>
                    </div>
                </div>

                <div className="category-carousel-shell">
                    <button
                        type="button"
                        className="category-side-btn category-side-btn-left"
                        onClick={handlePrevCategory}
                        aria-label="이전 카테고리"
                    >
                        <span>&lt;</span>
                    </button>

                    <div
                        className="category-carousel-v2"
                        onTouchStart={handleTouchStart}
                        onTouchEnd={handleTouchEnd}
                    >
                        <div className="category-track-v2 no-motion">
                            {visibleCategories.map((item) => (
                                <div
                                    key={item.key}
                                    className="category-slide-v2"
                                    style={{ flex: `0 0 ${100 / visibleCategories.length}%`, minWidth: `${100 / visibleCategories.length}%` }}
                                >
                                    <button
                                        type="button"
                                        className="category-card-v2"
                                        onClick={() => navigate(item.href)}
                                    >
                                        <div className="category-thumb">
                                            {item.imageUrl ? (
                                                <img src={item.imageUrl} alt={item.title} className="category-thumb-image" />
                                            ) : (
                                                <span className="category-thumb-fallback">IMAGE</span>
                                            )}
                                        </div>

                                        <div className="category-body">
                                            <h3>{item.title}</h3>
                                            <p>{item.desc}</p>
                                        </div>
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>

                    <button
                        type="button"
                        className="category-side-btn category-side-btn-right"
                        onClick={handleNextCategory}
                        aria-label="다음 카테고리"
                    >
                        <span>&gt;</span>
                    </button>
                </div>

                <div className="category-dots-v2">
                    {categories.map((item, index) => (
                        <button
                            key={item.key}
                            type="button"
                            className={`category-dot-v2 ${activeDotIndex === index ? 'active' : ''}`}
                            onClick={() => setStartIndex(index)}
                            aria-label={`${item.title} 보기`}
                        />
                    ))}
                </div>
            </section>


            <section className="promo-section goods-preview-section">
                <div className="promo-left">
                    <div className="promo-sample-grid" aria-hidden="true">
                        <img src="/images/categories/sticker.jpg" alt="" />
                        <img src="/images/categories/t-shirt-plain.jpg" alt="" />
                        <img src="/images/categories/bag.jpg" alt="" />
                    </div>
                    <div className="promo-content">
                        <span className="promo-badge">PREVIEW</span>
                        <h2>커스텀 굿즈를 미리 구상해보세요</h2>
                        <p>
                            어떤 무드로 제작할지 정리한 뒤 바로 디자인 요청으로 연결할 수 있습니다.
                            <br />
                            작업 전 시안 방향을 잡는 용도로도 충분히 활용할 수 있어요.
                        </p>
                        <button className="btn-dark promo-cta" onClick={() => navigate('/custom/product')}>
                            굿즈 커스텀 시작
                        </button>
                    </div>
                </div>
            </section>

            <section className="best-section-v2">
                <div className="section-head">
                    <h2>이번 주 굿즈</h2>
                    <button type="button" onClick={() => navigate('/goods')}>
                        더 보기
                    </button>
                </div>

                <div className="best-grid-v2">
                    {productQuery.isLoading && <p role="status">굿즈를 불러오는 중입니다.</p>}
                    {productQuery.isError && <div role="alert"><p>굿즈를 불러오지 못했습니다.</p><button type="button" onClick={() => productQuery.refetch()}>다시 시도</button></div>}
                    {productQuery.isSuccess && !featuredProducts.length && <p>등록된 굿즈가 아직 없습니다.</p>}
                    {productQuery.isSuccess && featuredProducts.map((item) => (
                        <button key={item.id} type="button" className="best-card-v2" onClick={() => navigate(`/goods/${item.id}`)}>
                            <div className="best-thumb-v2">
                                {item.thumbnailUrl ? (
                                    <ProductPhoto product={item} className="best-thumb-image" />
                                ) : (
                                    'PRODUCT'
                                )}
                            </div>
                            <div className="best-info-v2">
                                <h3>{item.name}</h3>
                                <p>{item.price}</p>
                            </div>
                        </button>
                    ))}
                </div>
            </section>

            <section className="designer-section-v2">
                <div className="section-head">
                    <h2>디자이너 둘러보기</h2>
                    <button type="button" onClick={() => navigate('/designers')}>
                        디자이너 모두보기
                    </button>
                </div>

                <div className="designer-grid-v2">
                    {bestDesigners.length > 0 ? bestDesigners.map((designer) => (
                        <button
                            key={designer.memberId}
                            type="button"
                            className="designer-card-v2"
                            onClick={() => navigate(`/designers/${designer.memberId}`)}
                        >
                            <div className="designer-rank-chip">DESIGNER</div>
                            <h3>{designer.nickname}</h3>
                            <p>{designer.headline}</p>
                            <span>굿즈 {designer.goodsCount}개 · 디자인 {designer.designCount}개 보기</span>
                        </button>
                    )) : designerQuery.isLoading ? <p role="status">디자이너를 불러오는 중입니다.</p> : designerQuery.isError ? (
                        <div role="alert"><p>디자이너를 불러오지 못했습니다.</p><button type="button" onClick={() => designerQuery.refetch()}>다시 시도</button></div>
                    ) : (
                        <div className="designer-card-v2">
                            <div className="designer-rank-chip">COMING SOON</div>
                            <h3>등록된 디자이너를 준비 중입니다</h3>
                            <p>디자인 문서가 쌓이면 이곳에서 디자이너별 작업 목록을 볼 수 있습니다.</p>
                            <span>조금만 기다려주세요</span>
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
};

export default HomePage;
