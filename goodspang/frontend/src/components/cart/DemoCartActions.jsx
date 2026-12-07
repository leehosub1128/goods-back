import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { phonePackshot } from '../../data/phonePackshots';
import { getStoredUser, isAuthenticated, saveLoginRedirect } from '../../utils/auth';
import { addDemoItem, maxDemoQuantity } from '../../utils/demoCart';

export default function DemoCartActions({ product, phoneModel }) {
    const [quantity, setQuantity] = useState(1);
    const [message, setMessage] = useState('');
    const navigate = useNavigate();
    const { pathname } = useLocation();
    function add() {
        if (phonePackshot(product) && !phoneModel) { setMessage('케이스 기종을 선택해 주세요.'); return; }
        if (!isAuthenticated() || !getStoredUser().memberId) {
            saveLoginRedirect(pathname);
            navigate('/login');
            return;
        }
        try {
            addDemoItem(getStoredUser().memberId, product, phoneModel, quantity);
            navigate('/cart');
        } catch (error) {
            setMessage(error.name === 'Error' ? error.message : '장바구니에 저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.');
        }
    }
    return <>
        <p>원하는 옵션과 수량을 선택한 뒤 장바구니에 담아 주세요.</p>
        <div className="detail-option-group"><span>수량</span><div className="quantity-box">
            <button type="button" aria-label="수량 줄이기" disabled={quantity <= 1} onClick={() => setQuantity(quantity - 1)}>-</button>
            <span>{quantity}</span>
            <button type="button" aria-label="수량 늘리기" disabled={quantity >= maxDemoQuantity} onClick={() => setQuantity(quantity + 1)}>+</button>
        </div></div>
        <div className="detail-action-buttons">
            <button type="button" className="primary" onClick={add}>장바구니 담기</button>
            <Link className="secondary" to="/cart">장바구니 보기</Link>
        </div>
        <p role="status">{message}</p>
    </>;
}
