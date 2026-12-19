import { randomUUID } from 'node:crypto';
import { describe, expect, it, beforeAll } from 'vitest';
import '../server';

import { type Announcement, checkField, create, list, listing, profile, register } from '../support';

describe('Search, ordering and pagination', () => {
  const records: Announcement[] = [];
  const search = 'ТЕСТНОУТ';

  beforeAll(async () => {
    const { accessToken } = await register(profile());
    for (let i = 1; i <= 11; i++) {
      const title = 'ТестНоутбук ' + String(i).padStart(2, '0');
      records.push(await create(accessToken, { ...listing, title }));
    }
    await create(accessToken, { ...listing, title: 'Тільки опис', description: 'ТестНоутбук у тексті опису' });
  });

  it('finds Ukrainian substrings across case and searches titles only', async () => {
    const first = await list({ search });
    const second = await list({ search, page: 2 });
    expect(first.pagination.total).toBe(11);
    expect([...first.data, ...second.data]).toEqual([...records].reverse());
  });

  it('returns ten and one distinct records with consistent metadata', async () => {
    const first = await list({ search, page: 1 });
    const second = await list({ search, page: 2 });
    expect(first.data.length).toBe(10);
    expect(second.data.length).toBe(1);
    expect(new Set([...first.data, ...second.data].map(ad => ad.id)).size).toBe(11);
    expect(first.pagination).toEqual({ page: 1, total: 11, totalPages: 2, perPage: 10 });
    expect(second.pagination).toEqual({ ...first.pagination, page: 2 });
  });

  it('defaults to newest and supports oldest first', async () => {
    const newest = await list({ search, sort: 'newest' });
    expect(await list({ search })).toEqual(newest);
    expect(newest.data).toEqual([...records].reverse().slice(0, 10));
    expect((await list({ search, sort: 'oldest' })).data).toEqual(records.slice(0, 10));
  });

  it('distinguishes an empty page from an empty search result', async () => {
    expect(await list({ search, page: 3 })).toEqual({
      data: [], pagination: { page: 3, total: 11, totalPages: 2, perPage: 10 },
    });
    expect(await list({ search: randomUUID() })).toEqual({
      data: [], pagination: { page: 1, total: 0, totalPages: 0, perPage: 10 },
    });
  });

  it('rejects invalid page and sort parameters', async () => {
    for (const page of ['0', '-1', 'abc']) checkField(await list({ page }, 400), 'page');
    checkField(await list({ sort: 'random' }, 400), 'sort');
  });
});
