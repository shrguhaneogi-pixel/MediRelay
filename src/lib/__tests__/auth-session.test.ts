import { describe, expect, it } from 'vitest';
import {
  getSessionUser,
  SESSION_COOKIE_NAME,
  signSessionCookieValue,
  verifySessionCookieValue,
} from '@/lib/auth';
import { DELETE, POST } from '@/app/api/auth/session/route';

describe('HMAC-SHA256 session cookie auth', () => {
  it('signs and verifies valid session cookies and rejects tampered or expired tokens', async () => {
    const secret = 'test-auth-secret-32-bytes-minimum';
    const now = 1_700_000_000;
    const token = await signSessionCookieValue('analyst', secret, now);

    const verified = await verifySessionCookieValue(token, secret, now + 60);
    expect(verified?.role).toBe('analyst');

    const tampered = `${token.slice(0, -2)}xx`;
    expect(await verifySessionCookieValue(tampered, secret, now + 60)).toBeNull();

    const expired = await verifySessionCookieValue(
      token,
      secret,
      now + 60 * 60 * 25
    );
    expect(expired).toBeNull();
  });

  it('authenticates valid signed cookie in production and fails closed without one', async () => {
    const originalEnv = process.env.NODE_ENV;
    const originalSecret = process.env.AUTH_SECRET;
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    process.env.AUTH_SECRET = 'prod-secret-value';

    try {
      const unauthReq = new Request('http://localhost/api/scenarios');
      expect(await getSessionUser(unauthReq)).toBeNull();

      const cookieVal = await signSessionCookieValue('ops_lead', 'prod-secret-value');
      const authReq = new Request('http://localhost/api/scenarios', {
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(cookieVal)}`,
        },
      });
      const user = await getSessionUser(authReq);
      expect(user?.role).toBe('ops_lead');
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = originalEnv;
      if (originalSecret !== undefined) {
        process.env.AUTH_SECRET = originalSecret;
      } else {
        delete process.env.AUTH_SECRET;
      }
    }
  });

  it('enforces DEMO_ACCESS_PASSCODE when set and clears cookie on DELETE', async () => {
    const originalPasscode = process.env.DEMO_ACCESS_PASSCODE;
    process.env.DEMO_ACCESS_PASSCODE = 'relay-2026';

    try {
      const badReq = new Request('http://localhost/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'ops_lead', passcode: 'wrong' }),
      });
      const badRes = await POST(badReq);
      expect(badRes.status).toBe(403);

      const goodReq = new Request('http://localhost/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'analyst', passcode: 'relay-2026' }),
      });
      const goodRes = await POST(goodReq);
      expect(goodRes.status).toBe(200);
      expect(goodRes.headers.get('set-cookie')).toContain(SESSION_COOKIE_NAME);

      const delRes = await DELETE();
      expect(delRes.status).toBe(200);
      expect(delRes.headers.get('set-cookie')).toContain('Max-Age=0');
    } finally {
      if (originalPasscode !== undefined) {
        process.env.DEMO_ACCESS_PASSCODE = originalPasscode;
      } else {
        delete process.env.DEMO_ACCESS_PASSCODE;
      }
    }
  });
});
