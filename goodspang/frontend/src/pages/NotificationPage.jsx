import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { getStoredUser } from '../utils/auth';
import { getMyNotifications, markAllNotificationsRead, markNotificationRead, getFollowFeed, markFollowFeedRead } from '../api/notificationApi';
import './NotificationPage.css';

const NotificationPage = () => {
    const queryClient = useQueryClient();
    const memberId = getStoredUser()?.memberId || '';
    const queryKey = ['notifications', memberId];
    const invalidateNotifications = () => Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({ queryKey: ['notification-unread-count', memberId] }),
    ]);
    const notificationsQuery = useInfiniteQuery({
        queryKey,
        queryFn: ({ pageParam }) => getMyNotifications(pageParam),
        initialPageParam: 0,
        getNextPageParam: (lastPage, pages) => lastPage.data?.length === 20 ? pages.length : undefined,
        enabled: Boolean(memberId),
    });
    const followQuery = useQuery({ queryKey: ['follow-feed', memberId], queryFn: getFollowFeed, enabled: Boolean(memberId) });
    const followRead = useMutation({ mutationFn: markFollowFeedRead,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['follow-feed', memberId] }) });
    const readMutation = useMutation({ mutationFn: markNotificationRead, onSuccess: invalidateNotifications });
    const readAllMutation = useMutation({ mutationFn: markAllNotificationsRead, onSuccess: invalidateNotifications });
    const items = notificationsQuery.data?.pages.flatMap((page) => page.data || []) || [];
    return <div className="page notification-page">
        <div className="page-header"><h1>알림</h1><p>팔로우한 디자이너의 새 소식을 확인하세요.</p></div>
        <section className="notification-list" aria-label="팔로우 소식">
            <h2>팔로우 소식</h2>
            {followQuery.isLoading && <p>새 소식을 확인하는 중입니다.</p>}
            {followQuery.isError && <p role="alert">팔로우 소식을 불러오지 못했습니다.</p>}
            {followRead.isError && <p role="alert">읽음 처리하지 못했습니다. 다시 시도해 주세요.</p>}
            {!followQuery.isLoading && !followQuery.isError && !followQuery.data?.data?.entries?.length && <p>팔로우한 디자이너의 새 소식이 없습니다.</p>}
            {(followQuery.data?.data?.entries || []).map((item) => <article key={item.designerId} className="notification-item unread">
                <strong>{item.nickname || '디자이너'} · 새 디자인 {item.newDesigns}개 · 새 상품 {item.newProducts}개</strong>
                <Link to={`/designers/${item.designerId}`}>스토어 보기</Link>
            </article>)}
            {followQuery.data?.data?.unreadCount > 0 && <button type="button" disabled={followRead.isPending}
                onClick={() => followRead.mutate(followQuery.data.data.checkedAt)}>표시된 팔로우 소식 읽음</button>}
        </section>
        <button type="button" className="secondary notification-read-all" onClick={() => readAllMutation.mutate()} disabled={!items.length || readAllMutation.isPending}>
            {readAllMutation.isPending ? '처리 중...' : '모두 읽음'}
        </button>
        <section className="notification-list">
            {notificationsQuery.isLoading && <div className="mypage-empty-card"><p>알림을 불러오는 중입니다.</p></div>}
            {notificationsQuery.isError && <div className="mypage-empty-card"><p>{notificationsQuery.error?.customMessage || '알림을 불러오지 못했습니다.'}</p></div>}
            {(readMutation.isError || readAllMutation.isError) && (
                <p role="alert">{(readMutation.error || readAllMutation.error)?.customMessage || '알림 읽음 처리에 실패했습니다. 다시 시도해주세요.'}</p>
            )}
            {!notificationsQuery.isLoading && !notificationsQuery.isError && !items.length && <div className="mypage-empty-card"><h3>새 알림이 없습니다</h3><p>새로운 소식이 생기면 여기에 표시됩니다.</p></div>}
            {items.map((item) => <article key={item.notificationId} className={`notification-item ${item.isRead ? '' : 'unread'}`}>
                <div><strong>{item.message}</strong><time>{item.createdAt ? new Date(item.createdAt).toLocaleString('ko-KR') : ''}</time></div>
                {!item.isRead && <button type="button" className="secondary" onClick={() => readMutation.mutate(item.notificationId)} disabled={readMutation.isPending}>
                    {readMutation.isPending ? '처리 중...' : '읽음'}
                </button>}
                {item.linkPath && <Link to={item.linkPath}>확인하기</Link>}
            </article>)}
        </section>
        {notificationsQuery.hasNextPage && <button type="button" className="secondary notification-more" onClick={() => notificationsQuery.fetchNextPage()} disabled={notificationsQuery.isFetchingNextPage}>
            {notificationsQuery.isFetchingNextPage ? '불러오는 중...' : '이전 알림 더 보기'}
        </button>}
    </div>;
};
export default NotificationPage;
