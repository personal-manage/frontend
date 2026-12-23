import { expect, test } from '@playwright/test';

test('첫 화면이 열린다', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('통합 관리 프로그램');
  await expect(page.getByRole('heading', { name: '통합 관리 프로그램' })).toBeVisible();
});
