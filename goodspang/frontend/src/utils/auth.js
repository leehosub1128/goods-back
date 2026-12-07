import { queryClient } from '../lib/queryClient';

export const LOGIN_USER_KEY = 'loginUser';
export const LOGIN_REDIRECT_KEY = 'loginRedirectPath';

const REDIRECT_COOKIE_MAX_AGE_SECONDS = 60 * 30;

const setCookie = (name, value, maxAgeSeconds) => {
    if (typeof document === 'undefined') return;
    const encodedValue = encodeURIComponent(value ?? '');
    const maxAgePart = Number.isFinite(maxAgeSeconds) ? `; Max-Age=${maxAgeSeconds}` : '';
    document.cookie = `${name}=${encodedValue}; Path=/${maxAgePart}; SameSite=Lax`;
};

const getCookie = (name) => {
    if (typeof document === 'undefined') return '';
    const prefix = `${name}=`;
    const raw = document.cookie
        .split(';')
        .map((chunk) => chunk.trim())
        .find((chunk) => chunk.startsWith(prefix));

    if (!raw) return '';
    return decodeURIComponent(raw.slice(prefix.length));
};

const removeCookie = (name) => {
    if (typeof document === 'undefined') return;
    document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
};

export const normalizeMember = (member = {}) => ({
    memberId: member.memberId ?? '',
    providerId: member.providerId ?? '',
    nickname: member.nickname ?? '',
    name: member.name ?? '',
    email: member.email ?? '',
    phone: member.phone ?? '',
    profileImageUrl: member.profileImageUrl ?? '',
    providerType: member.providerType ?? '',
    status: member.status ?? '',
    roles: Array.isArray(member.roles) ? member.roles.filter(Boolean) : [],
    admin: Boolean(member.admin),
});

let cachedMember = normalizeMember();
const listeners = new Set();
export const subscribeAuth = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

export const saveAuthSession = ({ member, restoring = false } = {}) => {
    if ((!restoring || cachedMember.memberId) && String(cachedMember.memberId) !== String(member?.memberId ?? '')) {
        queryClient.clear();
    }
    cachedMember = normalizeMember(member);
    listeners.forEach((listener) => listener());
};

export const clearAuthSession = ({ onlyIfSignedIn = false } = {}) => {
    if (onlyIfSignedIn && !cachedMember.memberId) return;
    queryClient.clear();
    cachedMember = normalizeMember();
    listeners.forEach((listener) => listener());
};

export const saveLoginRedirect = (path) => {
    if (!path) return;
    setCookie(LOGIN_REDIRECT_KEY, path, REDIRECT_COOKIE_MAX_AGE_SECONDS);
};

export const consumeLoginRedirect = () => {
    const path = getCookie(LOGIN_REDIRECT_KEY) || '';
    removeCookie(LOGIN_REDIRECT_KEY);
    return path;
};

export const getStoredUser = () => {
    return cachedMember;
};

export const isAuthenticated = () => Boolean(getStoredUser().memberId);

export const isAdminUser = () => false;
