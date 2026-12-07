import {beforeEach, describe, expect, it, vi} from 'vitest';
import {request} from './core';
import {beginWebSocialLogin, completeWebSocialLogin} from './socialLogin';

vi.mock('./core', () => ({request: vi.fn()}));

describe('browser social login', () => {
  let storage: Map<string, string>;
  beforeEach(() => {
    vi.clearAllMocks();
    storage = new Map();
    vi.stubGlobal('window', {
      location: {origin: 'http://localhost:8081', pathname: '/', search: '', assign: vi.fn()},
      history: {replaceState: vi.fn()},
      sessionStorage: {
        setItem: (key: string, value: string) => storage.set(key, value),
        getItem: (key: string) => storage.get(key) ?? null,
        removeItem: (key: string) => storage.delete(key),
      },
    });
  });

  it.each(['google', 'kakao'] as const)('opens %s directly and binds its callback to this browser tab', async provider => {
    const host = provider === 'google' ? 'accounts.google.com' : 'kauth.kakao.com';
    vi.mocked(request).mockResolvedValue({authorizationUrl: 'https://' + host + '/authorize', state: 'random-state'});
    await beginWebSocialLogin(provider);
    expect(request).toHaveBeenCalledWith('auth/oauth2/' + provider + '/web', expect.anything(),
      {method: 'post', json: {redirectUri: 'http://localhost:8081/oauth/callback'}});
    expect(window.location.assign).toHaveBeenCalledWith('https://' + host + '/authorize');
    window.location.pathname = '/oauth/callback';
    window.location.search = '?state=random-state&code=provider-code';
    vi.mocked(request).mockResolvedValue({accessToken: 'application-token'});
    expect(await completeWebSocialLogin()).toBe('application-token');
    expect(request).toHaveBeenLastCalledWith('auth/oauth2/' + provider + '/exchange', expect.anything(),
      {method: 'post', json: {state: 'random-state', code: 'provider-code'}, timeout: 45_000});
    expect(storage.size).toBe(0);
    expect(window.history.replaceState).toHaveBeenCalledWith(null, '', '/');
  });

  it('rejects a callback that was not initiated in this tab', async () => {
    window.location.pathname = '/oauth/callback';
    window.location.search = '?state=foreign-state&code=code';
    await expect(completeWebSocialLogin()).rejects.toThrow('로그인 요청');
    expect(request).not.toHaveBeenCalled();
  });

  it('rejects a server response pointing to an unexpected host', async () => {
    vi.mocked(request).mockResolvedValue({authorizationUrl: 'https://attacker.test/', state: 'state'});
    await expect(beginWebSocialLogin('google')).rejects.toThrow('로그인 주소');
    expect(window.location.assign).not.toHaveBeenCalled();
  });
});
