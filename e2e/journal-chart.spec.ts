import { expect, type Page, type Route, test } from '@playwright/test';
import { candles, page as candlePage } from './candles';
import { giveTrades, hold, LIST, returnToWindow } from './journalForm';

test.use({ timezoneId: 'Asia/Seoul' });

type Answer = (route: Route) => unknown;

// 만든 값이며 실제 거래가 아니다.
const stock = (n: number, over: Record<string, unknown> = {}) => ({
  stock_code: `EX${n}`,
  stock_name: `예시종목 ${n}`,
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
  ...over,
});
const horizontal = (price: string) => ({ type: 'horizontal', price });
const trend = (...points: [string, string][]) => ({
  type: 'trend',
  points: points.map(([time, price]) => ({ time, price })),
});

/** 상세를 연다. `answers`는 종목 순서대로의 봉 응답이고, 보낸 봉 조회를 모아 돌려준다. */
async function open(page: Page, stocks: ReturnType<typeof stock>[], ...answers: Answer[]) {
  const sent: Record<string, string>[] = [];
  const server = { answers, title: '예시 일지', sent };
  await page.clock.setFixedTime(new Date('2026-01-10T12:00:00+09:00'));
  await page.route('**/api/**', (route) => {
    const { pathname, searchParams } = new URL(route.request().url());
    if (pathname.startsWith('/api/common-codes/')) return route.fulfill({ json: [] });
    if (pathname === '/api/stocks/candles') {
      const query = Object.fromEntries(searchParams);
      sent.push(query);
      const n = stocks.findIndex((one) => one.stock_code === query.stock_code);
      return (server.answers[n] ?? candles())(route);
    }
    const journal = {
      journal_id: '1',
      title: server.title,
      currency_code: 'KRW',
      content: null,
      total_realized_pnl: null,
      stocks,
      created_by: 'sample-user',
      created_at: '2026-01-08T21:40:00+09:00',
      updated_by: null,
      updated_at: null,
    };
    return route.fulfill({ json: journal });
  });
  await page.goto(`${LIST}/1`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  return server;
}
const chart = (page: Page, n = 1) =>
  page
    .getByRole('region', { name: `예시종목 ${n} (EX${n})`, exact: true })
    .getByRole('group', { name: '차트', exact: true });
const image = (page: Page, n = 1) => chart(page, n).getByRole('img', { name: /차트\./ });
const press = (page: Page, name: string, times = 1, n = 1) =>
  chart(page, n).getByRole('button', { name, exact: true }).click({ clickCount: times });
/** 버튼으로 옮긴 구간의 알림 */
const range = (page: Page, n = 1) => chart(page, n).getByRole('status').getByText(/부터 .*까지 보입니다/);
const fail =
  (status: number): Answer =>
  (route) =>
    route.fulfill({ status, json: { code: 'X', message: '서버 원문' } });

test('저장된 봉으로 매도 뒤 여유까지 조회하고 거래 정보 위에 도구 없이 보인다', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 9000 });
  const sold = { bought_at: '2025-06-02T10:00:00+09:00', sold_at: '2025-06-10T10:00:00+09:00' };
  const cases = [
    { over: { ...sold, chart_interval: '5m' }, interval: '5m', name: '5분봉', day: '06-13' },
    { over: { ...sold, chart_interval: '15m' }, interval: '15m', name: '15분봉', day: '06-13' },
    { over: { ...sold, chart_interval: '1h' }, interval: '1h', name: '1시간봉', day: '06-24' },
    { over: { ...sold, chart_interval: '4h' }, interval: '4h', name: '4시간봉', day: '07-10' },
    { over: { ...sold, chart_interval: '1d' }, interval: '1d', name: '일봉', day: '09-08' },
    { over: sold, interval: '1d', name: '일봉', day: '09-08' },
    // 한국 날짜로 같은 날이면 당일 매매다.
    {
      over: { bought_at: '2025-06-10T00:30:00Z', sold_at: '2025-06-10T10:00:00+09:00' },
      interval: '5m',
      name: '5분봉',
      day: '06-13',
    },
    // 여유를 더한 시각이 현재보다 늦거나 보유 중이면 최근까지 받는다.
    { over: { ...sold, sold_at: '2026-01-08T10:00:00+09:00' }, interval: '1d', name: '일봉' },
    { over: {}, interval: '1d', name: '일봉' },
  ];
  const { sent } = await open(
    page,
    cases.map(({ over }, i) => stock(i + 1, over)),
  );
  for (const [i, { interval, name, day }] of cases.entries()) {
    await expect(image(page, i + 1)).toHaveAccessibleName(
      new RegExp(`^예시종목 ${i + 1} \\(EX${i + 1}\\) ${name} 차트\\. .*선 0개$`),
    );
    await expect(chart(page, i + 1)).toContainText(name);
    expect(sent.filter((query) => query.stock_code === `EX${i + 1}`)).toEqual([
      {
        stock_code: `EX${i + 1}`,
        interval,
        ...(day && { before: `2025-${day}T10:00:00+09:00` }),
        limit: '500',
      },
    ]);
  }
  await expect(chart(page).getByRole('button')).toHaveCount(4);
  const facts = page.getByRole('heading', { name: '거래 정보' }).first();
  const [above, below] = [await chart(page).boundingBox(), await facts.boundingBox()];
  expect((above?.y ?? 0) + (above?.height ?? 0)).toBeLessThanOrEqual(below?.y ?? 0);
});

test('왼쪽으로 옮기면 이전 봉을 한 번씩 더 받고 보던 구간이 그대로다', async ({ page }) => {
  const server = await open(page, [stock(1, { chart_interval: '5m' })]);
  await expect(image(page)).toBeVisible();
  const first = candlePage('http://x/?interval=5m').candles[0]?.time;
  const canvas = await chart(page).locator('canvas').first().elementHandle();
  await page.waitForTimeout(200);
  expect(server.sent).toHaveLength(1);

  const loading = hold();
  server.answers = [
    async (route) => {
      await loading.gate;
      await candles()(route);
    },
  ];
  for (let i = 0; i < 12; i += 1) await press(page, '이전으로 이동');
  await expect(range(page)).toContainText(String(first).slice(0, 10));
  const seen = await range(page).textContent();
  expect(server.sent).toHaveLength(2);
  expect(server.sent[1]).toMatchObject({ before: first, interval: '5m', limit: '500' });
  const value = await chart(page).getByText('종가').textContent();
  loading.release();
  // 앞에 봉이 붙어도 구간과 값이 그대로이고 차트를 다시 만들지 않는다.
  await expect(image(page)).not.toHaveAccessibleName(new RegExp(String(first).slice(0, 10)));
  await expect(range(page)).toHaveText(String(seen));
  await expect(chart(page).getByText('종가')).toHaveText(String(value));
  expect(await canvas?.evaluate((item) => item.isConnected)).toBe(true);

  await press(page, '이전으로 이동');
  await expect(range(page)).not.toHaveText(String(seen));
});

test('오른쪽으로 옮기면 이후 봉을 받고 끌어서 옮겨도 받는다', async ({ page }) => {
  const over = { chart_interval: '5m', bought_at: '2025-11-05T10:00:00+09:00' };
  const { sent } = await open(page, [stock(1, { ...over, sold_at: '2025-11-05T11:00:00+09:00' })]);
  await expect(image(page)).toBeVisible();
  await press(page, '이후로 이동');
  await expect.poll(() => sent.length).toBe(2);
  expect(sent[1]).toMatchObject({ after: '2025-11-07T15:25:00+09:00' });
  await expect(chart(page)).toContainText('예시 출처');
  await expect(image(page)).toHaveAccessibleName(/까지, /);

  const box = await image(page).boundingBox();
  if (!box) throw new Error('차트가 없다');
  for (let i = 0; i < 9 && sent.length < 3; i += 1) {
    await page.mouse.move(box.x + 100, box.y + 100);
    await page.mouse.down();
    await page.mouse.move(box.x + 900, box.y + 100, { steps: 3 });
    await page.mouse.up();
  }
  await expect.poll(() => sent.length).toBe(3);
  expect(sent[2]).toHaveProperty('before');
  // 끌 때마다 읽어 주지 않는다.
  await expect(range(page)).toHaveCount(0);
});

test('빠진 구간은 알리고 끝은 버튼으로 더 가려 할 때만 알리며 더 조회하지 않는다', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1600 });
  const { sent } = await open(
    page,
    [stock(1, { chart_interval: '1h' }), stock(2, { chart_interval: '1h' })],
    candles({ gaps: ['2025-12-10'] }),
    candles({ first: '2025-12-11' }),
  );
  await expect(image(page, 2)).toBeVisible();
  const gap = '왼쪽은 여기서부터 데이터가 없습니다';
  await expect(chart(page).getByText(gap)).toHaveCount(0);
  for (let i = 0; i < 4; i += 1) {
    await press(page, '이전으로 이동');
    await press(page, '이전으로 이동', 1, 2);
  }
  await expect(chart(page).getByText(gap)).toBeVisible();
  await expect(chart(page, 2).getByText('더 이전의 봉이 없습니다')).toBeVisible();
  await expect(chart(page, 2).getByText('데이터가 없습니다')).toHaveCount(0);
  await press(page, '이후로 이동', 1, 2);
  await expect(chart(page, 2).getByText('더 이전의 봉이 없습니다')).toHaveCount(0);
  expect(sent).toHaveLength(2);
});

test('더 불러오지 못하면 봉을 두고 다시 시도할 때만 조회한다', async ({ page }) => {
  test.setTimeout(45_000);
  const server = await open(page, [stock(1, { chart_interval: '5m' })]);
  await expect(image(page)).toBeVisible();
  server.answers = [fail(500)];
  for (let i = 0; i < 9; i += 1) await press(page, '이전으로 이동');
  const failed = chart(page).getByText('이전 봉을 불러오지 못했습니다');
  await expect(failed).toBeVisible({ timeout: 15_000 });
  await expect(image(page)).toBeVisible();
  const count = server.sent.length;
  await press(page, '이전으로 이동');
  await press(page, '축소');
  await page.waitForTimeout(300);
  expect(server.sent).toHaveLength(count);

  server.answers = [];
  await chart(page).getByRole('button', { name: '다시 시도' }).click();
  await expect(chart(page)).toBeFocused();
  await expect(failed).toHaveCount(0);
  await press(page, '이전으로 이동');
  await expect(range(page)).toBeVisible();
});

const BOUGHT = [
  // [매수일시, 5분, 15분, 1시간, 4시간, 일]
  ['2026-01-06T13:22:30+09:00', '13:20', '13:15', '13:00', '13:00'],
  ['2026-01-06T08:50:00+09:00', '09:00', '09:00', '09:00', '09:00'],
  ['2026-01-06T09:00:00+09:00', '09:00', '09:00', '09:00', '09:00'],
  ['2026-01-06T15:45:00+09:00', '15:25', '15:15', '15:00', '13:00'],
] as const;
test('매수와 매도를 그 시각이 든 봉에 표시한다', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 14_000 });
  const cases = BOUGHT.flatMap(([bought_at, ...times]) =>
    (['5m', '15m', '1h', '4h', '1d'] as const).map((chart_interval, i) => ({
      over: { bought_at, chart_interval, sold_at: '2026-01-07T10:00:00+09:00' },
      bought: `2026-01-06${times[i] ? ` ${times[i]}` : ''}`,
    })),
  );
  await open(
    page,
    cases.map(({ over }, i) => stock(i + 1, over)),
  );
  for (const [i, { bought }] of cases.entries()) {
    await expect(chart(page, i + 1)).toContainText(
      new RegExp(`매수 표시: ${bought}\\. 매도 표시: 2026-01-07`),
    );
    await expect(chart(page, i + 1)).not.toContainText('못했습니다');
  }
});

test('표시할 봉이 없으면 이유를 알리고 받은 범위 앞이면 옮기는 방향을 알린다', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 3000 });
  await open(page, [
    // 토요일
    stock(1, { chart_interval: '1h', bought_at: '2026-01-03T10:00:00+09:00' }),
    stock(2, { chart_interval: '5m', bought_at: '2025-12-10T10:00:00+09:00' }),
    stock(3, {
      chart_interval: '1d',
      bought_at: '2026-01-07T09:10:00+09:00',
      sold_at: '2026-01-07T15:00:00+09:00',
    }),
  ]);
  await expect(chart(page).getByText('매수한 날의 봉이 없어 표시하지 못했습니다')).toBeVisible();
  await expect(chart(page).getByText('매수 표시')).toHaveCount(0);
  const before = chart(page, 2).getByText('매수 시점은 왼쪽으로 더 이동하면 보입니다');
  await expect(before).toBeVisible();
  await expect(chart(page, 3)).toContainText('매수 표시: 2026-01-07. 매도 표시: 2026-01-07');
  for (let i = 0; i < 60 && (await before.count()) > 0; i += 1) {
    await press(page, '이전으로 이동', 1, 2);
  }
  await expect(chart(page, 2)).toContainText('매수 표시: 2025-12-10 10:00');
});

test('저장된 선을 글로도 알리고 보이지 않는 선은 이유를 적는다', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 3000 });
  const lines = [
    horizontal('10300.5000'),
    horizontal('99999'),
    trend(['2026-01-08T13:10:00+09:00', '10600'], ['2026-01-05T00:20:00Z', '10000']),
    trend(['2025-06-02T10:00:00+09:00', '9000'], ['2026-01-05T09:20:00+09:00', '10000']),
    trend(['2026-01-03T10:00:00+09:00', '9000'], ['2026-01-05T09:20:00+09:00', '10000']),
  ];
  await open(page, [
    stock(1, { chart_interval: '15m', chart_lines: lines }),
    stock(2, { chart_interval: '1d', chart_lines: lines }),
    stock(3, {
      chart_interval: '1h',
      chart_lines: Array.from({ length: 50 }, (_, i) => horizontal(`${9500 + i * 20}`)),
    }),
  ]);
  await expect(image(page)).toHaveAccessibleName(/선 5개$/);
  await expect(chart(page)).toContainText(
    '수평선: 10,300.5원. 수평선: 99,999원. 추세선: 2026-01-08 13:10 10,600원부터 2026-01-05 09:20 10,000원까지',
  );
  await expect(chart(page)).toContainText(
    '선 1개는 왼쪽으로 더 이동하면 보입니다 · 이 봉에서 표시할 수 없는 선 1개 · 선 1개는 가격 범위 밖에 있습니다',
  );
  await expect(chart(page, 2)).toContainText('이 봉에서 표시할 수 없는 선 1개');
  await expect(chart(page, 2)).not.toContainText('왼쪽으로');
  await expect(image(page, 3)).toHaveAccessibleName(/선 50개$/);
});

const wrong = (change: (page: ReturnType<typeof candlePage>) => unknown): Answer => {
  return (route) => route.fulfill({ json: change(candlePage(route.request().url())) });
};
const none = (before_edge: string): Answer =>
  wrong((page) => ({ ...page, candles: [], before_edge, source: null, as_of: null }));
const FAILED = '가격 데이터를 불러오지 못했습니다';
for (const [name, answer, text, button] of [
  ['500', fail(500), FAILED, '다시 시도'],
  ['404', fail(404), '차트를 볼 수 없는 종목코드입니다', null],
  ['빈 봉(end)', none('end'), '이 시기의 일봉이 없습니다', '다시 조회'],
  ['빈 봉(gap)', none('gap'), '이 시기의 일봉이 없습니다', '다시 조회'],
  ['틀린 형식', wrong((one) => ({ ...one, candles: null })), FAILED, '다시 시도'],
  [
    '틀린 순서',
    wrong((one) => ({ ...one, candles: one.candles.toReversed() })),
    FAILED,
    '다시 시도',
  ],
] as const) {
  test(`봉 조회가 ${name}이어도 나머지는 보이고 다시 시도할 수 있다`, async ({ page }) => {
    test.setTimeout(45_000);
    await page.setViewportSize({ width: 1440, height: 1600 });
    const lines = { chart_lines: [horizontal('10000')] };
    const server = await open(page, [stock(1, lines), stock(2)], answer);
    await expect(chart(page).getByRole('status').getByText(text)).toBeVisible({ timeout: 15_000 });
    await expect(chart(page).getByText('저장된 선은 그대로 있습니다')).toHaveCount(
      text === FAILED ? 1 : 0,
    );
    await expect(image(page, 2)).toBeVisible();
    await expect(page.getByRole('heading', { name: '거래 정보' })).toHaveCount(2);
    await expect(chart(page).getByRole('button', { name: '확대' })).toBeDisabled();
    if (!button) {
      await expect(chart(page).getByRole('button', { name: /^다시/ })).toHaveCount(0);
      expect(server.sent.filter((query) => query.stock_code === 'EX1')).toHaveLength(1);
      return;
    }
    // 다시 실패해도 같은 안내가 나오고, 성공하면 그려진다.
    const again = chart(page).getByRole('button', { name: button });
    const count = server.sent.length;
    await again.press('Enter');
    await expect.poll(() => server.sent.length).toBeGreaterThan(count);
    await expect(chart(page)).toBeFocused();
    await expect(again).toBeVisible({ timeout: 15_000 });
    server.answers = [];
    await again.click();
    await expect(image(page)).toBeVisible();
    await expect(chart(page)).toBeFocused();
  });
}

test('봉이 늦어도 나머지가 먼저 보이고 그 사이 떠날 수 있다', async ({ page }) => {
  const loading = hold();
  await open(page, [stock(1)], async (route) => {
    await loading.gate;
    await candles()(route);
  });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await expect(chart(page).getByRole('progressbar')).toBeVisible();
  await expect(chart(page).getByRole('status').first()).toHaveText('봉 데이터를 불러오는 중입니다');
  await expect(page.getByRole('heading', { name: '거래 정보' })).toBeVisible();
  await page.getByRole('link', { name: '수정', exact: true }).click();
  await expect(page.getByRole('heading', { name: '일지 수정' })).toBeVisible();
  loading.release();
  await page.getByRole('link', { name: '취소' }).click();
  await expect(image(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test('차트 파일을 받지 못해도 나머지는 보이고 다시 시도하면 그린다', async ({ page }) => {
  test.setTimeout(45_000);
  await page.route('**/assets/CandleChart-*.js', (route) => route.abort());
  await open(page, [stock(1, { chart_lines: [horizontal('10000')] })]);
  const status = chart(page).getByRole('status').first();
  await expect(status).toContainText('차트를 표시하지 못했습니다', { timeout: 15_000 });
  await expect(status).toContainText('계속되면 화면을 새로고침해 주세요. 저장된 선은 그대로');
  await expect(page.getByRole('heading', { name: '거래 정보' })).toBeVisible();
  await page.unroute('**/assets/CandleChart-*.js');
  await chart(page).getByRole('button', { name: '다시 시도' }).click();
  await expect(image(page)).toBeVisible();
});

test('매도한 뒤의 하루가 빠졌으면 매도한 날까지의 봉을 한 번만 더 찾는다', async ({ page }) => {
  test.setTimeout(45_000);
  await page.setViewportSize({ width: 1440, height: 4000 });
  const sold = {
    chart_interval: '5m',
    bought_at: '2025-06-10T09:30:00+09:00',
    sold_at: '2025-06-10T10:00:00+09:00',
  };
  const retry = '2025-06-11T00:00:00+09:00';
  const { sent } = await open(
    page,
    [1, 2, 3, 4, 5].map((n) => stock(n, sold)),
    candles({ gaps: ['2025-06-11'] }),
    // 매도한 날도 빠졌으면 처음 받은 봉을 그대로 보인다.
    candles({ gaps: ['2025-06-10', '2025-06-11'] }),
    // 두 번째 조회만 실패하면 전체를 실패로 본다.
    (route) =>
      (route.request().url().includes(encodeURIComponent('06-11T00'))
        ? fail(500)
        : candles({ gaps: ['2025-06-11'] }))(route),
    // 매도한 날의 봉을 받았으면 앞이 빠졌어도 다시 찾지 않는다.
    candles({ gaps: ['2025-06-09'] }),
    candles({ first: '2025-06-11' }),
  );
  await expect(chart(page)).toContainText('매수 표시: 2025-06-10 09:30. 매도 표시: 2025-06-10');
  await expect(chart(page, 2)).toContainText('매도한 날의 봉이 없어 표시하지 못했습니다');
  await expect(image(page, 2)).toHaveAccessibleName(/2025-06-12 09:00부터/);
  await expect(chart(page, 3).getByText(FAILED)).toBeVisible({ timeout: 15_000 });
  await expect(chart(page, 4)).toContainText('매도 표시: 2025-06-10');
  await expect(image(page, 5)).toBeVisible();
  const asked = (n: number) =>
    sent.filter((query) => query.stock_code === `EX${n}`).map((query) => query.before);
  const first = '2025-06-13T10:00:00+09:00';
  expect(asked(1)).toEqual([first, retry]);
  expect(asked(2)).toEqual([first, retry]);
  expect(asked(4)).toEqual([first]);
  expect(asked(5)).toEqual([first]);
});

test('종목 50개는 가까운 차트만 조회하고 돌아오면 보던 구간을 다시 그린다', async ({ page }) => {
  const { sent } = await open(
    page,
    Array.from({ length: 50 }, (_, i) => stock(i + 1)),
  );
  await expect(image(page)).toBeVisible();
  await page.waitForTimeout(300);
  expect(sent.length).toBeLessThanOrEqual(3);
  await press(page, '이전으로 이동');
  const seen = String(await range(page).textContent());
  const value = String(await chart(page).getByText('종가').textContent());

  for (const n of [20, 50]) {
    await chart(page, n).scrollIntoViewIfNeeded();
    await expect(image(page, n)).toBeVisible();
  }
  await expect(image(page)).toHaveCount(0);
  await expect.poll(() => page.getByRole('img', { name: /차트\./ }).count()).toBeLessThanOrEqual(5);

  const count = sent.length;
  await chart(page).scrollIntoViewIfNeeded();
  await expect(image(page)).toBeVisible();
  await expect(range(page)).toHaveText(seen);
  await expect(chart(page).getByText('종가')).toHaveText(value);
  await press(page, '이후로 이동');
  await expect(range(page)).not.toHaveText(seen);
  await page.waitForTimeout(200);
  expect(sent.filter((query) => query.stock_code === 'EX1')).toHaveLength(1);
  expect(sent.length).toBeLessThanOrEqual(count + 3);
});

test('키보드만으로 옮기고 확대하며 휠은 페이지를 움직인다', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await open(page, [stock(1), stock(2)]);
  await expect(image(page)).toBeVisible();
  const button = (name: string) => chart(page).getByRole('button', { name, exact: true });
  await button('이전으로 이동').focus();
  await page.keyboard.press('Enter');
  const moved = String(await range(page).textContent());
  for (const name of ['이후로 이동', '축소', '확대']) {
    await page.keyboard.press('Tab');
    await expect(button(name)).toBeFocused();
  }
  await page.keyboard.press('Space');
  await expect(range(page)).not.toHaveText(moved);
  // 값은 보이는 마지막 봉의 것이다.
  const last = String(await range(page).textContent()).match(/부터 (\S+)까지/)?.[1];
  await expect(chart(page).getByText(String(last), { exact: true })).toBeVisible();
  // 이미지 안의 로고가 아니라 출처 줄의 링크로 간다.
  await page.keyboard.press('Tab');
  const link = chart(page).getByRole('link', { name: 'TradingView Lightweight Charts™' });
  await expect(link).toBeFocused();
  await expect(link).toHaveAttribute('rel', /noreferrer/);

  // 올린 봉의 값을 보이고 벗어나면 돌아온다.
  const box = await image(page).boundingBox();
  if (!box) throw new Error('차트가 없다');
  await page.mouse.move(box.x + 200, box.y + 100);
  await expect(chart(page).getByText(String(last), { exact: true })).toHaveCount(0);
  const top = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, 120);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(top);
  await page.mouse.move(5, 300);
  await expect(chart(page).getByText(String(last), { exact: true })).toBeVisible();
});

for (const [zone, time] of [
  ['Asia/Seoul', '2026-01-06 13:20'],
  ['America/New_York', '2026-01-05 23:20'],
  ['Pacific/Auckland', '2026-01-06 17:20'],
] as const) {
  test.describe(zone, () => {
    test.use({ timezoneId: zone });
    test('일봉은 한국 날짜, 분봉은 그 시간대의 시각으로 같은 봉을 보인다', async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 1600 });
      const bought_at = '2026-01-06T13:20:00+09:00';
      await open(page, [
        stock(1, { bought_at, chart_interval: '1d' }),
        stock(2, { bought_at, chart_interval: '5m' }),
      ]);
      await expect(chart(page)).toContainText('매수 표시: 2026-01-06');
      await expect(image(page)).toHaveAccessibleName(/부터 2026-01-09까지/);
      await expect(chart(page, 2)).toContainText(`매수 표시: ${time}`);
      await expect(page.locator('dd', { hasText: time }).first()).toBeVisible();
    });
  });
}

test('창을 다시 보거나 상세가 바뀌어도 봉을 다시 조회하지 않고 보던 구간이 남는다', async ({
  page,
}) => {
  const server = await open(page, [stock(1)]);
  await expect(image(page)).toBeVisible();
  await press(page, '이전으로 이동');
  const seen = String(await range(page).textContent());
  const value = String(await chart(page).getByText('종가').textContent());
  server.title = '바뀐 제목';
  await returnToWindow(page);
  await expect(page.getByRole('heading', { name: '바뀐 제목' })).toBeVisible();
  await expect(range(page)).toHaveText(seen);
  await expect(chart(page).getByText('종가')).toHaveText(value);
  expect(server.sent).toHaveLength(1);
});

test('차트 파일은 상세에서만 받고 저작권 표시가 있다', async ({ page, request }) => {
  const files: string[] = [];
  page.on('request', (sent) => {
    if (sent.url().includes('CandleChart')) files.push(sent.url());
  });
  await page.route('**/api/stocks/journals?*', (route) =>
    route.fulfill({ json: { items: [], total_count: 0 } }),
  );
  await page.route('**/api/stocks/trades?*', giveTrades());
  await page.goto(LIST);
  await expect(page.getByText('아직 작성한')).toBeVisible();
  await page.goto(`${LIST}/new`);
  await expect(page.getByRole('heading', { name: '일지 쓰기' })).toBeVisible();
  expect(files).toEqual([]);

  await open(page, [stock(1)]);
  await expect(chart(page)).toContainText('예시 출처 · 2026-01-09 16:00 기준');
  await expect(chart(page)).toContainText('Copyright (c) 2025 TradingView, Inc.');
  await expect(chart(page).locator('a#tv-attr-logo')).toBeVisible();
  expect(files).toHaveLength(1);
  const license = await (await request.get('/licenses/lightweight-charts.txt')).text();
  expect(license).toContain('Apache License');
  expect(license).toContain('TradingView, Inc.');
});

test('봉이 하나이거나 5,000개를 이어 받아도 그린다', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1600 });
  const server = await open(
    page,
    [stock(1), stock(2, { chart_interval: '5m' })],
    candles({ first: '2026-01-09' }),
    candles({ first: '2025-09-01' }),
  );
  await expect(image(page)).toHaveAccessibleName(/2026-01-09부터 2026-01-09까지/);
  await press(page, '확대');
  await press(page, '이전으로 이동');
  await expect(image(page)).toBeVisible();
  const more = () => server.sent.filter((query) => query.stock_code === 'EX2').length;
  await expect(image(page, 2)).toBeVisible();
  for (let i = 0; i < 30; i += 1) await press(page, '축소', 1, 2);
  const move = async () => {
    await press(page, '이전으로 이동', 1, 2);
    return more();
  };
  await expect.poll(move, { timeout: 20_000, intervals: [20] }).toBeGreaterThanOrEqual(11);
  await expect(image(page, 2)).toBeVisible();
});

for (const width of [320, 340, 359, 360, 375, 800, 801, 1100, 1101, 1440]) {
  test(`폭 ${width}에서 차트가 넘치지 않고 상태가 바뀌어도 아래가 밀리지 않는다`, async ({ page }) => {
    test.setTimeout(45_000);
    await page.setViewportSize({ width, height: 900 });
    const loading = hold();
    let answer: Answer = none('end');
    await open(
      page,
      [stock(1, { chart_interval: '15m', chart_lines: [horizontal('99')] })],
      async (route) => {
        await loading.gate;
        await answer(route);
      },
    );
    const facts = page.getByRole('heading', { name: '거래 정보' });
    const top = () =>
      facts.evaluate((item) => Math.round(item.getBoundingClientRect().top + window.scrollY));
    await expect(chart(page).getByRole('progressbar')).toBeVisible();
    const before = await top();
    loading.release();
    const again = chart(page).getByRole('button', { name: '다시 조회' });
    await again.scrollIntoViewIfNeeded();
    await expect(again).toBeInViewport({ ratio: 1 });
    expect(await top()).toBe(before);
    answer = candles({ scale: 700 });
    await again.click();
    await expect(chart(page).getByText('선 1개는 가격 범위 밖에 있습니다')).toBeVisible();
    expect(await top()).toBe(before);
    const values = await chart(page)
      .getByText('종가')
      .evaluate((item) => (item.parentElement?.getBoundingClientRect().height ?? 0) / 18);
    expect(values).toBeLessThanOrEqual(width < 1000 ? 2.3 : 1.2);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBe(0);
  });
}

test('이어 받는 중에 끝에서 더 가려 해도 끝이라고 알리지 않는다', async ({ page }) => {
  const loading = hold();
  await open(page, [stock(1, { chart_interval: '1d' })], async (route) => {
    if (new URL(route.request().url()).searchParams.has('before')) await loading.gate;
    await candles()(route);
  });
  await expect(image(page)).toBeVisible();
  const notices = chart(page).getByText(/왼쪽 끝입니다|더 이전의 봉이 없습니다/);
  for (let i = 0; i < 16; i += 1) await press(page, '이전으로 이동');
  await expect(range(page)).toBeAttached();
  await expect(notices).toHaveCount(0);
  loading.release();
  await expect(image(page)).toHaveAccessibleName(/2024-01-01부터/);
  await expect(notices).toHaveCount(0);
});

test('봉과 선이 바뀌면 앞 차트의 안내가 남지 않는다', async ({ page }) => {
  const stocks = [stock(1, { chart_interval: '1d', chart_lines: [horizontal('99999')] })];
  await open(page, stocks);
  const outside = chart(page).getByText('가격 범위 밖에 있습니다');
  await expect(outside).toBeVisible();
  stocks[0] = stock(1, { chart_interval: '1h' });
  await returnToWindow(page);
  await expect(image(page)).toHaveAccessibleName(/1시간봉 차트.*선 0개$/);
  await expect(outside).toHaveCount(0);
});

test('좁은 화면에서도 처음부터 매수까지 보인다', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const bought = stock(1, { bought_at: '2024-02-15T10:00:00+09:00' });
  await open(page, [bought], candles({ first: '2024-02-12' }));
  await expect(image(page)).toBeVisible();
  // 매수 앞의 여유까지 이미 보이므로 더 옮길 곳이 없다.
  await press(page, '이전으로 이동');
  await expect(chart(page).getByText('더 이전의 봉이 없습니다')).toBeVisible();
});
