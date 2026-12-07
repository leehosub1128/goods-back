import { Link, useNavigate, useParams } from 'react-router-dom';
import { useState } from 'react';
import { characterDesigns, characterPrice, characterPriceLabel } from '../data/characterDesigns';
import { usePurchasedDesigns } from '../hooks/usePurchasedDesigns';
import { addDemoItem } from '../utils/demoCart';
import { useAuthUser } from '../hooks/useAuthUser';
import { saveLoginRedirect } from '../utils/auth';
import './GoodsDetailPage.css';

export default function CharacterDesignPage() {
    const { slug } = useParams();
    const navigate = useNavigate();
    const [error,setError] = useState('');
    const { memberId } = useAuthUser();
    const { designs, query } = usePurchasedDesigns(memberId);
    const owned = designs.some(art => art.slug === slug);
    const item = characterDesigns.find(design => design.slug === slug);
    const back = <Link className="detail-badge" to="/goods?category=design">디자인 목록</Link>;
    if (!item) return <main className="page"><h1>디자인을 찾을 수 없습니다.</h1>{back}</main>;
    const character = encodeURIComponent(item.slug);
    return <main className="page goods-detail-page"><div className="detail-layout">
        <div className="character-proof"><img src={item.previewImageUrl} alt={item.title} /></div>
        <div className="detail-info">
            {back}
            <p className="detail-id">GOODSPANG ORIGINALS</p>
            <h1>{item.title}</h1>
            <p className="detail-description">{item.description}.</p>
            <p className="detail-price">{characterPriceLabel}</p>
            <p>배송비 없는 디지털 디자인입니다. 주문을 완료하면 이 브라우저에서 미리보기 이미지를 굿즈에 적용할 수 있어요.</p>
            <div className="detail-action-buttons">
                {!owned ? <button type="button" className="primary" disabled={Boolean(memberId) && query.isLoading}
                    onClick={() => {
                        if (!memberId) { saveLoginRedirect('/designs/characters/' + slug); navigate('/login'); }
                        else try {
                            addDemoItem(memberId,{productId:item.aiDesignId,characterSlug:slug,name:item.title,
                                thumbnailUrl:item.previewImageUrl,salePrice:characterPrice},'',1);
                            navigate('/cart');
                        } catch {setError('장바구니에 담지 못했습니다. 브라우저 저장 공간을 확인해 주세요.');}
                    }}>{characterPriceLabel}에 구매하기</button> : <>
                <Link className="primary" to={'/custom/design?character=' + character}>디자인 편집하기</Link>
                <Link className="secondary" to={'/custom/product?catalog=short-sleeve&character=' + character}>반팔에 적용</Link>
                <Link className="secondary" to={'/custom/product?catalog=long-sleeve&character=' + character}>긴팔에 적용</Link>
                </>}
            </div>
            {error && <p role="alert">{error}</p>}
        </div>
    </div></main>;
}
