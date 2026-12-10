import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/health/route';

describe('GET /api/health', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns 200 OK with service status and aiConfigured boolean', async () => {
    const originalKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;

    const resUnconfigured = await GET();
    expect(resUnconfigured.status).toBe(200);
    const body1 = (await resUnconfigured.json()) as {
      status: string;
      service: string;
      aiConfigured: boolean;
      authenticated: boolean;
    };
    expect(body1.status).toBe('ok');
    expect(body1.service).toBe('medirelay-ai');
    expect(body1.aiConfigured).toBe(false);
    expect(body1.authenticated).toBe(true);

    process.env.GOOGLE_GENERATIVE_AI_API_KEY = 'test-key';
    const resConfigured = await GET();
    const body2 = (await resConfigured.json()) as { aiConfigured: boolean };
    expect(body2.aiConfigured).toBe(true);

    vi.stubEnv('NODE_ENV', 'production');
    const resProd = await GET(new Request('https://medirelay.example/api/health'));
    const body3 = (await resProd.json()) as { authenticated: boolean };
    expect(body3.authenticated).toBe(false);

    if (originalKey !== undefined) {
      process.env.GOOGLE_GENERATIVE_AI_API_KEY = originalKey;
    } else {
      delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    }
  });
});
