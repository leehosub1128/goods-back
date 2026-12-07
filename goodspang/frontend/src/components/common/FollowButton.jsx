import { useSyncExternalStore } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { getMyFollows, toggleFollow } from '../../api/interactionApi';
import { getStoredUser, saveLoginRedirect, subscribeAuth } from '../../utils/auth';
import './FollowButton.css';

export default function FollowButton({ memberId, nickname = '디자이너' }) {
    const user = useSyncExternalStore(subscribeAuth, getStoredUser, getStoredUser);
    const navigate = useNavigate();
    const location = useLocation();
    const queryClient = useQueryClient();
    const follows = useQuery({ queryKey: ['follows', user.memberId], queryFn: getMyFollows, enabled: Boolean(user.memberId) });
    const mutation = useMutation({
        mutationFn: () => toggleFollow(Number(memberId)),
        onSuccess: async () => {
            await Promise.all(['follows', 'follow-connections', 'designer', 'designers'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
        },
    });
    if (String(user.memberId) === String(memberId)) return null;
    const active = follows.data?.data?.some((id) => String(id) === String(memberId)) || false;
    return <div className="follow-control">
        <button type="button" className={`follow-button${active ? ' is-following' : ''}`}
            aria-label={`${nickname} ${active ? '팔로우 취소' : '팔로우'}`} aria-pressed={active}
            disabled={mutation.isPending || (Boolean(user.memberId) && (follows.isLoading || follows.isError))}
            onClick={() => {
                if (!user.memberId) {
                    saveLoginRedirect(location.pathname + location.search);
                    navigate('/login');
                } else mutation.mutate();
            }}>{mutation.isPending ? '처리 중…' : active ? '팔로잉' : '팔로우'}</button>
        {(follows.isError || mutation.isError) && <div role="alert" className="follow-error">
            <p>{mutation.error?.customMessage || '팔로우 정보를 처리하지 못했습니다.'}</p>
            {follows.isError && <button type="button" onClick={() => follows.refetch()}>다시 시도</button>}
        </div>}
    </div>;
}
