import { beforeEach, describe, expect, it } from 'vitest';
import {
  checkRateLimit,
  resetInMemoryRateLimit,
} from '@/lib/rate-limit';

describe('sliding-window rate limiter', () => {
  beforeEach(() => {
    resetInMemoryRateLimit();
  });

  it('enforces the 10 requests per 60s window and resets after window elapses', async () => {
    const baseTime = 1_700_000_000_000;
    const key = 'user:ops-1';

    for (let i = 0; i < 10; i++) {
      const res = await checkRateLimit(key, {
        limit: 10,
        windowMs: 60_000,
        now: baseTime + i * 100,
      });
      expect(res.allowed).toBe(true);
      expect(res.remaining).toBe(10 - (i + 1));
    }

    const blocked = await checkRateLimit(key, {
      limit: 10,
      windowMs: 60_000,
      now: baseTime + 2_000,
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.resetAt).toBe(baseTime + 60_000);

    const afterReset = await checkRateLimit(key, {
      limit: 10,
      windowMs: 60_000,
      now: baseTime + 61_000,
    });
    expect(afterReset.allowed).toBe(true);
    expect(afterReset.remaining).toBe(9);
  });
});
