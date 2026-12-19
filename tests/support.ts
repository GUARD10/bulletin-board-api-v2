import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';

export let origin: string;
export function setOrigin(url: string) {
  origin = url;
}

export function profile() {
  const username = 'user_' + randomUUID().slice(0, 12);
  return { username, email: username + '@example.com', password: 'Test12345', name: 'Мар’яна' };
}

export const listing = { title: 'Продам ноутбук ASUS', description: 'Ноутбук у гарному стані', price: 18000, category: 'sale' };
type User = Omit<ReturnType<typeof profile>, 'password'> & { id: number };
type Tokens = { accessToken: string; refreshToken: string };
export type Session = Tokens & { user: User };
export type Announcement = typeof listing & {
  id: number; user: User; imageUrl: string | null; createdAt: string; updatedAt: string;
};
type Page = { data: Announcement[]; pagination: { page: number; total: number; totalPages: number; perPage: number } };
type ApiError = { message: string; details: { message: string; path: string[] }[] };
type Options = { body?: unknown; token?: string };

async function request<T>(method: string, path: string, status: number, { body, token }: Options = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetch(origin + path, {
    method, headers, body: typeof body === 'string' ? body : JSON.stringify(body),
  });

  expect(response.status, method + ' ' + path).toBe(status);
  if (status === 204) {
    expect(await response.text()).toBe('');
    return undefined as T;
  }
  return await response.json() as T;
}

export function checkField(error: ApiError, field: string) {
  expect(error.message).toBe('Validation failed');
  expect(error.details.map(issue => issue.path[0])).toContain(field);
}

type Result<S, T> = S extends 200 | 201 ? T : ApiError;
export const register = <S extends number = 201>(body: unknown, status?: S) =>
  request<Result<S, Session>>('POST', '/auth/register', status ?? 201, { body });
export const login = <S extends number = 200>({ username, password }: ReturnType<typeof profile>, status?: S) =>
  request<Result<S, Session>>('POST', '/auth/login', status ?? 200, { body: { username, password } });
export const refresh = <S extends number = 200>(refreshToken: string, status?: S) =>
  request<Result<S, Tokens>>('POST', '/auth/refresh', status ?? 200, { body: { refreshToken } });
export const me = <S extends number = 200>(token?: string, status?: S) =>
  request<Result<S, User & { createdAt: string }>>('GET', '/auth/me', status ?? 200, { token });
export const logout = (token: string) => request<void>('POST', '/auth/logout', 204, { token });

const ads = '/announcements';
export const create = <S extends number = 201>(token?: string, body: unknown = listing, status?: S) =>
  request<Result<S, Announcement>>('POST', ads, status ?? 201, { body, token });
export const detail = <S extends number = 200>(id: number | string, status?: S) =>
  request<Result<S, Announcement>>('GET', ads + '/' + id, status ?? 200);
export const edit = <S extends number = 200>(id: number, token: string | undefined, body: unknown, status?: S) =>
  request<Result<S, Announcement>>('PATCH', ads + '/' + id, status ?? 200, { body, token });
export const remove = <S extends number = 204>(id: number, token?: string, status?: S) =>
  request<S extends 204 ? void : ApiError>('DELETE', ads + '/' + id, status ?? 204, { token });
export const list = <S extends number = 200>(query: Record<string, string | number> = {}, status?: S) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) params.set(key, String(value));
  return request<Result<S, Page>>('GET', ads + '?' + params, status ?? 200);
};
