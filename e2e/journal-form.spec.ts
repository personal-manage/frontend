import { expect, type Page, type Route, test } from '@playwright/test';

test.use({ timezoneId: 'Asia/Seoul' });

const LIST = '/stocks/journals';
const NEW = `${LIST}/new`;
const NOW = new Date('2026-01-10T12:00:30+09:00');

const TYPES = [
  { code: 'A', code_name: '예시 유형 가', enabled: true },
  { code: 'B', code_name: '예시 유형 나', enabled: true },
  { code: 'OLD', code_name: '예전 유형', enabled: false },
];

interface Body {
  title: string;
  content: string | null;
  stocks: Record<string, unknown>[];
}
/** 저장 요청의 본문으로 서버가 돌려줄 일지를 만든다. */
const saved = (body: Body) => ({
  ...body,
  journal_id: '7',
  total_realized_pnl: null,
  stocks: body.stocks.map((stock) => ({ ...stock, stock_name: null, holding_days: null })),
  created_by: 'sample-user',
  created_at: '2026-01-10T12:00:31.123456+09:00',
  updated_by: null,
  updated_at: null,
});
const summary = (id: number) => ({
  journal_id: String(id),
  title: `예시 일지 ${id}`,
  currency_code: 'KRW',
  total_realized_pnl: null,
  missing_pnl_count: 1,
  created_at: '2026-01-02T20:00:00+09:00',
  updated_at: null,
});

type Respond = (route: Route) => unknown;
const accept: Respond = (route) =>
  route.fulfill({ status: 201, json: saved(route.request().postDataJSON() as Body) });
const reject = (status: number, fields?: Record<string, string>): Respond => {
  return (route) => route.fulfill({ status, json: { code: 'X', message: '서버 원문', fields } });
};

interface Server {
  save: Respond;
  list: Respond;
  types: Respond;
  /** 보낸 저장 요청의 본문 */
  bodies: Body[];
}
/** 시각을 고정하고 모든 요청에 가짜로 응답한다. 응답은 시험 중에 바꿀 수 있다. */
async function mock(page: Page, over: Partial<Server> = {}): Promise<Server> {
  const server: Server = {
    save: accept,
    list: (route) => route.fulfill({ json: { items: [summary(1)], total_count: 1 } }),
    types: (route) => route.fulfill({ json: TYPES }),
    bodies: [],
    ...over,
  };
  await page.clock.setFixedTime(NOW);
  await page.route('**/api/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.startsWith('/api/common-codes/')) return server.types(route);
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON() as Body;
      server.bodies.push(body);
      return server.save(route);
    }
    if (/\/journals\/\d+$/.test(pathname)) {
      return route.fulfill({ json: saved(server.bodies.at(-1) ?? { title: '', content: null, stocks: [] }) });
    }
    return server.list(route);
  });
  return server;
}

const stock = (page: Page, n: number) => page.getByRole('region', { name: `종목 ${n}`, exact: true });
const field = (page: Page, n: number, name: string) =>
  stock(page, n).getByRole('textbox', { name, exact: true });
const title = (page: Page) => page.getByRole('textbox', { name: '제목', exact: true });
const overall = (page: Page) => page.getByRole('textbox', { name: '전체 글' });
const save = (page: Page) => page.getByRole('button', { name: '저장', exact: true });
const add = (page: Page) => page.getByRole('button', { name: '종목 추가' });
const removeButton = (page: Page, n: number) =>
  stock(page, n).getByRole('button', { name: /제거$/ });
const time = (page: Page, n: number, name: '매수일시' | '매도일시') =>
  stock(page, n).getByRole('group', { name });
/** 연도부터 한 글자씩 넣는다. */
async function typeTime(page: Page, n: number, name: '매수일시' | '매도일시', digits: string) {
  await time(page, n, name).getByRole('spinbutton').first().click();
  await page.keyboard.type(digits);
}
/** 저장할 수 있는 가장 적은 값을 채운다. */
async function fillStock(page: Page, n: number, code: string) {
  await field(page, n, '종목코드').fill(code);
  await typeTime(page, n, '매수일시', '202601050910');
  await field(page, n, '매수 수량').fill('10');
}
async function open(page: Page) {
  await page.goto(NEW);
  await expect(title(page)).toBeVisible();
}
/** 목록에서 연다. 목록에도 "제목" 입력란이 있어 화면이 바뀌는 것까지 기다린다. */
async function openFromList(page: Page) {
  await page.getByRole('link', { name: '일지 쓰기' }).click();
  await expect(page.getByRole('heading', { name: '일지 쓰기' })).toBeVisible();
}
const dialog = (page: Page) => page.getByRole('dialog');

test('종목 하나를 저장하면 상세가 나오고 뒤로 가면 목록이다', async ({ page }) => {
  const server = await mock(page);
  await page.goto(`${LIST}?title=${encodeURIComponent('예시')}`);
  await openFromList(page);
  await expect(page).toHaveURL(NEW);
  await title(page).fill('  새 일지  ');
  await fillStock(page, 1, ' 0000 ');
  await save(page).click();

  await expect(page).toHaveURL(`${LIST}/7`);
  await expect(page.getByRole('heading', { name: '새 일지', exact: true })).toBeVisible();
  await expect(page.getByText('작성한 글이 없습니다')).toHaveCount(2);
  expect(server.bodies).toEqual([
    {
      title: '새 일지',
      currency_code: 'KRW',
      content: null,
      stocks: [
        {
          stock_code: '0000',
          content: null,
          bought_at: '2026-01-05T09:10:00+09:00',
          sold_at: null,
          buy_quantity: '10',
          buy_price: null,
          sell_price: null,
          realized_pnl: null,
          plan_followed: null,
          mistake_type_codes: [],
        },
      ],
    },
  ]);
  await page.goBack();
  await expect(page).toHaveURL(`${LIST}?title=${encodeURIComponent('예시')}`);
});

test('종목 셋의 모든 값을 순서대로 보내고 글을 바꾸지 않는다', async ({ page }) => {
  const server = await mock(page);
  await open(page);
  await title(page).fill('가'.repeat(200));
  const text = '\n  앞 공백\n\n- 목록  \n끝\n';
  await overall(page).fill(text);
  for (const [n, code] of ['EX1', 'EX2', 'EX3'].entries()) {
    if (n > 0) {
      await add(page).click();
      await expect(field(page, n + 1, '종목코드')).toBeFocused();
    }
    await fillStock(page, n + 1, code);
  }
  await typeTime(page, 2, '매도일시', '202601050910');
  await field(page, 2, '매수가').fill('10,000.1234');
  await field(page, 2, '매도가').fill('123456789012345.5');
  await field(page, 2, '매수 수량').fill('123456789012');
  await field(page, 2, '실현손익').fill('-20,000');
  await field(page, 2, '내용').fill(text);
  await stock(page, 2).getByRole('radio', { name: '지키지 않음' }).check();
  await stock(page, 2).getByRole('checkbox', { name: '예시 유형 나' }).check();
  await stock(page, 2).getByRole('checkbox', { name: '예시 유형 가' }).check();
  await stock(page, 2).getByRole('checkbox', { name: '예시 유형 나' }).uncheck();
  // 매도일시 없는 매도가와 손익, 0, 앞자리 0을 받는다.
  await field(page, 3, '매도가').fill('0100');
  await field(page, 3, '실현손익').fill('-0');
  await field(page, 3, '내용').fill('  \n ');
  await stock(page, 3).getByRole('radio', { name: '지킴', exact: true }).check();
  await expect(page.getByRole('checkbox', { name: '예전 유형' })).toHaveCount(0);
  await save(page).click();

  await expect(page).toHaveURL(`${LIST}/7`);
  const [body] = server.bodies;
  expect(body?.title).toBe('가'.repeat(200));
  expect(body?.content).toBe(text);
  expect(body?.stocks.map((sent) => sent.stock_code)).toEqual(['EX1', 'EX2', 'EX3']);
  expect(body?.stocks[1]).toEqual({
    stock_code: 'EX2',
    content: text,
    bought_at: '2026-01-05T09:10:00+09:00',
    sold_at: '2026-01-05T09:10:00+09:00',
    buy_quantity: '123456789012',
    buy_price: '10000.1234',
    sell_price: '123456789012345.5',
    realized_pnl: '-20000',
    plan_followed: false,
    mistake_type_codes: ['A'],
  });
  expect(body?.stocks[2]).toMatchObject({
    content: null,
    sell_price: '100',
    realized_pnl: '0',
    plan_followed: true,
  });
});

test('빈 폼을 저장하면 보내지 않고 오류의 수와 첫 입력란을 알린다', async ({ page }) => {
  const server = await mock(page);
  await open(page);
  await add(page).click();
  await save(page).click();
  await expect(page.getByText('확인할 입력란 7개')).toBeVisible();
  await expect(title(page)).toBeFocused();
  await expect(title(page)).toHaveAccessibleDescription('제목을 입력해 주세요.');
  await expect(field(page, 2, '종목코드')).toHaveAccessibleDescription('종목코드를 입력해 주세요.');
  await expect(stock(page, 1)).toContainText('매수일시를 입력해 주세요.');
  await expect(stock(page, 1)).toContainText('매수 수량을 입력해 주세요.');

  // 고칠 때마다 다시 확인한다.
  await title(page).fill('제목');
  await expect(page.getByText('확인할 입력란 6개')).toBeVisible();
  await fillStock(page, 1, 'EX1');
  await expect(page.getByText('확인할 입력란 3개')).toBeVisible();
  // 화면에 놓인 순서대로, 첫 오류가 두 번째 종목이면 그리로 간다.
  await field(page, 2, '종목코드').fill('EX2');
  await save(page).click();
  await expect(time(page, 2, '매수일시').getByRole('spinbutton').first()).toBeFocused();
  await typeTime(page, 2, '매수일시', '202601050910');
  await save(page).click();
  await expect(field(page, 2, '매수 수량')).toBeFocused();
  await field(page, 2, '매수 수량').fill('1');
  await expect(page.getByText('확인할 입력란')).toHaveCount(0);
  expect(server.bodies).toHaveLength(0);
});

test('숫자와 글의 범위를 벗어나면 그 입력란에 이유가 나온다', async ({ page }) => {
  const server = await mock(page);
  await open(page);
  await fillStock(page, 1, 'EX1');
  await title(page).fill('   ');
  await save(page).click();
  await expect(title(page)).toHaveAccessibleDescription('제목을 입력해 주세요.');

  const check = async (name: string, bad: string[], good: string[]) => {
    const input = name === '제목' ? title(page) : field(page, 1, name);
    for (const value of bad) {
      await input.fill(value);
      await expect(input, `${name} "${value}"`).toHaveAttribute('aria-invalid', 'true');
    }
    for (const value of good) {
      await input.fill(value);
      await expect(input, `${name} "${value}"`).toHaveAttribute('aria-invalid', 'false');
    }
  };
  const price = ['0', '0.0000', '-1', '1e3', '1.12345', '1234567890123456', '1,00', '1.', 'NaN'];
  await check('제목', ['가'.repeat(201)], ['가'.repeat(200)]);
  await check('종목코드', [' ', 'A'.repeat(21)], [` ${'A'.repeat(20)} `]);
  await check('매수 수량', ['0', '-1', '1.5', '1e3', '1234567890123', '10주'], ['1,234', '1']);
  await check('매수가', price, ['', '0.0001', '123456789012345.1234']);
  await check('매도가', price, ['', '10,000']);
  await check('실현손익', ['1.5', '1e3', '1234567890123456', '--1'], ['', '0', '-123456789012345']);
  expect(server.bodies).toHaveLength(0);
});

test('일시를 덜 넣거나 순서와 때가 틀리면 저장하지 않는다', async ({ page }) => {
  const server = await mock(page);
  await open(page);
  await title(page).fill('제목');
  await fillStock(page, 1, 'EX1');
  const sold = time(page, 1, '매도일시');
  const unfinished = stock(page, 1).getByText('날짜와 시각을 끝까지 입력해 주세요.');

  // 덜 넣은 매도일시를 "보유 중"으로 저장하지 않는다.
  await typeTime(page, 1, '매도일시', '202601');
  await save(page).click();
  await expect(unfinished).toBeVisible();
  await expect(sold.getByRole('spinbutton').first()).toBeFocused();
  await typeTime(page, 1, '매도일시', '202601050909');
  await expect(sold).toContainText('2026-01-05 09:09');
  await expect(stock(page, 1)).toContainText('매수일시와 같거나 늦은 시각을 입력해 주세요.');
  // 매수일시를 고쳐도 매도일시의 오류가 사라진다.
  await typeTime(page, 1, '매수일시', '202601050909');
  await expect(page.getByText('확인할 입력란')).toHaveCount(0);

  // 지금은 12:00이다.
  await typeTime(page, 1, '매도일시', '202601101201');
  await expect(stock(page, 1)).toContainText('지금보다 늦지 않은 시각을 입력해 주세요.');
  await typeTime(page, 1, '매도일시', '202601101200');
  await expect(page.getByText('확인할 입력란')).toHaveCount(0);

  // 시만 지우면 덜 넣은 것이고, 모두 지우면 보유 중이다.
  await sold.getByRole('spinbutton', { name: '시간' }).click();
  await page.keyboard.press('Backspace');
  await expect(unfinished).toBeVisible();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Tab');
  await expect(unfinished).toHaveCount(0);
  // 다 넣은 것을 한 번에 지워도 보유 중이다.
  await typeTime(page, 1, '매도일시', '202601051000');
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');
  await expect(sold).toContainText('YYYY-MM-DD hh:mm');
  await expect(unfinished).toHaveCount(0);
  await save(page).click();
  await expect(page).toHaveURL(`${LIST}/7`);
  expect(server.bodies[0]?.stocks[0]).toMatchObject({
    bought_at: '2026-01-05T09:09:00+09:00',
    sold_at: null,
  });
});

test('같은 종목코드는 뒤에 알리고 한쪽을 고치거나 제거하면 사라진다', async ({ page }) => {
  const server = await mock(page);
  await open(page);
  await fillStock(page, 1, 'ex1');
  await add(page).click();
  await fillStock(page, 2, ' EX1 ');
  await add(page).click();
  await fillStock(page, 3, 'EX3');
  const same = page.getByText('위에 같은 종목코드가 있습니다.');
  await expect(same).toHaveCount(0);
  // 제목의 오류와 함께 나온다.
  await save(page).click();
  await expect(page.getByText('확인할 입력란 2개')).toBeVisible();
  await expect(stock(page, 2)).toContainText('위에 같은 종목코드가 있습니다.');
  await title(page).fill('제목');

  await field(page, 1, '종목코드').fill('EX9');
  await expect(same).toHaveCount(0);
  await field(page, 1, '종목코드').fill('EX3');
  await expect(stock(page, 3)).toContainText('위에 같은 종목코드가 있습니다.');
  await expect(same).toHaveCount(1);

  await removeButton(page, 1).click();
  await dialog(page).getByRole('button', { name: '제거' }).click();
  await expect(same).toHaveCount(0);
  await save(page).click();
  await expect(page).toHaveURL(`${LIST}/7`);
  expect(server.bodies[0]?.stocks.map((sent) => sent.stock_code)).toEqual(['EX1', 'EX3']);
});

test('가운데 종목을 제거해도 다른 종목의 입력과 탭이 그대로다', async ({ page }) => {
  await mock(page);
  await open(page);
  await expect(removeButton(page, 1)).toBeDisabled();
  await expect(page.getByText('종목은 1개 이상 필요합니다')).toBeVisible();
  for (const n of [1, 2, 3]) {
    if (n > 1) await add(page).click();
    await fillStock(page, n, `EX${n}`);
    await field(page, n, '내용').fill(`글 ${n}`);
  }
  await typeTime(page, 3, '매도일시', '202601');
  await stock(page, 2).getByRole('tab', { name: '미리보기' }).click();
  await stock(page, 3).getByRole('tab', { name: '미리보기' }).click();
  await stock(page, 3).getByRole('radio', { name: '지킴', exact: true }).check();

  const target = page.getByRole('button', { name: '종목 2 · EX2 제거' });
  await target.click();
  await expect(dialog(page)).toContainText('종목 2에 입력한 내용이 모두 지워집니다.');
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await expect(target).toBeFocused();
  await target.click();
  await dialog(page).getByRole('button', { name: '제거' }).click();

  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByRole('region', { name: /^종목 \d$/ })).toHaveCount(2);
  await expect(field(page, 2, '종목코드')).toHaveValue('EX3');
  await expect(field(page, 2, '종목코드')).toBeFocused();
  await expect(field(page, 1, '내용')).toHaveValue('글 1');
  await expect(stock(page, 1).getByRole('tab', { name: '작성' })).toHaveAttribute('aria-selected', 'true');
  await expect(stock(page, 2).getByRole('tabpanel')).toHaveText('글 3');
  await expect(stock(page, 2).getByRole('radio', { name: '지킴', exact: true })).toBeChecked();
  // 덜 넣은 일시도 옮겨 간 종목의 것으로 검사한다.
  await title(page).fill('제목');
  await save(page).click();
  await expect(stock(page, 2)).toContainText('날짜와 시각을 끝까지 입력해 주세요.');

  // 마지막 종목을 제거하면 앞 종목으로 간다. 아무것도 넣지 않은 종목은 묻지 않는다.
  await add(page).click();
  await removeButton(page, 3).click();
  await expect(stock(page, 3)).toHaveCount(0);
  await expect(field(page, 2, '종목코드')).toBeFocused();
  await expect(dialog(page)).toHaveCount(0);
});

test('미리보기는 그 입력란의 글만 상세와 같게 보인다', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith('http://localhost')) outside.push(request.url());
  });
  await mock(page);
  await open(page);
  await expect(overall(page)).toHaveValue('');
  const text = [
    '# 큰 제목\n\n**굵게** ~~취소~~ 3~5일 보고 10~20%\n다음 줄',
    '- [x] 할 일\n\n| 가 | 나 |\n|---|---|\n| 1 | 2 |\n\n`코드` [글자](https://example.com)',
    '<script>window.hacked=1</script><img src=x onerror="window.hacked=1">',
    '[위험](JaVaScRiPt:window.hacked=1) ![그림](https://example.com/a.png)',
  ].join('\n\n');
  await overall(page).fill(text);
  await field(page, 1, '내용').fill(`종목 글\n\n${text}`);
  const tab = (name: string) => page.getByRole('region', { name: '일지' }).getByRole('tab', { name });
  await tab('작성').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  const preview = page.getByRole('region', { name: '일지' }).getByRole('tabpanel');
  await expect(preview.getByRole('heading', { name: '큰 제목', level: 3 })).toBeVisible();
  await expect(preview).not.toContainText('종목 글');
  await expect(field(page, 1, '내용')).toBeVisible();
  await stock(page, 1).getByRole('tab', { name: '미리보기' }).click();
  const html = (scope: string) =>
    page.locator(scope).locator('div:has(> .level-1), div:has(> p + .level-1)').first().innerHTML();
  const written = [await html('section[aria-label="일지"]'), await html('section[aria-label="종목 1"]')];

  await tab('작성').click();
  await expect(overall(page)).toHaveValue(text);
  await title(page).fill('제목');
  await fillStock(page, 1, 'EX1');
  await save(page).click();
  await expect(page).toHaveURL(`${LIST}/7`);
  await expect(page.getByRole('heading', { name: '큰 제목' })).toHaveCount(2);
  expect([
    await html('section[aria-label="전체 글"]'),
    await html('section[aria-label="EX1"]'),
  ]).toEqual(written);
  expect(await page.evaluate(() => 'hacked' in window)).toBe(false);
  expect(outside).toEqual([]);
});

test('비어 있는 글의 미리보기는 비었다고 알린다', async ({ page }) => {
  await mock(page);
  await open(page);
  await page.getByRole('tab', { name: '미리보기' }).first().click();
  await expect(page.getByText('미리 볼 내용이 없습니다')).toBeVisible();
});

test('서버의 입력 오류를 맞는 종목과 글에 보이고 고치면 사라진다', async ({ page }) => {
  const server = await mock(page);
  await open(page);
  await title(page).fill('제목');
  await fillStock(page, 1, 'EX1');
  await add(page).click();
  await fillStock(page, 2, 'EX2');
  await field(page, 2, '내용').fill('종목 글');
  await stock(page, 2).getByRole('tab', { name: '미리보기' }).click();

  server.save = reject(400, {
    'stocks.1.stock_code': '없는 코드입니다.',
    'stocks.1.sold_at': '매도일시를 확인해 주세요.',
  });
  await save(page).click();
  await expect(page.getByText('확인할 입력란 2개')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(field(page, 2, '종목코드')).toBeFocused();
  await expect(field(page, 2, '종목코드')).toHaveAccessibleDescription('없는 코드입니다.');
  await expect(stock(page, 2)).toContainText('매도일시를 확인해 주세요.');
  await field(page, 2, '종목코드').fill('EX3');
  await expect(page.getByText('확인할 입력란 1개')).toBeVisible();

  // 미리보기를 보던 글의 오류는 입력란을 다시 보이고 그리로 간다.
  server.save = reject(400, { 'stocks.1.content': '내용을 확인해 주세요.' });
  await save(page).click();
  await expect(field(page, 2, '내용')).toBeFocused();
  await expect(field(page, 2, '내용')).toHaveAccessibleDescription('내용을 확인해 주세요.');
  await expect(field(page, 2, '내용')).toHaveValue('종목 글');

  server.save = reject(400, { 'stocks.0.mistake_type_codes': '실수유형을 확인해 주세요.' });
  await save(page).click();
  await expect(stock(page, 1).getByRole('group', { name: '실수유형' })).toBeFocused();
  await expect(stock(page, 1)).toContainText('실수유형을 확인해 주세요.');

  // 모르는 위치는 폼 위에, 아는 위치는 그 자리에 보인다.
  server.save = reject(400, { stocks: '종목을 확인해 주세요.', title: '제목을 확인해 주세요.' });
  await save(page).click();
  await expect(page.getByRole('alert')).toBeFocused();
  await expect(page.getByRole('alert')).toHaveText('저장하지 못했습니다종목을 확인해 주세요.');
  await expect(title(page)).toHaveAccessibleDescription('제목을 확인해 주세요.');

  server.save = accept;
  await save(page).click();
  await expect(page).toHaveURL(`${LIST}/7`);
  expect(server.bodies).toHaveLength(5);
});

const REJECTED = '저장하지 못했습니다';
const UNSURE = '저장되었는지 확인하지 못했습니다';
for (const [name, respond, message] of [
  ['500', reject(500), REJECTED],
  ['위치가 없는 400', reject(400), REJECTED],
  ['연결 실패', (route) => route.abort(), UNSURE],
  ['형식이 다른 응답', (route) => route.fulfill({ status: 201, json: {} }), UNSURE],
] satisfies [string, Respond, string][]) {
  test(`저장에 실패해도 입력이 남고 다시 저장할 수 있다: ${name}`, async ({ page }) => {
    const server = await mock(page, { save: respond });
    await open(page);
    await title(page).fill('제목');
    await overall(page).fill('전체 글');
    await fillStock(page, 1, 'EX1');
    await field(page, 1, '내용').fill('종목 글');
    await save(page).click();

    const alert = page.getByRole('alert');
    await expect(alert).toContainText(message);
    await expect(alert).toBeFocused();
    await expect(alert).toBeInViewport({ ratio: 1 });
    await expect(alert).not.toContainText('서버 원문');
    await expect(alert.getByRole('link', { name: '새 탭에서 목록 열기' })).toHaveCount(
      message === UNSURE ? 1 : 0,
    );
    await expect(overall(page)).toHaveValue('전체 글');
    await expect(field(page, 1, '내용')).toHaveValue('종목 글');
    await expect(time(page, 1, '매수일시')).toContainText('2026-01-05 09:10');

    server.save = accept;
    await save(page).click();
    await expect(page).toHaveURL(`${LIST}/7`);
    expect(server.bodies).toHaveLength(2);
    expect(server.bodies[1]).toEqual(server.bodies[0]);
  });
}

test('응답이 늦으면 저장되었을 수 있다고 알린다', async ({ page }) => {
  await mock(page, { save: () => {} });
  await open(page);
  await title(page).fill('제목');
  await fillStock(page, 1, 'EX1');
  await save(page).click();
  await expect(page.getByRole('button', { name: '저장 중' })).toBeDisabled();
  // 요청의 제한 시간은 10초다.
  await expect(page.getByRole('alert')).toContainText(UNSURE, { timeout: 12_000 });
});

test('연달아 눌러도 한 번만 저장하고 저장하는 동안 입력을 막는다', async ({ page }) => {
  let release = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  const server = await mock(page, {
    save: async (route) => {
      await gate;
      await accept(route);
    },
  });
  await open(page);
  await title(page).fill('제목');
  await fillStock(page, 1, 'EX1');
  await save(page).evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
    button.form?.requestSubmit();
  });
  await expect(page.getByRole('button', { name: '저장 중' })).toBeDisabled();
  await expect.poll(() => server.bodies.length).toBe(1);

  await page.locator('#title').click({ force: true });
  await page.keyboard.type('더 쓴 글');
  await page.keyboard.press('Enter');
  await page.getByText('종목 추가').click({ force: true });
  await expect(page.locator('#title')).toHaveValue('제목');
  await expect(page.locator('section[aria-label^="종목"]')).toHaveCount(1);
  release();
  await expect(page).toHaveURL(`${LIST}/7`);
  expect(server.bodies).toHaveLength(1);
});

test('저장하지 않은 입력이 있으면 나가기 전에 묻는다', async ({ page }) => {
  await mock(page);
  await page.goto(LIST);
  const cancel = page.getByRole('link', { name: '취소' });
  await openFromList(page);
  // 바꾼 것이 없거나 처음으로 돌아왔으면 묻지 않는다.
  await add(page).click();
  await removeButton(page, 2).click();
  await title(page).fill('가');
  await title(page).fill('');
  await cancel.click();
  await expect(page).toHaveURL(LIST);

  const changes = [
    () => title(page).fill('가'),
    () => overall(page).fill('가'),
    () => add(page).click(),
    () => stock(page, 1).getByRole('radio', { name: '지킴', exact: true }).check(),
    () => typeTime(page, 1, '매수일시', '202601050910'),
  ];
  for (const change of changes) {
    await openFromList(page);
    await change();
    await cancel.click();
    await expect(dialog(page)).toContainText('저장하지 않고 나갈까요?');
    await dialog(page).getByRole('button', { name: '계속 작성' }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(page).toHaveURL(NEW);
    await page.getByRole('link', { name: '매매일지' }).click();
    await dialog(page).getByRole('button', { name: '나가기' }).click();
    await expect(page).toHaveURL(LIST);
  }

  await openFromList(page);
  await title(page).fill('가');
  await page.goBack();
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await expect(title(page)).toHaveValue('가');
  // 새로고침은 브라우저가 묻는다.
  const asked = page.waitForEvent('dialog');
  const reloading = page.reload();
  const browserDialog = await asked;
  expect(browserDialog.type()).toBe('beforeunload');
  await browserDialog.accept();
  await reloading;
  await expect(title(page)).toHaveValue('');
  await cancel.click();
  await expect(page).toHaveURL(LIST);
});

for (const leave of [false, true]) {
  test(`나갈지 묻는 동안 저장이 끝난다: ${leave ? '나감' : '답하지 않음'}`, async ({ page }) => {
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    let count = 1;
    await mock(page, {
      save: async (route) => {
        await gate;
        count = 2;
        await accept(route);
      },
      list: (route) =>
        route.fulfill({
          json: { items: [summary(1), summary(2)].slice(0, count), total_count: count },
        }),
    });
    await page.goto(LIST);
    await openFromList(page);
    await title(page).fill('제목');
    await fillStock(page, 1, 'EX1');
    await save(page).click();
    await page.getByRole('link', { name: '취소' }).click();
    await expect(dialog(page)).toContainText('나가도 저장될 수 있습니다.');
    if (leave) {
      await dialog(page).getByRole('button', { name: '나가기' }).click();
      await expect(page.getByText('전체 1건')).toBeVisible();
      release();
      // 저장이 끝나면 보고 있는 목록이 새로 조회된다.
      await expect(page.getByText('전체 2건')).toBeVisible();
      await expect(page).toHaveURL(LIST);
    } else {
      release();
      await expect(page).toHaveURL(`${LIST}/7`);
      await expect(dialog(page)).toHaveCount(0);
    }
  });
}

test('저장한 뒤의 목록은 예전 것을 보이지 않고 조회 실패를 알린다', async ({ page }) => {
  const server = await mock(page);
  await page.goto(LIST);
  await expect(page.getByText('예시 일지 1')).toBeVisible();
  await openFromList(page);
  await title(page).fill('제목');
  await fillStock(page, 1, 'EX1');
  await save(page).click();
  await expect(page).toHaveURL(`${LIST}/7`);

  let release = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  server.list = async (route) => {
    await gate;
    await route.fulfill({ status: 500, json: {} });
  };
  await page.getByRole('link', { name: '목록', exact: true }).click();
  await expect(page.getByRole('progressbar')).toBeVisible();
  await expect(page.getByText('예시 일지 1')).toHaveCount(0);
  release();
  await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('예시 일지 1')).toHaveCount(0);
});

test('실수유형을 못 불러와도 저장하고 다시 불러올 수 있다', async ({ page }) => {
  // 자동으로 세 번 더 조회한 뒤에 알린다.
  test.setTimeout(45_000);
  const server = await mock(page, { types: reject(500) });
  await open(page);
  await expect(stock(page, 1)).toContainText('불러오는 중입니다');
  const retry = page.getByRole('button', { name: '다시 시도' });
  await expect(retry).toBeVisible({ timeout: 15_000 });
  await expect(stock(page, 1)).toContainText('실수유형을 불러오지 못했습니다');
  await title(page).fill('제목');
  await fillStock(page, 1, 'EX1');

  server.types = (route) => route.fulfill({ json: TYPES });
  await retry.press('Enter');
  await expect(page.getByRole('checkbox')).toHaveCount(2);
  await expect(stock(page, 1).getByRole('group', { name: '실수유형' })).toBeFocused();
  await expect(retry).toHaveCount(0);
  await save(page).click();
  await expect(page).toHaveURL(`${LIST}/7`);
  expect(server.bodies[0]?.stocks[0]?.mistake_type_codes).toEqual([]);
});

test('등록된 실수유형이 없으면 알리고 저장할 수 있다', async ({ page }) => {
  await mock(page, { types: (route) => route.fulfill({ json: [] }) });
  await open(page);
  await expect(page.getByText('등록된 실수유형이 없습니다')).toBeVisible();
  await title(page).fill('제목');
  await fillStock(page, 1, 'EX1');
  await save(page).click();
  await expect(page).toHaveURL(`${LIST}/7`);
});

test('키보드로 보이는 순서대로 옮겨 간다', async ({ page }) => {
  await mock(page);
  await open(page);
  await expect(page.getByRole('checkbox')).toHaveCount(2);
  await add(page).click();
  const seen: string[] = [];
  await title(page).focus();
  while (seen.length < 40) {
    const name = await page.evaluate(() => {
      const active = document.activeElement;
      if (active?.getAttribute('role') === 'spinbutton') {
        return active.closest('[role="group"]')?.parentElement?.querySelector('label')?.textContent;
      }
      return (
        active?.getAttribute('aria-label') ??
        (active as HTMLInputElement | null)?.labels?.[0]?.textContent ??
        active?.textContent
      );
    });
    if (name !== seen.at(-1)) seen.push(name ?? '');
    if (name === '종목 추가') break;
    await page.keyboard.press('Tab');
  }
  const fields = (n: number) => [
    '종목코드 *',
    `종목 ${n} 제거`,
    '매수일시 *',
    '매수일시 달력 열기',
    '매수가',
    '매도일시',
    '매도일시 달력 열기',
    '매도가',
    '매수 수량 *',
    '실현손익',
    '작성',
    '내용',
    '미평가',
    '예시 유형 가',
    '예시 유형 나',
  ];
  expect(seen.map((name) => name.replace(/\s+/g, ' '))).toEqual([
    '제목 *',
    '작성',
    '전체 글',
    ...fields(1),
    ...fields(2),
    '종목 추가',
  ]);
});

for (const width of [320, 340, 359, 360, 375, 800, 801, 899, 900, 1100, 1101, 1440]) {
  test(`폭 ${width}에서 입력란과 버튼이 잘리거나 밀리지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const list = { items: Array.from({ length: 20 }, (_, i) => summary(i)), total_count: 20_000 };
    await mock(page, { list: (route) => route.fulfill({ json: list }) });
    const overflow = () =>
      page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    for (const pageNumber of [1, 500, 1000]) {
      await page.goto(`${LIST}?page=${pageNumber}`);
      const write = await page.getByRole('link', { name: '일지 쓰기' }).boundingBox();
      const last = await page.getByRole('navigation').last().getByRole('listitem').last().boundingBox();
      expect((last?.x ?? 0) + (last?.width ?? 0)).toBeLessThan(write?.x ?? 0);
      const middle = (box: typeof write) => (box?.y ?? 0) + (box?.height ?? 0) / 2;
      expect(Math.abs(middle(last) - middle(write))).toBeLessThan(2);
      expect(await overflow()).toBe(0);
    }

    await open(page);
    // 저장 버튼은 종목 구분선의 오른쪽 끝에 맞는다.
    const right = (box: null | { x: number; width: number }) =>
      Math.round((box?.x ?? 0) + (box?.width ?? 0));
    const edge = right(await stock(page, 1).boundingBox());
    expect(right(await save(page).boundingBox())).toBe(edge);
    await add(page).click();
    await save(page).click();
    await expect(page.getByText('확인할 입력란 7개')).toBeInViewport({ ratio: 1 });
    await expect(title(page)).toBeInViewport({ ratio: 1 });
    expect(await overflow()).toBe(0);
    // 덜 넣은 형식(YYYY-MM-DD hh:mm)과 다 넣은 일시가 모두 보인다.
    const clipped = () =>
      page
        .locator('.MuiPickersInputBase-sectionsContainer')
        .evaluateAll((boxes) => boxes.map((box) => box.scrollWidth - box.clientWidth));
    expect(await clipped()).toEqual([0, 0, 0, 0]);
    await title(page).fill('가'.repeat(200));
    await fillStock(page, 1, 'W'.repeat(20));
    await overall(page).fill('https://example.com/'.repeat(20));
    expect(await clipped()).toEqual([0, 0, 0, 0]);
    expect(await overflow()).toBe(0);
  });
}

test('일지가 없는 목록에도 작성 버튼이 하나 있다', async ({ page }) => {
  await mock(page, { list: (route) => route.fulfill({ json: { items: [], total_count: 0 } }) });
  const write = page.getByRole('link', { name: '일지 쓰기' });
  for (const search of ['', '?title=a', '?page=3']) {
    await page.goto(`${LIST}${search}`);
    await expect(write).toHaveCount(1);
    await expect(write).toBeInViewport({ ratio: 1 });
  }
  await write.click();
  await page.getByRole('link', { name: '취소' }).click();
  await expect(page).toHaveURL(`${LIST}?page=3`);
});

for (const width of [375, 1440]) {
  test(`폭 ${width}에서 첫 오류가 고정된 줄에 가리지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await mock(page);
    await open(page);
    await title(page).fill('제목');
    await fillStock(page, 1, 'EX1');
    await add(page).click();
    await add(page).click();
    await field(page, 3, '내용').focus();
    await save(page).click();
    await expect(field(page, 2, '종목코드')).toBeFocused();
    const covered = await field(page, 2, '종목코드').evaluate((input) => {
      const { left, top } = input.getBoundingClientRect();
      return document.elementFromPoint(left + 5, top + 2)?.closest('.MuiInputBase-root') === null;
    });
    expect(covered).toBe(false);
  });
}
