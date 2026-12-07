import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { getDesigners } from '../api/designerApi';
import { sanitizeSearchKeyword } from '../utils/inputFilters';
import './DesignersPage.css';
import PageControls from '../components/common/PageControls.jsx';
import FollowButton from '../components/common/FollowButton.jsx';
import ReportButton from '../components/common/ReportButton.jsx';

const DesignersPage = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const keyword = searchParams.get('keyword') || '';
    const parsedPage = Number(searchParams.get('page'));
    const page = Number.isInteger(parsedPage) && parsedPage >= 0 && parsedPage < 2147483647 ? parsedPage : 0;
    const updateParams = (updates, replace = false) => {
        const next = new URLSearchParams(searchParams);
        Object.entries(updates).forEach(([key, value]) => {
            if (value) next.set(key, String(value));
            else next.delete(key);
        });
        setSearchParams(next, { replace });
    };
    const { data, isLoading, error } = useQuery({
        queryKey: ['designers', page, keyword],
        queryFn: () => getDesigners({ page, size: 20, keyword }),
        staleTime: 60 * 1000,
    });

    const designers = data?.data || [];

    return (
        <div className="page designers-page">
            <div className="page-header">
                <h1>디자이너</h1>
                <p>팔로워가 많은 디자이너와 가장 사랑받는 디자인을 만나보세요.</p>
                <span className="designers-sort-label">팔로워 많은 순</span>
            </div>

            <label className="designers-search-label">
                디자이너 검색
                <input
                    type="search"
                    value={keyword}
                    onChange={(event) => updateParams({ keyword: sanitizeSearchKeyword(event.target.value), page: 0 }, true)}
                    placeholder="닉네임이나 소개 검색"
                />
            </label>

            {isLoading ? (
                <div className="empty-box"><p>디자이너 목록을 불러오는 중입니다.</p></div>
            ) : error ? (
                <div className="empty-box"><p>{error?.customMessage || '디자이너 목록을 불러오지 못했습니다.'}</p></div>
            ) : designers.length === 0 ? (
                <div className="empty-box"><p>{keyword ? '검색 결과가 없습니다.' : '등록된 디자이너가 아직 없습니다.'}</p></div>
            ) : (
                <div className="designers-grid">
                    {designers.map((designer) => (
                        <article
                            key={designer.memberId}
                            className="designers-card"
                        >
                            <Link to={`/designers/${designer.memberId}`} className="designers-card-profile">
                            <div className="designers-featured">
                                {designer.featuredDesign?.thumbnailUrl || designer.featuredDesign?.previewImageUrl ? (
                                    <img loading="lazy" src={designer.featuredDesign.thumbnailUrl || designer.featuredDesign.previewImageUrl}
                                        alt={`${designer.nickname}의 인기 디자인`} />
                                ) : <span>공개된 디자인 이미지를 준비 중입니다</span>}
                            </div>
                            {designer.featuredDesign && <div className="designers-featured-caption">
                                <span>대표 인기 디자인</span><small>좋아요 {designer.featuredDesignLikeCount || 0}개</small>
                            </div>}
                            <strong>{designer.nickname}</strong>
                            <span>{designer.headline || '커스텀 굿즈와 시안을 작업하는 디자이너입니다.'}</span>
                            <small>굿즈 {designer.goodsCount || 0}개 · 팔로워 {designer.followerCount || 0}명</small>
                            </Link>
                            <FollowButton memberId={designer.memberId} nickname={designer.nickname} />
                            <ReportButton targetType="DESIGNER" targetId={designer.memberId} ownerId={designer.memberId} />
                        </article>
                    ))}
                </div>
            )}
            <PageControls page={page} totalPages={data?.pagination?.totalPages} onChange={(next) => updateParams({ page: next })} disabled={isLoading} />
        </div>
    );
};

export default DesignersPage;
