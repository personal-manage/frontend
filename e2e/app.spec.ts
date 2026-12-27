import { expect, test } from '@playwright/test';
import { giveTrades } from './journalForm';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/stocks/journals?*', (route) =>
    route.fulfill({ json: { items: [], total_count: 0 } }),
  );
  await page.route('**/api/stocks/trades?*', giveTrades());
});

test('첫 주소는 매매일지로 가고 메뉴에 지금 화면이 표시된다', async ({ page, baseURL }) => {
  const outside: string[] = [];
  page.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith(`${baseURL}/`) && !url.startsWith('data:')) outside.push(url);
  });

  await page.goto('/');
  await expect(page).toHaveURL('/stocks/journals');
  await expect(page).toHaveTitle('통합 관리 프로그램');
  await expect(page.getByRole('heading', { level: 1, name: '매매일지' })).toBeVisible();
  await expect(page.getByRole('link', { name: '매매일지' })).toHaveAttribute('aria-current', 'page');

  // 글꼴도 외부 주소가 아니라 앱에서 받는다.
  await page.evaluate(() => document.fonts.ready);
  const fonts = await page.evaluate(() =>
    [...document.fonts].filter((font) => font.status === 'loaded').map((font) => font.family),
  );
  expect(fonts.join()).toContain('Pretendard Variable');
  expect(outside).toEqual([]);
});

test('없는 주소에서도 메뉴가 남고 매매일지로 갈 수 있다', async ({ page }) => {
  await page.goto('/none/1');
  await expect(page.getByRole('heading', { name: '페이지를 찾을 수 없습니다' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: '메뉴' })).toBeVisible();
  await page.getByRole('link', { name: '매매일지로 이동' }).click();
  await expect(page).toHaveURL('/stocks/journals');
  await page.goBack();
  await page.getByRole('navigation', { name: '메뉴' }).getByRole('link', { name: '매매일지' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '매매일지' })).toBeVisible();
});

test('좁은 화면에서 키보드로 메뉴를 열고 닫는다', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/none');
  const open = page.getByRole('button', { name: '메뉴 열기' });
  const menu = page.getByRole('dialog', { name: '메뉴' });
  const link = menu.getByRole('link', { name: '매매일지' });

  await page.keyboard.press('Tab');
  await expect(open).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(open).toBeFocused();

  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(link).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/stocks/journals');
  await expect(menu).toBeHidden();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
