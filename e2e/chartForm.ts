import { expect, type Page } from '@playwright/test';
import { page as candlePage } from './candles';
import { field, LIST, type Respond, stock, title } from './journalForm';

export const DETAIL = `${LIST}/7`;
export const EDIT = `${DETAIL}/edit`;
export const DAILY = '일봉';

// 만든 값이며 실제 거래가 아니다.
export const LINES = [
  { type: 'horizontal', price: '10000.0' },
  {
    type: 'trend',
    points: [
      { time: '2026-01-05T00:00:00Z', price: '9900.5000' },
      { time: '2026-01-07T09:00:00+09:00', price: '10100' },
    ],
  },
];
export const base = {
  stock_name: '예시종목 가',
  content: null,
  bought_at: '2026-01-05T09:10:00+09:00',
  sold_at: '2026-01-07T10:00:00+09:00',
  buy_quantity: '10',
  buy_price: null,
  sell_price: null,
  realized_pnl: null,
  holding_days: 2,
  plan_followed: null,
  mistake_type_codes: [],
  trade_id: null,
  chart_interval: '1h',
  chart_lines: LINES,
  chart_editable: true,
};
export const open1 = { ...base, stock_code: 'EX0001' };
export const locked = { ...open1, chart_editable: false };
export const other = {
  ...base,
  stock_code: 'EX0002',
  stock_name: null,
  chart_interval: null,
  chart_lines: [],
};

export const give =
  (...stocks: Record<string, unknown>[]): Respond =>
  (route) =>
    route.fulfill({
      json: {
        journal_id: '7',
        title: '예시 일지',
        currency_code: 'KRW',
        content: null,
        total_realized_pnl: null,
        stocks,
        created_by: 'sample-user',
        created_at: '2026-01-07T20:00:00+09:00',
        updated_by: null,
        updated_at: null,
      },
    });

/** 이름이 있는 봉을 돌려주고, 보낸 조회를 모은다. */
export function market() {
  const asked: URLSearchParams[] = [];
  const answer: Respond = (route) => {
    const url = route.request().url();
    const query = new URL(url).searchParams;
    asked.push(query);
    return route.fulfill({
      json: { ...candlePage(url), stock_name: `이름 ${query.get('stock_code')}` },
    });
  };
  return { asked, answer };
}

export const openEdit = async (page: Page) => {
  await page.goto(EDIT);
  await expect(title(page)).toHaveValue('예시 일지');
};
export const chart = (page: Page, n: number) => stock(page, n).getByRole('group', { name: '차트' });
export const canvas = (page: Page, n: number) => chart(page, n).getByRole('img', { name: / 차트\. / });
export const interval = (page: Page, n: number, name: string) =>
  chart(page, n).getByRole('button', { name, exact: true });
export const code = (page: Page, n: number) => field(page, n, '종목코드');
export const enterCode = async (page: Page, n: number, value: string) => {
  await code(page, n).fill(value);
  await code(page, n).press('Tab');
};
export const picked = ({ chart_interval, chart_lines }: Record<string, unknown> = {}) => ({
  chart_interval,
  chart_lines,
});
export const NONE = { chart_interval: null, chart_lines: [] };
