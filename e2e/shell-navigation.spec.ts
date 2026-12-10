import { expect, test } from '@playwright/test';

test('phase 1 shell: collapsible sidebar, facility filter, alerts outside-click, command palette, and mobile drawer', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');

  // 1. Sidebar collapse keeps accessible labels on nav and facility buttons
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expect(
    page.getByRole('button', { name: 'Expand sidebar' })
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'FEFO Expiry Ledger' })
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /FAC-A — Facility A/ })
  ).toBeVisible();
  await page.getByRole('button', { name: 'Expand sidebar' }).click();

  // 2. Facility selector filters displayed facility columns & updates scoped view banner
  const facilitySelect = page.getByLabel('Facility selector');
  await facilitySelect.selectOption('FAC-A');
  await expect(page.getByText('Scoped View:')).toBeVisible();
  const matrixTable = page.locator('table').first();
  await expect(
    matrixTable.getByRole('columnheader', { name: 'FAC-A' })
  ).toBeVisible();
  await expect(
    matrixTable.getByRole('columnheader', { name: 'FAC-B' })
  ).toHaveCount(0);

  await page.getByRole('button', { name: 'Clear Filter' }).click();
  await expect(
    matrixTable.getByRole('columnheader', { name: 'FAC-B' })
  ).toBeVisible();

  // 3. Clinical telemetry alerts popover opens and closes on outside click
  const alertsButton = page.getByRole('button', {
    name: 'Clinical alerts and notifications',
  });
  await alertsButton.click();
  const alertsRegion = page.getByRole('region', {
    name: 'Active clinical alerts',
  });
  await expect(alertsRegion).toBeVisible();
  await expect(alertsRegion.getByText('Critical Stockout Pairs')).toBeVisible();

  await page.locator('main').click({ position: { x: 10, y: 10 } });
  await expect(alertsRegion).toBeHidden();

  // 4. Command palette keyboard navigation, medicine focus, and focus restoration
  const searchButton = page.getByRole('button', {
    name: 'Search commands, facilities, and medicines',
  });
  await searchButton.click();
  const palette = page.getByRole('dialog', { name: 'Global command palette' });
  await expect(palette).toBeVisible();

  const searchInput = palette.getByRole('combobox');
  await expect(searchInput).toBeFocused();
  await searchInput.press('ArrowDown');
  const activeId = await searchInput.getAttribute('aria-activedescendant');
  expect(activeId).toBeTruthy();

  await searchInput.fill('Amoxicillin');
  await searchInput.press('Enter');
  await expect(palette).toBeHidden();
  await expect(page.getByText('Focused Medicine:')).toBeVisible();
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(page.getByText('Focused Medicine:')).toHaveCount(0);

  // Escape closes palette and restores focus to trigger
  await searchButton.click();
  await expect(palette).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(palette).toBeHidden();
  await expect(searchButton).toBeFocused();

  // 5. Mobile drawer opens without duplicate slider IDs and zero horizontal overflow
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open navigation sidebar' }).click();
  const mobileNav = page.getByRole('dialog', { name: 'Mobile navigation' });
  await expect(mobileNav).toBeVisible();
  await expect(page.locator('#demand-multiplier-slider')).toHaveCount(1);
  await expect(page.locator('#demand-multiplier-slider-mobile')).toHaveCount(1);

  await mobileNav
    .getByRole('button', { name: 'Close navigation sidebar' })
    .click();
  await expect(mobileNav).toBeHidden();

  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(mobileOverflow).toBe(false);
});
