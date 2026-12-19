import { vi } from 'vitest';
import './server';

// Exercise long auth flows without exhausting the IP limit tested in security.test.ts.
vi.mock('express-rate-limit', async importOriginal => {
  const { rateLimit } = await importOriginal<typeof import('express-rate-limit')>();
  return { rateLimit: (options: Parameters<typeof rateLimit>[0]) => rateLimit({ ...options, limit: 100 }) };
});
