import { describe, expect, it } from 'vitest';
import '../auth-server';

import { login, logout, me, profile, refresh, register } from '../support';

describe('Session tokens and logout', () => {
  it('rejects missing, malformed and refresh tokens on /auth/me', async () => {
    const session = await register(profile());
    for (const token of [undefined, 'invalid', session.refreshToken]) await me(token, 401);
  });

  it('invalidates the registration refresh token on login', async () => {
    const credentials = profile();
    const session = await register(credentials);
    await login(credentials);
    await refresh(session.refreshToken, 401);
  });

  it('rotates both tokens and accepts the new access token', async () => {
    const session = await register(profile());
    const next = await refresh(session.refreshToken);
    expect(next.accessToken).not.toBe(session.accessToken);
    expect(next.refreshToken).not.toBe(session.refreshToken);
    expect((await me(next.accessToken)).id).toBe(session.user.id);
  });

  it('rejects a used refresh token and an access token on /auth/refresh', async () => {
    const session = await register(profile());
    const next = await refresh(session.refreshToken);
    await refresh(session.refreshToken, 401);
    await refresh(next.accessToken, 401);
  });

  it('logs out twice, revokes the session immediately and preserves a subsequent login', async () => {
    const credentials = profile();
    const original = await register(credentials);
    const session = await refresh(original.refreshToken);

    await me(session.accessToken);
    await logout(session.accessToken);
    await me(session.accessToken, 401);
    await me(original.accessToken, 401);
    await refresh(session.refreshToken, 401);
    await logout(session.accessToken);

    const current = await login(credentials);
    await logout(session.accessToken);
    await me(session.accessToken, 401);
    await me(current.accessToken);
  });
});
