import { expect, test } from '@playwright/test';
import { ensureAuthenticated } from './helpers/auth';

test('scenario persistence, history drawer, and read-only shared permalink', async ({
  page,
}) => {
  await page.goto('/');
  await ensureAuthenticated(page, 'ops_lead');

  await page.getByRole('button', { name: 'Save Scenario' }).click();
  const saveDialog = page.getByRole('dialog', {
    name: 'Save Scenario Snapshot',
  });
  await expect(saveDialog).toBeVisible();
  await saveDialog
    .locator('#save-scenario-title')
    .fill('E2E Shared Continuity Snapshot');

  const [saveResponse] = await Promise.all([
    page.waitForResponse(
      (res) =>
        res.url().includes('/api/scenarios') && res.request().method() === 'POST'
    ),
    saveDialog.getByRole('button', { name: 'Save Snapshot' }).click(),
  ]);
  expect(saveResponse.status()).toBe(201);
  const { scenario } = (await saveResponse.json()) as {
    scenario: { slug: string };
  };
  await expect(saveDialog).toBeHidden();

  await page.getByRole('button', { name: 'History' }).click();
  const historyDrawer = page.getByRole('dialog', {
    name: 'Saved Scenario History',
  });
  await expect(historyDrawer).toBeVisible();
  await expect(
    historyDrawer.getByText('E2E Shared Continuity Snapshot')
  ).toBeVisible();

  await historyDrawer.getByRole('button', { name: 'Copy Share Link' }).first().click();

  await page.goto(`/scenarios/${scenario.slug}`);
  await expect(page.getByText('Shared Snapshot')).toBeVisible();
  await expect(
    page.getByText('E2E Shared Continuity Snapshot').first()
  ).toBeVisible();

  // Read-only mode: mutating controls should not be rendered
  await expect(
    page.getByRole('button', { name: 'Upload Dataset' })
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Save Scenario' })
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Generate Decision Brief' })
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Export Handoff' })
  ).toBeVisible();
});
