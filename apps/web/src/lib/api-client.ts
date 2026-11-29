function getApiBaseUrl(): string {
    const envUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '');
    if (envUrl) return envUrl;
    if (typeof window !== 'undefined') {
        return `${window.location.protocol}//${window.location.hostname}:3333`;
    }
    return 'http://localhost:3333';
}

const TOKEN_STORAGE_KEY = 'erp_grafica_soares_access_token';
const USER_STORAGE_KEY = 'erp_grafica_soares_user';
const AUTH_COOKIE_NAME = 'erp_grafica_soares_auth';

export class ApiError extends Error {
    status: number;
    code?: string;
    details?: unknown;

    constructor(status: number, message: string, code?: string, details?: unknown) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.code = code;
        this.details = details;
    }
}

export function getAccessToken(): string | null {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setSessionStorage(token: string, user: unknown): void {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    document.cookie = `${AUTH_COOKIE_NAME}=1; path=/; SameSite=Lax`;
}

export function clearSessionStorage(): void {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(USER_STORAGE_KEY);
    document.cookie = `${AUTH_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
}

export function getStoredUser<T = Record<string, unknown>>(): T | null {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    try {
        return JSON.parse(raw) as T;
    } catch {
        return null;
    }
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
    body?: unknown;
    skipAuth?: boolean;
}

export async function apiRequest<T>(
    path: string,
    options: ApiRequestOptions = {},
): Promise<T> {
    const { body, skipAuth = false, headers: customHeaders, ...rest } = options;

    const headers = new Headers(customHeaders);
    if (body !== undefined && !(body instanceof FormData)) {
        headers.set('Content-Type', 'application/json');
    }

    if (!skipAuth) {
        const token = getAccessToken();
        if (token) {
            headers.set('Authorization', `Bearer ${token}`);
        }
    }

    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const response = await fetch(`${getApiBaseUrl()}${normalizedPath}`, {
        ...rest,
        headers,
        body:
            body === undefined
                ? undefined
                : body instanceof FormData
                    ? body
                    : JSON.stringify(body),
    });

    const contentType = response.headers.get('content-type') || '';
    const payload = contentType.includes('application/json')
        ? await response.json().catch(() => null)
        : await response.text().catch(() => null);

    if (!response.ok) {
        const message =
            (typeof payload === 'object' &&
                payload !== null &&
                ('message' in payload
                    ? Array.isArray((payload as { message?: unknown }).message)
                        ? ((payload as { message: string[] }).message).join(', ')
                        : String((payload as { message?: unknown }).message)
                    : null)) ||
            `Erro na requisição (${response.status})`;

        const code =
            typeof payload === 'object' && payload !== null && 'code' in payload
                ? String((payload as { code?: unknown }).code)
                : undefined;

        if (response.status === 401 && !skipAuth) {
            clearSessionStorage();
            if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
                window.location.href = '/login?reason=session_expired';
            }
        }

        throw new ApiError(response.status, message, code, payload);
    }

    return payload as T;
}