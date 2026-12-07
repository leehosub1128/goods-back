import './SideMenu.css';
import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { logout } from '../../api/authApi';
import { clearAuthSession, saveLoginRedirect } from '../../utils/auth';
import { useAuthUser } from '../../hooks/useAuthUser';

const LABEL = {
    home: '\ud648',
    goods: '\uad7f\uc988\uc0f5',
    allProducts: '\uc804\uccb4 \uc0c1\ud488',
    phoneCase: '\ud3f0\ucf00\uc774\uc2a4',
    keyring: '\ud0a4\ub9c1',
    griptok: '\uadf8\ub9bd\ud1a1',
    sticker: '\uc2a4\ud2f0\ucee4',
    tshirt: '\ud2f0\uc154\uce20',
    bag: '\uac00\ubc29',
    design: '\ub514\uc790\uc778',
    custom: '\ucee4\uc2a4\ud140 \uc2dc\uc791',
    productCustom: '\uc0c1\ud488 \ucee4\uc2a4\ud140',
    designCustom: '\ub514\uc790\uc778 \uc81c\uc791',
    aiDesign: 'AI \ub514\uc790\uc778 \uc81c\uc791',
    cart: '\uc7a5\ubc14\uad6c\ub2c8',
    myPage: '\ub9c8\uc774\ud398\uc774\uc9c0',
    admin: '\uad00\ub9ac\uc790 \ud398\uc774\uc9c0',
    login: '\ub85c\uadf8\uc778',
    logout: '\ub85c\uadf8\uc544\uc6c3',
    close: '\ub2eb\uae30',
    submenu: '\ud558\uc704 \uba54\ub274 \uc5f4\uae30',
    needLogin: '\ub85c\uadf8\uc778\uc774 \ud544\uc694\ud55c \uc11c\ube44\uc2a4\uc785\ub2c8\ub2e4.',
    logoutDone: '\ub85c\uadf8\uc544\uc6c3 \ub418\uc5c8\uc2b5\ub2c8\ub2e4.',
};

const menuGroups = [
    {
        key: 'goods',
        title: LABEL.goods,
        children: [
            { label: LABEL.allProducts, to: '/goods' },
            { label: LABEL.phoneCase, to: '/goods?category=phonecase' },
            { label: LABEL.keyring, to: '/goods?category=keyring' },
            { label: LABEL.griptok, to: '/goods?category=griptok' },
            { label: LABEL.sticker, to: '/goods?category=sticker' },
            { label: LABEL.tshirt, to: '/goods?category=tshirt' },
            { label: LABEL.bag, to: '/goods?category=bag' },
            { label: LABEL.design, to: '/goods?category=design' },
        ],
    },
    {
        key: 'custom',
        title: LABEL.custom,
        children: [
            { label: LABEL.productCustom, to: '/custom/product' },
            { label: LABEL.designCustom, to: '/custom/design' },
            { label: LABEL.aiDesign, to: '/custom/ai-design' },
        ],
    },
];

const SideMenu = ({ isOpen, onClose }) => {
    const navigate = useNavigate();
    const [openMenu, setOpenMenu] = useState(null);
    const dialogRef = useRef(null);
    const user = useAuthUser();
    const isLoggedIn = Boolean(user.memberId);
    const isAdmin = user.admin || user.roles.some((role) => String(role).toUpperCase() === 'ADMIN');

    useEffect(() => {
        if (!isOpen) return undefined;
        const dialog = dialogRef.current;
        const previousOverflow = document.body.style.overflow;
        dialog.showModal();
        document.body.style.overflow = 'hidden';
        return () => {
            dialog.close();
            document.body.style.overflow = previousOverflow;
        };
    }, [isOpen]);

    const handleToggleMenu = (key) => {
        setOpenMenu((prev) => (prev === key ? null : key));
    };

    const handleProtectedMove = (path) => {
        onClose();

        if (!isLoggedIn) {
            saveLoginRedirect(path);
            alert(LABEL.needLogin);
            navigate('/login');
            return;
        }

        navigate(path);
    };

    const handleLogout = async () => {
        try {
            await logout();
        } catch {
            // Logout should still clear the local session if the server call fails.
        } finally {
            clearAuthSession();
            onClose();
            alert(LABEL.logoutDone);
            navigate('/');
        }
    };

    return (
            <dialog ref={dialogRef} id="site-menu" className="side-menu" aria-labelledby="site-menu-title"
                onCancel={(event) => { event.preventDefault(); onClose(); }}
                onClick={(event) => {
                    if (event.target !== event.currentTarget) return;
                    const rect = event.currentTarget.getBoundingClientRect();
                    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
                }}>
                <div className="side-menu-header">
                    <h2 id="site-menu-title">GoodsPang 메뉴</h2>
                    <button
                        className="side-menu-close"
                        onClick={onClose}
                        type="button"
                        aria-label={LABEL.close}
                    >
                        <X size={20} aria-hidden="true" />
                    </button>
                </div>

                <nav className="side-menu-nav">
                    <Link to="/" onClick={onClose} className="side-menu-home-link">
                        {LABEL.home}
                    </Link>
                    <Link to="/guide" onClick={onClose} className="side-menu-home-link">이용 가이드</Link>

                    {menuGroups.map((group) => (
                        <div key={group.key} className="side-menu-dropdown">
                            <button
                                type="button"
                                className={`side-menu-parent ${openMenu === group.key ? 'open' : ''}`}
                                onClick={() => handleToggleMenu(group.key)}
                                aria-expanded={openMenu === group.key}
                                aria-label={`${group.title} ${LABEL.submenu}`}
                            >
                                <span>{group.title}</span>
                                <ChevronDown className="side-menu-arrow" size={18} aria-hidden="true" />
                            </button>

                            {openMenu === group.key && (
                                <div className="side-menu-submenu">
                                    {group.children.map((item) => (
                                        <Link
                                            key={item.to}
                                            to={item.to}
                                            onClick={onClose}
                                            className="side-menu-submenu-link"
                                        >
                                            {item.label}
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))}

                    <button
                        type="button"
                        className="side-menu-cart-button"
                        onClick={() => handleProtectedMove('/cart')}
                    >
                        {LABEL.cart}
                    </button>

                    <button
                        type="button"
                        className="side-menu-cart-button"
                        onClick={() => handleProtectedMove('/mypage')}
                    >
                        {LABEL.myPage}
                    </button>

                    {isAdmin && (
                        <button
                            type="button"
                            className="side-menu-cart-button"
                            onClick={() => handleProtectedMove('/admin')}
                        >
                            {LABEL.admin}
                        </button>
                    )}
                </nav>

                <div className="side-menu-bottom">
                    {isLoggedIn ? (
                        <button className="side-menu-login" type="button" onClick={handleLogout}>
                            {LABEL.logout}
                        </button>
                    ) : (
                        <button
                            className="side-menu-login"
                            type="button"
                            onClick={() => {
                                onClose();
                                navigate('/login');
                            }}
                        >
                            {LABEL.login}
                        </button>
                    )}
                </div>
            </dialog>
    );
};

export default SideMenu;
