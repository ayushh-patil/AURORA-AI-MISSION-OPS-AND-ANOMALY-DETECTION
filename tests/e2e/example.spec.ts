import { test, expect } from '@playwright/test';

test('has title and header', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/ASTRA/);
  await expect(page.locator('h1')).toContainText('ASTRA');
});
