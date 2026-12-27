import { expect, type Page, test } from '@playwright/test';
import {
  accept,
  add,
  dialog,
  field,
  fillStock,
  hold,
  LIST,
  mock,
  overall,
  reject,
  removeButton,
  returnToWindow,
  type Respond,
  save,
  stock,
  summary,
  time,
  title,
  TYPES,
  typeTime,
} from './journalForm';

test.use({ timezoneId: 'Asia/Seoul' });

const DETAIL = `${LIST}/7`;
const EDIT = `${DETAIL}/edit`;

// 만든 값이며 실제 거래가 아니다. 화면이 보이는 것보다 자릿수가 많거나 다른 형식이다.
const exact = {
  stock_code: 'EX0001',
  content: '앞 줄\r\n뒤 줄  \n',
  bought_at: '2026-01-05T09:10:42.512345+09:00',
  sold_at: '2026-01-05T00:20:30Z',
  buy_quantity: '123456789012.12345678',
  buy_price: '10000.0000',
  sell_price: '10000.1234',
  realized_pnl: '-0.0001',
  plan_followed: true,
  mistake_type_codes: ['OLD', 'A'],
  trade_id: null,
  chart_interval: '15m',
  chart_lines: [
    { type: 'horizontal', price: '1000.0' },
    {
      type: 'trend',
      points: [
        { time: '2026-01-06T04:00:00Z', price: '1010.5000' },
        { time: '2026-01-05T09:00:00+09:00', price: '995' },
      ],
    },
  ],
};
const bare = {
  stock_code: 'EX0002',
  content: null,
  bought_at: '2026-01-06T09:00:00+09:00',
  sold_at: null,
  buy_quantity: '10.00000000',
  buy_price: null,
  sell_price: null,
  realized_pnl: null,
  plan_followed: null,
  mistake_type_codes: [],
  trade_id: null,
  chart_interval: null,
  chart_lines: [],
};
const plain = {
  ...bare,
  stock_code: 'EX0003',
  content: '셋째 글',
  realized_pnl: '0.0000',
  chart_interval: '1d',
  chart_lines: [{ type: 'horizontal', price: '2000.0000' }],
};
const STOCKS = [exact, bare, plain];
const names: Record<string, string> = { EX0001: '예시종목 가', EX0003: '예시종목 다' };

const journal = (over: Record<string, unknown> = {}) => ({
  journal_id: '7',
  title: '예시 일지',
  currency_code: 'KRW',
  content: '전체 글',
  total_realized_pnl: '-0.0001',
  stocks: STOCKS.map((one) => ({
    ...one,
    stock_name: names[one.stock_code] ?? null,
    holding_days: null,
    // 기간이 지난 종목은 저장된 봉과 선을 그대로 보내야 저장된다.
    chart_editable: one !== exact,
  })),
  created_by: 'sample-user',
  created_at: '2026-01-08T21:40:00.123456+09:00',
  updated_by: 'sample-user',
  updated_at: '2026-01-09T08:20:00.654321+09:00',
  ...over,
});
const give =
  (over: Record<string, unknown> = {}): Respond =>
  (route) =>
    route.fulfill({ json: journal(over) });

const listed: Respond = (route) =>
  route.fulfill({ json: { items: [summary(7)], total_count: 1 } });

async function openEdit(page: Page) {
  await page.goto(EDIT);
  await expect(page.getByRole('heading', { name: '일지 수정' })).toBeVisible();
}

test('제목만 고치면 나머지는 받은 글자 그대로 보낸다', async ({ page }) => {
  const server = await mock(page, { detail: give() });
  await page.goto(DETAIL);
  await page.getByRole('link', { name: '수정', exact: true }).click();
  await expect(page).toHaveURL(EDIT);

  await expect(title(page)).toHaveValue('예시 일지');
  await expect(overall(page)).toHaveValue('전체 글');
  await expect(field(page, 1, '종목코드')).toHaveValue('EX0001');
  await expect(stock(page, 1)).toContainText('예시종목 가');
  await expect(time(page, 1, '매수일시')).toContainText('2026-01-05 09:10');
  await expect(time(page, 1, '매도일시')).toContainText('2026-01-05 09:20');
  await expect(field(page, 1, '매수 수량')).toHaveValue('123456789012.12345678');
  await expect(field(page, 1, '매수가')).toHaveValue('10000');
  await expect(field(page, 1, '매도가')).toHaveValue('10000.1234');
  await expect(field(page, 1, '실현손익')).toHaveValue('-0.0001');
  await expect(field(page, 2, '매수 수량')).toHaveValue('10');
  await expect(field(page, 2, '매수가')).toHaveValue('');
  await expect(field(page, 3, '실현손익')).toHaveValue('0');

  // 고치지 않고 드나든 입력란은 그대로다.
  await field(page, 1, '내용').focus();
  await field(page, 1, '매수 수량').focus();
  await time(page, 1, '매수일시').getByRole('spinbutton').first().click();
  await title(page).fill('고친 제목');
  await save(page).click();
  await expect(page).toHaveURL(DETAIL);
  await expect(page.getByRole('heading', { name: '고친 제목' })).toBeVisible();
  expect(server.bodies).toEqual([
    {
      title: '고친 제목',
      currency_code: 'KRW',
      content: '전체 글',
      stocks: STOCKS,
      updated_at: '2026-01-09T08:20:00.654321+09:00',
    },
  ]);
  // 뒤로 가도 폼이 다시 나오지 않는다.
  await page.goBack();
  await expect(page).toHaveURL(DETAIL);
});

test('종목을 고치고 빼고 더하면 고친 것만 바뀐다', async ({ page }) => {
  const server = await mock(page, { detail: give({ updated_by: null, updated_at: null }) });
  await openEdit(page);
  await overall(page).fill('고친 글');
  await field(page, 1, '매수가').fill('12,000');
  await typeTime(page, 1, '매도일시', '202601060000');
  await removeButton(page, 2).click();
  await expect(dialog(page)).toContainText('종목 2에 입력한 내용이 모두 지워집니다.');
  await dialog(page).getByRole('button', { name: '제거' }).click();
  await expect(field(page, 2, '종목코드')).toHaveValue('EX0003');
  await expect(stock(page, 2)).toContainText('예시종목 다');
  await add(page).click();
  await fillStock(page, 3, 'EX0009');
  await save(page).click();
  await expect(page).toHaveURL(DETAIL);

  expect(server.bodies).toHaveLength(1);
  expect(server.bodies[0]).toMatchObject({ content: '고친 글', updated_at: null });
  expect(server.bodies[0]?.stocks).toEqual([
    { ...exact, buy_price: '12000', sold_at: '2026-01-06T00:00:00+09:00' },
    plain,
    {
      ...bare,
      stock_code: 'EX0009',
      bought_at: '2026-01-05T09:10:00+09:00',
      buy_quantity: '10',
    },
  ]);
});

test('1년이 지난 종목은 뺐다 다시 넣어도 저장된 봉과 선을 되찾고 다른 코드에는 넣지 않는다', async ({ page }) => {
  const server = await mock(page, { detail: give() });
  await openEdit(page);
  await removeButton(page, 1).click();
  await dialog(page).getByRole('button', { name: '제거' }).click();
  await expect(field(page, 1, '종목코드')).toHaveValue('EX0002');
  await field(page, 2, '종목코드').fill('EX0008');
  await field(page, 2, '종목코드').press('Tab');
  await dialog(page).getByRole('button', { name: '바꾸기' }).click();
  await add(page).click();
  await fillStock(page, 3, ' ex0001 ');
  await save(page).click();
  await expect(page).toHaveURL(DETAIL);

  const chart = ({ chart_interval, chart_lines }: Record<string, unknown>) => ({
    chart_interval,
    chart_lines,
  });
  const none = { chart_interval: null, chart_lines: [] };
  // 고른 봉은 다른 종목에도 뜻이 있어 남는다.
  const kept = { ...none, chart_interval: '1d' };
  expect(server.bodies[0]?.stocks.map(chart)).toEqual([none, kept, chart(exact)]);
  expect(server.bodies[0]?.stocks[2]).not.toHaveProperty('chart_editable');
});

test('고친 값만 검사하고 같은 분에 판 시각은 매수보다 빨라지지 않는다', async ({ page }) => {
  const server = await mock(page, { detail: give() });
  await openEdit(page);
  await field(page, 1, '매수 수량').fill('1.5');
  await save(page).click();
  await expect(page.getByText('확인할 입력란 1개')).toBeVisible();
  await expect(field(page, 1, '매수 수량')).toBeFocused();
  // 받은 값으로 돌아가면 다시 받아들인다.
  await field(page, 1, '매수 수량').fill('123456789012.12345678');
  await expect(page.getByText('확인할 입력란')).toHaveCount(0);

  // 매수는 09:10:42다. 화면에는 초가 보이지 않는다.
  await typeTime(page, 1, '매도일시', '202601050910');
  await save(page).click();
  await expect(page).toHaveURL(DETAIL);
  expect(server.bodies[0]?.stocks[0]).toEqual({ ...exact, sold_at: exact.bought_at });
});

test('검사 결과가 그려지는 순간에 다음 글자를 넣어도 채워진 일시가 비워지지 않는다', async ({ page }) => {
  await mock(page, { detail: give() });
  await openEdit(page);
  await field(page, 1, '매수 수량').fill('1.5');
  await save(page).click();
  await expect(page.getByText('확인할 입력란 1개')).toBeVisible();
  const sold = time(page, 1, '매도일시');
  // 글자가 effect보다 먼저 처리되는지는 그때마다 달라, 한 번으로는 놓칠 수 있다.
  for (let i = 0; i < 12; i += 1) {
    await sold.getByRole('spinbutton').first().click();
    await page.keyboard.type('202');
    await expect(sold.locator('..')).toContainText('끝까지 입력해');
    // 연도를 다 넣어 오류가 사라지면, 화면이 바뀐 직후이고 effect가 돌기 전에 0을 넣는다.
    await sold.evaluate((element) => {
      const root = element.parentElement ?? element;
      const watcher = new MutationObserver(() => {
        if (root.textContent?.includes('끝까지 입력해')) return;
        watcher.disconnect();
        const month = document.activeElement;
        if (!month) return;
        month.textContent = '0';
        month.dispatchEvent(new InputEvent('input', { bubbles: true }));
      });
      watcher.observe(root, { subtree: true, childList: true, characterData: true });
    });
    await page.keyboard.type('6');
    await expect(sold.getByRole('spinbutton').nth(1)).not.toHaveText('01');
    await expect(sold).toContainText('2026-00-05 09:20');
    await page.keyboard.type('1');
    await expect(sold).toContainText('2026-01-05 09:20');
  }
});

test('바꾼 것이 없으면 보내지 않고 상세로 돌아간다', async ({ page }) => {
  const server = await mock(page, { detail: give() });
  const types = () => stock(page, 1).getByRole('group', { name: '실수유형' });
  const reverted = [
    async () => {},
    async () => {
      await title(page).fill('가');
      await title(page).fill('예시 일지');
    },
    async () => {
      await field(page, 1, '내용').press('End');
      await page.keyboard.type('가');
      await page.keyboard.press('Backspace');
    },
    async () => {
      await types().getByLabel('예전 유형').uncheck();
      await types().getByLabel('예전 유형').check();
    },
    async () => {
      await add(page).click();
      await removeButton(page, 4).click();
    },
  ];
  for (const change of reverted) {
    await openEdit(page);
    await expect(types()).toContainText('예전 유형');
    await change();
    await save(page).click();
    await expect(page).toHaveURL(DETAIL);
    await expect(page.getByRole('link', { name: '수정', exact: true })).toBeVisible();
  }
  expect(server.bodies).toEqual([]);
});

test('먼저 바뀐 일지는 덮어쓰지 않고 입력을 남긴다', async ({ page }) => {
  let reads = 0;
  const latest = { title: '다른 곳에서 고친 제목', updated_at: '2026-01-10T09:00:00.000001+09:00' };
  const server = await mock(page, { save: reject(409) });
  server.detail = (route) => {
    reads += 1;
    return give()(route);
  };
  await openEdit(page);
  await title(page).fill('내 제목');
  await overall(page).fill('내 전체 글');
  await field(page, 1, '내용').fill('내 첫째 글');
  await field(page, 3, '내용').fill('내 셋째 글');

  // 그 사이 다른 곳에서 바뀌었다. 창을 다시 보아도 조회하지 않는다.
  server.detail = (route) => {
    reads += 1;
    return give(latest)(route);
  };
  const opened = reads;
  await returnToWindow(page);
  await page.waitForTimeout(300);
  expect(reads).toBe(opened);

  await save(page).click();
  const alert = page.getByRole('alert');
  await expect(alert).toBeFocused();
  await expect(alert).toContainText('이 일지가 그 사이 바뀌었습니다');
  await expect(alert.getByText('이 일지가 그 사이 바뀌었습니다')).toHaveCSS(
    'color',
    'rgb(111, 86, 0)',
  );
  await expect(alert).not.toContainText('서버 원문');
  await expect(alert.getByRole('link', { name: '새 탭에서 최신 내용 열기' })).toHaveAttribute(
    'href',
    DETAIL,
  );
  expect(server.bodies[0]?.updated_at).toBe('2026-01-09T08:20:00.654321+09:00');
  const load = alert.getByRole('button', { name: '최신 내용 불러오기' });
  const expectKept = async () => {
    await expect(title(page)).toHaveValue('내 제목');
    await expect(overall(page)).toHaveValue('내 전체 글');
    await expect(field(page, 1, '내용')).toHaveValue('내 첫째 글');
    await expect(field(page, 3, '내용')).toHaveValue('내 셋째 글');
  };
  await load.click();
  await dialog(page).getByRole('button', { name: '취소' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(load).toBeFocused();
  await expectKept();
  expect(reads).toBe(opened);

  // 불러오지 못하면 입력이 남고 다시 할 수 있다.
  server.detail = reject(500);
  await load.click();
  await dialog(page).getByRole('button', { name: '불러오기' }).click();
  await expect(alert).toContainText('최신 내용을 불러오지 못했습니다');
  await expect(dialog(page)).toHaveCount(0);
  await expect(alert).toBeFocused();
  await expectKept();

  server.detail = give(latest);
  await load.click();
  await dialog(page).getByRole('button', { name: '불러오기' }).click();
  await expect(title(page)).toHaveValue('다른 곳에서 고친 제목');
  await expect(title(page)).toBeFocused();
  await expect(overall(page)).toHaveValue('전체 글');
  await expect(field(page, 3, '내용')).toHaveValue('셋째 글');
  await expect(alert).toHaveCount(0);
  await title(page).fill('합친 제목');
  server.save = accept;
  await save(page).click();
  await expect(page).toHaveURL(DETAIL);
  expect(server.bodies[1]?.updated_at).toBe(latest.updated_at);
});

test('409 뒤에 취소하면 상세는 최신 내용이다', async ({ page }) => {
  const server = await mock(page, { detail: give(), save: reject(409) });
  await openEdit(page);
  await title(page).fill('내 제목');
  await save(page).click();
  await expect(page.getByRole('alert')).toBeVisible();
  server.detail = give({ title: '최신 제목' });
  await page.getByRole('link', { name: '취소' }).click();
  await dialog(page).getByRole('button', { name: '나가기' }).click();
  await expect(page.getByRole('heading', { name: '최신 제목' })).toBeVisible();
  await expect(page).toHaveURL(DETAIL);
});

for (const [name, respond, message, link] of [
  ['404', reject(404), '일지를 찾을 수 없습니다', 0],
  ['500', reject(500), '저장하지 못했습니다', 0],
  ['연결 실패', (route) => route.abort(), '저장되었는지 확인하지 못했습니다', 1],
] satisfies [string, Respond, string, number][]) {
  test(`수정에 실패해도 입력이 남고 다시 저장할 수 있다: ${name}`, async ({ page }) => {
    const server = await mock(page, { detail: give(), save: respond });
    await openEdit(page);
    await field(page, 3, '내용').fill('고친 글');
    await save(page).click();
    const alert = page.getByRole('alert');
    await expect(alert).toContainText(message);
    await expect(alert).toBeFocused();
    await expect(alert.getByRole('link', { name: '새 탭에서 저장된 내용 열기' })).toHaveCount(link);
    await expect(field(page, 3, '내용')).toHaveValue('고친 글');
    server.save = accept;
    await save(page).click();
    await expect(page).toHaveURL(DETAIL);
    expect(server.bodies[1]).toEqual(server.bodies[0]);
  });
}

test('원화가 아니면 상세만 보이고 수정할 수 없다', async ({ page }) => {
  await mock(page, { detail: give({ currency_code: 'USD' }) });
  const reason = page.getByText('통화가 USD인 일지는 수정할 수 없습니다');
  await page.goto(DETAIL);
  await expect(reason).toBeVisible();
  await expect(page.getByRole('link', { name: '수정', exact: true })).toHaveCount(0);
  await page.goto(EDIT);
  await expect(reason).toBeVisible();
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await page.getByRole('link', { name: '상세로 이동' }).click();
  await expect(page.getByRole('heading', { name: '예시 일지' })).toBeVisible();
});

test('없는 일지의 수정 주소는 찾을 수 없다고 알린다', async ({ page }) => {
  await mock(page, { detail: reject(404) });
  for (const address of [EDIT, `${LIST}/abc/edit`]) {
    await page.goto(address);
    await expect(page.getByRole('heading', { name: '일지를 찾을 수 없습니다' })).toBeVisible();
  }
});

test('종목명과 사용 안 함 유형은 받은 종목코드일 때만 유지한다', async ({ page }) => {
  const server = await mock(page, { detail: give() });
  await openEdit(page);
  const old = (n: number) => stock(page, n).getByLabel('예전 유형 (사용 안 함)');
  await expect(old(1)).toBeChecked();
  await expect(old(2)).toHaveCount(0);
  await old(1).uncheck();
  await expect(old(1)).not.toBeChecked();
  await old(1).check();

  const code = field(page, 1, '종목코드');
  await code.fill('EX00');
  await expect(stock(page, 1)).not.toContainText('예시종목 가');
  await code.fill(' ex0001 ');
  await expect(stock(page, 1)).toContainText('예시종목 가');

  // 다른 종목이면 새로 고른 것이라 서버가 거부하고, 빼면 다시 고를 수 없다.
  await code.fill('EX0008');
  await code.press('Tab');
  await dialog(page).getByRole('button', { name: '바꾸기' }).click();
  server.save = reject(400, { 'stocks.0.mistake_type_codes': '사용하지 않는 유형입니다.' });
  await save(page).click();
  await expect(stock(page, 1).getByRole('group', { name: '실수유형' })).toBeFocused();
  await expect(stock(page, 1)).toContainText('사용하지 않는 유형입니다.');
  await old(1).click();
  await expect(old(1)).toHaveCount(0);
  await expect(stock(page, 1).getByRole('group', { name: '실수유형' })).toBeFocused();
  server.save = accept;
  await save(page).click();
  await expect(page).toHaveURL(DETAIL);
  expect(server.bodies[1]?.stocks[0]).toEqual({
    ...exact,
    stock_code: 'EX0008',
    mistake_type_codes: ['A'],
    chart_interval: null,
    chart_lines: [],
  });
});

test('실수유형을 못 불러와도 고른 유형을 유지해 저장한다', async ({ page }) => {
  test.setTimeout(45_000);
  const server = await mock(page, { detail: give(), types: reject(500) });
  await openEdit(page);
  await expect(stock(page, 1)).toContainText('이미 고른 2개는 그대로 저장됩니다', {
    timeout: 15_000,
  });
  await expect(stock(page, 2)).not.toContainText('이미 고른');
  await title(page).fill('고친 제목');
  await save(page).click();
  await expect(page).toHaveURL(DETAIL);
  expect(server.bodies[0]?.stocks).toEqual(STOCKS);
});

test('쓸 수 있는 유형이 없어도 이미 고른 유형은 보인다', async ({ page }) => {
  const none = TYPES.map((type) => ({ ...type, enabled: false }));
  await mock(page, { detail: give(), types: (route) => route.fulfill({ json: none }) });
  await openEdit(page);
  await expect(stock(page, 1).getByRole('checkbox')).toHaveCount(2);
  await expect(stock(page, 2)).toContainText('등록된 실수유형이 없습니다');
});

test('수정 화면은 받아 둔 상세가 아니라 새로 받은 값으로 연다', async ({ page }) => {
  const server = await mock(page, { detail: give(), list: listed });
  await page.goto(`${LIST}?title=a`);
  await page.getByRole('link', { name: '예시 일지 7' }).click();
  await expect(page.getByRole('heading', { name: '예시 일지' })).toBeVisible();
  const edit = page.getByRole('link', { name: '수정', exact: true });
  const loading = hold();
  server.detail = async (route) => {
    await loading.gate;
    await give({ title: '새 제목' })(route);
  };
  await edit.click();
  await expect(page.getByRole('progressbar', { name: '불러오는 중', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: '일지 수정' })).toHaveCount(0);
  loading.release();
  await expect(title(page)).toHaveValue('새 제목');

  // 취소하고 목록으로 가도 보던 조건이 남는다.
  await page.getByRole('link', { name: '취소' }).click();
  server.detail = reject(500);
  await edit.click();
  await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible();
  server.detail = give();
  await page.getByRole('button', { name: '다시 시도' }).click();
  await expect(title(page)).toHaveValue('예시 일지');
  await page.getByRole('link', { name: '취소' }).click();
  await page.getByRole('link', { name: '목록', exact: true }).click();
  await expect(page).toHaveURL(`${LIST}?title=a`);
});

test('고친 뒤의 목록과 상세에 예전 값이 보이지 않는다', async ({ page }) => {
  const server = await mock(page, { detail: give(), list: listed });
  await page.goto(LIST);
  await page.getByRole('link', { name: '예시 일지 7' }).click();
  await page.getByRole('link', { name: '수정', exact: true }).click();
  await title(page).fill('고친 제목');
  // 한 번이라도 그려지면 남긴다.
  await page.evaluate(() => {
    const seen = new Set<string>();
    Object.assign(window, { seen });
    new MutationObserver(() => {
      const heading = document.querySelector('h1')?.textContent;
      if (heading) seen.add(heading);
      if (document.querySelector('table')?.textContent?.includes('예시 일지 7')) seen.add('예전 목록');
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  server.list = async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const item = { ...summary(7), title: '고친 제목' };
    await route.fulfill({ json: { items: [item], total_count: 1 } });
  };
  await save(page).click();
  await expect(page.getByRole('heading', { name: '고친 제목' })).toBeVisible();
  await page.getByRole('link', { name: '목록', exact: true }).click();
  await expect(page.getByRole('link', { name: '고친 제목' })).toBeVisible();
  const seen = await page.evaluate(() => [...(window as never as { seen: Set<string> }).seen]);
  expect(seen).toEqual(['일지 수정', '고친 제목', '매매일지']);
});

test('고친 것이 있으면 나가기 전에 묻는다', async ({ page }) => {
  await mock(page, { detail: give() });
  await openEdit(page);
  await page.getByRole('link', { name: '취소' }).click();
  await expect(page).toHaveURL(DETAIL);
  await page.getByRole('link', { name: '수정', exact: true }).click();
  await stock(page, 1).getByRole('radio', { name: '미평가' }).check();
  await page.getByRole('link', { name: '취소' }).click();
  await expect(dialog(page)).toContainText('저장하지 않고 나갈까요?');
  await dialog(page).getByRole('button', { name: '나가기' }).click();
  await expect(page).toHaveURL(DETAIL);
});

test('키보드만으로 상세에서 열어 고치고 저장한다', async ({ page }) => {
  const server = await mock(page, { detail: give() });
  await page.goto(DETAIL);
  await page.getByRole('link', { name: '목록', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: '수정', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: '일지 수정' })).toBeVisible();
  await save(page).focus();
  await page.keyboard.press('Tab');
  await expect(title(page)).toBeFocused();
  // 들어오면 글자가 모두 선택되므로 끝으로 옮긴다.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.type('!');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(DETAIL);
  expect(server.bodies).toMatchObject([{ title: '예시 일지!', stocks: STOCKS }]);
});

test.describe('다른 시간대', () => {
  test.use({ timezoneId: 'America/New_York' });
  test('그 시간대로 보이고, 고치지 않은 시각은 받은 글자 그대로다', async ({ page }) => {
    const server = await mock(page, { detail: give() });
    await openEdit(page);
    await expect(time(page, 1, '매수일시')).toContainText('2026-01-04 19:10');
    await typeTime(page, 1, '매도일시', '202601050900');
    await save(page).click();
    await expect(page).toHaveURL(DETAIL);
    const [first, ...others] = STOCKS;
    expect(server.bodies[0]?.stocks).toEqual([
      { ...first, sold_at: '2026-01-05T09:00:00-05:00' },
      ...others,
    ]);
  });
});

for (const width of [320, 340, 359, 360, 375, 800, 801, 899, 900, 1100, 1101, 1440]) {
  test(`폭 ${width}에서 상세의 버튼과 수정 폼이 잘리지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const wide = STOCKS.map((one, i) => ({
      ...one,
      stock_code: String(i) + 'W'.repeat(19),
      stock_name: '아주 긴 예시종목 이름 '.repeat(3),
      holding_days: null,
      chart_editable: true,
    }));
    const server = await mock(page, {
      detail: give({ title: '가'.repeat(200), stocks: wide }),
      save: reject(409),
    });
    const overflow = () =>
      page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await page.goto(DETAIL);
    await expect(page.getByRole('link', { name: '수정', exact: true })).toBeInViewport({ ratio: 1 });
    expect(await overflow()).toBe(0);
    await openEdit(page);
    await expect(stock(page, 1)).toContainText('예전 유형');
    expect(await overflow()).toBe(0);
    const clipped = await page
      .locator('.MuiPickersInputBase-sectionsContainer')
      .evaluateAll((boxes) => boxes.map((box) => box.scrollWidth - box.clientWidth));
    expect(clipped).toEqual([0, 0, 0, 0, 0, 0]);
    await title(page).fill('가');
    await save(page).click();
    await expect(page.getByRole('button', { name: '최신 내용 불러오기' })).toBeInViewport({ ratio: 1 });
    expect(await overflow()).toBe(0);
    server.detail = give({ currency_code: 'USD' });
    await page.goto(DETAIL);
    await expect(page.getByText('통화가 USD인')).toBeInViewport({ ratio: 1 });
    expect(await overflow()).toBe(0);
  });
}
