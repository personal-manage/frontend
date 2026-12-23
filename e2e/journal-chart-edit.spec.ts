import { expect, type Page, test } from '@playwright/test';
import { page as candlePage } from './candles';
import {
  add,
  dialog,
  field,
  fillStock,
  hold,
  LIST,
  mock,
  open,
  overall,
  reject,
  removeButton,
  type Respond,
  save,
  stock,
  time,
  title,
  typeTime,
} from './journalForm';

test.use({ timezoneId: 'Asia/Seoul' });

const DETAIL = `${LIST}/7`;
const EDIT = `${DETAIL}/edit`;
const DAILY = '일봉';

// 만든 값이며 실제 거래가 아니다.
const LINES = [
  { type: 'horizontal', price: '10000.0' },
  {
    type: 'trend',
    points: [
      { time: '2026-01-05T00:00:00Z', price: '9900.5000' },
      { time: '2026-01-07T09:00:00+09:00', price: '10100' },
    ],
  },
];
const base = {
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
  chart_interval: '1h',
  chart_lines: LINES,
  chart_editable: true,
};
const open1 = { ...base, stock_code: 'EX0001' };
const locked = { ...open1, chart_editable: false };
const other = {
  ...base,
  stock_code: 'EX0002',
  stock_name: null,
  chart_interval: null,
  chart_lines: [],
};

const give =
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
function market() {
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

const openEdit = async (page: Page) => {
  await page.goto(EDIT);
  await expect(title(page)).toHaveValue('예시 일지');
};
const chart = (page: Page, n: number) => stock(page, n).getByRole('group', { name: '차트' });
const canvas = (page: Page, n: number) => chart(page, n).getByRole('img', { name: / 차트\. / });
const interval = (page: Page, n: number, name: string) =>
  chart(page, n).getByRole('button', { name, exact: true });
const code = (page: Page, n: number) => field(page, n, '종목코드');
const enterCode = async (page: Page, n: number, value: string) => {
  await code(page, n).fill(value);
  await code(page, n).press('Tab');
};
const picked = ({ chart_interval, chart_lines }: Record<string, unknown> = {}) => ({
  chart_interval,
  chart_lines,
});
const NONE = { chart_interval: null, chart_lines: [] };

test('차트는 제목 줄 바로 아래에 전체 폭으로 있고 넣은 종목의 이름을 보인다', async ({ page }) => {
  const { asked, answer } = market();
  await mock(page, { candles: answer });
  await open(page);
  await expect(chart(page, 1)).toContainText('종목코드를 입력하면 차트가 나타납니다');
  await expect(interval(page, 1, DAILY)).toBeDisabled();

  await code(page, 1).pressSequentially('EX0001');
  expect(asked).toHaveLength(0);
  await code(page, 1).press('Tab');
  await expect(canvas(page, 1)).toHaveAccessibleName(/^이름 EX0001 \(EX0001\) 일봉 차트\./);
  await expect(stock(page, 1).getByText('이름 EX0001', { exact: true })).toBeVisible();
  expect(asked).toHaveLength(1);
  expect(asked[0]?.has('before')).toBe(false);

  const box = async (target: ReturnType<typeof stock>) => (await target.boundingBox())!;
  const [section, drawn, input, trade] = await Promise.all([
    box(stock(page, 1)),
    box(chart(page, 1)),
    box(code(page, 1)),
    box(stock(page, 1).getByRole('heading', { name: '거래 정보' })),
  ]);
  expect(drawn.width).toBe(section.width);
  expect(input.y + input.height).toBeLessThan(drawn.y);
  expect(drawn.y + drawn.height).toBeLessThan(trade.y);
});

test('봉을 고르면 그 봉을 조회하고 고른 봉이 저장되어 상세에 보인다', async ({ page }) => {
  const { asked, answer } = market();
  const server = await mock(page, { candles: answer });
  await open(page);
  await title(page).fill('예시');
  await fillStock(page, 1, 'EX0001');
  await field(page, 1, '매수 수량').press('Tab');
  for (const [name, sent] of [
    ['5분', '5m'],
    ['15분', '15m'],
    ['1시간', '1h'],
    ['4시간', '4h'],
  ] as const) {
    await interval(page, 1, name).click();
    await expect(canvas(page, 1)).toHaveAccessibleName(new RegExp(` ${name}봉 차트\\.`));
    await expect(interval(page, 1, name)).toHaveAttribute('aria-pressed', 'true');
    await expect(interval(page, 1, name)).toBeFocused();
    expect(asked.at(-1)?.get('interval')).toBe(sent);
  }
  await expect(chart(page, 1)).toContainText('선 0개 · 저장 전');
  await save(page).click();
  await expect(page).toHaveURL(DETAIL);
  expect(picked(server.bodies[0]?.stocks[0])).toEqual({ ...NONE, chart_interval: '4h' });
  await expect(page.getByRole('img', { name: /4시간봉 차트\./ })).toBeVisible();
  await expect(page.getByRole('group', { name: '봉 간격' })).toHaveCount(0);
});

test('봉을 고르지 않으면 null을 보내고, 보이는 봉을 누르면 그 봉을 고른 것이 된다', async ({
  page,
}) => {
  const server = await mock(page, { save: reject(500) });
  await open(page);
  await title(page).fill('예시');
  await fillStock(page, 1, 'EX0001');
  await save(page).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await interval(page, 1, DAILY).click();
  await save(page).click();
  await expect.poll(() => server.bodies.length).toBe(2);
  expect(server.bodies.map((body) => body.stocks[0]?.chart_interval)).toEqual([null, '1d']);
});

test('늦게 온 앞의 봉은 보이지 않는다', async ({ page }) => {
  const slow = hold();
  const { answer } = market();
  await mock(page, {
    candles: async (route) => {
      if (route.request().url().includes('interval=5m')) await slow.gate;
      return answer(route);
    },
  });
  await open(page);
  await enterCode(page, 1, 'EX0001');
  await expect(canvas(page, 1)).toBeVisible();
  await interval(page, 1, '5분').click();
  await expect(chart(page, 1).getByRole('progressbar')).toBeVisible();
  await interval(page, 1, '1시간').click();
  await expect(canvas(page, 1)).toHaveAccessibleName(/1시간봉/);
  slow.release();
  await page.waitForTimeout(300);
  await expect(canvas(page, 1)).toHaveAccessibleName(/1시간봉/);
});

test('일시는 다 넣고 벗어날 때 한 번만 차트에 반영한다', async ({ page }) => {
  const { asked, answer } = market();
  await mock(page, { candles: answer });
  await open(page);
  await enterCode(page, 1, 'EX0001');
  await expect(canvas(page, 1)).toBeVisible();
  await expect(chart(page, 1)).not.toContainText('매수 표시');

  await typeTime(page, 1, '매수일시', '202601050910');
  await expect(chart(page, 1)).not.toContainText('매수 표시');
  await field(page, 1, '매수가').click();
  await expect(chart(page, 1)).toContainText('매수 표시: 2026-01-05');
  // 보유 중인 종목의 범위는 매수일시와 관계없어 다시 조회하지 않는다.
  expect(asked).toHaveLength(1);

  // 같은 날에 팔았으면 5분봉이 된다.
  await typeTime(page, 1, '매도일시', '202601051410');
  expect(asked).toHaveLength(1);
  await field(page, 1, '매도가').click();
  await expect(canvas(page, 1)).toHaveAccessibleName(/5분봉/);
  await expect(chart(page, 1)).toContainText('매도 표시: 2026-01-05 14:10');
  expect(asked).toHaveLength(2);
  expect(asked[1]?.get('before')).toBe('2026-01-08T14:10:00+09:00');

  // 매수보다 빠른 매도는 없는 것으로 본다.
  await typeTime(page, 1, '매도일시', '202601041410');
  await field(page, 1, '매도가').click();
  await expect(canvas(page, 1)).toHaveAccessibleName(/일봉/);
  await expect(chart(page, 1)).not.toContainText('매도 표시');

  // 덜 넣은 매수일시도 마찬가지다.
  await time(page, 1, '매수일시').getByRole('spinbutton').first().click();
  await page.keyboard.press('Backspace');
  await field(page, 1, '매도가').click();
  await expect(chart(page, 1)).not.toContainText('매수 표시');
  expect(asked).toHaveLength(2);
});

test('고른 봉과 선은 일시를 고쳐도 그대로다', async ({ page }) => {
  const { answer } = market();
  const server = await mock(page, { detail: give(open1), candles: answer });
  await openEdit(page);
  await expect(canvas(page, 1)).toHaveAccessibleName(/1시간봉.*선 2개$/);
  await expect(chart(page, 1)).toContainText('선 2개 · 저장됨');
  await typeTime(page, 1, '매도일시', '202601051410');
  await field(page, 1, '매도가').click();
  await expect(chart(page, 1)).toContainText('매도 표시: 2026-01-05 14:00');
  await expect(canvas(page, 1)).toHaveAccessibleName(/1시간봉.*선 2개$/);
  await save(page).click();
  await expect(page).toHaveURL(DETAIL);
  expect(picked(server.bodies[0]?.stocks[0])).toEqual({ chart_interval: '1h', chart_lines: LINES });
});

test('달력에서 고르는 동안에는 조회하지 않고 닫으면 반영한다', async ({ page }) => {
  const { asked, answer } = market();
  await mock(page, { detail: give(open1), candles: answer });
  await openEdit(page);
  await expect(canvas(page, 1)).toBeVisible();
  await stock(page, 1).getByRole('button', { name: '매도일시 달력 열기' }).click();
  await dialog(page).getByRole('gridcell', { name: '6', exact: true }).click();
  await dialog(page).getByRole('option', { name: '11시', exact: true }).click();
  await page.waitForTimeout(200);
  expect(asked).toHaveLength(1);
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await expect(chart(page, 1)).toContainText('매도 표시: 2026-01-06');
  expect(asked).toHaveLength(2);
});

test('선이 있는 종목의 코드를 바꾸면 묻고, 취소하면 돌아오고, 바꾸면 선을 지운다', async ({
  page,
}) => {
  const { answer } = market();
  const server = await mock(page, { detail: give(open1), candles: answer });
  await openEdit(page);
  await expect(canvas(page, 1)).toBeVisible();

  // 대소문자와 공백만 다르면 같은 종목이다.
  await enterCode(page, 1, ' ex0001 ');
  await expect(chart(page, 1)).toContainText('선 2개 · 저장됨');
  // 비웠다가 다시 넣으면 이어진다.
  await enterCode(page, 1, '');
  await expect(chart(page, 1)).toContainText('종목코드를 입력하면 차트가 나타납니다');
  await enterCode(page, 1, 'EX0001');
  await expect(chart(page, 1)).toContainText('선 2개 · 저장됨');
  await expect(dialog(page)).toHaveCount(0);

  await enterCode(page, 1, 'EX0009');
  await expect(dialog(page)).toContainText('그린 선 2개를 지웁니다.');
  await dialog(page).getByRole('button', { name: '취소' }).click();
  await expect(code(page, 1)).toBeFocused();
  await expect(code(page, 1)).toHaveValue('EX0001');
  await expect(chart(page, 1)).toContainText('선 2개 · 저장됨');

  // 저장 버튼을 바로 누르거나 Enter를 눌러도 먼저 묻는다.
  await code(page, 1).fill('EX0009');
  await save(page).click();
  await expect(dialog(page)).toContainText('종목코드를 바꿀까요?');
  await page.keyboard.press('Escape');
  await expect(code(page, 1)).toHaveValue('EX0001');
  await code(page, 1).fill('EX0009');
  await code(page, 1).press('Enter');
  await expect(dialog(page)).toContainText('종목코드를 바꿀까요?');
  expect(server.bodies).toHaveLength(0);

  await dialog(page).getByRole('button', { name: '바꾸기' }).click();
  await expect(code(page, 1)).toBeFocused();
  await expect(canvas(page, 1)).toHaveAccessibleName(/^이름 EX0009 .*1시간봉.*선 0개$/);
  await expect(chart(page, 1)).toContainText('선 0개 · 저장 전');
  await code(page, 1).press('Enter');
  await expect(page).toHaveURL(DETAIL);
  // 고른 봉은 남는다.
  expect(picked(server.bodies[0]?.stocks[0])).toEqual({ ...NONE, chart_interval: '1h' });
});

test('두 종목의 코드를 서로 바꾸면 선은 어느 쪽에도 남지 않는다', async ({ page }) => {
  const server = await mock(page, { detail: give(open1, other) });
  await openEdit(page);
  await enterCode(page, 1, 'EX0002');
  await dialog(page).getByRole('button', { name: '바꾸기' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await enterCode(page, 2, 'EX0001');
  await save(page).click();
  await expect(page).toHaveURL(DETAIL);
  expect(server.bodies[0]?.stocks.map((one) => [one.stock_code, one.chart_lines])).toEqual([
    ['EX0002', []],
    ['EX0001', []],
  ]);
});

test('종목코드를 넣고 바로 아래의 버튼을 눌러도 눌린다', async ({ page }) => {
  const { answer } = market();
  await mock(page, { candles: answer });
  await open(page);
  await code(page, 1).fill('EX0001');
  const target = stock(page, 1).getByRole('radio', { name: '지킴', exact: true });
  await target.scrollIntoViewIfNeeded();
  const { x, y } = (await target.boundingBox())!;
  await page.mouse.move(x + 8, y + 8);
  await page.mouse.down();
  // 누르고 있는 동안 차트가 바뀌어 아래가 밀리면 다른 곳에서 손을 떼게 된다.
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect(target).toBeChecked();
  await expect(canvas(page, 1)).toBeVisible();
});

test('종목명을 찾지 못한 것과 조회하지 못한 것을 구분한다', async ({ page }) => {
  const { answer } = market();
  let respond = answer;
  await mock(page, { candles: (route) => respond(route) });
  await open(page);
  await enterCode(page, 1, 'EX0001');
  const name = stock(page, 1).getByText('이름 EX0001', { exact: true });
  await expect(name).toBeVisible();

  // 봉을 바꾸는 동안에는 남고, 코드를 고치면 바로 없어진다.
  const slow = hold();
  respond = async (route) => {
    await slow.gate;
    return answer(route);
  };
  await interval(page, 1, '5분').click();
  await expect(chart(page, 1).getByRole('progressbar')).toBeVisible();
  await expect(name).toBeVisible();
  slow.release();
  await expect(canvas(page, 1)).toBeVisible();
  await code(page, 1).fill('EX0404');
  await expect(name).toHaveCount(0);

  respond = (route) => route.fulfill({ status: 404, json: {} });
  await code(page, 1).press('Tab');
  await expect(stock(page, 1).getByText('종목명을 찾지 못했습니다')).toBeVisible();
  await expect(chart(page, 1)).toContainText('코드를 확인해 주세요.');
  await expect(interval(page, 1, '5분')).toBeDisabled();

  respond = (route) => route.abort();
  await enterCode(page, 1, 'EX0500');
  await expect(stock(page, 1).getByText('종목명을 찾지 못했습니다')).toHaveCount(0);
  await expect(chart(page, 1)).toContainText('가격 데이터를 불러오지 못했습니다', {
    timeout: 15_000,
  });
  await expect(stock(page, 1).getByText('종목명을 찾지 못했습니다')).toHaveCount(0);
});

test('1년이 지난 종목은 차트만 보기 전용이고 나머지는 저장된다', async ({ page }) => {
  const { answer } = market();
  const server = await mock(page, { detail: give(locked, other), candles: answer });
  await openEdit(page);
  await expect(
    stock(page, 1).getByText('매수한 지 1년이 지나 봉과 선을 바꿀 수 없습니다'),
  ).toBeVisible();
  await expect(canvas(page, 1)).toHaveAccessibleName(/1시간봉.*선 2개$/);
  await expect(interval(page, 1, '5분')).toHaveCount(0);
  await expect(interval(page, 2, '5분')).toBeEnabled();

  // 매수일시를 고쳐도 제한은 그대로다.
  await typeTime(page, 1, '매수일시', '202601060910');
  await field(page, 1, '매수가').fill('100');
  await expect(chart(page, 1)).toContainText('매수 표시: 2026-01-06');
  await expect(interval(page, 1, '5분')).toHaveCount(0);

  // 다른 코드로 바꾸면 고를 수 있고, 되돌리면 저장된 것이 돌아온다.
  await enterCode(page, 1, 'EX0009');
  await dialog(page).getByRole('button', { name: '바꾸기' }).click();
  await expect(interval(page, 1, DAILY)).toHaveAttribute('aria-pressed', 'true');
  await enterCode(page, 1, 'ex0001');
  await expect(canvas(page, 1)).toHaveAccessibleName(/1시간봉.*선 2개$/);
  await expect(interval(page, 1, '5분')).toHaveCount(0);
  await save(page).click();
  await expect(page).toHaveURL(DETAIL);
  expect(server.bodies[0]?.stocks.map(picked)).toEqual([
    { chart_interval: '1h', chart_lines: LINES },
    NONE,
  ]);
});

test('열어 둔 사이에 1년이 지나면 저장된 봉으로 되돌리고 나머지를 저장한다', async ({ page }) => {
  const { answer } = market();
  const server = await mock(page, {
    detail: give(other, open1),
    candles: answer,
    save: reject(400, { 'stocks.1.chart_editable': '매수한 지 1년이 지났습니다.' }),
  });
  await openEdit(page);
  await overall(page).fill('고친 글');
  await interval(page, 2, '5분').click();
  await save(page).click();
  const restore = stock(page, 2).getByRole('button', { name: '저장된 봉과 선으로 되돌리기' });
  await expect(restore).toBeFocused();
  await expect(stock(page, 2).getByRole('alert')).toContainText('매수한 지 1년이 지났습니다.');
  await expect(page.getByText('확인할 입력란 1개')).toBeVisible();

  await restore.click();
  await expect(restore).toHaveCount(0);
  await expect(stock(page, 2)).toBeFocused();
  await expect(page.getByText('확인할 입력란')).toHaveCount(0);
  await expect(canvas(page, 2)).toHaveAccessibleName(/1시간봉.*선 2개$/);
  await expect(interval(page, 2, '5분')).toHaveCount(0);
  await expect(overall(page)).toHaveValue('고친 글');
  server.save = (route) => route.fulfill({ status: 500, json: {} });
  await save(page).click();
  await expect.poll(() => server.bodies.length).toBe(2);
  expect(picked(server.bodies[1]?.stocks[1])).toEqual({ chart_interval: '1h', chart_lines: LINES });
  expect(server.bodies[1]?.content).toBe('고친 글');
});

test('봉이 거부되면 봉 버튼으로 가고 다시 고르면 오류가 사라진다', async ({ page }) => {
  await mock(page, {
    detail: give(open1),
    save: reject(400, { 'stocks.0.chart_interval': '모르는 봉입니다.' }),
  });
  await openEdit(page);
  await interval(page, 1, '5분').click();
  await save(page).click();
  await expect(chart(page, 1)).toContainText('모르는 봉입니다.');
  await expect(interval(page, 1, '5분')).toBeFocused();
  await interval(page, 1, '15분').click();
  await expect(chart(page, 1)).not.toContainText('모르는 봉입니다.');
});

test('봉만 바꾸고 나가면 묻고, 처음 봉으로 돌아오면 묻지 않는다', async ({ page }) => {
  const server = await mock(page, { detail: give(open1) });
  await openEdit(page);
  await interval(page, 1, '5분').click();
  await page.getByRole('link', { name: '취소' }).click();
  await expect(dialog(page)).toContainText('저장하지 않고 나갈까요?');
  await dialog(page).getByRole('button', { name: '계속 작성' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await interval(page, 1, '1시간').click();
  await expect(chart(page, 1)).toContainText('저장됨');
  await page.getByRole('link', { name: '취소' }).click();
  await expect(page).toHaveURL(DETAIL);
  expect(server.bodies).toHaveLength(0);
});

test('봉이나 선이 있는 종목은 제거할 때 묻는다', async ({ page }) => {
  await mock(page);
  await open(page);
  await add(page).click();
  await enterCode(page, 2, 'EX0002');
  await interval(page, 2, '5분').click();
  await code(page, 2).fill('');
  await removeButton(page, 2).click();
  await expect(dialog(page)).toContainText('이 종목을 제거할까요?');
});

for (const [name, respond, text] of [
  ['오류', (route) => route.fulfill({ status: 500, json: {} }), '그린 선은 그대로 있습니다.'],
  ['없는 종목', (route) => route.fulfill({ status: 404, json: {} }), '차트 없이도 일지는 저장할'],
  ['틀린 형식', (route) => route.fulfill({ json: { candles: [] } }), '그린 선은 그대로 있습니다.'],
  [
    '빈 봉',
    (route) =>
      route.fulfill({
        json: {
          stock_name: null,
          candles: [],
          before_edge: 'end',
          after_edge: 'end',
          source: null,
          as_of: null,
        },
      }),
    '이 시기의 1시간봉이 없습니다',
  ],
] as [string, Respond, string][]) {
  test(`봉을 못 받아도(${name}) 저장되고 선이 남는다`, async ({ page }) => {
    const server = await mock(page, { detail: give(open1), candles: respond });
    await openEdit(page);
    await expect(chart(page, 1)).toContainText(text, { timeout: 15_000 });
    await title(page).fill('고친 제목');
    await save(page).click();
    await expect(page).toHaveURL(DETAIL);
    expect(picked(server.bodies[0]?.stocks[0])).toEqual({
      chart_interval: '1h',
      chart_lines: LINES,
    });
  });
}

test('차트를 그리는 파일을 못 받아도 저장되고 선이 남는다', async ({ page }) => {
  test.setTimeout(45_000);
  await page.route('**/assets/CandleChart-*.js', (route) => route.abort());
  const server = await mock(page, { detail: give(open1) });
  await openEdit(page);
  await expect(chart(page, 1)).toContainText('차트를 표시하지 못했습니다', { timeout: 15_000 });
  await title(page).fill('고친 제목');
  await save(page).click();
  await expect(page).toHaveURL(DETAIL);
  expect(picked(server.bodies[0]?.stocks[0])).toEqual({ chart_interval: '1h', chart_lines: LINES });
});

test('다섯 봉을 모두 골라도 선은 받은 값 그대로 저장된다', async ({ page }) => {
  const server = await mock(page, { detail: give(open1, other) });
  await openEdit(page);
  for (const name of ['5분', '15분', '1시간', '4시간', DAILY]) {
    await interval(page, 1, name).click();
    await expect(canvas(page, 1)).toHaveAccessibleName(new RegExp(name));
  }
  await expect(chart(page, 1)).toContainText('선 2개 · 저장 전');
  await expect(chart(page, 2)).not.toContainText('저장 전');
  await save(page).click();
  await expect(page).toHaveURL(DETAIL);
  expect(picked(server.bodies[0]?.stocks[0])).toEqual({ chart_interval: '1d', chart_lines: LINES });
  expect(picked(server.bodies[0]?.stocks[1])).toEqual(NONE);
});

test('고른 봉의 데이터가 없으면 일봉으로 바꿀 수 있다', async ({ page }) => {
  const { answer } = market();
  await mock(page, {
    detail: give(open1),
    candles: (route) =>
      route.request().url().includes('interval=1d')
        ? answer(route)
        : route.fulfill({
            json: {
              stock_name: null,
              candles: [],
              before_edge: 'end',
              after_edge: 'end',
              source: null,
              as_of: null,
            },
          }),
  });
  await openEdit(page);
  await chart(page, 1).getByRole('button', { name: '일봉으로 보기' }).click();
  await expect(chart(page, 1)).toBeFocused();
  await expect(canvas(page, 1)).toHaveAccessibleName(/일봉/);
  await expect(chart(page, 1)).toContainText('선 2개 · 저장 전');
});

test.describe('터치 기기', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 800 } });

  test('종목코드를 넣고 다른 곳을 한 번 누르면 차트에 반영한다', async ({ page }) => {
    const { answer } = market();
    await mock(page, { candles: answer });
    await open(page);
    const targets = [
      stock(page, 1).getByRole('radio', { name: '지킴', exact: true }),
      title(page),
      field(page, 1, '매수가'),
    ];
    for (const [index, target] of targets.entries()) {
      await code(page, 1).tap();
      await code(page, 1).fill(`EX000${index + 1}`);
      await target.tap();
      await expect(target).toBeFocused();
      await expect(canvas(page, 1)).toHaveAccessibleName(new RegExp(`\\(EX000${index + 1}\\)`));
    }
    await expect(targets[0]!).toBeChecked();
    // 화면 자판의 "다음"은 누르지 않고 벗어난다.
    await code(page, 1).tap();
    await code(page, 1).fill('EX0004');
    await code(page, 1).press('Tab');
    await expect(canvas(page, 1)).toHaveAccessibleName(/\(EX0004\)/);
  });

  test('확인 창에서 바꾸기를 누르면 바꾼 종목의 차트가 나온다', async ({ page }) => {
    const { answer } = market();
    await mock(page, { detail: give(open1), candles: answer });
    await openEdit(page);
    await code(page, 1).tap();
    await code(page, 1).fill('EX0009');
    await title(page).tap();
    await dialog(page).getByRole('button', { name: '바꾸기' }).tap();
    await expect(canvas(page, 1)).toHaveAccessibleName(/\(EX0009\).*선 0개$/);
  });

  test('달력에서 확인을 누르면 고른 날에 표시한다', async ({ page }) => {
    const { answer } = market();
    await mock(page, { detail: give(open1), candles: answer });
    await openEdit(page);
    await expect(chart(page, 1)).toContainText('매도 표시: 2026-01-07');
    await stock(page, 1).getByRole('button', { name: '매도일시 달력 열기' }).tap();
    await dialog(page).getByRole('gridcell', { name: '6', exact: true }).tap();
    await dialog(page).getByRole('button', { name: '다음', exact: true }).tap();
    await dialog(page).getByRole('button', { name: '확인' }).tap();
    await expect(dialog(page)).toHaveCount(0);
    await expect(chart(page, 1)).toContainText('매도 표시: 2026-01-06');
  });
});

test('초점을 옮기지 않고 저장을 눌러도 선을 지울지 먼저 묻는다', async ({ page }) => {
  const server = await mock(page, { detail: give(open1) });
  await openEdit(page);
  await code(page, 1).fill('EX0009');
  const click = () => save(page).evaluate((button: HTMLButtonElement) => button.click());
  await click();
  await expect(dialog(page)).toContainText('그린 선 2개를 지웁니다.');
  await page.waitForTimeout(300);
  expect(server.bodies).toHaveLength(0);
  await dialog(page).getByRole('button', { name: '바꾸기' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await click();
  await expect(page).toHaveURL(DETAIL);
  expect(server.bodies[0]?.stocks[0]?.chart_lines).toEqual([]);
});

test('1년이 지나 거부된 종목은 코드를 바꾸면 오류가 없어지고, 되돌린 뒤에는 계속 보기 전용이다', async ({
  page,
}) => {
  const refuse = reject(400, { 'stocks.0.chart_editable': '매수한 지 1년이 지났습니다.' });
  await mock(page, { detail: give(open1), save: refuse });
  await openEdit(page);
  await interval(page, 1, '5분').click();
  await save(page).click();
  await expect(page.getByText('확인할 입력란 1개')).toBeVisible();
  await enterCode(page, 1, 'EX0009');
  await dialog(page).getByRole('button', { name: '바꾸기' }).click();
  await expect(page.getByText('확인할 입력란')).toHaveCount(0);
  await expect(stock(page, 1).getByRole('alert')).toHaveCount(0);

  await enterCode(page, 1, 'EX0001');
  await save(page).click();
  await stock(page, 1).getByRole('button', { name: '저장된 봉과 선으로 되돌리기' }).click();
  await enterCode(page, 1, 'EX0009');
  await dialog(page).getByRole('button', { name: '바꾸기' }).click();
  await expect(interval(page, 1, '5분')).toBeEnabled();
  await enterCode(page, 1, 'EX0001');
  await expect(canvas(page, 1)).toHaveAccessibleName(/1시간봉.*선 2개$/);
  await expect(interval(page, 1, '5분')).toHaveCount(0);
});

test('1년이 지난 종목의 코드를 잘못 넣었다 고치면 묻지 않고 고른 봉이 돌아온다', async ({ page }) => {
  const picking = { ...other, chart_interval: '15m' };
  const server = await mock(page, { detail: give(locked, picking) });
  await openEdit(page);
  await enterCode(page, 2, 'EX0001');
  await expect(canvas(page, 2)).toHaveAccessibleName(/1시간봉.*선 2개$/);
  await enterCode(page, 2, 'EX0002');
  await expect(dialog(page)).toHaveCount(0);
  await expect(canvas(page, 2)).toHaveAccessibleName(/15분봉.*선 0개$/);
  await title(page).fill('고친 제목');
  await save(page).click();
  await expect(page).toHaveURL(DETAIL);
  expect(picked(server.bodies[0]?.stocks[1])).toEqual({ chart_interval: '15m', chart_lines: [] });
});
