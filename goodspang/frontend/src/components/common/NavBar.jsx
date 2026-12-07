import './NavBar.css';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, Menu, Search, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { sanitizeSearchKeyword } from '../../utils/inputFilters';
import { useQuery } from '@tanstack/react-query';
import { getUnreadNotificationCount, getFollowFeed } from '../../api/notificationApi';
import { useAuthUser } from '../../hooks/useAuthUser';

const NavBar = ({ onMenuClick, isMenuOpen, ref }) => {
    const navigate = useNavigate();
    const [keyword, setKeyword] = useState('');
    const user = useAuthUser();
    const isLoggedIn = Boolean(user?.memberId);
    const unreadQuery = useQuery({
        queryKey: ['notification-unread-count', user?.memberId || ''],
        queryFn: getUnreadNotificationCount,
        enabled: isLoggedIn,
        refetchInterval: 30000,
    });
    const followQuery = useQuery({
        queryKey: ['follow-feed', user?.memberId || ''],
        queryFn: getFollowFeed,
        enabled: isLoggedIn,
        refetchInterval: 60000,
    });
    const unreadCount = (unreadQuery.data?.data || 0) + (followQuery.data?.data?.unreadCount || 0);

    const handleSearch = (e) => {
        e.preventDefault();

        if (!keyword.trim()) {
            navigate('/goods');
            return;
        }

        navigate(`/goods?keyword=${encodeURIComponent(keyword.trim())}`);
    };

    const handleCartClick = () => {
        navigate('/cart');
    };

    return (
        <header ref={ref} className="navbar premium-navbar">
            <div className="navbar-inner">
                <div className="navbar-right">
                    <Link to="/" className="navbar-logo premium-logo">
                        GoodsPang
                    </Link>
                </div>

                <div className="navbar-center">
                    <form className="navbar-search" onSubmit={handleSearch}>
                        <Search size={18} />
                        <input
                            type="text"
                            aria-label="상품 검색"
                            enterKeyHint="search"
                            placeholder="굿즈, 디자이너, 카테고리 검색"
                            value={keyword}
                            onChange={(e) => setKeyword(sanitizeSearchKeyword(e.target.value))}
                        />
                        <button type="submit">검색</button>
                    </form>
                </div>

                <div className="navbar-left">
                    <nav className="navbar-menu premium-menu">
                        <button
                            className="nav-icon-button"
                            onClick={handleCartClick}
                            aria-label="장바구니"
                            type="button"
                        >
                            <ShoppingBag size={22} />
                            <span>Cart</span>
                        </button>

                        <button className="nav-icon-button notification-nav-button" onClick={() => navigate('/notifications')} aria-label="알림" type="button">
                            <Bell size={22} aria-hidden="true" />
                            <span>알림</span>
                            {unreadCount > 0 && <b className="notification-badge" aria-label={`읽지 않은 알림 ${unreadCount}개`}>{unreadCount > 99 ? '99+' : unreadCount}</b>}
                        </button>

                        <button
                            className="menu-icon-button"
                            onClick={onMenuClick}
                            aria-label="메뉴 열기"
                            aria-expanded={isMenuOpen}
                            aria-controls="site-menu"
                            type="button"
                        >
                            <Menu size={28} />
                        </button>
                    </nav>
                </div>
            </div>
        </header>
    );
};

export default NavBar;

