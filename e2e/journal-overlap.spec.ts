import { expect, type Page, type Route, test } from '@playwright/test';
import {
  accept,
  dialog,
  fillStock,
  hold,
  LIST,
  mock,
  open,
  reject,
  returnToWindow,
  type Respond,
  save,
  summary,
  title,
} from './journalForm';

test.use({ timezoneId: 'Asia/Seoul' });

const listOf = (count: number) => ({
  items: Array.from({ length: count }, (_, i) => summary(i + 1)),
  total_count: count,
});

for (const [name, answer, count] of [
  ['성공', accept, 2],
  ['실패', reject(500), 1],
] satisfies [string, Respond, number][]) {
  test(`목록을 불러오는 동안 저장이 끝나도 새 목록이 나온다: 저장 ${name}`, async ({ page }) => {
    const saving = hold();
    const loading = hold();
    const lists: Route[] = [];
    const server = await mock(page, {
      save: async (route) => {
        await saving.gate;
        await answer(route);
      },
      // 첫 조회에는 저장한 일지가 아직 없다.
      list: async (route) => {
        lists.push(route);
        if (lists.length > 1) return route.fulfill({ json: listOf(count) });
        await loading.gate;
        return route.fulfill({ json: listOf(1) });
      },
    });
    // 목록을 본 적 없이 연다.
    await open(page);
    await title(page).fill('제목');
    await fillStock(page, 1, 'EX1');
    await save(page).click();
    await expect.poll(() => server.bodies.length).toBe(1);
    await page.getByRole('link', { name: '취소' }).click();
    await dialog(page).getByRole('button', { name: '나가기' }).click();
    await expect.poll(() => lists.length).toBe(1);

    const answered = page.waitForResponse((response) => response.request().method() === 'POST');
    saving.release();
    await answered;
    // 저장의 결과가 화면에 반영될 때까지 목록을 붙잡아 둔다.
    await page.waitForTimeout(200);
    await expect(page.getByText('화면을 불러오지 못했습니다')).toHaveCount(0);
    loading.release();
    await expect(page.getByText(`전체 ${count}건`)).toBeVisible();
    await expect(page).toHaveURL(LIST);
  });
}

const journal = (over: Record<string, unknown> = {}) => ({
  journal_id: '7',
  title: '처음 제목',
  currency_code: 'KRW',
  content: null,
  total_realized_pnl: null,
  stocks: [
    {
      stock_code: 'EX1',
      stock_name: null,
      content: null,
      bought_at: '2026-01-05T09:10:00+09:00',
      sold_at: null,
      buy_quantity: '10',
      buy_price: null,
      sell_price: null,
      realized_pnl: null,
      holding_days: null,
      plan_followed: null,
      mistake_type_codes: [],
      trade_id: null,
      chart_interval: null,
      chart_lines: [],
      chart_editable: true,
    },
  ],
  created_by: 'sample-user',
  created_at: '2026-01-02T20:00:00+09:00',
  updated_by: null,
  updated_at: null,
  ...over,
});
const FIRST = journal();
const SECOND = journal({ title: '고친 제목', updated_at: '2026-01-10T12:00:31.000001+09:00' });

/** 수정을 저장하고, 끝나기 전에 취소를 눌러 나간다. */
async function leaveWhileSaving(page: Page, server: { bodies: unknown[] }) {
  await page.goto(`${LIST}/7/edit`);
  await title(page).fill('고친 제목');
  await save(page).click();
  await expect.poll(() => server.bodies.length).toBe(1);
  await page.getByRole('link', { name: '취소' }).click();
  await dialog(page).getByRole('button', { name: '나가기' }).click();
  await expect(page.getByRole('heading', { name: '처음 제목' })).toBeVisible();
}
const release = async (page: Page, saving: { release: () => void }) => {
  const answered = page.waitForResponse((response) => response.request().method() === 'PUT');
  saving.release();
  await answered;
  await page.waitForTimeout(200);
};

for (const [name, answer, last] of [
  ['성공', (route) => route.fulfill({ json: SECOND }), SECOND],
  ['실패', reject(500), FIRST],
] satisfies [string, Respond, typeof FIRST][]) {
  test(`수정을 저장하는 동안 연 상세와 목록도 새 값이 된다: 저장 ${name}`, async ({ page }) => {
    const saving = hold();
    const loading = hold();
    let lists = 0;
    const server = await mock(page, {
      detail: (route) => route.fulfill({ json: FIRST }),
      save: async (route) => {
        await saving.gate;
        await answer(route);
      },
      list: async (route) => {
        lists += 1;
        if (lists === 1) await loading.gate;
        const item = { ...summary(7), title: lists === 1 ? '처음 제목' : last.title };
        await route.fulfill({ json: { items: [item], total_count: 1 } });
      },
    });
    await leaveWhileSaving(page, server);
    server.detail = (route) => route.fulfill({ json: last });
    await page.getByRole('link', { name: '목록', exact: true }).click();
    await expect.poll(() => lists).toBe(1);
    await release(page, saving);
    loading.release();
    await expect(page.getByRole('link', { name: last.title })).toBeVisible();
    await expect.poll(() => lists).toBe(2);
    await expect(page.getByText('화면을 불러오지 못했습니다')).toHaveCount(0);
    await page.getByRole('link', { name: last.title }).click();
    await expect(page.getByRole('heading', { name: last.title })).toBeVisible();
  });
}

test('저장보다 늦게 온 예전 상세가 고친 상세를 덮지 않는다', async ({ page }) => {
  const saving = hold();
  const loading = hold();
  let reads = 0;
  const server = await mock(page, {
    save: async (route) => {
      await saving.gate;
      await route.fulfill({ json: SECOND });
    },
  });
  // 폼을 여는 조회 뒤의 두 번째 조회는 저장 전에 떠나 저장 뒤에 도착한다.
  server.detail = async (route) => {
    reads += 1;
    if (reads === 2) await loading.gate;
    await route.fulfill({ json: reads <= 2 ? FIRST : SECOND }).catch(() => {});
  };
  await leaveWhileSaving(page, server);
  await returnToWindow(page);
  await expect.poll(() => reads).toBe(2);
  await release(page, saving);
  loading.release();
  await page.waitForTimeout(300);
  await expect(page.getByRole('heading', { name: '고친 제목' })).toBeVisible();
});

test('앞서 누른 저장이 뒤늦게 끝나도 다시 연 폼은 처음 받은 수정일시를 보낸다', async ({ page }) => {
  const saving = hold();
  const server = await mock(page, {
    detail: (route) => route.fulfill({ json: FIRST }),
    save: async (route) => {
      await saving.gate;
      await route.fulfill({ json: SECOND });
    },
  });
  await leaveWhileSaving(page, server);
  await page.getByRole('link', { name: '수정', exact: true }).click();
  await expect(title(page)).toHaveValue('처음 제목');
  await release(page, saving);
  await title(page).fill('두 번째로 고친 제목');
  server.save = reject(409);
  await save(page).click();
  await expect(page.getByRole('alert')).toContainText('이 일지가 그 사이 바뀌었습니다');
  await expect(title(page)).toHaveValue('두 번째로 고친 제목');
  expect(server.bodies.at(-1)).toMatchObject({ updated_at: null });
});
