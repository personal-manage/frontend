import { expect, type Locator, type Page } from '@playwright/test';
import { dialog, LIST, save, title } from './journalForm';

// 만든 값이며 실제 거래가 아니다.
export const trade = (id: number, over: Record<string, unknown> = {}) => ({
  trade_id: String(id),
  stock_code: `EX${id}`,
  stock_name: `예시종목 ${id}`,
  bought_at: '2026-01-05T09:20:42.512345+09:00',
  sold_at: '2026-01-05T14:10:00+09:00',
  buy_quantity: '10',
  sell_quantity: '10',
  buy_price: '10000.0000',
  sell_price: '10250.5000',
  realized_pnl: null,
  ...over,
});
export const SOURCE = { source: '예시 출처', as_of: '2026-01-09T20:30:00+09:00' };

export const picker = (page: Page) => page.getByRole('region', { name: '매매 내역', exact: true });
export const rows = (page: Page) => picker(page).getByRole('table').locator('tbody tr');
export const action = (row: Locator) => row.getByRole('button');
export const load = (page: Page, n: number) => action(rows(page).nth(n - 1)).click();
export const press = (page: Page, name: string) =>
  dialog(page).getByRole('button', { name, exact: true }).click();
export const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
/** 저장하고, 마지막에 보낸 종목들을 돌려준다. */
export async function saveAll(page: Page, server: { bodies: { stocks: unknown[] }[] }) {
  await title(page).fill('예시 일지');
  await save(page).click();
  await expect(page).toHaveURL(`${LIST}/7`);
  return server.bodies.at(-1)?.stocks;
}
