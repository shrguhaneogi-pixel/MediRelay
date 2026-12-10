import { expect, test } from '@playwright/test';
import { ensureAuthenticated } from './helpers/auth';

test('dataset ingestion: valid CSV recalculates dashboard and malformed CSV shows 422 row errors', async ({
  page,
}) => {
  await page.goto('/');
  await ensureAuthenticated(page, 'ops_lead');

  await page.getByRole('button', { name: 'Upload Dataset' }).click();
  const dialog = page.getByRole('dialog', {
    name: 'Upload Facility Inventory Dataset',
  });
  await expect(dialog).toBeVisible();

  const malformedCsv = [
    'facilityId,name,currentStock,dailyDemand,leadTimeDays,expiryDays,coldChainRequired',
    'FAC-X,Bad Clinic,-50,10,5,30,false',
  ].join('\n');

  await dialog.locator('#dataset-raw-textarea').fill(malformedCsv);

  const [badResponse] = await Promise.all([
    page.waitForResponse(
      (res) => res.url().includes('/api/datasets') && res.request().method() === 'POST'
    ),
    dialog.getByRole('button', { name: 'Ingest & Recalculate' }).click(),
  ]);
  expect(badResponse.status()).toBe(422);
  const alertBox = dialog.getByRole('alert');
  await expect(alertBox).toBeVisible();
  await expect(alertBox.getByRole('cell', { name: 'currentStock', exact: true })).toBeVisible();

  const validCsv = [
    'facilityId,name,currentStock,dailyDemand,leadTimeDays,expiryDays,coldChainRequired',
    'FAC-N1,North Custom Hub,500,20,6,45,false',
    'FAC-S1,South Custom Clinic,20,25,8,30,false',
  ].join('\n');

  await dialog.locator('#dataset-name-input').fill('E2E Custom Feed');
  await dialog.locator('#dataset-raw-textarea').fill(validCsv);

  const [goodResponse] = await Promise.all([
    page.waitForResponse(
      (res) => res.url().includes('/api/datasets') && res.request().method() === 'POST'
    ),
    dialog.getByRole('button', { name: 'Ingest & Recalculate' }).click(),
  ]);
  expect(goodResponse.status()).toBe(201);

  await expect(dialog).toBeHidden();
  await expect(
    page.getByText('Loaded dataset "E2E Custom Feed" (2 facilities).')
  ).toBeVisible();
  await expect(page.getByText('500 u').first()).toBeVisible();
});
