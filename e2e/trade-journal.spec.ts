import { expect, type Page, type Route, test } from '@playwright/test';
import { giveTrades } from './journalForm';

test.use({ timezoneId: 'Asia/Seoul' });

const LIST = '/stocks/journals';

// 만든 값이며 실제 거래가 아니다.
const journal = (id: number, over: Record<string, unknown> = {}) => ({
  journal_id: String(id),
  title: `예시 일지 ${id}`,
  currency_code: 'KRW',
  total_realized_pnl: '12000',
  missing_pnl_count: 0,
  created_at: '2026-01-02T20:00:00.123456+09:00',
  updated_at: null,
  ...over,
});
const many = (count: number, from = 1) => Array.from({ length: count }, (_, i) => journal(from + i));

/** 목록 요청에 가짜로 응답하고, 보낸 검색값을 순서대로 모은다. */
async function mockList(page: Page, respond: (search: URLSearchParams, route: Route) => unknown) {
  const sent: string[] = [];
  await page.route('**/api/stocks/trades?*', giveTrades());
  await page.route('**/api/stocks/journals?*', async (route) => {
    const { searchParams } = new URL(route.request().url());
    sent.push(searchParams.toString());
    const json = await respond(searchParams, route);
    if (json) await route.fulfill({ json });
  });
  return sent;
}

const rows = (page: Page) => page.getByRole('table', { name: '매매일지 목록' }).locator('tbody tr');
const heading = (page: Page, name: string) => page.getByRole('heading', { name });
const input = (page: Page, name: string) => page.getByRole('textbox', { name });

test('한 줄에 일지 하나를 받은 순서대로 보인다', async ({ page }) => {
  await mockList(page, () => ({
    items: [
      journal(9, { updated_at: '2026-01-09T08:20:30.123456+09:00' }),
      // 한국 시간으로는 다음 날 0시 5분이다.
      journal(3, { created_at: '2026-01-07T15:05:00Z' }),
      journal(5),
    ],
    total_count: 3,
  }));
  await page.goto(LIST);

  await expect(page.getByRole('columnheader')).toHaveText(['제목', '최종 실현손익', '작성일시']);
  await expect(rows(page).locator('td:first-child')).toHaveText([
    '예시 일지 9',
    '예시 일지 3',
    '예시 일지 5',
  ]);
  await expect(rows(page).locator('td:last-child')).toHaveText([
    '2026-01-09 08:20',
    '2026-01-08 00:05',
    '2026-01-02 20:00',
  ]);
  await expect(page.getByText('전체 3건')).toBeVisible();
  await expect(page.getByRole('navigation', { name: '페이지네이션' })).toHaveCount(0);
});

test('금액을 받은 그대로 보이고 0과 미입력을 구분한다', async ({ page }) => {
  const cases = [
    ['150000', 0, '+150,000원', 'rgb(200, 30, 52)'],
    ['-20000.0000', 0, '-20,000원', 'rgb(31, 79, 209)'],
    ['-0.0001', 0, '-0.0001원', 'rgb(31, 79, 209)'],
    ['123456789012345.1234', 0, '+123,456,789,012,345.1234원', 'rgb(200, 30, 52)'],
    ['0.0000', 0, '0원', 'rgb(92, 95, 98)'],
    ['-0.0000', 0, '0원', 'rgb(92, 95, 98)'],
    [null, 2, '미입력', 'rgb(88, 99, 97)'],
    ['12000', 1, '1개 미입력+12,000원', 'rgb(200, 30, 52)'],
  ] as const;
  await mockList(page, () => ({
    items: [
      ...cases.map(([total_realized_pnl, missing_pnl_count], i) =>
        journal(i, { total_realized_pnl, missing_pnl_count }),
      ),
      journal(99, { currency_code: 'USD', total_realized_pnl: '-1.5' }),
    ],
    total_count: 9,
  }));
  await page.goto(LIST);

  const cells = rows(page).locator('td:nth-child(2)');
  await expect(cells).toHaveText([...cases.map(([, , text]) => text), '-1.5 USD']);
  for (const [i, [, , , color]] of cases.entries()) {
    await expect(cells.nth(i).locator('span').last()).toHaveCSS('color', color);
  }
});

test('조건을 요청과 주소에 담고 새로고침과 뒤로 가기에서 유지한다', async ({ page }) => {
  const sent = await mockList(page, () => ({ items: many(20), total_count: 45 }));
  await page.goto(`${LIST}?page=2`);
  await expect(rows(page)).toHaveCount(20);
  expect(sent).toEqual(['page=2&size=20']);

  await input(page, '종목코드').fill(' 0000 ');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${LIST}?stock_code=0000`);
  await expect(input(page, '종목코드')).toBeFocused();
  expect(sent.at(-1)).toBe('stock_code=0000&page=1&size=20');

  // 연도부터 한 글자씩 넣는다.
  await page.getByRole('spinbutton', { name: '년' }).first().click();
  await page.keyboard.type('20260102');
  await page.getByRole('spinbutton', { name: '년' }).last().click();
  await page.keyboard.type('20260102');
  await input(page, '제목').fill('100% & 예시');
  await page.getByRole('button', { name: '조회' }).click();
  const full = { from: '2026-01-02', to: '2026-01-02', title: '100% & 예시', stock_code: '0000' };
  await expect(page).toHaveURL(`${LIST}?${new URLSearchParams(full).toString()}`);
  expect(sent.at(-1)).toBe(new URLSearchParams({ ...full, page: '1', size: '20' }).toString());

  await page.reload();
  await expect(input(page, '제목')).toHaveValue('100% & 예시');
  await expect(page.locator('input[value="2026-01-02"]')).toHaveCount(2);

  await page.goBack();
  await expect(input(page, '제목')).toHaveValue('');
  await expect(input(page, '종목코드')).toHaveValue('0000');
  await expect(page.locator('input[value="2026-01-02"]')).toHaveCount(0);

  await page.getByRole('button', { name: '초기화' }).click();
  await expect(input(page, '종목코드')).toHaveValue('');
  await expect(page).toHaveURL(LIST);
});

for (const from of ['', '?title=a', '#s1']) {
  test(`같은 조건으로 조회하면 다시 불러오고 진행과 실패를 알린다: 주소 끝 "${from}"`, async ({
    page,
  }) => {
    let count = 1;
    let broken = false;
    let release = () => {};
    let gate = Promise.resolve();
    const sent = await mockList(page, async (_, route) => {
      await gate;
      if (!broken) return { items: many(count), total_count: count };
      await route.fulfill({ status: 500, json: { code: 'X', message: '서버 원문' } });
    });
    const progress = page.getByRole('progressbar', { name: '불러오는 중' });
    const search = page.getByRole('button', { name: '조회' });
    await page.goto(LIST + from);
    await expect(rows(page)).toHaveCount(1);

    count = 2;
    gate = new Promise((resolve) => (release = resolve));
    await search.click();
    await expect(progress).toBeVisible();
    await expect(rows(page)).toHaveCount(1);
    release();
    await expect(rows(page)).toHaveCount(2);
    await expect(progress).toBeHidden();
    expect(sent).toHaveLength(2);

    broken = true;
    await search.click();
    await expect(heading(page, '화면을 불러오지 못했습니다')).toBeVisible();
    broken = false;
    await page.getByRole('button', { name: '다시 시도' }).click();
    await expect(rows(page)).toHaveCount(2);
  });
}

test('날짜를 덜 넣거나 끝일이 빠르면 조회하지 않고 알린다', async ({ page }) => {
  const sent = await mockList(page, () => ({ items: many(1), total_count: 1 }));
  await page.goto(`${LIST}?from=2026-01-05`);
  await page.getByRole('spinbutton', { name: '년' }).last().click();
  await page.keyboard.type('2026');
  await page.keyboard.press('Enter');
  await expect(page.getByText('날짜를 끝까지 입력해 주세요.')).toBeVisible();

  await page.getByRole('button', { name: '조회' }).click();
  await expect(page.getByRole('spinbutton', { name: '년' }).last()).toBeFocused();
  await expect(page.getByRole('group', { name: '작성일 끝' })).toContainText('2026-MM-DD');
  expect(sent).toHaveLength(1);

  await page.getByRole('spinbutton', { name: '월' }).last().click();
  await page.keyboard.type('0104');
  await page.keyboard.press('Enter');
  await expect(page.getByText('시작일과 같거나 늦은 날짜를 입력해 주세요.')).toBeVisible();
  await expect(page.getByRole('group', { name: '작성일 끝' })).toHaveAttribute('aria-invalid', 'true');
  expect(sent).toHaveLength(1);

  await page.getByRole('spinbutton', { name: '일', exact: true }).last().click();
  await page.keyboard.type('05');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${LIST}?from=2026-01-05&to=2026-01-05`);

  // 덜 넣은 날짜도 초기화하면 지워진다.
  await page.getByRole('spinbutton', { name: '월' }).last().click();
  await page.keyboard.press('Backspace');
  await page.getByRole('button', { name: '초기화' }).click();
  await expect(page).toHaveURL(LIST);
  await expect(page.getByRole('group', { name: '작성일 끝' })).toContainText('YYYY-MM-DD');
});

test('시작일만 덜 넣으면 시작일의 오류만 보인다', async ({ page }) => {
  await mockList(page, () => ({ items: many(1), total_count: 1 }));
  await page.goto(`${LIST}?from=2026-01-05&to=2026-01-09`);
  await page.getByRole('spinbutton', { name: '일', exact: true }).first().click();
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Enter');
  await expect(page.getByText('날짜를 끝까지 입력해 주세요.')).toBeVisible();
  await expect(page.getByText('시작일과 같거나 늦은 날짜를 입력해 주세요.')).toHaveCount(0);
});

test('주소의 틀린 값은 무시한다', async ({ page }) => {
  const sent = await mockList(page, () => ({ items: many(1), total_count: 1 }));
  for (const search of ['page=0', 'page=abc', 'page=1.5', 'from=2026-02-30', 'from=2026-02-01&to=2026-01-01']) {
    await page.goto(`${LIST}?title=a&${search}`);
    await expect(rows(page)).toHaveCount(1);
  }
  expect(new Set(sent)).toEqual(new Set(['title=a&page=1&size=20']));
});

test('쪽을 넘기면 맨 위에서 시작하고 뒤로 가면 보던 위치로 돌아온다', async ({ page }) => {
  // 넘기는 사이에 순서가 밀려 20번이 다음 쪽에 또 나온다.
  await mockList(page, (search) =>
    search.get('page') === '2'
      ? { items: many(20, 20), total_count: 40 }
      : { items: many(20), total_count: 40 },
  );
  await page.goto(`${LIST}?title=a`);
  await expect(rows(page)).toHaveCount(20);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(200);

  await page.getByRole('link', { name: '2 번째 페이지로 이동' }).click();
  await expect(page).toHaveURL(`${LIST}?title=a&page=2`);
  await expect(rows(page).first()).toContainText('예시 일지 20');
  await expect(rows(page)).toHaveCount(20);
  await expect(page.getByRole('link', { name: '2 번째 페이지' })).toHaveAttribute('aria-current', 'page');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

  await page.goBack();
  await expect(rows(page).first()).toContainText('예시 일지 1');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(200);
});

test('비어 있는 이유를 구분해 알린다', async ({ page }) => {
  let total = 0;
  await mockList(page, (search) =>
    search.has('title') || search.get('page') !== '1' || !total
      ? { items: [], total_count: search.has('title') ? 0 : total }
      : { items: many(total), total_count: total },
  );
  await page.goto(LIST);
  await expect(heading(page, '아직 작성한 매매일지가 없습니다')).toBeVisible();

  total = 3;
  await page.goto(`${LIST}?title=a`);
  await expect(heading(page, '조건에 맞는 매매일지가 없습니다')).toBeVisible();
  await page.getByRole('link', { name: '조건 초기화' }).click();
  await expect(rows(page)).toHaveCount(3);
  await expect(input(page, '제목')).toHaveValue('');

  await page.goto(`${LIST}?page=9`);
  await expect(heading(page, '이 쪽에는 매매일지가 없습니다')).toBeVisible();
  await page.getByRole('link', { name: '1쪽으로 이동' }).click();
  await expect(rows(page)).toHaveCount(3);
});

test('불러오는 동안 메뉴와 이미 있던 목록이 남는다', async ({ page }) => {
  // 요청이 닿기 전에 풀어도 되게 미리 만들어 둔다.
  let release = () => {};
  let gate = new Promise<void>((resolve) => (release = resolve));
  await mockList(page, async () => {
    await gate;
    return { items: many(1), total_count: 1 };
  });
  const progress = page.getByRole('progressbar', { name: '불러오는 중' });
  await page.goto(LIST);
  await expect(progress).toBeVisible();
  await expect(page.getByRole('navigation', { name: '메뉴' })).toBeVisible();
  release();
  await expect(rows(page)).toHaveCount(1);
  await expect(progress).toBeHidden();

  gate = new Promise((resolve) => (release = resolve));
  await input(page, '제목').fill('a');
  await page.keyboard.press('Enter');
  await expect(progress).toBeVisible();
  await expect(rows(page)).toHaveCount(1);
  release();
  await expect(page).toHaveURL(`${LIST}?title=a`);
});

test('조회 중에 입력한 글자를 응답이 지우지 않는다', async ({ page }) => {
  let release = () => {};
  let gate = Promise.resolve();
  await mockList(page, async () => {
    await gate;
    return { items: many(1), total_count: 1 };
  });
  await page.goto(`${LIST}?title=a`);
  await expect(rows(page)).toHaveCount(1);

  gate = new Promise((resolve) => (release = resolve));
  await input(page, '제목').fill(' b ');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('progressbar')).toBeVisible();
  await input(page, '종목코드').fill('005');
  release();
  await expect(page).toHaveURL(`${LIST}?title=b`);
  await expect(page.getByRole('progressbar')).toBeHidden();
  await expect(input(page, '제목')).toHaveValue('b');
  await expect(input(page, '종목코드')).toHaveValue('005');

  // 조회하지 않은 글자는 남기지 않고 주소의 조건으로 돌아간다.
  await page.goBack();
  await expect(input(page, '제목')).toHaveValue('a');
  await expect(input(page, '종목코드')).toHaveValue('');
  await page.goForward();
  await expect(input(page, '제목')).toHaveValue('b');
  await expect(input(page, '종목코드')).toHaveValue('');
});

test('조회가 끝나기 전에 쪽을 옮기면 조회하지 않은 조건을 입력란에 남기지 않는다', async ({
  page,
}) => {
  await mockList(page, async (search) => {
    if (search.get('title') === 'b') await new Promise(() => {});
    return { items: many(20), total_count: 40 };
  });
  await page.goto(`${LIST}?title=a`);
  await expect(rows(page)).toHaveCount(20);
  await input(page, '제목').fill('b');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('progressbar')).toBeVisible();
  await page.getByRole('link', { name: '2 번째 페이지로 이동' }).click();
  await expect(page).toHaveURL(`${LIST}?title=a&page=2`);
  await expect(input(page, '제목')).toHaveValue('a');
});

const failures: Record<string, (route: Route) => Promise<void>> = {
  '서버 오류 500': (route) =>
    route.fulfill({ status: 500, json: { code: 'X', message: '서버 원문' } }),
  '잘못된 요청 400': (route) =>
    route.fulfill({ status: 400, json: { code: 'X', message: '서버 원문' } }),
  '연결 실패': (route) => route.abort(),
  '계약과 다른 응답': (route) =>
    route.fulfill({ json: { items: [journal(1, { total_realized_pnl: 12000 })], total_count: 1 } }),
};
for (const [name, fail] of Object.entries(failures)) {
  test(`조회에 실패하면 알리고 다시 시도할 수 있다: ${name}`, async ({ page }) => {
    let broken = true;
    await mockList(page, async (_, route) => {
      if (!broken) return { items: many(1), total_count: 1 };
      await fail(route);
    });
    await page.goto(`${LIST}?title=a#s1`);
    await expect(heading(page, '화면을 불러오지 못했습니다')).toBeVisible();
    await expect(page.getByRole('navigation', { name: '메뉴' })).toBeVisible();
    await expect(page.getByText('서버 원문')).toHaveCount(0);

    const retry = page.getByRole('button', { name: '다시 시도' });
    const failedAgain = page.waitForRequest('**/api/stocks/journals?*');
    await retry.press('Enter');
    await failedAgain;
    await expect(page.getByRole('progressbar')).toBeHidden();
    await expect(retry).toBeFocused();

    broken = false;
    await page.keyboard.press('Enter');
    await expect(rows(page)).toHaveCount(1);
    await expect(input(page, '제목')).toHaveValue('a');
  });
}

test('좁은 화면에서 옆으로 밀리지 않고 달력으로 날짜를 고른다', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await mockList(page, () => ({
    items: [
      journal(1, { title: '띄어쓰기없는제목'.repeat(20) }),
      journal(2, { total_realized_pnl: '-123456789012345.1234', missing_pnl_count: 3 }),
    ],
    total_count: 200,
  }));
  await page.goto(`${LIST}?page=5&from=2026-01-05`);
  await expect(rows(page)).toHaveCount(2);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);

  await page.getByRole('button', { name: '작성일 시작 달력 열기' }).click();
  await page.getByRole('gridcell', { name: '9', exact: true }).click();
  await page.getByRole('button', { name: '조회' }).click();
  await expect(page).toHaveURL(`${LIST}?from=2026-01-09`);
});

for (const width of [320, 375]) {
  test(`폭 ${width}에서 쪽이 많아도 쪽 번호가 고정 줄 안에 한 줄로 들어간다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    let total = 0;
    await mockList(page, () => ({ items: many(20), total_count: total }));
    const pager = page.getByRole('navigation', { name: '페이지네이션 네비게이션' });
    for (const [count, last] of [
      [121, 7],
      [2001, 101],
    ] as const) {
      total = count;
      for (const current of [1, 4, last]) {
        await page.goto(`${LIST}?page=${current}`);
        await expect(pager.locator('[aria-current="page"]')).toHaveText(String(current));
        const box = await pager.boundingBox();
        expect(box?.height).toBe(40);
        expect(box?.y).toBeGreaterThanOrEqual(800 - 52);
        const right = await pager
          .getByRole('listitem')
          .last()
          .evaluate((item) => item.getBoundingClientRect().right);
        expect(right).toBeLessThanOrEqual(width - 16);
      }
    }
  });
}

test('폭 320에서 날짜가 잘리지 않는다', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await mockList(page, () => ({ items: many(1), total_count: 1 }));
  await page.goto(`${LIST}?from=2026-01-05&to=2026-01-09`);
  for (const name of ['작성일 시작', '작성일 끝']) {
    const field = page.getByRole('group', { name, exact: true });
    const day = await field.getByRole('spinbutton', { name: '일', exact: true }).boundingBox();
    const button = await field.getByRole('button').boundingBox();
    expect((day?.x ?? 0) + (day?.width ?? 0)).toBeLessThanOrEqual(button?.x ?? 0);
  }
});
