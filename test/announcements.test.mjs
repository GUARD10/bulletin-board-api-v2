import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { before, describe, it } from 'node:test';

import { checkField, create, detail, edit, list, listing, profile, register, remove } from './support.mjs';

describe('Announcements', () => {
  let author;
  before(async () => { author = await register(profile()); });

  it('12 creates an announcement owned by the authenticated user', async () => {
    const ad = await create(author.accessToken);
    assert.deepEqual(ad.user, author.user);
    for (const key of Object.keys(listing)) assert.equal(ad[key], listing[key]);
    assert.ok(Date.parse(ad.createdAt) && Date.parse(ad.updatedAt));
  });

  it('13 allows public list and detail reads with author information', async () => {
    const ad = await create(author.accessToken, { ...listing, title: 'Public ' + randomUUID() });
    assert.deepEqual(await detail(ad.id), ad);
    assert.deepEqual((await list({ search: ad.title })).data, [ad]);
  });

  it('14 requires authorization for create, patch and delete', async () => {
    const ad = await create(author.accessToken);
    await create(undefined, listing, 401);
    await edit(ad.id, undefined, { price: 5 }, 401);
    await remove(ad.id, undefined, 401);
  });

  it('15 identifies invalid announcement fields', async () => {
    const invalid = [
      ['title', '1234'], ['title', 'a'.repeat(51)], ['description', '123456789'],
      ['price', 0], ['price', -1], ['price', '18000'], ['category', 'rent'],
    ];
    for (const [field, value] of invalid) {
      checkField(await create(author.accessToken, { ...listing, [field]: value }, 400), field);
    }
  });

  it('16 rejects author IDs supplied in the request body', async () => {
    const other = await register(profile());
    await create(author.accessToken, { ...listing, userId: other.user.id }, 400);
  });

  it('17 updates only the supplied field and modification time', async () => {
    const ad = await create(author.accessToken);
    const updated = await edit(ad.id, author.accessToken, { price: 16500 });
    assert.ok(Date.parse(updated.updatedAt) > Date.parse(ad.updatedAt));
    assert.deepEqual(updated, { ...ad, price: 16500, updatedAt: updated.updatedAt });
  });

  it('18 rejects empty and invalid patches without changing the record', async () => {
    const ad = await create(author.accessToken);
    for (const body of [{}, { price: 0 }]) await edit(ad.id, author.accessToken, body, 400);
    assert.deepEqual(await detail(ad.id), ad);
  });

  it('19 denies another user permission to edit or delete', async () => {
    const ad = await create(author.accessToken);
    const other = await register(profile());
    assert.equal((await edit(ad.id, other.accessToken, { price: 1 }, 403)).message, 'Access denied');
    assert.equal((await remove(ad.id, other.accessToken, 403)).message, 'Access denied');
    assert.deepEqual(await detail(ad.id), ad);
  });

  it('20 deletes the owner’s record with an empty response', async () => {
    const ad = await create(author.accessToken);
    await remove(ad.id, author.accessToken);
    await detail(ad.id, 404);
  });

  it('21 distinguishes a malformed ID from a missing record', async () => {
    checkField(await detail('abc', 400), 'id');
    await detail(2147483647, 404);
  });
});
