import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { after, before } from 'node:test';
import { fileURLToPath } from 'node:url';

const project = 'bulletin-test-' + randomUUID();
const root = fileURLToPath(new URL('../', import.meta.url));
const environment = { ...process.env, JWT_SECRET: randomUUID(), PORT: '0' };
export let origin;

export function compose(...args) {
  return execFileSync('docker', ['compose', '-p', project, '-f', 'compose.yaml', '-f', '-', ...args], {
    cwd: root,
    env: environment,
    encoding: 'utf8',
    input: `services:\n  api:\n    image: ${project}:local\n`,
    stdio: ['pipe', 'pipe', 'inherit'],
  }).trim();
}

export function start(...options) {
  compose('up', '-d', '--wait', ...options);
  origin = 'http://' + compose('port', 'api', '3000');
}

before(() => start('--build'));
after(() => compose('down', '--volumes', '--rmi', 'all'));

async function request(method, path, status, { body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };

  if (token) headers.Authorization = 'Bearer ' + token;

  const response = await fetch(origin + path, {
    method, headers, body: typeof body === 'string' ? body : JSON.stringify(body),
  });

  assert.equal(response.status, status, method + ' ' + path);
  if (status === 204) {
    assert.equal(await response.text(), '');
    return;
  }

  return response.json();
}

export function profile() {
  const username = 'user_' + randomUUID().slice(0, 12);
  return { username, email: username + '@example.com', password: 'Test12345', name: 'Мар’яна' };
}

export const register = (body, status = 201) => request('POST', '/auth/register', status, { body });
export const login = ({ username, password }, status = 200) => request('POST', '/auth/login', status, { body: { username, password } });
export const refresh = (refreshToken, status = 200) => request('POST', '/auth/refresh', status, { body: { refreshToken } });
export const me = (token, status = 200) => request('GET', '/auth/me', status, { token });
export const logout = token => request('POST', '/auth/logout', 204, { token });

export function checkField(error, field) {
  assert.equal(error.message, 'Validation failed');
  assert.ok(error.details.some(issue => issue.path[0] === field), field);
}

const ads = '/announcements';
export const listing = { title: 'Продам ноутбук ASUS', description: 'Ноутбук у гарному стані', price: 18000, category: 'sale' };
export const create = (token, body = listing, status = 201) => request('POST', ads, status, { body, token });
export const detail = (id, status = 200) => request('GET', ads + '/' + id, status);
export const edit = (id, token, body, status = 200) => request('PATCH', ads + '/' + id, status, { body, token });
export const remove = (id, token, status = 204) => request('DELETE', ads + '/' + id, status, { token });
export const list = (query = {}, status = 200) => request('GET', ads + '?' + new URLSearchParams(query), status);
