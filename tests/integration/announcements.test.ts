import { randomUUID } from 'node:crypto';
import { describe, expect, it, beforeAll } from 'vitest';
import '../server';

import { type Session, checkField, create, detail, edit, list, listing, profile, register, remove } from '../support';

describe('Announcements', () => {
  let author: Session;
  beforeAll(async () => { author = await register(profile()); });

  it('creates an announcement owned by the authenticated user', async () => {
    const ad = await create(author.accessToken);
    expect(ad.user).toEqual(author.user);
    expect(ad).toMatchObject({ ...listing, imageUrl: null });
    expect(Date.parse(ad.createdAt) && Date.parse(ad.updatedAt)).toBeTruthy();
  });

  it('allows public list and detail reads with author information', async () => {
    const ad = await create(author.accessToken, { ...listing, title: 'Public ' + randomUUID() });
    expect(await detail(ad.id)).toEqual(ad);
    expect((await list({ search: ad.title })).data).toEqual([ad]);
  });

  it('requires authorization for create, patch and delete', async () => {
    const ad = await create(author.accessToken);
    await create(undefined, listing, 401);
    await edit(ad.id, undefined, { price: 5 }, 401);
    await remove(ad.id, undefined, 401);
  });

  it('identifies invalid announcement fields', async () => {
    const invalid: [string, unknown][] = [
      ['title', '1234'], ['title', 'a'.repeat(51)], ['description', '123456789'],
      ['price', 0], ['price', -1], ['price', '18000'], ['category', 'rent'],
    ];
    for (const [field, value] of invalid) {
      checkField(await create(author.accessToken, { ...listing, [field]: value }, 400), field);
    }
  });

  it('rejects author IDs supplied in the request body', async () => {
    const other = await register(profile());
    await create(author.accessToken, { ...listing, userId: other.user.id }, 400);
  });

  it('updates only the supplied field and modification time', async () => {
    const ad = await create(author.accessToken);
    const updated = await edit(ad.id, author.accessToken, { price: 16500 });
    expect(Date.parse(updated.updatedAt) > Date.parse(ad.updatedAt)).toBeTruthy();
    expect(updated).toEqual({ ...ad, price: 16500, updatedAt: updated.updatedAt });
  });

  it('rejects empty and invalid patches without changing the record', async () => {
    const ad = await create(author.accessToken);
    for (const body of [{}, { price: 0 }]) await edit(ad.id, author.accessToken, body, 400);
    expect(await detail(ad.id)).toEqual(ad);
  });

  it('denies another user permission to edit or delete', async () => {
    const ad = await create(author.accessToken);
    const other = await register(profile());
    expect((await edit(ad.id, other.accessToken, { price: 1 }, 403)).message).toBe('Access denied');
    expect((await remove(ad.id, other.accessToken, 403)).message).toBe('Access denied');
    expect(await detail(ad.id)).toEqual(ad);
  });

  it('deletes the owner’s record with an empty response', async () => {
    const ad = await create(author.accessToken);
    await remove(ad.id, author.accessToken);
    await detail(ad.id, 404);
  });

  it('distinguishes a malformed ID from a missing record', async () => {
    checkField(await detail('abc', 400), 'id');
    await detail(2147483647, 404);
  });
});
