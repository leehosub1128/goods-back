import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
    createMemberAddress,
    deleteMemberAddress,
    getMemberAddresses,
    updateMemberAddress,
} from '../api/memberApi';
import { getStoredUser } from '../utils/auth';
import { useModal } from '../hooks/useModal.jsx';
import './AddressManagePage.css';

const POSTCODE_SCRIPT_URL = 'https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';

const createEmptyForm = (user = {}, isDefault = false) => ({
    recipientName: user.name || '',
    recipientPhone: user.phone || '',
    zipCode: '',
    address: '',
    detailAddress: '',
    isDefault,
});

const formatAddress = (address) => `(${address.zipCode}) ${address.address} ${address.detailAddress || ''}`.trim();

let postcodeRequest;
const loadPostcodeScript = () => {
    if (window.daum?.Postcode) return Promise.resolve();
    if (postcodeRequest) return postcodeRequest;
    postcodeRequest = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        const fail = () => {
            clearTimeout(timer);
            script.remove();
            reject(new Error('주소 검색 로딩 실패'));
        };
        const timer = setTimeout(fail, 15000);
        script.src = POSTCODE_SCRIPT_URL;
        script.async = true;
        script.onload = () => {
            clearTimeout(timer);
            if (window.daum?.Postcode) resolve();
            else fail();
        };
        script.onerror = fail;
        document.body.appendChild(script);
    }).finally(() => { postcodeRequest = undefined; });
    return postcodeRequest;
};

const AddressManagePage = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const queryClient = useQueryClient();
    const { alert } = useModal();
    const user = getStoredUser();
    const returnTo = searchParams.get('returnTo') === '/checkout' ? '/checkout' : '/mypage';
    const returnAfterSave = searchParams.get('returnAfterSave') === 'true';

    const [editingAddressId, setEditingAddressId] = useState(null);
    const [postcodeLoading, setPostcodeLoading] = useState(false);
    const [form, setForm] = useState(createEmptyForm(user));

    const addressesQuery = useQuery({
        queryKey: ['member-addresses', user.memberId],
        queryFn: getMemberAddresses,
        enabled: Boolean(user.memberId),
    });

    const addresses = useMemo(() => addressesQuery.data?.data || [], [addressesQuery.data?.data]);
    const defaultAddress = useMemo(
        () => addresses.find((address) => address.isDefault) || addresses[0],
        [addresses]
    );

    const saveAddressMutation = useMutation({
        mutationFn: (payload) =>
            editingAddressId
                ? updateMemberAddress(editingAddressId, payload)
                : createMemberAddress(payload),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['member-addresses', user.memberId] });
            await alert(editingAddressId ? '배송지가 수정되었습니다.' : '배송지가 등록되었습니다.');
            if (returnAfterSave) {
                navigate(returnTo, { replace: true, viewTransition: true });
                return;
            }
            setEditingAddressId(null);
            setForm(createEmptyForm(user, addresses.length === 0));
        },
        onError: async (error) => {
            await alert(error?.customMessage || '배송지 저장에 실패했습니다.');
        },
    });

    const deleteAddressMutation = useMutation({
        mutationFn: deleteMemberAddress,
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['member-addresses', user.memberId] });
            await alert('배송지가 삭제되었습니다.');
            setEditingAddressId(null);
            setForm(createEmptyForm(user));
        },
        onError: async (error) => {
            await alert(error?.customMessage || '배송지 삭제에 실패했습니다.');
        },
    });

    const handleChange = (event) => {
        const { name, value, type, checked } = event.target;
        setForm((prev) => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value,
        }));
    };

    const handleOpenPostcode = async () => {
        setPostcodeLoading(true);
        try {
            await loadPostcodeScript();
            new window.daum.Postcode({
                oncomplete: (data) => {
                    const roadAddress = data.roadAddress || data.jibunAddress || '';
                    const extraParts = [];

                    if (data.bname && /[동|로|가]$/g.test(data.bname)) {
                        extraParts.push(data.bname);
                    }
                    if (data.buildingName) {
                        extraParts.push(data.buildingName);
                    }

                    const extraAddress = extraParts.length > 0 ? ` (${extraParts.join(', ')})` : '';
                    setForm((prev) => ({
                        ...prev,
                        zipCode: data.zonecode || '',
                        address: `${roadAddress}${extraAddress}`,
                    }));
                },
            }).open();
        } catch {
            await alert('주소 검색을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.');
        } finally {
            setPostcodeLoading(false);
        }
    };

    const validateForm = () => {
        if (!form.recipientName.trim()) return '받는 분을 입력해주세요.';
        if (!form.recipientPhone.trim()) return '연락처를 입력해주세요.';
        if (!form.zipCode.trim() || !form.address.trim()) return '주소 검색으로 기본 주소를 선택해주세요.';
        if (!form.detailAddress.trim()) return '상세 주소를 입력해주세요.';
        return '';
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        const validationMessage = validateForm();
        if (validationMessage) {
            await alert(validationMessage);
            return;
        }

        saveAddressMutation.mutate({
            recipientName: form.recipientName.trim(),
            recipientPhone: form.recipientPhone.trim(),
            zipCode: form.zipCode.trim(),
            address: form.address.trim(),
            detailAddress: form.detailAddress.trim(),
            isDefault: addresses.length === 0 || form.isDefault,
        });
    };

    const handleEdit = (address) => {
        setEditingAddressId(address.addressId);
        setForm({
            recipientName: address.recipientName || '',
            recipientPhone: address.recipientPhone || '',
            zipCode: address.zipCode || '',
            address: address.address || '',
            detailAddress: address.detailAddress || '',
            isDefault: Boolean(address.isDefault),
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleNew = () => {
        setEditingAddressId(null);
        setForm(createEmptyForm(user, addresses.length === 0));
    };

    const handleDelete = (addressId) => {
        const confirmed = window.confirm('배송지를 삭제할까요?');
        if (!confirmed) return;
        deleteAddressMutation.mutate(addressId);
    };

    return (
        <div className="page address-manage-page">
            <div className="address-manage-header">
                <div>
                    <span>ADDRESS BOOK</span>
                    <h1>배송지 관리</h1>
                    <p>주소 검색으로 기본 주소를 선택하고 상세 주소만 직접 입력해주세요.</p>
                </div>
                <button type="button" onClick={() => navigate(returnTo, { viewTransition: true })}>
                    돌아가기
                </button>
            </div>

            <section className="address-overview">
                <div className="section-head">
                    <h2>기본 배송지</h2>
                    <button type="button" onClick={handleNew}>
                        새 배송지 등록
                    </button>
                </div>
                {addressesQuery.isLoading ? (
                    <div className="address-manage-empty">배송지를 불러오는 중입니다.</div>
                ) : addressesQuery.isError ? (
                    <div className="address-manage-empty" role="alert">
                        배송지를 불러오지 못했습니다. <button type="button" onClick={() => void addressesQuery.refetch()}>다시 불러오기</button>
                    </div>
                ) : defaultAddress ? (
                    <article className="address-manage-card is-default">
                        <div>
                            <strong>{defaultAddress.recipientName}</strong>
                            <span>기본 배송지</span>
                        </div>
                        <p>{defaultAddress.recipientPhone}</p>
                        <p>{formatAddress(defaultAddress)}</p>
                    </article>
                ) : (
                    <div className="address-manage-empty">아직 등록된 배송지가 없습니다.</div>
                )}
            </section>

            <section className="address-edit-panel">
                <div className="section-head">
                    <h2>{editingAddressId ? '배송지 수정' : '배송지 등록'}</h2>
                    {editingAddressId && (
                        <button type="button" onClick={handleNew}>
                            등록 모드
                        </button>
                    )}
                </div>

                <form className="address-edit-form" onSubmit={handleSubmit}>
                    <div className="address-form-grid">
                        <input
                            name="recipientName"
                            value={form.recipientName}
                            onChange={handleChange}
                            placeholder="받는 분"
                        />
                        <input
                            name="recipientPhone"
                            value={form.recipientPhone}
                            onChange={handleChange}
                            placeholder="연락처"
                        />
                        <div className="address-search-row">
                            <input name="zipCode" value={form.zipCode} placeholder="우편번호" readOnly />
                            <button type="button" onClick={handleOpenPostcode} disabled={postcodeLoading}>
                                {postcodeLoading ? '주소 검색 준비 중' : '우편번호 찾기'}
                            </button>
                        </div>
                        <input name="address" value={form.address} placeholder="도로명 주소" readOnly />
                        <input
                            name="detailAddress"
                            value={form.detailAddress}
                            onChange={handleChange}
                            placeholder="상세 주소"
                        />
                    </div>
                    <label className="address-default-check">
                        <input
                            type="checkbox"
                            name="isDefault"
                            checked={addresses.length === 0 || form.isDefault}
                            onChange={handleChange}
                            disabled={addresses.length === 0}
                        />
                        기본 배송지로 설정
                    </label>
                    <button type="submit" className="address-save-button" disabled={!addressesQuery.isSuccess || saveAddressMutation.isPending || deleteAddressMutation.isPending}>
                        {saveAddressMutation.isPending ? '저장 중' : editingAddressId ? '배송지 수정' : '배송지 등록'}
                    </button>
                </form>
            </section>

            <section className="address-list-panel">
                <h2>등록된 배송지</h2>
                {!addressesQuery.isSuccess ? null : addresses.length === 0 ? (
                    <div className="address-manage-empty">등록된 배송지가 없습니다.</div>
                ) : (
                    <div className="address-manage-list">
                        {addresses.map((address) => (
                            <article key={address.addressId} className="address-manage-card">
                                <div>
                                    <strong>{address.recipientName}</strong>
                                    {address.isDefault && <span>기본 배송지</span>}
                                </div>
                                <p>{address.recipientPhone}</p>
                                <p>{formatAddress(address)}</p>
                                <div className="address-card-actions">
                                    <button type="button" onClick={() => handleEdit(address)}>
                                        수정
                                    </button>
                                    <button type="button" disabled={deleteAddressMutation.isPending || saveAddressMutation.isPending} onClick={() => handleDelete(address.addressId)}>
                                        삭제
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
};

export default AddressManagePage;
