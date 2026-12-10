import { expect, type Page } from '@playwright/test';

export type E2eRole = 'ops_lead' | 'analyst' | 'viewer';

/**
 * Ensures the Playwright browser context has a valid authenticated session
 * under both local development and production RBAC semantics.
 */
export async function ensureAuthenticated(
  page: Page,
  role: E2eRole = 'ops_lead'
): Promise<void> {
  const statusRes = await page.request.get('/api/auth/session');
  expect(statusRes.ok()).toBe(true);
  const statusData = (await statusRes.json()) as {
    authenticated: boolean;
    passcodeRequired?: boolean;
  };

  if (statusData.authenticated) {
    return;
  }

  // Verify SessionAuthControl is visible & interactive at default 1280x720 viewport
  const signInButton = page.getByRole('button', { name: 'Sign In' });
  await expect(signInButton).toBeVisible();

  const passcode = process.env.DEMO_ACCESS_PASSCODE;
  const loginRes = await page.request.post('/api/auth/session', {
    data: {
      role,
      ...(passcode ? { passcode } : {}),
    },
  });

  if (!loginRes.ok()) {
    const body = await loginRes.text();
    throw new Error(
      `E2E session sign-in failed (${loginRes.status()}): ${body}. ` +
        'Ensure AUTH_SECRET (and DEMO_ACCESS_PASSCODE if configured) is set.'
    );
  }

  await page.reload({ waitUntil: 'domcontentloaded' });
}
