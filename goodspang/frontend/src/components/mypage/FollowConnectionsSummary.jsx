import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { getMyConnections } from '../../api/interactionApi';
import { resolveImageUrl } from '../../api/designApi';
import FollowButton from '../common/FollowButton.jsx';
import './FollowConnectionsSummary.css';

function ConnectionPanel({ memberId, type, title, description }) {
    const query = useQuery({
        queryKey: ['follow-connections', memberId, type, 0],
        queryFn: () => getMyConnections(type, 0),
        enabled: Boolean(memberId),
    });
    const data = query.data?.data;
    const count = data?.[type === 'followers' ? 'followerCount' : 'followingCount'];
    const members = data?.members?.slice(0, 4) || [];
    return <section className="mypage-connections-panel" aria-label={title}>
        <header>
            <Link to={`/mypage/follows?type=${type}`} className="mypage-connections-title">
                <h3>{title} {count != null && <span>{count}명</span>}</h3>
                <span>전체 보기</span>
            </Link>
            <p>{description}</p>
        </header>
        {query.isLoading ? <p role="status">{title} 목록을 불러오는 중입니다.</p>
            : query.isError ? <div role="alert"><p>{title} 목록을 불러오지 못했습니다.</p>
                <button type="button" onClick={() => query.refetch()}>다시 시도</button></div>
                : members.length ? <ul className="connections-list">
                    {members.map((member) => <li key={member.memberId}>
                        <Link className="connection-profile" to={`/designers/${member.memberId}`}>
                            {member.profileImageUrl ? <img src={resolveImageUrl(member.profileImageUrl)} alt="" />
                                : <span className="connection-avatar" aria-hidden="true">{member.nickname?.slice(0, 1) || 'G'}</span>}
                            <span>{member.nickname || '회원'}</span>
                        </Link>
                        <FollowButton memberId={member.memberId} nickname={member.nickname || '회원'} />
                    </li>)}
                </ul> : <p className="mypage-connections-empty">{type === 'followers'
                    ? '아직 나를 팔로우한 사람이 없습니다.' : '아직 팔로우한 디자이너가 없습니다.'}</p>}
    </section>;
}

export default function FollowConnectionsSummary({ memberId }) {
    return <section className="mypage-section" aria-labelledby="mypage-connections-heading">
        <div className="section-head"><h2 id="mypage-connections-heading">나의 팔로우</h2><Link to="/designers">디자이너 둘러보기</Link></div>
        <div className="mypage-connections-grid">
            <ConnectionPanel memberId={memberId} type="followers" title="팔로워" description="나를 팔로우한 사람들" />
            <ConnectionPanel memberId={memberId} type="following" title="팔로잉" description="내가 팔로우한 사람들" />
        </div>
    </section>;
}
