import { expect, it } from 'vitest';
import { issueAccessToken, issueRefreshToken, verifiedPayload } from '../../src/tokens';

it('binds access tokens to the user and session', () => {
  expect(verifiedPayload(issueAccessToken(7, 12), 'access')).toMatchObject({ sub: '7', sessionId: 12 });
});

it('rejects tokens used for the wrong purpose', () => {
  expect(verifiedPayload(issueRefreshToken(7), 'access')).toBeUndefined();
  expect(verifiedPayload(issueAccessToken(7, 12), 'refresh')).toBeUndefined();
});

it('issues distinct refresh tokens for the same user', () => {
  expect(issueRefreshToken(7)).not.toBe(issueRefreshToken(7));
});
