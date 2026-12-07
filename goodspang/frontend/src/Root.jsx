import { Link, Outlet, useLocation } from 'react-router-dom';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import NavBar from "./components/common/NavBar.jsx";
import SideMenu from "./components/common/SideMenu.jsx";
import Footer from "./components/common/Footer.jsx";
import ScrollToTop from "./components/common/ScrollToTop.jsx";
import ChatbotWidget from "./components/common/ChatbotWidget.jsx";
import { checkSession } from './api/sessionInfo';
import { clearAuthSession, saveAuthSession } from './utils/auth';

const MemoNavBar = memo(NavBar);
const MemoSideMenu = memo(SideMenu);
const MemoFooter = memo(Footer);

const BACKGROUND_PREVIEWS = [
    { key: 'lab', label: 'Lab' },
    { key: 'soft', label: 'Soft' },
    { key: 'block', label: 'Block' },
    { key: 'sticker', label: 'Sticker' },
];

const Root = () => {
    const location = useLocation();
    const navbarRef = useRef(null);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const handleOpenMenu = useCallback(() => setIsMenuOpen(true), []);
    const handleCloseMenu = useCallback(() => setIsMenuOpen(false), []);
    const backgroundPreview = useMemo(() => {
        const params = new URLSearchParams(location.search);
        const selectedPreview = params.get('bg');
        return BACKGROUND_PREVIEWS.some((preview) => preview.key === selectedPreview) ? selectedPreview : 'lab';
    }, [location.search]);
    const isBackgroundPreviewMode = useMemo(() => {
        const params = new URLSearchParams(location.search);
        return params.has('bg');
    }, [location.search]);
    const showChatbot = location.pathname === '/';

    const buildPreviewPath = useCallback((previewKey) => {
        const params = new URLSearchParams(location.search);
        params.set('bg', previewKey);
        return `${location.pathname}?${params.toString()}${location.hash}`;
    }, [location.hash, location.pathname, location.search]);

    useEffect(() => {
        let mounted = true;

        const restoreSession = async () => {
            try {
                const result = await checkSession();
                const member = result?.data;

                if (!member?.memberId) {
                    throw new Error('unauthorized');
                }

                if (mounted) {
                    saveAuthSession({ member, restoring: true });
                }
            } catch (error) {
                if (mounted && error?.response?.status === 401) {
                    clearAuthSession({ onlyIfSignedIn: true });
                }
            }
        };

        void restoreSession();
        return () => {
            mounted = false;
        };
    }, []);

    return (
        <div className={`app-shell${backgroundPreview ? ` bg-preview-${backgroundPreview}` : ''}`}>
            <ScrollToTop />
            <MemoNavBar ref={navbarRef} onMenuClick={handleOpenMenu} isMenuOpen={isMenuOpen} />
            <MemoSideMenu isOpen={isMenuOpen} onClose={handleCloseMenu} />

            {isBackgroundPreviewMode && (
                <div className="background-preview-switcher" aria-label="background preview switcher">
                    {BACKGROUND_PREVIEWS.map((preview) => (
                        <Link
                            key={preview.key}
                            to={buildPreviewPath(preview.key)}
                            className={backgroundPreview === preview.key ? 'active' : ''}
                        >
                            {preview.label}
                        </Link>
                    ))}
                </div>
            )}

            <main className="main-content app-main">
                <Outlet />
            </main>

            {showChatbot && <ChatbotWidget navbarRef={navbarRef} />}
            <MemoFooter />
        </div>
    );
};

export default Root;
