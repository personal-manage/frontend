import { expect, type Page, test } from '@playwright/test';
import { give, open1, openEdit, other } from './chartForm';
import {
  giveTrades,
  hold,
  LIST,
  mock,
  NEW,
  open,
  openFromList,
  reject,
  removeButton,
  type Respond,
  save,
  summary,
  title,
} from './journalForm';
import { load, overflow, press, rows, saveAll, SOURCE, trade } from './tradeForm';

test.use({ timezoneId: 'Asia/Seoul' });

const notice = (page: Page) => page.getByRole('status').filter({ hasText: '매매가' });
const nothing: Respond = (route) => route.fulfill({ json: { items: [], total_count: 0 } });
const many: Respond = (route) => {
  const at = Number(new URL(route.request().url()).searchParams.get('page') ?? 1);
  return route.fulfill({ json: { items: [summary(at)], total_count: 41 } });
};
/** 서버처럼, 저장한 일지에 연결된 매매를 빼고 보낸다. */
const unwritten =
  (server: { bodies: { stocks: Record<string, unknown>[] }[] }, ...all: ReturnType<typeof trade>[]): Respond =>
  (route) => {
    const linked = server.bodies.at(-1)?.stocks.map((one) => one.trade_id) ?? [];
    return giveTrades(all.filter((one) => !linked.includes(one.trade_id)))(route);
  };

for (const [count, name, list, search] of [
  [1, '일지가 없는', nothing, ''],
  [3, '조건에 맞는 일지가 없는', nothing, '?title=none'],
  [3, '일지가 있는', many, '?title=a&page=2'],
] as const) {
  test(`${name} 목록에 쓰지 않은 매매 ${count}건을 알리고 작성 화면을 연다`, async ({ page }) => {
    const items = Array.from({ length: count }, (_, i) => trade(i + 1));
    await mock(page, { list, trades: giveTrades(items) });
    await page.goto(`${LIST}${search}`);
    await expect(notice(page)).toHaveText(`일지를 쓰지 않은 매매가 ${count}건 있습니다. 불러와서 쓰기`);
    const [top, below] = await Promise.all(
      [notice(page), page.getByRole('search')].map((one) => one.boundingBox()),
    );
    expect(top?.y).toBeLessThan(below?.y ?? 0);
    await notice(page).getByRole('link', { name: '불러와서 쓰기' }).click();
    await expect(page).toHaveURL(NEW);
    await expect(rows(page)).toHaveCount(count);
    await page.getByRole('link', { name: '취소' }).click();
    await expect(page).toHaveURL(`${LIST}${search}`);
  });
}

test('쓰지 않은 매매가 없으면 알리지 않는다', async ({ page }) => {
  await mock(page, { trades: giveTrades([], SOURCE) });
  const answered = page.waitForResponse('**/api/stocks/trades?has_journal=false');
  await page.goto(LIST);
  await answered;
  await expect(page.getByText('전체 1건')).toBeVisible();
  await expect(page.getByText('매매가')).toHaveCount(0);
});

test('매매를 기다리거나 못 받아도 목록을 쓰고, 그 자리에서 다시 시도한다', async ({ page }) => {
  test.slow();
  const gate = hold();
  const answer: { now: Respond } = { now: reject(500) };
  await mock(page, {
    list: many,
    trades: async (route) => {
      await gate.gate;
      await answer.now(route);
    },
  });
  await page.goto(LIST);
  await page.getByRole('link', { name: '2 번째 페이지로 이동' }).click();
  await expect(page).toHaveURL(`${LIST}?page=2`);
  await page.getByRole('textbox', { name: '제목' }).fill('예시');
  await page.getByRole('button', { name: '조회' }).click();
  await expect(page).toHaveURL(/title=/);
  await expect(page.getByRole('link', { name: '예시 일지 1' })).toBeVisible();
  await expect(notice(page)).toHaveCount(0);

  gate.release();
  const failed = page.getByText('쓰지 않은 매매가 있는지 확인하지 못했습니다.');
  await expect(failed).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('link', { name: '예시 일지 1' })).toBeVisible();
  answer.now = giveTrades([trade(1, { sold_at: null })]);
  const retry = notice(page).getByRole('button', { name: '다시 시도' });
  await retry.click();
  await expect(notice(page)).toContainText('확인하는 중입니다');
  await expect(retry).toBeFocused();
  await expect(failed).toBeVisible({ timeout: 20_000 });
  answer.now = giveTrades([trade(1)]);
  await retry.press('Enter');
  await expect(notice(page)).toContainText('일지를 쓰지 않은 매매가 1건 있습니다.');
  await expect(notice(page)).toBeFocused();
});

test('목록에서 다시 시도하고 조회 조건을 넣는 동안 응답이 와도 이어서 조회한다', async ({ page }) => {
  test.slow();
  const server = await mock(page, { list: many, trades: reject(500) });
  await page.goto(LIST);
  const retry = notice(page).getByRole('button', { name: '다시 시도' });
  await expect(retry).toBeVisible({ timeout: 20_000 });
  const gate = hold();
  server.trades = async (route) => {
    await gate.gate;
    return giveTrades([trade(1)])(route);
  };
  await retry.click();
  await title(page).click();
  await page.keyboard.type('abc');
  gate.release();
  await expect(notice(page)).toContainText('1건');
  await page.keyboard.type('de');
  await expect(title(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${LIST}?title=abcde`);
});

for (const first of ['저장', '조회'] as const) {
  test(`매매를 다시 조회하는 사이에 저장해도 알림에서 빠진다 (먼저 끝난 것: ${first})`, async ({ page }) => {
    const [saving, loading] = [hold(), hold()];
    const server = await mock(page, { list: many });
    const answer = unwritten(server, trade(1), trade(2));
    server.trades = answer;
    await page.goto(LIST);
    await expect(notice(page)).toContainText('2건');
    // 받은 지 오래돼 작성 화면을 열 때 다시 조회한다. 저장하기 전이라 예전 목록이 온다.
    let asked = 0;
    server.trades = async (route) => {
      asked += 1;
      if (asked > 1) return answer(route);
      await loading.gate;
      return giveTrades([trade(1), trade(2)])(route);
    };
    await page.clock.setFixedTime(new Date('2026-01-10T12:05:00+09:00'));
    await openFromList(page);
    await load(page, 1);
    await title(page).fill('예시 일지');
    await expect.poll(() => asked).toBe(1);
    server.save = async (route) => {
      await saving.gate;
      return route.fulfill({
        status: 201,
        json: {
          ...(route.request().postDataJSON() as object),
          journal_id: '7',
          total_realized_pnl: null,
          stocks: server.bodies[0]?.stocks.map((one) => ({
            ...one,
            stock_name: null,
            holding_days: 0,
            chart_editable: true,
          })),
          created_by: 'sample-user',
          created_at: '2026-01-10T12:00:31+09:00',
          updated_by: null,
          updated_at: null,
        },
      });
    };
    await save(page).click();
    await page.getByRole('link', { name: '취소' }).click();
    await press(page, '나가기');
    await expect(page).toHaveURL(LIST);
    for (const gate of first === '저장' ? [saving, loading] : [loading, saving]) {
      gate.release();
      await page.waitForTimeout(300);
    }
    await expect(notice(page)).toContainText('일지를 쓰지 않은 매매가 1건 있습니다.');
    // 저장한 뒤에 다시 받은 목록에서도 빠져 있다.
    await expect.poll(() => asked).toBeGreaterThan(1);
    await expect(notice(page)).toContainText('일지를 쓰지 않은 매매가 1건 있습니다.');
  });
}

test('저장을 마치고 목록으로 가면 다시 받기 전에도 쓴 매매를 알리지 않는다', async ({ page }) => {
  const server = await mock(page, { list: many });
  const loading = hold();
  server.trades = unwritten(server, trade(1), trade(2));
  await page.goto(LIST);
  await openFromList(page);
  await load(page, 1);
  server.trades = async (route) => {
    await loading.gate;
    return unwritten(server, trade(1), trade(2))(route);
  };
  await saveAll(page, server);
  await page.getByRole('link', { name: '목록', exact: true }).click();
  await expect(notice(page)).toContainText('1건');
  loading.release();
  await expect(notice(page)).toContainText('1건');
  await notice(page).getByRole('link').click();
  await expect(rows(page)).toHaveText(/예시종목 2/);
});

test('작성 화면을 바로 열어 저장해도 알림에서 빠지고, 실패하면 남는다', async ({ page }) => {
  const server = await mock(page, { list: many, save: reject(400) });
  const all = [trade(1), trade(2)];
  server.trades = giveTrades(all);
  await open(page);
  await load(page, 1);
  await title(page).fill('예시 일지');
  await save(page).click();
  await expect(page.getByRole('alert')).toContainText('저장하지 못했습니다');
  await page.getByRole('link', { name: '취소' }).click();
  await press(page, '나가기');
  await expect(notice(page)).toContainText('2건');

  // 응답은 못 받았지만 저장된 경우다. 다시 조회하면 빠져 있다.
  await openFromList(page);
  await load(page, 2);
  server.save = (route) => {
    server.trades = giveTrades(all.slice(0, 1));
    return route.abort();
  };
  await title(page).fill('예시 일지');
  await save(page).click();
  await expect(page.getByRole('alert')).toContainText('저장되었는지 확인하지 못했습니다');
  await expect(rows(page)).toHaveCount(1);
  await page.getByRole('link', { name: '취소' }).click();
  await press(page, '나가기');
  await expect(notice(page)).toContainText('1건');
});

test('수정에서 종목을 빼고 저장하면 그 매매를 다시 알린다', async ({ page }) => {
  const server = await mock(page, {
    list: many,
    detail: give({ ...open1, stock_code: 'EX1', trade_id: '1', chart_lines: [], chart_interval: null }, other),
    trades: giveTrades([]),
  });
  await openEdit(page);
  await removeButton(page, 1).click();
  await press(page, '제거');
  server.trades = unwritten(server, trade(1));
  expect(await saveAll(page, server)).toMatchObject([{ stock_code: 'EX0002', trade_id: null }]);
  await page.getByRole('link', { name: '목록', exact: true }).click();
  await expect(notice(page)).toContainText('1건');
});

test('목록의 알림이 어느 폭에서도 넘치지 않는다', async ({ page }) => {
  await mock(page, { list: many, trades: giveTrades(Array.from({ length: 300 }, (_, i) => trade(i))) });
  await page.goto(LIST);
  await expect(notice(page)).toContainText('300건');
  for (const width of [320, 375, 800, 801, 1100, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await overflow(page), `폭 ${width}`).toBe(0);
  }
});
