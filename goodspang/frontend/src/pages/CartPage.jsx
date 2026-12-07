import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { getCart } from '../api/cartApi';
import { getProducts } from '../api/productApi';
import { phoneOptionLabel } from '../data/phonePackshots';
import { getStoredUser } from '../utils/auth';
import CartItemsSection from '../components/cart/CartItemsSection.jsx';
import CartSummarySection from '../components/cart/CartSummarySection.jsx';
import { demoTotals, importCartRows, readDemoCart, setDemoQuantity } from '../utils/demoCart';
import './CartPage.css';

const formatPrice = amount => Number(amount).toLocaleString('ko-KR') + '원';

export default function CartPage() {
    const { memberId } = getStoredUser();
    return <MemberCart key={memberId} memberId={memberId}/>;
}

function MemberCart({memberId}) {
    const navigate = useNavigate(), client = useQueryClient();
    const [selection, setSelection] = useState(null);
    const cart = useQuery({queryKey:['simulation-cart', memberId], enabled:Boolean(memberId),
        initialData:()=>readDemoCart(memberId), initialDataUpdatedAt:0, staleTime:0,
        queryFn:async()=>{
            const items = (await getCart()).data?.items || [];
            if (!items.length) return readDemoCart(memberId);
            const products = (await client.fetchQuery({queryKey:['products'],queryFn:getProducts})).data || [];
            return importCartRows(memberId,items,products);
        }});
    useEffect(()=>{
        const sync=()=>client.setQueryData(['simulation-cart',memberId],readDemoCart(memberId));
        window.addEventListener('storage',sync);
        sync();
        return ()=>window.removeEventListener('storage',sync);
    },[client,memberId]);
    const rows=cart.data || [];
    const chosen=rows.filter(row=>selection===null || selection.includes(row.key));
    const keys=chosen.map(row=>row.key);
    const {subtotal, shipping, total}=demoTotals(chosen);
    const items=rows.map(row=>{
        const optionSummaryJson=row.model ? JSON.stringify({type:'phone-case',model:row.model}) : '';
        return {cartItemId:row.key, name:row.name, imageUrl:row.image, unitPrice:row.price, quantity:row.quantity,
            demo:true, digital:row.digital, optionSummaryJson, optionLabel:row.digital?'디지털 디자인':phoneOptionLabel(optionSummaryJson)||'기본 옵션'};
    });
    function update(ids,quantity) {
        try {for (const id of ids) setDemoQuantity(memberId,id,quantity);}
        catch {alert('장바구니를 저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.');}
        client.setQueryData(['simulation-cart',memberId],readDemoCart(memberId));
    }
    function checkout() {
        if (memberId && chosen.length) navigate('/checkout/order/'+crypto.randomUUID(),{state:{
            memberId,selection:chosen.map(({key,price,quantity})=>({key,price,quantity}))}});
    }
    return <main className="page cart-page"><header className="page-header"><h1>장바구니</h1>
        <p>주문할 상품을 선택해 주세요.</p></header>
        {cart.isError && <p role="alert">이전 장바구니를 불러오지 못했습니다. <button onClick={()=>cart.refetch()}>다시 불러오기</button></p>}
        {cart.isFetching && !rows.length ? <p role="status">장바구니를 불러오는 중입니다.</p> : <div className="cart-layout">
            <CartItemsSection isEmpty={!rows.length} cartItems={items} selectedItemIds={keys} formatPrice={formatPrice}
                onGoGoods={()=>navigate('/goods')} onRemove={id=>update([id],0)} onRemoveSelected={()=>update(keys,0)}
                onQuantityChange={(id,q)=>update([id],q)} onToggleAll={()=>setSelection(keys.length===rows.length?[]:null)}
                onToggleItem={id=>setSelection(keys.includes(id)?keys.filter(k=>k!==id):[...keys,id])}/>
            <CartSummarySection totalPrice={subtotal} shippingFee={shipping} finalPrice={total} formatPrice={formatPrice}
                isEmpty={!rows.length} selectedCount={keys.length} totalCount={rows.length} onCheckout={checkout}/>
        </div>}</main>;
}
