import assert from 'node:assert/strict';
import { it } from 'node:test';

import { compose, create, detail, login, origin, profile, register, start } from './support.mjs';

it('27 preserves the user and announcement when the container is recreated', async () => {
  const credentials = profile();
  const session = await register(credentials);
  const ad = await create(session.accessToken);
  assert.deepEqual(await detail(ad.id), ad);

  const originalContainer = compose('ps', '-q', 'api');
  compose('down');
  start();

  assert.notEqual(compose('ps', '-q', 'api'), originalContainer);
  assert.deepEqual(await detail(ad.id), ad);
  assert.deepEqual((await login(credentials)).user, session.user);
  const docs = await fetch(origin + '/api-docs/');
  assert.equal(docs.status, 200);
  assert.match(await docs.text(), /swagger-ui/);
});
