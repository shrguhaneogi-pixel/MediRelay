import { expect, test } from '@playwright/test';

test('critical path: baseline facilities, stress test, brief generation, and handoff export', async ({
  page,
}) => {
  await page.goto('/');

  await expect(page.getByText('Facility A').first()).toBeVisible();
  await expect(page.getByText('Facility B').first()).toBeVisible();
  await expect(page.getByText('Facility C').first()).toBeVisible();

  await page.getByRole('button', { name: 'Stress Test' }).click();
  await page
    .getByRole('button', { name: 'Supplier Port Delay (+5d Lead Time)' })
    .click();

  await expect(page.getByText('Baseline vs. Stressed Delta:')).toBeVisible();

  await page.route('**/api/brief', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        executiveSummary:
          'Mocked E2E brief confirming port-delay stress impact across FAC-A, FAC-B, and FAC-C.',
        rootCauses: [],
        recommendedActions: [
          {
            priority: 'immediate',
            action: 'Approve FEFO transfer from FAC-B to FAC-A.',
            tradeOff: 'Preserves donor safety stock.',
          },
        ],
        alternativeStrategies: [],
        operationalNotes: [],
        authorizationNotice: 'Requires regional pharmacist sign-off.',
        source: 'deterministic_fallback',
      }),
    });
  });

  await page.getByRole('button', { name: 'Generate Decision Brief' }).click();
  await expect(
    page.getByText(
      'Mocked E2E brief confirming port-delay stress impact across FAC-A, FAC-B, and FAC-C.'
    )
  ).toBeVisible();

  await page.getByRole('button', { name: 'Export Handoff' }).click();
  const modal = page.getByRole('dialog', {
    name: 'Export Clinical Shift Handoff',
  });
  await expect(modal).toBeVisible();
  await expect(
    modal.getByText('# MediRelay AI — Clinical Shift Handoff Report')
  ).toBeVisible();

  const [mdDownload] = await Promise.all([
    page.waitForEvent('download'),
    modal.getByRole('button', { name: '.md Handoff' }).click(),
  ]);
  expect(mdDownload.suggestedFilename()).toBe('medirelay-shift-handoff.md');

  const [csvDownload] = await Promise.all([
    page.waitForEvent('download'),
    modal.getByRole('button', { name: '.csv Queue' }).click(),
  ]);
  expect(csvDownload.suggestedFilename()).toBe('medirelay-action-queue.csv');
});
