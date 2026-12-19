import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { before, describe, it } from 'node:test';

import { checkField, create, list, listing, profile, register } from './support.mjs';

describe('Search, ordering and pagination', () => {
  const records = [];
  const search = 'ТЕСТНОУТ';

  before(async () => {
    const { accessToken } = await register(profile());
    for (let i = 1; i <= 11; i++) {
      const title = 'ТестНоутбук ' + String(i).padStart(2, '0');
      records.push(await create(accessToken, { ...listing, title }));
    }
    await create(accessToken, { ...listing, title: 'Тільки опис', description: 'ТестНоутбук у тексті опису' });
  });

  it('22 finds Ukrainian substrings across case and searches titles only', async () => {
    const first = await list({ search });
    const second = await list({ search, page: 2 });
    assert.equal(first.pagination.total, 11);
    assert.deepEqual([...first.data, ...second.data], [...records].reverse());
  });

  it('23 returns ten and one distinct records with consistent metadata', async () => {
    const first = await list({ search, page: 1 });
    const second = await list({ search, page: 2 });
    assert.equal(first.data.length, 10);
    assert.equal(second.data.length, 1);
    assert.equal(new Set([...first.data, ...second.data].map(ad => ad.id)).size, 11);
    assert.deepEqual(first.pagination, { page: 1, total: 11, totalPages: 2, perPage: 10 });
    assert.deepEqual(second.pagination, { ...first.pagination, page: 2 });
  });

  it('24 defaults to newest and supports oldest first', async () => {
    const newest = await list({ search, sort: 'newest' });
    assert.deepEqual(await list({ search }), newest);
    assert.deepEqual(newest.data, [...records].reverse().slice(0, 10));
    assert.deepEqual((await list({ search, sort: 'oldest' })).data, records.slice(0, 10));
  });

  it('25 distinguishes an empty page from an empty search result', async () => {
    assert.deepEqual(await list({ search, page: 3 }), {
      data: [], pagination: { page: 3, total: 11, totalPages: 2, perPage: 10 },
    });
    assert.deepEqual(await list({ search: randomUUID() }), {
      data: [], pagination: { page: 1, total: 0, totalPages: 0, perPage: 10 },
    });
  });

  it('26 rejects invalid page and sort parameters', async () => {
    for (const page of ['0', '-1', 'abc']) checkField(await list({ page }, 400), 'page');
    checkField(await list({ sort: 'random' }, 400), 'sort');
  });
});
