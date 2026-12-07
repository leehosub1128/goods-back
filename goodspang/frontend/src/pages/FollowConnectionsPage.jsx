import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { getMyConnections, getMyBlocks } from '../api/interactionApi';
import { getStoredUser } from '../utils/auth';
import { resolveImageUrl } from '../api/designApi';
import FollowButton from '../components/common/FollowButton';
import PageControls from '../components/common/PageControls';
import BlockButton from '../components/common/BlockButton';

export default function FollowConnectionsPage() {
    const [params, setParams] = useSearchParams();
    const type = ['followers', 'blocked'].includes(params.get('type')) ? params.get('type') : 'following';
    const rawPage = Number(params.get('page') || 0);
    const page = Number.isSafeInteger(rawPage) && rawPage >= 0 ? rawPage : 0;
    const query = useQuery({ queryKey: [type === 'blocked' ? 'member-blocks' : 'follow-connections', getStoredUser().memberId, type, page], queryFn: () => type === 'blocked' ? getMyBlocks(page) : getMyConnections(type, page) });
    const result = query.data?.data;
    const data = type === 'blocked' ? { ...result, members: result?.content } : result;
    return <div className="page connections-page">
        <header className="page-header"><h1>팔로우 관리</h1><p>관심 있는 디자이너와 연결하고 서로의 스토어를 둘러보세요.</p><Link to="/mypage">마이페이지로 돌아가기</Link></header>
        <nav className="connections-tabs" aria-label="팔로우 목록">
            <Link to="?type=following" aria-current={type === 'following' ? 'page' : undefined}>팔로잉 {data?.followingCount ?? ''}</Link>
            <Link to="?type=followers" aria-current={type === 'followers' ? 'page' : undefined}>팔로워 {data?.followerCount ?? ''}</Link>
            <Link to="?type=blocked" aria-current={type === 'blocked' ? 'page' : undefined}>차단 목록</Link>
        </nav>
        {query.isLoading ? <p role="status">목록을 불러오는 중입니다.</p> : query.isError ? <div role="alert" className="empty-box"><p>목록을 불러오지 못했습니다.</p><button type="button" onClick={() => query.refetch()}>다시 시도</button></div> : <>
            {!data?.members?.length ? <div className="empty-box"><p>{type === 'blocked' ? '차단한 회원이 없습니다.' : type === 'following' ? '아직 팔로우한 디자이너가 없습니다.' : '아직 팔로워가 없습니다.'}</p><Link to="/designers">디자이너 둘러보기</Link></div> : <ul className="connections-list">
                {data.members.map((member) => <li key={member.memberId}>
                    <Link className="connection-profile" to={`/designers/${member.memberId}`}>
                        {member.profileImageUrl ? <img src={resolveImageUrl(member.profileImageUrl)} alt="" /> : <span className="connection-avatar" aria-hidden="true">{member.nickname?.slice(0, 1) || 'G'}</span>}
                        <span>{member.nickname || '회원'} 스토어</span>
                    </Link>
                    {type !== 'blocked' && <FollowButton memberId={member.memberId} nickname={member.nickname || '회원'} />}
                    {type !== 'following' && <BlockButton memberId={member.memberId} nickname={member.nickname} blocked={type === 'blocked'} />}
                </li>)}
            </ul>}
            <PageControls page={page} totalPages={data?.totalPages || 1} onChange={(next) => setParams({ type, page: String(next) })} />
        </>}
    </div>;
}
