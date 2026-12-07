import ky from 'ky';
import type {Options} from 'ky';
import {Platform} from 'react-native';
import {z} from 'zod';
import {sessionExpired} from './authEvents';

export function resolveApiBaseUrl(platform: string, override?: string): string {
  const configured = override?.trim();
  if (configured) {
    return configured.replace(/\/$/, '');
  }
  return platform === 'android' ? 'http://10.0.2.2:8080' : 'http://localhost:8080';
}

export const API_BASE_URL = resolveApiBaseUrl(
  Platform.OS,
  process.env.EXPO_PUBLIC_API_URL,
);

const client = ky.create({
  prefix: API_BASE_URL,
  // Free ngrok endpoints otherwise return an HTML notice to browser GET requests.
  headers: /^https:\/\/[a-z0-9-]+\.ngrok-free\.(?:app|dev)(?:\/|$)/i.test(API_BASE_URL)
    ? {'ngrok-skip-browser-warning': '1'}
    : {},
  retry: 0,
  throwHttpErrors: false,
});
const successEnvelopeSchema = z.object({
  success: z.literal(true), message: z.string(), data: z.unknown(),
});
const failureEnvelopeSchema = z.object({
  success: z.literal(false), message: z.string(), data: z.unknown(),
});
const responseSchema = z.discriminatedUnion('success', [successEnvelopeSchema, failureEnvelopeSchema]);

function redactDiagnosticBody(body: string): string {
  return body
    .replace(/("(?:accessToken|refreshToken|token)"\s*:\s*")[^"]*(")/gi, '$1[REDACTED]$2')
    .slice(0, 2_000);
}

function logMalformedResponse(
  path: string,
  response: Response,
  body: string,
  details: unknown,
): void {
  if (typeof __DEV__ === 'undefined' || !__DEV__) return;

  console.warn('[StoreFlow API] 응답 형식 오류', {
    path,
    status: response.status,
    contentType: response.headers.get('content-type'),
    body: redactDiagnosticBody(body),
    details,
  });
}

export class MalformedApiResponseError extends Error {
  readonly name = 'MalformedApiResponseError';

  constructor() {
    super('서버 응답 형식이 올바르지 않습니다.');
  }
}

export class ApiEnvelopeError extends Error {
  readonly name = 'ApiEnvelopeError';

  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message || '요청에 실패했습니다.');
  }
}

export class UnexpectedApiError extends Error {
  readonly name = 'UnexpectedApiError';

  constructor(readonly value: unknown) {
    super('알 수 없는 오류가 발생했습니다.');
  }
}

export class MissingAuthTokenError extends Error {
  readonly name = 'MissingAuthTokenError';

  constructor() {
    super('인증 토큰이 필요합니다.');
  }
}

export class NetworkUnavailableError extends Error {
  readonly name = 'NetworkUnavailableError';

  constructor(readonly cause: TypeError) {
    super('네트워크에 연결할 수 없습니다.');
  }
}

type AuthenticatedRequest = {
  readonly token: string;
  readonly options?: Options;
};

export async function request<T extends z.ZodType>(
  path: string,
  schema: T,
  options: Options = {},
): Promise<z.output<T>> {
  try {
    const response = await client(path, options);
    const rawBody = await response.text();
    let responseData: unknown;

    try {
      responseData = JSON.parse(rawBody) as unknown;
    } catch {
      logMalformedResponse(path, response, rawBody, 'JSON 파싱에 실패했습니다.');
      throw new MalformedApiResponseError();
    }

    const envelopeResult = responseSchema.safeParse(responseData);
    if (!envelopeResult.success) {
      logMalformedResponse(path, response, rawBody, envelopeResult.error.issues);
      throw new MalformedApiResponseError();
    }

    const envelope = envelopeResult.data;
    if (!envelope.success || !response.ok) {
      throw new ApiEnvelopeError(response.status, envelope.message);
    }

    const dataResult = schema.safeParse(envelope.data);
    if (!dataResult.success) {
      logMalformedResponse(path, response, rawBody, dataResult.error.issues);
      throw new MalformedApiResponseError();
    }
    return dataResult.data;
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      throw new MalformedApiResponseError();
    }
    if (error instanceof TypeError) {
      throw new NetworkUnavailableError(error);
    }
    if (error instanceof Error) {
      throw error;
    }
    throw new UnexpectedApiError(error);
  }
}

export async function authenticatedRequest<T extends z.ZodType>(
  path: string,
  schema: T,
  config: AuthenticatedRequest,
): Promise<z.output<T>> {
  if (!config.token.trim()) {
    return Promise.reject(new MissingAuthTokenError());
  }
  try { return await request(path, schema, {
    ...config.options,
    headers: {Authorization: `Bearer ${config.token}`},
  }); } catch (error) {
    if (error instanceof ApiEnvelopeError && error.status === 401) sessionExpired(config.token);
    throw error;
  }
}

export async function authenticatedRawRequest(
  path: string,
  config: AuthenticatedRequest,
): Promise<Response> {
  if (!config.token.trim()) {
    throw new MissingAuthTokenError();
  }
  try {
    const response = await client(path, {
      ...config.options, headers: {Authorization: `Bearer ${config.token}`},
    });
    if (response.ok) {
      return response;
    }
    if (response.status === 401) sessionExpired(config.token);
    const envelope = failureEnvelopeSchema.parse(await response.json<unknown>());
    throw new ApiEnvelopeError(response.status, envelope.message);
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      throw new MalformedApiResponseError();
    }
    if (error instanceof TypeError) {
      throw new NetworkUnavailableError(error);
    }
    if (error instanceof Error) {
      throw error;
    }
    throw new UnexpectedApiError(error);
  }
}
