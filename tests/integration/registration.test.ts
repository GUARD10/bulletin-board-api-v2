import { describe, expect, it } from 'vitest';
import '../auth-server';

import { type Session, checkField, login, me, profile, register } from '../support';

function checkSession(session: Session) {
  expect(session.accessToken && session.refreshToken).toBeTruthy();
  expect(session.user).not.toHaveProperty('password');
}

describe('Registration, login and profile', () => {
  it('registers two distinct users with token pairs and public profiles', async () => {
    const a = await register(profile());
    const b = await register(profile());

    checkSession(a);
    checkSession(b);
    expect(a.user.id).not.toBe(b.user.id);
  });

  it('rejects a duplicate username and a duplicate email independently', async () => {
    const existing = profile();
    await register(existing);

    for (const field of ['username', 'email'] as const) {
      const error = await register({ ...profile(), [field]: existing[field] }, 409);
      expect(error.message).toBe('Username or email already taken');
    }
  });

  it('identifies invalid registration fields', async () => {
    const invalid: [string, unknown][] = [
      ['username', 'ab'], ['username', 'a'.repeat(31)], ['username', 123],
      ['email', 'a@@l.com'], ['email', 'a@'], ['password', '12345'],
      ['name', 'A'], ['name', '12'], ['name', 'Іван2'], ['name', 'Іван٢'],
    ];

    for (const [field, value] of invalid) {
      checkField(await register({ ...profile(), [field]: value }, 400), field);
    }
  });

  it('accepts boundary lengths, numeric usernames and short valid email addresses', async () => {
    const user = await register({ username: '123', email: 'a@l.com', password: '123456', name: 'Ія' });
    expect(user.user.username).toBe('123');
  });

  it('distinguishes a trailing comma from three missing required fields', async () => {
    const malformed = await register('{"username":"tester_ab",}', 400);
    expect(malformed.message).toBe('Invalid JSON body');
    expect(malformed.details[0].message).toBeTruthy();

    const missing = await register({ username: 'tester_ab' }, 400);
    expect(missing.message).toBe('Validation failed');
    expect(missing.details.map(issue => issue.path[0]).sort()).toEqual(['email', 'name', 'password']);
  });

  it('signs in and issues a new token pair', async () => {
    const credentials = profile();
    const original = await register(credentials);
    const session = await login(credentials);

    checkSession(session);
    expect(session.user).toEqual(original.user);
    expect(session.accessToken).not.toBe(original.accessToken);
    expect(session.refreshToken).not.toBe(original.refreshToken);
  });

  it('returns the same error for an unknown username and a wrong password', async () => {
    const credentials = profile();
    await register(credentials);

    const wrong = await login({ ...credentials, password: 'wrong' }, 401);
    expect(wrong.message).toBe('Invalid credentials');
    expect(await login(profile(), 401)).toEqual(wrong);
  });

  it('returns the signed-in user with registration time', async () => {
    const session = await register(profile());
    const result = await me(session.accessToken);
    expect(Number.isFinite(Date.parse(result.createdAt))).toBeTruthy();
    expect(result).not.toHaveProperty("password");
    expect(result).toEqual({ ...session.user, createdAt: result.createdAt });
  });
});
