import apiClient from './client';

export const sendSignupEmailCode = async (email) => (await apiClient.post('/member/signup/email/code', { email })).data;
export const verifySignupEmailCode = async (email, code) => (await apiClient.post('/member/signup/email/verify', { email, code })).data;

export const findPassword = async (payload) => {
    const response = await apiClient.post('/member/find-password', payload);
    return response.data;
};

export const sendPasswordResetCode = async (payload) => {
    const response = await apiClient.post('/member/find-password/code', payload);
    return response.data;
};

export const verifyPasswordResetCode = async (payload) => {
    const response = await apiClient.post('/member/find-password/verify', payload);
    return response.data;
};

export const findId = async (payload) => {
    const response = await apiClient.post('/member/find-id', payload);
    return response.data;
};

export const signUp = async (payload) => {
    const response = await apiClient.post('/member/signup', payload);
    return response.data;
};

export const checkNicknameDuplicate = async (nickname) => {
    const response = await apiClient.get('/member/check-nickname', {
        params: { nickname },
    });
    return response.data;
};

export const completeSocialSignup = async (payload) => {
    const response = await apiClient.post('/member/social/complete-signup', payload);
    return response.data;
};

export const getSocialSignupPendingInfo = async () => {
    const response = await apiClient.get('/member/social/pending-info');
    return response.data;
};

export const getMyInfo = async () => {
    const response = await apiClient.get('/member/me');
    return response.data;
};

export const updateMemberInfo = async (memberId, payload) => {
    const response = await apiClient.put(`/member/${memberId}`, payload);
    return response.data;
};

export const updateMemberNickname = async (memberId, payload) => {
    const response = await apiClient.put(`/member/${memberId}/nickname`, payload);
    return response.data;
};

export const updateMemberProfileImage = async (memberId, payload) => {
    const response = await apiClient.put(`/member/${memberId}/profile-image`, payload);
    return response.data;
};

export const uploadMemberProfileImage = async (memberId, file) => {
    const formData = new FormData();
    formData.append('file', file);

    const response = await apiClient.post(
        `/member/${memberId}/profile-image/upload`,
        formData,
        {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        }
    );

    return response.data;
};

export const updateDesignerAccentColor = async (memberId, accentColor) => {
    const response = await apiClient.put(`/member/${memberId}/designer-accent-color`, { accentColor });
    return response.data;
};

export const updateDesignerBannerPosition = async (memberId, bannerPosition) => {
    const response = await apiClient.put(`/member/${memberId}/designer-banner-position`, { bannerPosition });
    return response.data;
};

export const updateDesignerSectionVisibility = async (memberId, showProducts, showDesigns) => {
    const response = await apiClient.put(`/member/${memberId}/designer-section-visibility`, { showProducts, showDesigns });
    return response.data;
};

export const updateDesignerBio = async (memberId, designerBio) => {
    const response = await apiClient.put(`/member/${memberId}/designer-bio`, { designerBio });
    return response.data;
};

export const uploadDesignerBanner = async (memberId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await apiClient.post(`/member/${memberId}/designer-banner/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
};

export const changeMemberPassword = async (memberId, payload) => {
    const response = await apiClient.put(`/member/${memberId}/password`, payload);
    return response.data;
};

export const getMemberAddresses = async () => {
    const response = await apiClient.get('/member/addresses');
    return response.data;
};

export const createMemberAddress = async (payload) => {
    const response = await apiClient.post('/member/addresses', payload);
    return response.data;
};

export const updateMemberAddress = async (addressId, payload) => {
    const response = await apiClient.put(`/member/addresses/${addressId}`, payload);
    return response.data;
};

export const deleteMemberAddress = async (addressId) => {
    const response = await apiClient.delete(`/member/addresses/${addressId}`);
    return response.data;
};
