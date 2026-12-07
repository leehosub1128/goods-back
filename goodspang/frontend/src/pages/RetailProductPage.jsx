import { Link, Navigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getProducts } from '../api/productApi';

// Old catalogue bookmarks still work, but only for a product actually published by the API.
export default function RetailProductPage() {
    const { sku = '' } = useParams();
    const valid = /^gp26-[a-z]+-\d{2}$/.test(sku);
    const query = useQuery({
        queryKey: ['retail-sku', sku], enabled: valid, staleTime: 5 * 60000,
        queryFn: () => getProducts({ page: 0, size: 10, keyword: '#' + sku }),
    });
    if (valid && query.isLoading) return <p role="status">상품을 찾는 중입니다.</p>;
    if (query.isError) return <main className="page"><p role="alert">상품을 불러오지 못했습니다.</p>
        <button type="button" onClick={() => query.refetch()}>다시 시도</button></main>;
    const live = valid && query.data?.data?.find(p => p.hashtags?.split(/\s+/).includes('#' + sku));
    if (live) return <Navigate replace to={'/goods/' + live.productId} />;
    return <main className="page"><h1>상품을 찾을 수 없습니다</h1><Link to="/goods">상품 목록으로</Link></main>;
}
