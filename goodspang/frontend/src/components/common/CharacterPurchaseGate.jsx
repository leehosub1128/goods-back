import { Navigate, useSearchParams } from 'react-router-dom';
import { useAuthUser } from '../../hooks/useAuthUser';
import { usePurchasedDesigns } from '../../hooks/usePurchasedDesigns';
import { characterDesigns, characterLink } from '../../data/characterDesigns';

export default function CharacterPurchaseGate({ children }) {
    const [params] = useSearchParams();
    const { memberId } = useAuthUser();
    const art = characterDesigns.find(item => item.slug === params.get('character'));
    const { query, designs } = usePurchasedDesigns(art ? memberId : null);
    if (!art) return children;
    const owns = designs.some(item => item.slug === art.slug);
    if (owns) return children;
    if (query.isLoading || query.isFetching) return <main className="page">구매 내역을 확인하고 있습니다.</main>;
    if (query.isError) return <main className="page"><p role="alert">구매 내역을 확인하지 못했습니다.</p><button onClick={() => query.refetch()}>다시 확인</button></main>;
    return <Navigate replace to={characterLink(art)} />;
}
