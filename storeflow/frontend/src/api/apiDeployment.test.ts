import {afterEach, expect, it, vi} from 'vitest';
import {z} from 'zod';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it.each([
  ['https://example.ngrok-free.dev', true],
  ['https://example.ngrok-free.app', true],
  ['http://localhost:8080', false],
  ['https://api.example.test', false],
] as const)('reads authenticated JSON from %s', async (baseUrl, ngrok) => {
  vi.stubEnv('EXPO_PUBLIC_API_URL', baseUrl);
  vi.resetModules();
  let sent: Request | undefined;
  vi.stubGlobal('fetch', vi.fn((request: Request) => {
    sent = request;
    if (ngrok && request.headers.get('ngrok-skip-browser-warning') !== '1') {
      return Promise.resolve(new Response('<html>ngrok notice</html>'));
    }
    return Promise.resolve(new Response(JSON.stringify({
      success: true, message: 'ok', data: {memberId: 42},
    })));
  }));
  const {authenticatedRequest} = await import('./core');
  await expect(authenticatedRequest('member/me', z.object({memberId: z.number()}), {
    token: 'test-token',
  })).resolves.toEqual({memberId: 42});
  expect(sent?.url).toBe(`${baseUrl}/member/me`);
  expect(sent?.headers.get('Authorization')).toBe('Bearer test-token');
  expect(sent?.headers.get('ngrok-skip-browser-warning')).toBe(ngrok ? '1' : null);
});
