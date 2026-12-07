import './MyPage.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Heart } from 'lucide-react';
import {
    changeMemberPassword,
    checkNicknameDuplicate,
    getMemberAddresses,
    getMyInfo,
    updateMemberNickname,
    uploadMemberProfileImage,
} from '../api/memberApi';
import { getOrders } from '../api/orderApi';
import { deleteDesignDocument, getDesignDocuments, getMyCustomProducts, resolveImageUrl, resubmitCustomProduct } from '../api/designApi';
import { getProducts } from '../api/productApi';
import { getMyProductLikes, toggleProductLike } from '../api/interactionApi';
import { getStoredUser, saveAuthSession } from '../utils/auth';
import { getRecentProductIds } from '../utils/recentProducts';
import { useModal } from '../hooks/useModal.jsx';
import { accountValidationRules, sanitizeNickname, sanitizePassword } from '../utils/inputFilters';
import OrderHistorySection from '../components/mypage/OrderHistorySection.jsx';
import { readDemoOrders } from '../utils/demoCart';
import { productRequestEditPath } from '../utils/customization';
import DesignHistorySection from '../components/mypage/DesignHistorySection.jsx';
import EditProfileModal from '../components/mypage/EditProfileModal.jsx';
import AddressBookSection from '../components/mypage/AddressBookSection.jsx';
import RequestStatusModal from '../components/mypage/RequestStatusModal.jsx';
import DesignerStoreSettings from '../components/mypage/DesignerStoreSettings.jsx';
import FollowConnectionsSummary from '../components/mypage/FollowConnectionsSummary.jsx';

const mapMemberToUser = (member = {}) => ({
    memberId: member.memberId || '',
    providerId: member.providerId || '',
    nickname: member.nickname || '',
    name: member.name || '',
    email: member.email || '',
    phone: member.phone || '',
    profileImageUrl: resolveImageUrl(member.profileImageUrl),
    designerBannerImageUrl: member.designerBannerImageUrl || '',
    designerBannerPosition: member.designerBannerPosition || '50% 50%',
    designerAccentColor: member.designerAccentColor || '#111827',
    designerShowProductsSection: member.designerShowProductsSection !== false,
    designerShowDesignsSection: member.designerShowDesignsSection !== false,
    designerBio: member.designerBio || '',
    roles: Array.isArray(member.roles) ? member.roles : [],
    admin: Boolean(member.admin),
});

const parseDesignJson = (value) => {
    if (!value) {
        return null;
    }

    try {
        return JSON.parse(value);
    } catch {
        return null;
    }
};

const normalizeDesignTypeLabel = (value) => {
    const trimmed = String(value ?? '').trim();

    if (!trimmed || trimmed === '캐릭터 디자인') {
        return '커스텀 디자인';
    }

    return trimmed;
};

const HISTORY_TABS = [
    { key: 'ai', label: 'AI 이미지' },
    { key: 'design', label: '디자인' },
    { key: 'product', label: '상품' },
];

const MyPage = () => {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const { hash } = useLocation();
    const queryClient = useQueryClient();
    const fileInputRef = useRef(null);
    const initialUser = useMemo(() => getStoredUser(), []);
    const { alert } = useModal();

    const [isEditOpen, setIsEditOpen] = useState(false);
    const [requestStatusTarget, setRequestStatusTarget] = useState(null);
    const [editForm, setEditForm] = useState({
        nickname: initialUser.nickname || '',
        currentPassword: '',
        newPassword: '',
        confirmNewPassword: '',
    });
    const [nicknameCheckMessage, setNicknameCheckMessage] = useState('');
    const [isNicknameChecked, setIsNicknameChecked] = useState(false);
    const [isNicknameAvailable, setIsNicknameAvailable] = useState(false);
    const requestedHistoryTab = HISTORY_TABS.find(tab => tab.key === searchParams.get('history'))?.key;
    const [activeHistoryTab, setActiveHistoryTab] = useState(requestedHistoryTab || 'ai');
    useEffect(() => {
        const target = hash === '#order-history' ? 'order-history' : requestedHistoryTab && 'saved-designs';
        if (target) document.getElementById(target)?.scrollIntoView?.();
    }, [hash, requestedHistoryTab]);
    const memberId = initialUser.memberId || '';
    const myInfoQuery = useQuery({
        queryKey: ['my-info'],
        queryFn: getMyInfo,
        enabled: Boolean(memberId),
    });

    const ordersQuery = useQuery({
        queryKey: ['orders', memberId],
        queryFn: () => getOrders(),
        enabled: Boolean(memberId),
    });

    const designDocumentsQuery = useQuery({
        queryKey: ['design-documents', memberId],
        queryFn: () => getDesignDocuments(memberId),
        enabled: Boolean(memberId),
    });

    const productsQuery = useQuery({
        queryKey: ['products'],
        queryFn: getProducts,
        enabled: Boolean(memberId),
        staleTime: 60 * 1000,
        refetchOnMount: true,
        refetchOnWindowFocus: false,
    });

    const productLikesQuery = useQuery({
        queryKey: ['product-likes', memberId],
        queryFn: getMyProductLikes,
        enabled: Boolean(memberId),
    });

    const unlikeProductMutation = useMutation({
        mutationFn: toggleProductLike,
        onError: (error) => alert(error?.customMessage || '찜 해제에 실패했습니다.'),
        onSettled: () => queryClient.invalidateQueries({ queryKey: ['product-likes', memberId] }),
    });

    const customProductsQuery = useQuery({
        queryKey: ['my-custom-products', memberId],
        queryFn: getMyCustomProducts,
        enabled: Boolean(memberId),
    });

    const addressesQuery = useQuery({
        queryKey: ['member-addresses', memberId],
        queryFn: getMemberAddresses,
        enabled: Boolean(memberId),
    });

    const user = useMemo(
        () => mapMemberToUser(myInfoQuery.data?.data || initialUser),
        [initialUser, myInfoQuery.data?.data]
    );

    useEffect(() => {
        if (!user.memberId) {
            return;
        }

        saveAuthSession({ member: user });
    }, [user]);

    const orderItems = useMemo(() => ordersQuery.data?.data || [], [ordersQuery.data?.data]);
    const demoOrders = readDemoOrders(memberId);
    const totalOrderCount = orderItems.length + demoOrders.length;
    const customProductRequests = useMemo(
        () => customProductsQuery.data?.data || [],
        [customProductsQuery.data?.data]
    );
    const linkedApplicationId = searchParams.get('application');
    const linkedApplication = linkedApplicationId
        ? customProductRequests.find((item) => String(item.customProductId) === linkedApplicationId)
        : null;
    const linkedStatusTarget = linkedApplication
        ? {
            ...linkedApplication,
            title: `${linkedApplication.productName || '상품 시안'} #${linkedApplication.customProductId}`,
        }
        : null;
    const closeRequestStatus = () => {
        setRequestStatusTarget(null);
        if (linkedApplicationId) {
            setSearchParams((params) => {
                params.delete('application');
                return params;
            }, { replace: true });
        }
    };
    const submittedDesignRequestIds = useMemo(
        () =>
            new Set(
                customProductRequests
                    .filter((item) => (item.requestType || 'PRODUCT') === 'DESIGN')
                    .map((item) => item.aiDesignId)
                    .filter(Boolean)
            ),
        [customProductRequests]
    );
    const submittedProductRequestIds = useMemo(
        () =>
            new Set(
                customProductRequests
                    .filter((item) => (item.requestType || 'PRODUCT') === 'PRODUCT')
                    .map((item) => item.aiDesignId)
                    .filter(Boolean)
            ),
        [customProductRequests]
    );

    const designItems = useMemo(() => {
        const documents = designDocumentsQuery.data?.data || [];
        const products = productsQuery.data?.data || [];
        const productMap = new Map(products.map((product) => [String(product.productId), product]));

        return documents.map((document) => {
            const latestVersion = [...(document.versions || [])].sort(
                (a, b) => (b.versionNo || 0) - (a.versionNo || 0)
            )[0];
            const product = productMap.get(String(document.productId));
            const designJson = parseDesignJson(latestVersion?.designJson);
            const isAiMode = designJson?.mode === 'ai-design';
            const isDesignMode = designJson?.mode === 'design';
            const isHumanPreview = designJson?.mode === 'human-preview';
            const requestType = isAiMode || isDesignMode ? 'DESIGN' : 'PRODUCT';
            const submittedRequest = customProductRequests.find((item) =>
                (item.requestType || 'PRODUCT') === requestType && item.aiDesignId === document.aiDesignId
            );
            const isSubmitted =
                isAiMode || isDesignMode
                    ? submittedDesignRequestIds.has(document.aiDesignId)
                    : submittedProductRequestIds.has(document.aiDesignId);
            const productSummary = isAiMode
                ? 'AI 이미지 생성 결과'
                : isDesignMode
                ? normalizeDesignTypeLabel(designJson?.designType) ||
                  designJson?.toneAndMood ||
                  designJson?.mood ||
                  '커스텀 디자인 요청'
                : designJson?.goodsType || designJson?.productName || product?.name || `상품 #${document.productId}`;

            return {
                ...document,
                customProductId: submittedRequest?.customProductId,
                status: submittedRequest?.status,
                designSnapshotJson: submittedRequest?.designSnapshotJson,
                designVersionNo: submittedRequest?.designVersionNo,
                latestVersion,
                productName: productSummary,
                title:
                    designJson?.designName ||
                    designJson?.headline ||
                    (isAiMode ? 'AI 이미지' : isDesignMode ? '디자인 시안' : '상품 시안'),
                historyType: isAiMode ? 'ai' : isDesignMode ? 'design' : 'product',
                modeLabel: isAiMode ? 'AI 이미지' : isDesignMode ? '디자인' : isHumanPreview ? '사람형 3D' : '상품',
                thumbnailUrl:
                    latestVersion?.thumbnailUrl ||
                    latestVersion?.previewImageUrl ||
                    product?.thumbnailUrl ||
                    '',
                toneAndMood: designJson?.toneAndMood || designJson?.mood || '',
                requestMessage: designJson?.requestMessage || '',
                editPath: `${isAiMode ? '/custom/ai-design' : isDesignMode ? '/custom/design' : isHumanPreview ? '/human-preview' : '/custom/product'}?designId=${encodeURIComponent(document.aiDesignId)}`,
                registrationPath: `/product-registration/request?tab=${isAiMode || isDesignMode ? 'design' : 'product'}&designId=${document.aiDesignId}`,
                registrationLabel: isAiMode || isDesignMode ? '디자인 등록 신청' : '상품 등록 신청',
                submitted: isSubmitted,
                submittedLabel: isAiMode || isDesignMode ? '디자인 신청중' : '상품 신청중',
            };
        });
    }, [
        designDocumentsQuery.data?.data,
        productsQuery.data?.data,
        submittedDesignRequestIds,
        submittedProductRequestIds,
        customProductRequests,
    ]);

    const aiDesignItems = useMemo(
        () => designItems.filter((item) => item.historyType === 'ai'),
        [designItems]
    );

    const customDesignItems = useMemo(
        () => designItems.filter((item) => item.historyType === 'design'),
        [designItems]
    );

    const productDesignItems = useMemo(
        () => designItems.filter((item) => item.historyType === 'product'),
        [designItems]
    );

    const customProductItems = useMemo(
        () =>
            customProductRequests
                .filter((item) => (item.requestType || 'PRODUCT') === 'PRODUCT')
                .map((item) => ({
                    aiDesignId: `custom-product-${item.customProductId}`,
                    customProductId: item.customProductId,
                    customizationJson: item.customizationJson,
                    title: `${item.productName || '상품 시안'} #${item.customProductId}`,
                    status: item.status,
                    designSnapshotJson: item.designSnapshotJson,
                    designVersionNo: item.designVersionNo,
                    productName: item.categoryName || `상품 #${item.productId || '-'}`,
                    historyType: 'product',
                    modeLabel: '상품 신청',
                    thumbnailUrl: item.finalImageUrl || item.previewImageUrl || item.thumbnailUrl || '',
                    toneAndMood: item.status || '',
                    requestMessage: `요청가 ${Number(item.customFinalPrice || item.salePrice || item.basePrice || 0).toLocaleString()}원`,
                    updatedAt: item.createdAt,
                    latestVersionNo: 1,
                    editPath: productRequestEditPath(item, productDesignItems),
                    registrationPath: `/product-registration/request?tab=product`,
                    submitted: true,
                    submittedLabel: '상품 신청중',
                    deletable: false,
                })),
        [customProductRequests, productDesignItems]
    );

    const productTabItems = useMemo(
        () => [...customProductItems, ...productDesignItems],
        [customProductItems, productDesignItems]
    );

    const likedProducts = useMemo(() => {
        const likedIds = new Set(productLikesQuery.data?.data || []);
        return (productsQuery.data?.data || []).filter((product) => likedIds.has(product.productId));
    }, [productLikesQuery.data?.data, productsQuery.data?.data]);

    const recentProducts = useMemo(() => {
        const recentIds = getRecentProductIds();
        const productById = new Map((productsQuery.data?.data || []).map((product) => [String(product.productId), product]));
        return recentIds.map((id) => productById.get(id)).filter(Boolean);
    }, [productsQuery.data?.data]);

    const summaryCards = useMemo(() => {
        return [
            { label: '총 주문 수', value: `${totalOrderCount}건`, tone: 'default' },
            { label: 'AI 이미지', value: `${aiDesignItems.length}개`, tone: 'default' },
            { label: '디자인', value: `${customDesignItems.length}개`, tone: 'default' },
            { label: '상품', value: `${productTabItems.length}개`, tone: 'accent' },
        ];
    }, [aiDesignItems.length, customDesignItems.length, productTabItems.length, totalOrderCount]);

    const activeHistoryConfig = useMemo(() => {
        const configMap = {
            ai: {
                title: 'AI 이미지',
                actionLabel: 'AI 이미지 만들기',
                loadingTitle: 'AI 이미지 내역을 불러오는 중입니다',
                loadingDesc: '저장한 AI 생성 이미지를 정리하고 있어요.',
                emptyIcon: 'AI',
                emptyTitle: '저장된 AI 이미지가 아직 없습니다',
                emptyDesc: 'AI 디자인 제작에서 이미지를 생성하고 이름을 붙여 저장해보세요.',
                emptyButtonLabel: 'AI 이미지 만들기',
                items: aiDesignItems,
                goPath: '/custom/ai-design',
            },
            design: {
                title: '디자인',
                actionLabel: '디자인 만들기',
                loadingTitle: '디자인 내역을 불러오는 중입니다',
                loadingDesc: '디자인 제작에서 저장한 시안을 정리하고 있어요.',
                emptyIcon: '시안',
                emptyTitle: '저장된 디자인이 아직 없습니다',
                emptyDesc: '디자인 제작에서 원하는 컨셉의 시안을 만들어보세요.',
                emptyButtonLabel: '디자인 만들기',
                items: customDesignItems,
                goPath: '/custom/design',
            },
            product: {
                title: '상품',
                actionLabel: '상품 커스텀하기',
                loadingTitle: '상품 시안 내역을 불러오는 중입니다',
                loadingDesc: '상품 커스텀에서 저장한 시안을 정리하고 있어요.',
                emptyIcon: '상품',
                emptyTitle: '저장된 상품 시안이 아직 없습니다',
                emptyDesc: '상품 커스텀에서 나만의 굿즈 시안을 만들고 상품 등록을 신청해보세요.',
                emptyButtonLabel: '상품 커스텀하기',
                items: productTabItems,
                goPath: '/custom/product',
            },
        };

        return configMap[activeHistoryTab] || configMap.ai;
    }, [activeHistoryTab, aiDesignItems, customDesignItems, productTabItems]);

    const resetNicknameCheckState = () => {
        setNicknameCheckMessage('');
        setIsNicknameChecked(false);
        setIsNicknameAvailable(false);
    };

    const uploadProfileMutation = useMutation({
        mutationFn: (file) => uploadMemberProfileImage(user.memberId, file),
        onSuccess: async (result) => {
            const updatedUser = {
                ...user,
                profileImageUrl: result?.data?.profileImageUrl || '',
            };
            saveAuthSession({ member: updatedUser });
            queryClient.setQueryData(['my-info'], { data: updatedUser });
            await alert('프로필 이미지가 변경되었습니다.');
        },
        onError: async (error) => {
            await alert(error?.customMessage || '프로필 이미지 업로드에 실패했습니다.');
        },
    });

    const updateProfileMutation = useMutation({
        mutationFn: async () => {
            const trimmedNickname = editForm.nickname.trim();
            let nextUser = user;
            let nicknameUpdated = false;
            let passwordUpdated = false;

            if (trimmedNickname && trimmedNickname !== user.nickname) {
                if (!isNicknameChecked || !isNicknameAvailable) {
                    throw new Error('닉네임 중복 확인을 먼저 진행해주세요.');
                }

                await updateMemberNickname(user.memberId, { nickname: trimmedNickname });
                nextUser = {
                    ...nextUser,
                    nickname: trimmedNickname,
                };
                nicknameUpdated = true;
            }

            const hasPasswordInput =
                editForm.currentPassword.trim() ||
                editForm.newPassword.trim() ||
                editForm.confirmNewPassword.trim();

            if (hasPasswordInput) {
                if (!editForm.currentPassword.trim()) {
                    throw new Error('현재 비밀번호를 입력해주세요.');
                }

                if (!editForm.newPassword.trim()) {
                    throw new Error('새 비밀번호를 입력해주세요.');
                }

                if (editForm.newPassword.trim().length < 8) {
                    throw new Error('새 비밀번호는 8자 이상이어야 합니다.');
                }

                if (editForm.newPassword !== editForm.confirmNewPassword) {
                    throw new Error('새 비밀번호 확인이 일치하지 않습니다.');
                }

                await changeMemberPassword(user.memberId, {
                    currentPassword: editForm.currentPassword,
                    newPassword: editForm.newPassword,
                });
                passwordUpdated = true;
            }

            if (!nicknameUpdated && !passwordUpdated) {
                throw new Error('변경할 내용을 입력해주세요.');
            }

            return {
                nextUser,
                nicknameUpdated,
                passwordUpdated,
            };
        },
        onSuccess: async ({ nextUser }) => {
            saveAuthSession({ member: nextUser });
            queryClient.setQueryData(['my-info'], { data: nextUser });
            setIsEditOpen(false);
            setEditForm((prev) => ({
                ...prev,
                nickname: nextUser.nickname || '',
                currentPassword: '',
                newPassword: '',
                confirmNewPassword: '',
            }));
            resetNicknameCheckState();
            await alert('회원 정보가 수정되었습니다.');
        },
        onError: async (error) => {
            await alert(error?.customMessage || error?.message || '회원 정보 수정에 실패했습니다.');
        },
    });

    const deleteDesignMutation = useMutation({
        mutationFn: deleteDesignDocument,
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['design-documents', memberId] });
            await alert('디자인이 삭제되었습니다.');
        },
        onError: async (error) => {
            await alert(error?.customMessage || '디자인 삭제에 실패했습니다.');
        },
    });

    const resubmitMutation = useMutation({
        mutationFn: resubmitCustomProduct,
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['my-custom-products', memberId] });
            setRequestStatusTarget(null);
            await alert('상품 신청을 다시 접수했습니다.');
        },
        onError: (error) => alert(error?.customMessage || '재신청에 실패했습니다.'),
    });

    const isLoadingHistory =
        designDocumentsQuery.isLoading || customProductsQuery.isLoading;
    const waitingForReadLimit = [ordersQuery, designDocumentsQuery, customProductsQuery, addressesQuery, productsQuery, productLikesQuery]
        .some(query => query.isFetching && query.failureReason?.response?.status === 429);

    const handleOpenEditModal = () => {
        setEditForm({
            nickname: user.nickname || '',
            currentPassword: '',
            newPassword: '',
            confirmNewPassword: '',
        });
        resetNicknameCheckState();
        setIsEditOpen(true);
    };

    const handleCloseEditModal = () => {
        setIsEditOpen(false);
    };

    const handleChangeEditForm = (event) => {
        const { name, value } = event.target;
        let nextValue = value;

        if (name === 'nickname') {
            nextValue = sanitizeNickname(value);
        }

        if (name === 'currentPassword' || name === 'newPassword' || name === 'confirmNewPassword') {
            nextValue = sanitizePassword(value);
        }

        setEditForm((prev) => ({
            ...prev,
            [name]: nextValue,
        }));

        if (name === 'nickname') {
            resetNicknameCheckState();
        }
    };

    const handleCheckNickname = async () => {
        const trimmedNickname = editForm.nickname.trim();

        if (!trimmedNickname) {
            setNicknameCheckMessage('닉네임을 입력해주세요.');
            setIsNicknameChecked(false);
            setIsNicknameAvailable(false);
            return;
        }

        if (trimmedNickname === user.nickname) {
            setNicknameCheckMessage('현재 사용 중인 닉네임입니다.');
            setIsNicknameChecked(true);
            setIsNicknameAvailable(true);
            return;
        }

        if (trimmedNickname !== sanitizeNickname(trimmedNickname)) {
            setNicknameCheckMessage(accountValidationRules.nickname);
            setIsNicknameChecked(false);
            setIsNicknameAvailable(false);
            return;
        }

        try {
            const result = await checkNicknameDuplicate(trimmedNickname);
            const duplicated = result?.data?.duplicated ?? false;

            setIsNicknameChecked(true);
            if (duplicated) {
                setNicknameCheckMessage('이미 사용 중인 닉네임입니다.');
                setIsNicknameAvailable(false);
            } else {
                setNicknameCheckMessage('사용 가능한 닉네임입니다.');
                setIsNicknameAvailable(true);
            }
        } catch (error) {
            setNicknameCheckMessage(error?.customMessage || '닉네임 중복 확인에 실패했습니다.');
            setIsNicknameChecked(false);
            setIsNicknameAvailable(false);
        }
    };

    const handleProfileClick = () => {
        fileInputRef.current?.click();
    };

    const handleProfileImageChange = (event) => {
        const file = event.target.files?.[0];
        if (!file) {
            return;
        }

        event.target.value = '';
        uploadProfileMutation.mutate(file);
    };

    const handleSubmitEdit = () => {
        updateProfileMutation.mutate();
    };

    const handleDeleteDesign = (item) => {
        const confirmed = window.confirm(`'${item.title}' 디자인을 삭제할까요?\n삭제한 디자인은 되돌릴 수 없습니다.`);

        if (!confirmed) {
            return;
        }

        deleteDesignMutation.mutate(item.aiDesignId);
    };

    const profileImageSrc = resolveImageUrl(user.profileImageUrl);
    const isOrderEmpty = orderItems.length === 0;
    const nicknameMessageClass = isNicknameAvailable
        ? 'nickname-check-message success'
        : 'nickname-check-message error';

    return (
        <div className="page my-page">
            <div className="page-header">
                <h1>마이페이지</h1>
                <button type="button" onClick={() => navigate('/mypage/analytics')}>내 디자이너 분석</button>
                <p>주문 내역, 커스텀 요청, 회원 정보를 한 곳에서 확인하고 관리해보세요.</p>
            </div>

            {waitingForReadLimit && <p role="status">요청이 잠시 많습니다. 새로고침하지 않아도 서버가 허용하면 다시 불러옵니다.</p>}
            <section className="mypage-profile-card">
                <div className="mypage-profile-left">
                    <button
                        type="button"
                        className="mypage-profile-image-button"
                        onClick={handleProfileClick}
                        aria-label="프로필 이미지 변경"
                        disabled={uploadProfileMutation.isPending}
                    >
                        {profileImageSrc ? (
                            <img src={profileImageSrc} alt="프로필" className="mypage-profile-preview" />
                        ) : (
                            <div className="mypage-profile-image">PROFILE</div>
                        )}
                    </button>

                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="mypage-hidden-file-input"
                        onChange={handleProfileImageChange}
                    />

                    <div className="mypage-profile-text">
                        <h2>{user.nickname || 'GoodsPang User'}</h2>
                        <p>{user.name || '이름 정보가 없습니다.'}</p>
                        <p>{user.email || '이메일 정보가 없습니다.'}</p>
                    </div>
                </div>

                <div className="mypage-profile-actions">
                    <button className="secondary" type="button" onClick={() => navigate('/mypage/follows')}>팔로워 · 팔로잉 관리</button>
                    <button className="secondary" type="button" onClick={handleOpenEditModal}>
                        회원 정보 수정
                    </button>
                </div>
            </section>

            <FollowConnectionsSummary memberId={memberId} />

            <section className="mypage-summary-grid">
                {summaryCards.map((card) => (
                    <article key={card.label} className={`mypage-summary-card ${card.tone}`}>
                        <span>{card.label}</span>
                        <strong>{card.value}</strong>
                    </article>
                ))}
            </section>

            <OrderHistorySection
                demoOrders={demoOrders}
                isLoading={ordersQuery.isLoading}
                isError={ordersQuery.isError}
                errorMessage={ordersQuery.error?.customMessage}
                isEmpty={isOrderEmpty}
                orderItems={orderItems}
                onRefresh={() => ordersQuery.refetch()}
                onGoGoods={() => navigate('/goods', { viewTransition: true })}
            />

            <section className="mypage-section">
                <div className="section-head"><h2>찜한 상품</h2></div>
                {productLikesQuery.isLoading || productsQuery.isLoading ? (
                    <div className="mypage-empty-card"><h3>찜한 상품을 불러오는 중입니다.</h3></div>
                ) : productLikesQuery.isError || productsQuery.isError ? (
                    <div className="mypage-empty-card">
                        <h3>찜한 상품을 불러오지 못했습니다.</h3>
                        <p>{productLikesQuery.error?.customMessage || productsQuery.error?.customMessage || '잠시 후 다시 시도해주세요.'}</p>
                    </div>
                ) : likedProducts.length === 0 ? (
                    <div className="mypage-empty-card"><h3>찜한 상품이 아직 없습니다.</h3></div>
                ) : (
                    <div className="design-history-grid">
                        {likedProducts.map((product) => (
                            <article key={product.productId} className="design-history-card liked-product-card">
                                <button
                                    type="button"
                                    className="liked-product-heart"
                                    aria-label={`${product.name} 찜 해제`}
                                    disabled={unlikeProductMutation.isPending}
                                    onClick={() => unlikeProductMutation.mutate(product.productId)}
                                ><Heart size={18} fill="currentColor" /></button>
                                <button
                                    type="button"
                                    className="design-history-button"
                                    onClick={() => navigate(`/goods/${product.productId}`, { viewTransition: true })}
                                >
                                    <div className="design-history-thumb">
                                        {product.thumbnailUrl ? <img src={product.thumbnailUrl} alt={product.name} className="mypage-design-image" /> : '상품 이미지'}
                                    </div>
                                    <div className="design-history-body">
                                        <h3>{product.name}</h3>
                                        <p className="design-status">{Number(product.salePrice || 0).toLocaleString()}원</p>
                                    </div>
                                </button>
                            </article>
                        ))}
                    </div>
                )}
            </section>

            <section className="mypage-section">
                <div className="section-head"><h2>최근 본 상품</h2></div>
                {recentProducts.length === 0 ? (
                    <div className="mypage-empty-card"><h3>최근 본 상품이 없습니다.</h3></div>
                ) : (
                    <div className="design-history-grid">
                        {recentProducts.map((product) => (
                            <button
                                type="button"
                                key={product.productId}
                                className="design-history-card design-history-button"
                                onClick={() => navigate(`/goods/${product.productId}`, { viewTransition: true })}
                            >
                                <div className="design-history-thumb">
                                    {product.thumbnailUrl ? <img src={product.thumbnailUrl} alt={product.name} className="mypage-design-image" /> : '상품 이미지'}
                                </div>
                                <div className="design-history-body">
                                    <h3>{product.name}</h3>
                                    <p className="design-status">{Number(product.salePrice || 0).toLocaleString()}원</p>
                                </div>
                            </button>
                        ))}
                    </div>
                )}
            </section>

            <AddressBookSection
                addresses={addressesQuery.data?.data || []}
                isLoading={addressesQuery.isLoading}
                error={addressesQuery.isError ? addressesQuery.error?.customMessage || '배송지를 불러오지 못했습니다.' : ''}
                onRetry={() => addressesQuery.refetch()}
                onManage={() => navigate('/mypage/addresses', { viewTransition: true })}
            />

            <DesignerStoreSettings member={user} />

            <section id="saved-designs" className="mypage-history-tabs" aria-label="저장 내역 분류">
                {HISTORY_TABS.map((tab) => {
                    const countMap = {
                        ai: aiDesignItems.length,
                        design: customDesignItems.length,
                        product: productTabItems.length,
                    };

                    return (
                        <button
                            key={tab.key}
                            type="button"
                            className={activeHistoryTab === tab.key ? 'active' : ''}
                            onClick={() => setActiveHistoryTab(tab.key)}
                        >
                            {tab.label}
                            <span>{countMap[tab.key]}</span>
                        </button>
                    );
                })}
            </section>

            <DesignHistorySection
                title={activeHistoryConfig.title}
                actionLabel={activeHistoryConfig.actionLabel}
                loadingTitle={activeHistoryConfig.loadingTitle}
                loadingDesc={activeHistoryConfig.loadingDesc}
                emptyIcon={activeHistoryConfig.emptyIcon}
                emptyTitle={activeHistoryConfig.emptyTitle}
                emptyDesc={activeHistoryConfig.emptyDesc}
                emptyButtonLabel={activeHistoryConfig.emptyButtonLabel}
                isLoading={isLoadingHistory}
                isError={designDocumentsQuery.isError}
                errorMessage={designDocumentsQuery.error?.customMessage}
                isEmpty={activeHistoryConfig.items.length === 0}
                designItems={activeHistoryConfig.items}
                onGoCustom={() => navigate(activeHistoryConfig.goPath, { viewTransition: true })}
                onOpenDesign={(path) => navigate(path, { viewTransition: true })}
                onDeleteDesign={handleDeleteDesign}
                itemActionLabel="등록 신청하기"
                onItemAction={(item) => navigate(item.registrationPath, { viewTransition: true })}
                onSubmittedAction={setRequestStatusTarget}
                deletingDesignId={deleteDesignMutation.variables}
            />

            <RequestStatusModal
                target={requestStatusTarget || linkedStatusTarget}
                onClose={closeRequestStatus}
                onResubmit={(customProductId) => resubmitMutation.mutate(customProductId)}
                isResubmitting={resubmitMutation.isPending}
            />

            <EditProfileModal
                isOpen={isEditOpen}
                onClose={handleCloseEditModal}
                editForm={editForm}
                onChange={handleChangeEditForm}
                onCheckNickname={handleCheckNickname}
                nicknameCheckMessage={nicknameCheckMessage}
                nicknameMessageClass={nicknameMessageClass}
                onSubmit={handleSubmitEdit}
                isSubmitting={updateProfileMutation.isPending}
            />
        </div>
    );
};

export default MyPage;
