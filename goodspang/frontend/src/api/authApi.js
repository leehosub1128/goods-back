import apiClient from './client';

export const signup = async (signupData) => {
    const response = await apiClient.post('/member/signup', signupData);
    return response.data;
};

export const login = async (loginData) => {
    const response = await apiClient.post('/member/login', loginData);
    return response.data;
};

export const logout = async () => {
    const response = await apiClient.post('/member/logout');
    return response.data;
};