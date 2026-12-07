import './AdminPage.css';
import AdminReportsSection from '../components/admin/AdminReportsSection.jsx';
import PageControls from '../components/common/PageControls.jsx';
import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
    approveCustomProductByAdmin,
    getAdminDesigns,
    getAdminCustomProducts,
    getAdminMembers,
    rejectCustomProductByAdmin,
    updateAdminDesignReviewStatus,
    updateAdminMemberRole,
} from '../api/adminApi';
import { getProducts } from '../api/productApi';
import { useModal } from '../hooks/useModal.jsx';
import AdminMembersSection from '../components/admin/AdminMembersSection.jsx';
import AdminProductsSection from '../components/admin/AdminProductsSection.jsx';
import AdminProductCreateSection from '../components/admin/AdminProductCreateSection.jsx';
import AdminDesignSection from '../components/admin/AdminDesignSection.jsx';
import AdminOrdersSection from '../components/admin/AdminOrdersSection.jsx';
import AdminQnaSection from '../components/admin/AdminQnaSection.jsx';
import AdminProductionSection from '../components/admin/AdminProductionSection.jsx';

const ADMIN_MENUS = [
    { key: 'reports', label: '신고 관리' },
    { key: 'members', label: '회원 관리' },
    { key: 'products', label: '상품 관리' },
    { key: 'design', label: '디자인 관리' },
    { key: 'design-requests', label: '디자인 등록 심사' },
    { key: 'orders', label: '주문 관리' },
    { key: 'qna', label: '문의 관리' },
    { key: 'production', label: '제작 관리' },
    { key: 'product-create', label: '상품 등록' },
];

const formatDate = (value) => {
    if (!value) return '-';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString('ko-KR');
};

const formatPrice = (value) => `${Number(value || 0).toLocaleString()}원`;

const getPrimaryRole = (member) =>
    member.admin || (member.roles || []).includes('ADMIN') ? 'ADMIN' : 'USER';

const AdminPage = () => {
    const { alert } = useModal();
    const queryClient = useQueryClient();

    const [activeMenu, setActiveMenu] = useState('members');
    const [memberPage, setMemberPage] = useState(0);
    const [productPage, setProductPage] = useState(0);
    const [customPage, setCustomPage] = useState(0);
    const customReviewsInFlight = useRef(new Set());
    const [reviewingCustomProductIds, setReviewingCustomProductIds] = useState({});
    const membersQuery = useQuery({ queryKey: ['admin-members', memberPage], queryFn: () => getAdminMembers(memberPage), enabled: activeMenu === 'members' });
    const productsQuery = useQuery({ queryKey: ['admin-products', productPage], queryFn: () => getProducts({ page: productPage, size: 20 }), enabled: activeMenu === 'products' });
    const customQuery = useQuery({ queryKey: ['admin-custom-products', customPage], queryFn: () => getAdminCustomProducts(undefined, customPage), enabled: ['product-create', 'design', 'design-requests', 'production'].includes(activeMenu) });
    const designsQuery = useQuery({ queryKey: ['admin-designs'], queryFn: getAdminDesigns, enabled: activeMenu === 'design' });
    const members = membersQuery.data?.data || [];
    const products = productsQuery.data?.data || [];
    const customProducts = customQuery.data?.data || [];
    const designs = designsQuery.data?.data || [];
    const isMembersLoading = membersQuery.isFetching;
    const isProductsLoading = productsQuery.isFetching;
    const isCustomProductsLoading = customQuery.isFetching;
    const isDesignsLoading = designsQuery.isFetching;
    const memberPagination = membersQuery.data?.pagination || { page: memberPage, totalPages: 1 };
    const productPagination = productsQuery.data?.pagination || { page: productPage, totalPages: 1 };
    const customPagination = customQuery.data?.pagination || { page: customPage, totalPages: 1 };
    const loadMembers = (page = memberPage) => page === memberPage ? membersQuery.refetch() : setMemberPage(page);
    const loadProducts = (page = productPage) => page === productPage ? productsQuery.refetch() : setProductPage(page);
    const loadCustomProducts = (page = customPage) => page === customPage ? customQuery.refetch() : setCustomPage(page);
    const loadDesigns = () => designsQuery.refetch();

    const handleRoleChange = async (memberId, nextRole) => {
        try {
            await updateAdminMemberRole(memberId, nextRole);
            await alert('권한이 변경되었습니다.');
            await loadMembers();
        } catch (error) {
            await alert(error.customMessage || '권한 변경에 실패했습니다.');
        }
    };

    const handleApproveCustomProduct = async (customProductId, hashtags = '') => {
        if (customReviewsInFlight.current.has(customProductId)) return;
        customReviewsInFlight.current.add(customProductId);
        setReviewingCustomProductIds((current) => ({ ...current, [customProductId]: true }));
        try {
            const result = await approveCustomProductByAdmin(customProductId, { hashtags });
            const createdProductId = result?.data?.productId;
            await queryClient.invalidateQueries({ queryKey: ['products'] });
            await alert(
                createdProductId
                    ? `수락 완료: 상품 #${createdProductId}가 등록되었습니다.`
                    : '수락이 완료되었습니다.'
            );
            await loadCustomProducts();
            await loadProducts();
            setActiveMenu('products');
        } catch (error) {
            await alert(error.customMessage || '상품 등록 수락 처리에 실패했습니다.');
        } finally {
            customReviewsInFlight.current.delete(customProductId);
            setReviewingCustomProductIds((current) => ({ ...current, [customProductId]: false }));
        }
    };

    const handleRejectCustomProduct = async (customProductId) => {
        if (customReviewsInFlight.current.has(customProductId)) return;
        if (!window.confirm('이 신청을 반려할까요?')) return;
        customReviewsInFlight.current.add(customProductId);
        setReviewingCustomProductIds((current) => ({ ...current, [customProductId]: true }));
        try {
            await rejectCustomProductByAdmin(customProductId);
            await alert('신청을 반려했습니다.');
            await loadCustomProducts();
        } catch (error) {
            await alert(error.customMessage || '반려 처리에 실패했습니다.');
        } finally {
            customReviewsInFlight.current.delete(customProductId);
            setReviewingCustomProductIds((current) => ({ ...current, [customProductId]: false }));
        }
    };

    const handleReviewDesign = async (aiDesignId, reviewStatus) => {
        if (reviewStatus === 'REJECTED' && !window.confirm('이 디자인을 반려할까요?')) return;
        try {
            await updateAdminDesignReviewStatus(aiDesignId, reviewStatus);
            await queryClient.invalidateQueries({ queryKey: ['approved-designs'] });
            await alert(reviewStatus === 'APPROVED' ? '디자인을 승인했습니다.' : '디자인을 반려했습니다.');
            await loadDesigns();
        } catch (error) {
            await alert(error.customMessage || '디자인 심사 상태를 변경하지 못했습니다.');
            throw error;
        }
    };

    return (
        <div className="admin-layout">
            <aside className="admin-sidebar">
                <h2>관리자</h2>
                <nav>
                    {ADMIN_MENUS.map((menu) => (
                        <button
                            key={menu.key}
                            type="button"
                            className={activeMenu === menu.key ? 'active' : ''}
                            onClick={() => setActiveMenu(menu.key)}
                        >
                            {menu.label}
                        </button>
                    ))}
                </nav>
            </aside>
            <main className="admin-content">
                {[membersQuery, productsQuery, customQuery, designsQuery].some((query) => query.isError) && <p role="alert">일부 목록을 불러오지 못했습니다. 해당 목록의 새로고침을 눌러 주세요.</p>}
                {activeMenu === 'reports' && <AdminReportsSection />}
                {activeMenu === 'members' && <PageControls {...memberPagination} onChange={loadMembers} disabled={isMembersLoading} />}
                {activeMenu === 'products' && <PageControls {...productPagination} onChange={loadProducts} disabled={isProductsLoading} />}
                {['product-create', 'design', 'design-requests', 'production'].includes(activeMenu) && <PageControls {...customPagination} onChange={loadCustomProducts} disabled={isCustomProductsLoading} />}
                {activeMenu === 'members' && (
                    <AdminMembersSection
                        isMembersLoading={isMembersLoading}
                        members={members}
                        getPrimaryRole={getPrimaryRole}
                        onReload={() => void loadMembers()}
                        onRoleChange={(memberId, role) => void handleRoleChange(memberId, role)}
                    />
                )}
                {activeMenu === 'products' && (
                    <AdminProductsSection
                        isProductsLoading={isProductsLoading}
                        products={products}
                        onReload={() => void loadProducts()}
                        formatPrice={formatPrice}
                        formatDate={formatDate}
                    />
                )}
                {activeMenu === 'product-create' && (
                    <AdminProductCreateSection
                        reviewingCustomProductIds={reviewingCustomProductIds}
                        isCustomProductsLoading={isCustomProductsLoading}
                        customProducts={customProducts}
                        onReloadCustomProducts={() => void loadCustomProducts()}
                        onApproveCustomProduct={(customProductId, hashtags) => void handleApproveCustomProduct(customProductId, hashtags)}
                        onRejectCustomProduct={(customProductId) => void handleRejectCustomProduct(customProductId)}
                    />
                )}
                {activeMenu === 'design-requests' && (
                    <AdminProductCreateSection
                        reviewingCustomProductIds={reviewingCustomProductIds}
                        isCustomProductsLoading={isCustomProductsLoading}
                        customProducts={customProducts}
                        onReloadCustomProducts={() => void loadCustomProducts()}
                        onApproveCustomProduct={(customProductId, hashtags) => void handleApproveCustomProduct(customProductId, hashtags)}
                        onRejectCustomProduct={(customProductId) => void handleRejectCustomProduct(customProductId)}
                        initialRequestFilter="DESIGN"
                    />
                )}
                {activeMenu === 'design' && (
                    <AdminDesignSection
                        isDesignsLoading={isDesignsLoading}
                        isCustomProductsLoading={isCustomProductsLoading}
                        designs={designs}
                        customProducts={customProducts}
                        formatDate={formatDate}
                        onReloadDesigns={() => void loadDesigns()}
                        onReloadCustomProducts={() => void loadCustomProducts()}
                        onReviewDesign={(aiDesignId, reviewStatus) => handleReviewDesign(aiDesignId, reviewStatus)}
                    />
                )}
                {activeMenu === 'orders' && <AdminOrdersSection />}
                {activeMenu === 'qna' && <AdminQnaSection />}
                {activeMenu === 'production' && (
                    <AdminProductionSection
                        isCustomProductsLoading={isCustomProductsLoading}
                        customProducts={customProducts}
                        onReloadCustomProducts={() => void loadCustomProducts()}
                    />
                )}
            </main>
        </div>
    );
};

export default AdminPage;
