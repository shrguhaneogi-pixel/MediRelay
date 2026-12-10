import { expect, test } from '@playwright/test';

test('one-click sample surge dataset load, audit trail drawer, and responsive viewport bounds', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');

  // One-click sample surge dataset load
  await page.getByRole('button', { name: 'Upload Dataset' }).click();
  const uploadDialog = page.getByRole('dialog', {
    name: 'Upload Facility Inventory Dataset',
  });
  await expect(uploadDialog).toBeVisible();

  await uploadDialog
    .getByRole('button', { name: 'Load Sample Surge Dataset' })
    .click();
  await expect(uploadDialog).toBeHidden();
  await expect(
    page.getByText('Loaded dataset "Regional Surge Sample (5 Facilities)" (5 facilities).')
  ).toBeVisible();

  // Audit Trail Drawer renders runtime mode badges and recent events
  await page
    .getByRole('button', { name: 'Open audit trail and runtime status' })
    .click();
  const auditDialog = page.getByRole('dialog', {
    name: 'System Audit Trail & Runtime Status',
  });
  await expect(auditDialog).toBeVisible();
  await expect(auditDialog.getByText(/Storage:/)).toBeVisible();
  await expect(auditDialog.getByText(/Rate Limit:/)).toBeVisible();
  await expect(auditDialog.getByText(/Alerts:/)).toBeVisible();

  // Escape closes the drawer
  await page.keyboard.press('Escape');
  await expect(auditDialog).toBeHidden();

  // Zero horizontal overflow on desktop (1280x800) and mobile (390x844)
  const desktopOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(desktopOverflow).toBe(false);

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(mobileOverflow).toBe(false);
});
