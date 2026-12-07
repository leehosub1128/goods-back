import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getMyAnalytics } from '../api/communityApi';
import { useAuthUser } from '../hooks/useAuthUser';

const labels = { STORE_VIEW: '스토어 조회', PRODUCT_CLICK: '상품 클릭', DESIGN_CLICK: '디자인 클릭', FOLLOW: '팔로우 전환' };
export default function DesignerAnalyticsPage() {
    const [days, setDays] = useState(30);
    const user = useAuthUser();
    const query = useQuery({ queryKey: ['designer-analytics', user.memberId, days], queryFn: () => getMyAnalytics(days), enabled: Boolean(user.memberId) });
    return <div className="page"><h1>내 디자이너 분석</h1>
        <label>조회 기간 <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {[7, 30, 90].map((day) => <option key={day} value={day}>최근 {day}일</option>)}
        </select></label>
        <p>한국 시간 기준 이벤트 횟수입니다. 순 방문자 수가 아니며 본인 조회는 제외합니다. 팔로우 전환은 새 팔로우 생성 횟수입니다.</p>
        <p>방문자 IP·개인 식별자는 저장하지 않으며 일별 집계만 90일 보관합니다.</p>
        {query.isLoading && <p>분석을 불러오는 중…</p>}{query.isError && <p role="alert">분석을 불러오지 못했습니다.</p>}
        {query.data?.data && <><dl>{Object.entries(labels).map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{query.data.data.totals[key] || 0}회</dd></div>)}</dl>
            <h2>기간별 인기 콘텐츠</h2><ol>{query.data.data.popular.map((item) => <li key={`${item.type}-${item.targetId}`}>{labels[item.type]} · {item.targetId} · {item.count}회</li>)}</ol>
            {!query.data.data.popular.length && <p>아직 집계된 클릭이 없습니다.</p>}</>}
    </div>;
}
