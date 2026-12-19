import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { checkField, login, me, profile, register } from './support.mjs';

function checkSession(session) {
  assert.ok(session.accessToken && session.refreshToken);
  assert.ok(!('password' in session.user));
}

describe('Registration, login and profile', () => {
  it('01 registers two distinct users with token pairs and public profiles', async () => {
    const a = await register(profile());
    const b = await register(profile());

    checkSession(a);
    checkSession(b);
    assert.notEqual(a.user.id, b.user.id);
  });

  it('02 rejects a duplicate username and a duplicate email independently', async () => {
    const existing = profile();
    await register(existing);

    for (const field of ['username', 'email']) {
      const error = await register({ ...profile(), [field]: existing[field] }, 409);
      assert.equal(error.message, 'Username or email already taken');
    }
  });

  it('03 identifies invalid registration fields', async () => {
    const invalid = [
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
    assert.equal(user.user.username, '123');
  });

  it('distinguishes a trailing comma from three missing required fields', async () => {
    const malformed = await register('{"username":"tester_ab",}', 400);
    assert.equal(malformed.message, 'Invalid JSON body');
    assert.ok(malformed.details[0].message);

    const missing = await register({ username: 'tester_ab' }, 400);
    assert.equal(missing.message, 'Validation failed');
    assert.deepEqual(missing.details.map(issue => issue.path[0]).sort(), ['email', 'name', 'password']);
  });

  it('04 signs in and issues a new token pair', async () => {
    const credentials = profile();
    const original = await register(credentials);
    const session = await login(credentials);

    checkSession(session);
    assert.deepEqual(session.user, original.user);
    assert.notEqual(session.accessToken, original.accessToken);
    assert.notEqual(session.refreshToken, original.refreshToken);
  });

  it('05 returns the same error for an unknown username and a wrong password', async () => {
    const credentials = profile();
    await register(credentials);

    const wrong = await login({ ...credentials, password: 'wrong' }, 401);
    assert.equal(wrong.message, 'Invalid credentials');
    assert.deepEqual(await login(profile(), 401), wrong);
  });

  it('06 returns the signed-in user with registration time', async () => {
    const session = await register(profile());
    const result = await me(session.accessToken);
    assert.ok(Number.isFinite(Date.parse(result.createdAt)));
    assert.deepEqual(result, { ...session.user, createdAt: result.createdAt });
  });
});
