import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  base,
  canvas,
  chart,
  code,
  EDIT,
  enterCode,
  give,
  interval,
  LINES,
  locked,
  market,
  open1,
  openEdit,
  other,
} from './chartForm';
import {
  add,
  dialog,
  field,
  fillStock,
  giveTrades,
  hold,
  LIST,
  mock,
  NEW,
  open,
  openFromList,
  overall,
  reject,
  removeButton,
  type Respond,
  save,
  stock,
  summary,
  time,
  title,
  typeTime,
} from './journalForm';

test.use({ timezoneId: 'Asia/Seoul' });

// 만든 값이며 실제 거래가 아니다.
const trade = (id: number, over: Record<string, unknown> = {}) => ({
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
const SOURCE = { source: '예시 출처', as_of: '2026-01-09T20:30:00+09:00' };
/** 불러온 매매를 그대로 저장할 때 보낼 종목 */
const sent = (id: number, over: Record<string, unknown> = {}) => ({
  stock_code: `EX${id}`,
  content: null,
  bought_at: '2026-01-05T09:20:00+09:00',
  sold_at: '2026-01-05T14:10:00+09:00',
  buy_quantity: '10',
  buy_price: '10000',
  sell_price: '10250.5',
  realized_pnl: null,
  plan_followed: null,
  mistake_type_codes: [],
  trade_id: String(id),
  chart_interval: null,
  chart_lines: [],
  ...over,
});

const picker = (page: Page) => page.getByRole('region', { name: '매매 내역', exact: true });
const rows = (page: Page) => picker(page).getByRole('table').locator('tbody tr');
const action = (row: Locator) => row.getByRole('button');
const load = (page: Page, n: number) => action(rows(page).nth(n - 1)).click();
const press = (page: Page, name: string) =>
  dialog(page).getByRole('button', { name, exact: true }).click();
const spoken = (page: Page, text: string) =>
  expect(picker(page).getByRole('status').filter({ hasText: text })).toHaveCount(1);
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
/** 저장하고, 마지막에 보낸 종목들을 돌려준다. */
async function saveAll(page: Page, server: { bodies: { stocks: unknown[] }[] }) {
  await title(page).fill('예시 일지');
  await save(page).click();
  await expect(page).toHaveURL(`${LIST}/7`);
  return server.bodies.at(-1)?.stocks;
}
/** 입력란의 값을 화면에 놓인 순서로 읽는다. */
async function typed(page: Page, n: number) {
  const names = ['종목코드', '매수가', '매도가', '매수 수량', '실현손익', '내용'];
  const values = names.map((name) => field(page, n, name).inputValue());
  // 일시의 칸 사이에는 보이지 않는 글자가 있다.
  const times = (['매수일시', '매도일시'] as const).map(async (name) =>
    (await time(page, n, name).textContent())?.replace(/[^\d: -]/g, ''),
  );
  return Promise.all([...values, ...times]);
}

test('작성 화면에 매매를 받은 순서대로 보인다', async ({ page }) => {
  const items = [
    trade(1),
    trade(2, { stock_name: null, buy_quantity: '1234', sell_quantity: '4' }),
    trade(3, { bought_at: '2026-01-02T00:05:00Z', sold_at: '2026-01-04T15:30:00Z' }),
  ];
  await mock(page, { trades: giveTrades(items, SOURCE) });
  await open(page);

  await expect(rows(page)).toHaveCount(3);
  const texts = await rows(page).evaluateAll((all) =>
    all.map((row) => (row as HTMLElement).innerText.split(/\s*[\t\n]\s*/)),
  );
  expect(texts).toEqual([
    ['예시종목 1 (EX1)', '10주', '2026-01-05 09:20', '10,000원', '2026-01-05 14:10', '10,250.5원', '불러오기'],
    ['EX2', '1,234주 중 4주 매도', '2026-01-05 09:20', '10,000원', '2026-01-05 14:10', '10,250.5원', '불러오기'],
    // 한국 시간으로 보인다.
    ['예시종목 3 (EX3)', '10주', '2026-01-02 09:05', '10,000원', '2026-01-05 00:30', '10,250.5원', '불러오기'],
  ]);
  await expect(picker(page)).toContainText('예시 출처 · 2026-01-09 20:30 기준');
  await expect(picker(page)).toContainText('그 일지의 수정 화면에서 불러올 수 있습니다');
  // 폼의 맨 위에 있고, 여는 것만으로는 바뀌지 않는다.
  const [top, below] = [await picker(page).boundingBox(), await title(page).boundingBox()];
  expect(top?.y).toBeLessThan(below?.y ?? 0);
  await page.getByRole('link', { name: '취소' }).click();
  await expect(page).toHaveURL(LIST);
});

test('불러오면 거래 정보가 채워지고 매매 번호와 함께 저장된다', async ({ page }) => {
  const server = await mock(page, {
    trades: giveTrades([trade(1, { realized_pnl: '-1250.0000' }), trade(2)]),
  });
  await open(page);
  await load(page, 1);
  expect(await typed(page, 1)).toEqual([
    ...['EX1', '10000', '10250.5', '10', '-1250', ''],
    ...['2026-01-05 09:20', '2026-01-05 14:10'].map((text) => expect.stringContaining(text)),
  ]);
  await load(page, 2);
  await expect(field(page, 2, '실현손익')).toHaveValue('');
  // 제목은 채우지 않는다.
  await expect(title(page)).toHaveValue('');
  expect(await saveAll(page, server)).toEqual([sent(1, { realized_pnl: '-1250' }), sent(2)]);
});

test('빈 종목이 있으면 거기에, 없으면 새 종목에 넣고 다른 종목은 바꾸지 않는다', async ({ page }) => {
  const server = await mock(page, { trades: giveTrades([trade(1), trade(2), trade(3)]) });
  await open(page);
  await fillStock(page, 1, 'MINE');
  await field(page, 1, '매수가').fill('1,234');
  await field(page, 1, '내용').fill('직접 쓴 글');
  const before = await typed(page, 1);

  await load(page, 1);
  await expect(field(page, 2, '종목코드')).toHaveValue('EX1');
  await add(page).click();
  await add(page).click();
  await load(page, 3);
  await expect(field(page, 3, '종목코드')).toHaveValue('EX3');
  await expect(field(page, 4, '종목코드')).toHaveValue('');
  await load(page, 2);
  await expect(field(page, 4, '종목코드')).toHaveValue('EX2');
  await expect(stock(page, 5)).toHaveCount(0);
  expect(await typed(page, 1)).toEqual(before);

  expect(await saveAll(page, server)).toEqual([
    expect.objectContaining({
      stock_code: 'MINE',
      buy_price: '1234',
      sell_price: null,
      content: '직접 쓴 글',
      trade_id: null,
    }),
    sent(1),
    sent(3),
    sent(2),
  ]);
});

test('이미 넣은 거래 정보와 다르면 묻고, 취소하면 그대로다', async ({ page }) => {
  const server = await mock(page, {
    detail: give({ ...open1, content: '쓴 글', plan_followed: true, mistake_type_codes: ['A'] }),
    trades: giveTrades([trade(1, { stock_code: 'ex0001' })]),
  });
  await openEdit(page);
  const before = await typed(page, 1);
  await load(page, 1);
  await expect(dialog(page)).toContainText('종목 1의 거래 정보를 바꿀까요?');
  await press(page, '취소');
  await expect(dialog(page)).toHaveCount(0);
  await expect(action(rows(page).first())).toBeFocused();
  await expect(action(rows(page).first())).toHaveText('불러오기');
  expect(await typed(page, 1)).toEqual(before);

  await load(page, 1);
  await press(page, '바꾸기');
  await expect(dialog(page)).toHaveCount(0);
  await expect(action(rows(page).first())).toBeFocused();
  await expect(field(page, 1, '매수가')).toHaveValue('10000');
  // 내 기록, 봉, 선은 그대로다.
  expect(await saveAll(page, server)).toEqual([
    {
      ...sent(1),
      stock_code: 'ex0001',
      content: '쓴 글',
      plan_followed: true,
      mistake_type_codes: ['A'],
      chart_interval: '1h',
      chart_lines: LINES,
    },
  ]);
});

test('종목코드만 넣었거나 값이 같으면 묻지 않고, 실현손익을 모르면 넣은 값을 둔다', async ({ page }) => {
  const server = await mock(page, { trades: giveTrades([trade(1)]) });
  await open(page);
  await field(page, 1, '종목코드').fill(' ex1 ');
  await field(page, 1, '매수가').fill('10,000.0');
  await field(page, 1, '실현손익').fill('-500');
  await load(page, 1);
  await expect(field(page, 1, '매도가')).toHaveValue('10250.5');
  await expect(dialog(page)).toHaveCount(0);
  await expect(stock(page, 2)).toHaveCount(0);
  expect(await saveAll(page, server)).toEqual([sent(1, { realized_pnl: '-500' })]);
});

for (const [name, typedPnl, realized_pnl, told] of [
  ['앞서 불러온 매매의 실현손익은 비운다', null, null, '실현손익은 앞서 불러온 매매의 값이라 비웁니다.'],
  ['불러온 뒤 직접 고친 실현손익은 둔다', '11,000', '11000', '실현손익은 불러올 값이 없어 그대로 둡니다.'],
] as const) {
  test(`다른 매매로 바꿀 때 ${name}`, async ({ page }) => {
    const server = await mock(page, {
      trades: giveTrades([trade(1, { realized_pnl: '12000.0000' }), trade(2)]),
    });
    await open(page);
    await load(page, 1);
    await expect(field(page, 1, '실현손익')).toHaveValue('12000');
    if (typedPnl) await field(page, 1, '실현손익').fill(typedPnl);
    // 다른 값이 같으면 실현손익이 바뀔 때만 묻는다.
    if (typedPnl) await field(page, 1, '매수가').fill('9,000');
    await enterCode(page, 1, 'EX2');
    await load(page, 2);
    await expect(dialog(page)).toContainText(told);
    await press(page, '취소');
    await expect(dialog(page)).toHaveCount(0);
    await expect(field(page, 1, '실현손익')).toHaveValue(typedPnl ?? '12000');
    await load(page, 2);
    await press(page, '바꾸기');
    await expect(field(page, 1, '매수가')).toHaveValue('10000');
    expect(await saveAll(page, server)).toEqual([sent(2, { realized_pnl })]);
  });
}

test('불러올 실현손익이 있으면 넣은 값을 바꾼다고 묻고 바꾼다', async ({ page }) => {
  const server = await mock(page, { trades: giveTrades([trade(1, { realized_pnl: '-700' })]) });
  await open(page);
  await field(page, 1, '종목코드').fill('EX1');
  await field(page, 1, '실현손익').fill('500');
  await load(page, 1);
  await expect(dialog(page)).toContainText('입력한 거래 정보를 불러온 값으로 바꿉니다. 내 기록과');
  await press(page, '바꾸기');
  expect(await saveAll(page, server)).toEqual([sent(1, { realized_pnl: '-700' })]);
});

test('두 번 눌러도 한 번만 들어가고, 제거하면 다시 불러올 수 있다', async ({ page }) => {
  const server = await mock(page, {
    trades: giveTrades([trade(1), trade(2, { stock_code: 'EX1', buy_price: '9000' }), trade(3)]),
  });
  await open(page);
  await load(page, 3);
  await action(rows(page).first()).dblclick();
  await expect(action(rows(page).first())).toHaveText('종목 2 보기');
  await expect(stock(page, 3)).toHaveCount(0);

  // 같은 종목의 다른 매매는 넣을 수 없는 이유를 보인다.
  await expect(rows(page).nth(1)).toContainText('종목 2에 같은 종목이 있습니다. 다른 일지에 써 주세요.');
  await expect(action(rows(page).nth(1))).toHaveCount(0);

  await removeButton(page, 2).click();
  await press(page, '제거');
  await expect(action(rows(page).first())).toHaveText('불러오기');
  await load(page, 2);
  await expect(field(page, 2, '매수가')).toHaveValue('9000');
  await expect(rows(page).first()).toContainText('다른 일지에 써 주세요');
  expect(await saveAll(page, server)).toEqual([sent(3), sent(2, { stock_code: 'EX1', buy_price: '9000' })]);
});

for (const [name, codes, linked] of [
  ['다른 종목코드로 바꾸면 연결하지 않는다', ['ZZ9'], null],
  ['종목코드를 되돌리면 다시 연결한다', ['ZZ9', 'ex1'], '1'],
  ['거래 정보만 고치면 연결이 남는다', [], '1'],
] as const) {
  test(name, async ({ page }) => {
    const server = await mock(page, { trades: giveTrades([trade(1)]) });
    await open(page);
    await load(page, 1);
    for (const value of codes) await enterCode(page, 1, value);
    await field(page, 1, '매수가').fill('9,999');
    await expect(action(rows(page).first())).toHaveText(linked ? '종목 1 보기' : '불러오기');
    const [saved] = (await saveAll(page, server)) ?? [];
    expect(saved).toMatchObject({ trade_id: linked, buy_price: '9999' });
  });
}

test('매매가 없으면 이유를 보이고 직접 입력해 저장한다', async ({ page }) => {
  const server = await mock(page, { trades: giveTrades([], SOURCE) });
  await open(page);
  await expect(picker(page)).toContainText('일지를 쓰지 않은 매매가 없습니다. 아래에 직접 입력해 주세요.');
  await expect(picker(page)).toContainText('2026-01-09 20:30 기준');
  await expect(picker(page).getByRole('button')).toHaveCount(0);
  await fillStock(page, 1, 'MINE');
  expect(await saveAll(page, server)).toMatchObject([{ stock_code: 'MINE', trade_id: null }]);
});

test('매매를 기다리거나 못 받아도 입력이 그대로이고, 다시 시도할 수 있다', async ({ page }) => {
  test.slow();
  const gate = hold();
  const answer: { now: Respond } = { now: reject(500) };
  const server = await mock(page, {
    trades: async (route) => {
      await gate.gate;
      await answer.now(route);
    },
  });
  await open(page);
  await expect(picker(page)).toContainText('불러오는 중입니다');
  await fillStock(page, 1, 'MINE');
  await title(page).fill('쓰던 제목');
  gate.release();
  const failed = picker(page).getByText('매매 내역을 불러오지 못했습니다. 아래에 직접 입력할 수 있습니다.');
  await expect(failed).toBeVisible({ timeout: 20_000 });
  await expect(title(page)).toBeFocused();

  // 형식이 다른 응답도 실패다. 다시 시도하는 동안에도 버튼에 초점이 남는다.
  answer.now = giveTrades([trade(1, { buy_price: null })]);
  const retry = picker(page).getByRole('button', { name: '다시 시도' });
  await retry.click();
  await expect(picker(page)).toContainText('불러오는 중입니다');
  await expect(retry).toBeFocused();
  await expect(failed).toBeVisible({ timeout: 20_000 });
  answer.now = giveTrades([trade(1)]);
  await retry.click();
  await expect(rows(page)).toHaveCount(1);
  await expect(retry).toHaveCount(0);
  await expect(picker(page)).toBeFocused();

  await expect(title(page)).toHaveValue('쓰던 제목');
  expect(await saveAll(page, server)).toMatchObject([{ stock_code: 'MINE', trade_id: null }]);
});

test('다시 시도하고 다른 입력란에 쓰는 동안 응답이 와도 초점과 입력이 그대로다', async ({ page }) => {
  test.slow();
  const server = await mock(page, { trades: reject(500) });
  await open(page);
  const retry = picker(page).getByRole('button', { name: '다시 시도' });
  await expect(retry).toBeVisible({ timeout: 20_000 });
  const gate = hold();
  server.trades = async (route) => {
    await gate.gate;
    return giveTrades([trade(1)])(route);
  };
  await retry.click();
  await field(page, 1, '매수 수량').fill('10');
  await field(page, 1, '종목코드').fill('MINE');
  await typeTime(page, 1, '매수일시', '202601');
  const scrolled = await page.evaluate(() => scrollY);
  expect(scrolled).toBeGreaterThan(0);
  gate.release();
  await expect(rows(page)).toHaveCount(1);
  await page.keyboard.type('050910');
  await expect(time(page, 1, '매수일시').getByRole('spinbutton').last()).toBeFocused();
  // 위에 표가 생긴 만큼 밀릴 수는 있어도 맨 위로 올라가지 않는다.
  expect(await page.evaluate(() => scrollY)).toBeGreaterThanOrEqual(scrolled);
  expect(await saveAll(page, server)).toMatchObject([
    { stock_code: 'MINE', bought_at: '2026-01-05T09:10:00+09:00', trade_id: null },
  ]);
});

test('못 받은 채로도 직접 입력해 저장한다', async ({ page }) => {
  const server = await mock(page, { trades: reject(500) });
  await open(page);
  await fillStock(page, 1, 'MINE');
  expect(await saveAll(page, server)).toMatchObject([{ stock_code: 'MINE', trade_id: null }]);
});

test('저장이 거부되면 매매와 입력이 남아 다시 저장할 수 있다', async ({ page }) => {
  const server = await mock(page, {
    trades: giveTrades([trade(1)]),
    save: reject(400, { 'stocks.0.trade_id': '없는 매매입니다.' }),
  });
  await open(page);
  await load(page, 1);
  await title(page).fill('예시 일지');
  await overall(page).fill('쓴 글');
  await save(page).click();
  await expect(page.getByRole('alert')).toContainText('없는 매매입니다.');
  await expect(overall(page)).toHaveValue('쓴 글');
  await expect(action(rows(page).first())).toHaveText('종목 1 보기');
  server.save = (route) => route.abort();
  await save(page).click();
  await expect(page.getByRole('alert')).toContainText('저장되었는지 확인하지 못했습니다');
  await expect(action(rows(page).first())).toHaveText('종목 1 보기');
  expect(server.bodies.map(({ stocks }) => stocks)).toEqual([[sent(1)], [sent(1)]]);
});

test('저장해 본 뒤에 불러오면 채운 칸의 오류가 사라진다', async ({ page }) => {
  await mock(page, { trades: giveTrades([trade(1)]) });
  await open(page);
  await save(page).click();
  await expect(page.getByText('확인할 입력란 4개')).toBeVisible();
  await load(page, 1);
  await expect(page.getByText('확인할 입력란 1개')).toBeVisible();
  await expect(stock(page, 1).getByText('입력해 주세요')).toHaveCount(0);
});

test('불러온 종목의 차트가 바로 나오고 다섯 봉을 고를 수 있다', async ({ page }) => {
  const { asked, answer } = market();
  await mock(page, {
    candles: answer,
    trades: giveTrades([trade(1), trade(2, { sold_at: '2026-01-07T18:10:00+09:00' })]),
  });
  await open(page);
  await load(page, 1);
  await load(page, 2);
  await chart(page, 1).scrollIntoViewIfNeeded();
  await expect(chart(page, 1)).toContainText('매수 표시: 2026-01-05 09:20. 매도 표시: 2026-01-05 14:10');
  await expect(stock(page, 1)).toContainText('이름 EX1');
  expect(asked[0]?.get('stock_code')).toBe('EX1');
  expect(asked[0]?.get('interval')).toBe('5m');
  for (const [name, value] of [
    ['15분', '15m'],
    ['1시간', '1h'],
    ['4시간', '4h'],
    ['일봉', '1d'],
    ['5분', '5m'],
  ] as const) {
    await interval(page, 1, name).click();
    await expect(interval(page, 1, name)).toHaveAttribute('aria-pressed', 'true');
    await expect(canvas(page, 1)).toBeVisible();
    await expect(chart(page, 1)).toContainText('매도 표시: 2026-01-05');
    expect(asked.some((one) => one.get('stock_code') === 'EX1' && one.get('interval') === value)).toBe(true);
  }

  // 며칠에 걸치면 일봉이고, 정규장이 끝난 뒤의 매도는 그날 마지막 봉에 표시한다.
  await chart(page, 2).scrollIntoViewIfNeeded();
  await expect(chart(page, 2)).toContainText('매수 표시: 2026-01-05. 매도 표시: 2026-01-07');
  await interval(page, 2, '5분').click();
  await expect(chart(page, 2)).toContainText('매도 표시: 2026-01-07 15:25');
});

test('수정 화면에는 연결되지 않은 자기 종목의 매매만 보이고 불러오면 연결된다', async ({ page }) => {
  const kept = { ...base, stock_code: 'EX2', trade_id: '9', chart_lines: [], chart_interval: null };
  const server = await mock(page, {
    detail: give(open1, kept),
    trades: giveTrades([
      trade(1, { stock_code: 'EX0001', bought_at: open1.bought_at, sold_at: open1.sold_at }),
      trade(2),
      trade(3),
    ]),
  });
  await openEdit(page);
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText('EX0001');
  await expect(picker(page)).not.toContainText('수정 화면에서');
  await load(page, 1);
  await expect(action(rows(page).first())).toHaveText('종목 1 보기');
  expect(await saveAll(page, server)).toMatchObject([
    {
      stock_code: 'EX0001',
      trade_id: '1',
      buy_price: '10000',
      chart_interval: '1h',
      chart_lines: LINES,
    },
    { stock_code: 'EX2', trade_id: '9' },
  ]);
});

test('수정 화면에 불러올 매매가 없거나 못 받으면 매매 내역이 없다', async ({ page }) => {
  const server = await mock(page, { detail: give(open1), trades: giveTrades([trade(1)], SOURCE) });
  const answered = () => page.waitForResponse('**/api/stocks/trades?has_journal=false');
  for (const trades of [server.trades, giveTrades(), reject(500)]) {
    server.trades = trades;
    await Promise.all([answered(), page.goto(EDIT)]);
    await expect(title(page)).toHaveValue('예시 일지');
    await expect(page.getByText('매매 내역')).toHaveCount(0);
  }
});

test('1년이 지난 종목에 불러와도 저장된 봉과 선을 그대로 보낸다', async ({ page }) => {
  const server = await mock(page, {
    detail: give(locked, other),
    trades: giveTrades([trade(1, { stock_code: 'EX0001' })]),
  });
  await openEdit(page);
  await load(page, 1);
  await press(page, '바꾸기');
  await expect(field(page, 1, '매수가')).toHaveValue('10000');
  expect(await saveAll(page, server)).toMatchObject([
    { trade_id: '1', chart_interval: '1h', chart_lines: LINES },
    { stock_code: 'EX0002', trade_id: null, buy_price: null },
  ]);
});

for (const count of [1, 6, 300]) {
  test(`매매 ${count}건이 어느 폭에서도 넘치지 않는다`, async ({ page }) => {
    const items = Array.from({ length: count }, (_, i) =>
      trade(i + 1, {
        stock_name: i === 0 ? '아주긴이름의예시종목'.repeat(5) : `예시종목 ${i + 1}`,
        buy_quantity: i === 0 ? '123456789012' : '10',
        buy_price: i === 0 ? '123456789012345.1234' : '10000',
        sell_price: i === 0 ? '123456789012345.1234' : '10000',
      }),
    );
    await mock(page, { trades: giveTrades(items, SOURCE) });
    await open(page);
    await load(page, 1);
    if (count > 5) {
      await expect(rows(page)).toHaveCount(5);
      await picker(page).getByRole('button', { name: `나머지 ${count - 5}건 보기` }).click();
      await expect(rows(page)).toHaveCount(count);
      await expect(picker(page).getByRole('button', { name: '접기' })).toBeFocused();
    }
    for (const width of [320, 375, 800, 801, 1100, 1101, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(page.getByRole('columnheader')).toHaveCount(width > 800 ? 4 : 3);
      expect(await overflow(page), `폭 ${width}`).toBe(0);
      // 칸 안에서도 잘리거나 옆 칸을 덮지 않는다.
      const spilled = await picker(page)
        .locator('td')
        .evaluateAll((cells) => cells.filter((cell) => cell.scrollWidth > cell.clientWidth).length);
      expect(spilled, `폭 ${width}`).toBe(0);
    }
  });
}

test('키보드로 불러오고 그 종목으로 간다', async ({ page }) => {
  await mock(page, { trades: giveTrades([trade(1), trade(2)]) });
  await open(page);
  const [first, second] = [action(rows(page).first()), action(rows(page).nth(1))];
  await first.focus();
  await page.keyboard.press('Enter');
  await expect(first).toHaveText('종목 1 보기');
  await expect(first).toBeFocused();
  await spoken(page, '예시종목 1 (EX1) 매매를 종목 1에 불러왔습니다');
  await page.keyboard.press('Tab');
  await expect(second).toBeFocused();
  await page.keyboard.press('Space');
  await spoken(page, '예시종목 2 (EX2) 매매를 종목 2에 불러왔습니다');
  await expect(second).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(code(page, 2)).toBeFocused();
  await expect(code(page, 2)).toBeInViewport({ ratio: 1 });
  await expect(stock(page, 3)).toHaveCount(0);
});

test('입력란을 벗어나지 않고 눌러도 넣던 종목코드를 먼저 반영한다', async ({ page }) => {
  const { asked, answer } = market();
  const server = await mock(page, { candles: answer, trades: giveTrades([trade(1)]) });
  await open(page);
  await code(page, 1).pressSequentially('MINE');
  await action(rows(page).first()).evaluate((button: HTMLElement) => button.click());
  await expect(code(page, 2)).toHaveValue('EX1');
  await expect(code(page, 1)).toBeFocused();
  await expect.poll(() => asked.map((one) => one.get('stock_code'))).toContain('MINE');
  await removeButton(page, 1).click();
  await press(page, '제거');
  expect(await saveAll(page, server)).toEqual([sent(1)]);
});

test('선이 있는 종목의 코드를 바꾸다가 누르면 선을 지울지 먼저 묻는다', async ({ page }) => {
  await mock(page, {
    detail: give({ ...open1, stock_code: 'EX1' }),
    trades: giveTrades([trade(1)]),
  });
  await openEdit(page);
  const before = await typed(page, 1);
  await code(page, 1).fill('ZZ9');
  await action(rows(page).first()).evaluate((button: HTMLElement) => button.click());
  await expect(dialog(page)).toContainText('종목코드를 바꿀까요?');
  await press(page, '취소');
  await expect(stock(page, 2)).toHaveCount(0);
  expect(await typed(page, 1)).toEqual(before);
});

test.describe('터치', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 800 } });

  test('종목코드를 넣다가 바로 눌러도 한 번에 불러온다', async ({ page }) => {
    await mock(page, { trades: giveTrades([trade(1), trade(2)]) });
    await open(page);
    await code(page, 1).tap();
    await page.keyboard.type('MINE');
    await action(rows(page).first()).tap();
    await expect(code(page, 2)).toHaveValue('EX1');
    await action(rows(page).nth(1)).tap();
    await expect(code(page, 3)).toHaveValue('EX2');
    await action(rows(page).nth(1)).tap();
    await expect(code(page, 3)).toBeInViewport({ ratio: 1 });
  });
});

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
