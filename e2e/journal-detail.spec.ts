import { expect, type Locator, type Page, type Route, test } from '@playwright/test';
import { candles } from './candles';
import { giveTrades } from './journalForm';

test.use({ timezoneId: 'Asia/Seoul' });

const LIST = '/stocks/journals';

// 만든 값이며 실제 거래가 아니다.
const full = (over: Record<string, unknown> = {}) => ({
  stock_code: 'EX0001',
  stock_name: '예시종목 가',
  content: '종목에 쓴 글',
  bought_at: '2026-01-05T09:10:00+09:00',
  sold_at: '2026-01-08T10:00:00+09:00',
  buy_quantity: '1234.00000000',
  buy_price: '10000.0000',
  sell_price: '11500.5000',
  realized_pnl: '150000',
  holding_days: 3,
  plan_followed: true,
  mistake_type_codes: [],
  trade_id: null,
  chart_interval: null,
  chart_lines: [],
  chart_editable: true,
  ...over,
});
const empty = (over: Record<string, unknown> = {}) =>
  full({
    stock_code: 'EX0002',
    stock_name: null,
    content: null,
    sold_at: null,
    buy_price: null,
    sell_price: null,
    realized_pnl: null,
    holding_days: null,
    plan_followed: null,
    ...over,
  });
const journal = (over: Record<string, unknown> = {}) => ({
  journal_id: '1',
  title: '예시 일지 1',
  currency_code: 'KRW',
  content: '일지 전체에 쓴 글',
  total_realized_pnl: '150000',
  stocks: [full(), empty()],
  created_by: 'sample-user',
  created_at: '2026-01-08T21:40:00.123456+09:00',
  updated_by: null,
  updated_at: null,
  ...over,
});

const ok = (json: unknown) => (route: Route) => route.fulfill({ json });
const fail = (status: number) => (route: Route) =>
  route.fulfill({ status, json: { code: 'X', message: '서버 원문' } });

/** 모든 요청에 가짜로 응답하고, 봉과 매매의 조회를 뺀 주소를 순서대로 모은다. */
async function mock(
  page: Page,
  detail: (route: Route) => unknown,
  codes: (route: Route) => unknown = ok([]),
) {
  const sent: string[] = [];
  await page.route('**/api/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/api/stocks/candles') return candles()(route);
    if (pathname === '/api/stocks/trades') return giveTrades()(route);
    sent.push(pathname);
    await (pathname.startsWith('/api/common-codes/') ? codes(route) : detail(route));
  });
  return sent;
}

const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
/** 사용자가 쓴 글이 있는 곳. 종목에서는 차트를 뺀다. */
const note = (page: Page, name: string) =>
  name === '전체 글' ? region(page, name) : region(page, name).locator('h3:text("내 기록") + *');
/** 화면이 그려지기를 기다려 이름과 값을 `이름: 값`으로 읽는다. */
async function facts(scope: Locator) {
  const items = scope.locator('dl > div');
  await items.first().waitFor();
  return items.evaluateAll((rows) =>
    rows.map((row) => [...row.children].map((cell) => cell.textContent).join(': ')),
  );
}
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('목록에서 제목을 누르면 상세가 나오고 같은 조건의 목록으로 돌아온다', async ({ page }) => {
  await mock(page, (route) =>
    route.fulfill({
      json: route.request().url().includes('/journals?')
        ? {
            items: [{ ...journal(), stocks: undefined, missing_pnl_count: 1 }],
            total_count: 21,
          }
        : journal(),
    }),
  );
  const list = `${LIST}?title=${encodeURIComponent('예시')}&page=2`;
  await page.goto(list);
  const link = page.getByRole('link', { name: '예시 일지 1' });
  await link.press('Enter');
  await expect(page).toHaveURL(`${LIST}/1`);
  await expect(heading(page, '예시 일지 1')).toBeVisible();

  await page.reload();
  await page.getByRole('link', { name: '목록', exact: true }).click();
  await expect(page).toHaveURL(list);

  await link.click();
  await expect(page).toHaveURL(`${LIST}/1`);
  await page.goBack();
  await expect(page).toHaveURL(list);

  await page.goto(`${LIST}/1`);
  await page.getByRole('link', { name: '목록', exact: true }).click();
  await expect(page).toHaveURL(LIST);
});

test('받은 값을 종목마다 맞는 자리에 보이고 없는 값을 글자로 구분한다', async ({ page }) => {
  await mock(page, ok(journal()));
  await page.goto(`${LIST}/1`);

  const first = region(page, '예시종목 가 (EX0001)');
  await expect(first.getByRole('heading').first()).toHaveText('예시종목 가 (EX0001)');
  expect(await facts(first)).toEqual([
    '매수일시: 2026-01-05 09:10',
    '매수가: 10,000원',
    '매도일시: 2026-01-08 10:00',
    '매도가: 11,500.5원',
    '보유기간: 3일',
    '매수 수량: 1,234주',
    '실현손익: +150,000원',
    '계획 준수: 지킴',
    '실수유형: 없음',
  ]);
  await expect(first).toContainText('종목에 쓴 글');
  await expect(first).not.toContainText('일지 전체에 쓴 글');

  const second = region(page, 'EX0002');
  expect(await facts(second)).toEqual([
    '매수일시: 2026-01-05 09:10',
    '매수가: 미입력',
    '매도일시: 보유 중',
    '매도가: 보유 중',
    '보유기간: 보유 중',
    '매수 수량: 1,234주',
    '실현손익: 미입력',
    '계획 준수: 미평가',
    '실수유형: 없음',
  ]);
  await expect(second).toContainText('작성한 글이 없습니다');

  await expect(region(page, '전체 글')).toHaveText('전체 글일지 전체에 쓴 글');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    '통계',
    '전체 글',
    '예시종목 가 (EX0001)',
    'EX0002',
    '기록 정보',
  ]);
  expect(await facts(region(page, '기록 정보'))).toEqual([
    '일지 번호: 1',
    '작성자: sample-user',
    '최초 작성일시: 2026-01-08 21:40',
    '수정자: 수정한 적 없음',
    '수정일시: 수정한 적 없음',
  ]);
});

test('고친 일지는 제목 아래에 수정일시가 나온다', async ({ page }) => {
  await mock(
    page,
    ok(
      journal({
        content: null,
        updated_by: 'other-user',
        updated_at: '2026-01-09T08:20:30.123456+09:00',
      }),
    ),
  );
  await page.goto(`${LIST}/1`);
  const byline = page.locator('h1 + dl');
  await expect(byline).toHaveText('작성자sample-user작성일시2026-01-09 08:20');
  const [author, time] = await byline.locator('> div').all();
  const title = await heading(page, '예시 일지 1').boundingBox();
  const right = await time?.boundingBox();
  expect((await author?.boundingBox())?.x).toBe(title?.x);
  expect((right?.x ?? 0) + (right?.width ?? 0)).toBeCloseTo((title?.x ?? 0) + (title?.width ?? 0));

  await expect(region(page, '전체 글')).toContainText('작성한 글이 없습니다');
  expect((await facts(region(page, '기록 정보'))).slice(2)).toEqual([
    '최초 작성일시: 2026-01-08 21:40',
    '수정자: other-user',
    '수정일시: 2026-01-09 08:20',
  ]);
});

test('통계는 미입력과 미평가를 빼고 세며 그 수를 알린다', async ({ page }) => {
  let body = journal({
    stocks: [
      full(),
      full({ stock_code: 'B', plan_followed: false, realized_pnl: '-20000' }),
      empty({ stock_code: 'C' }),
    ],
    total_realized_pnl: '130000',
  });
  await mock(page, (route) => route.fulfill({ json: body }));
  await page.goto(`${LIST}/1`);
  const stats = region(page, '통계');
  expect(await facts(stats)).toEqual([
    '최종 실현손익 (KRW): +130,000원: 3개 종목 중 1개 미입력',
    '계획 준수: 1개: 평가한 2개 종목 중',
    '계획 미준수: 1개: 평가한 2개 종목 중',
  ]);
  await expect(stats).toContainText('미평가 1개 종목은 준수와 미준수 개수에 넣지 않았습니다.');
  const size = (locator: Locator) =>
    locator.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
  expect(await size(stats.getByText('+130,000원'))).toBeLessThan(
    await size(heading(page, '예시 일지 1')),
  );

  body = journal({ stocks: [empty()], total_realized_pnl: null });
  await page.reload();
  await expect(stats).toContainText('평가한 0개 종목 중');
  expect((await facts(stats))[0]).toBe('최종 실현손익 (KRW): 미입력');

  body = journal({ stocks: [full()], total_realized_pnl: '0.0000' });
  await page.reload();
  await expect(stats).toContainText('0원');
  expect(await facts(stats)).toEqual([
    '최종 실현손익 (KRW): 0원',
    '계획 준수: 1개',
    '계획 미준수: 0개',
  ]);
});

test('금액과 수량의 자릿수를 잃지 않고 통화를 표시한다', async ({ page }) => {
  const stocks = [
    full({
      stock_code: 'A',
      buy_quantity: '123456789012.12345678',
      buy_price: '123456789012345.1234',
      sell_price: '10000.1234',
      realized_pnl: '-0.0001',
      holding_days: 0,
    }),
    full({ stock_code: 'B', buy_quantity: '10.00000000', realized_pnl: '0', sell_price: null }),
    empty({ stock_code: 'C', sell_price: '9000' }),
  ];
  let currency_code = 'KRW';
  await mock(page, (route) => route.fulfill({ json: journal({ stocks, currency_code }) }));
  await page.goto(`${LIST}/1`);
  const values = async (code: string) =>
    (await facts(region(page, `예시종목 가 (${code})`))).slice(1, 7);
  expect(await values('A')).toEqual([
    '매수가: 123,456,789,012,345.1234원',
    '매도일시: 2026-01-08 10:00',
    '매도가: 10,000.1234원',
    '보유기간: 당일',
    '매수 수량: 123,456,789,012.12345678주',
    '실현손익: -0.0001원',
  ]);
  expect((await values('B')).slice(2)).toEqual([
    '매도가: 미입력',
    '보유기간: 3일',
    '매수 수량: 10주',
    '실현손익: 0원',
  ]);
  expect((await facts(region(page, 'C')))[3]).toBe('매도가: 9,000원');

  currency_code = 'USD';
  await page.reload();
  await expect(region(page, '통계')).toContainText('최종 실현손익 (USD)+150,000 USD');
  expect((await values('A'))[2]).toBe('매도가: 10,000.1234 USD');
});

test('없는 일지는 한 번만 조회하고 알린다', async ({ page }) => {
  const sent = await mock(page, fail(404));
  for (const id of ['99', 'abc', '1.5', '-1', '%2F..%2F1']) {
    await page.goto(`${LIST}/${id}`);
    await expect(heading(page, '일지를 찾을 수 없습니다')).toBeVisible();
  }
  expect(sent).toEqual(['/api/stocks/journals/99']);
  await expect(page.getByRole('link', { name: '목록으로 이동' })).toHaveAttribute('href', LIST);
});

for (const [name, respond] of Object.entries<(route: Route) => unknown>({
  '서버 오류 500': fail(500),
  '연결 실패': (route) => route.abort(),
  '종목이 없는 응답': ok(journal({ stocks: [] })),
  '형식이 틀린 응답': ok(journal({ stocks: [full({ buy_price: 10000 })] })),
})) {
  test(`상세 조회에 실패하면 알리고 다시 시도할 수 있다: ${name}`, async ({ page }) => {
    let broken = true;
    await mock(page, (route) => (broken ? respond(route) : ok(journal())(route)));
    await page.goto(`${LIST}/1?a=1#s1`);
    await expect(heading(page, '화면을 불러오지 못했습니다')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('서버 원문')).toHaveCount(0);
    broken = false;
    await page.getByRole('button', { name: '다시 시도' }).click();
    await expect(heading(page, '예시 일지 1')).toBeVisible();
  });
}

test('다시 연 상세는 받아 둔 것을 먼저 보이고 새 값으로 바꾼다', async ({ page }) => {
  let title = '처음 제목';
  let broken = false;
  let release = () => {};
  let gate = Promise.resolve();
  const sent = await mock(page, async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/api/stocks/journals') {
      const items = ['1', '2'].map((id) => ({
        ...journal({ journal_id: id, title: `목록 ${id}` }),
        missing_pnl_count: 1,
      }));
      return route.fulfill({ json: { items, total_count: 2 } });
    }
    await gate;
    if (broken) return fail(500)(route);
    return route.fulfill({
      json: journal(pathname.endsWith('/2') ? { title: '둘째 제목' } : { title }),
    });
  });
  const progress = page.getByRole('progressbar', { name: '불러오는 중', exact: true });
  const back = page.getByRole('link', { name: '목록', exact: true });
  const open = (name: string) => page.getByRole('link', { name }).click();
  await page.goto(LIST);
  await open('목록 1');
  await expect(heading(page, '처음 제목')).toBeVisible();

  // 받아 둔 지 1초가 안 된 것은 다시 조회하지 않는다.
  await page.waitForTimeout(1100);
  await back.click();
  title = '고친 제목';
  gate = new Promise((resolve) => (release = resolve));
  await open('목록 1');
  await expect(heading(page, '처음 제목')).toBeVisible();
  release();
  await expect(heading(page, '고친 제목')).toBeVisible();

  // 다른 일지는 받을 때까지 목록이 남고 이전 일지가 보이지 않는다. 기다리다 다른 곳으로 갈 수 있다.
  await back.click();
  gate = new Promise((resolve) => (release = resolve));
  await open('목록 2');
  await expect(progress).toBeVisible();
  await expect(heading(page, '매매일지')).toBeVisible();
  await open('목록 1');
  await expect(heading(page, '고친 제목')).toBeVisible();
  release();
  await expect(progress).toBeHidden();
  await expect(heading(page, '고친 제목')).toBeVisible();

  // 뒤에서 다시 조회하다 실패해도 보던 상세가 남는다.
  await page.waitForTimeout(1100);
  await back.click();
  broken = true;
  const before = sent.length;
  await open('목록 1');
  await expect.poll(() => sent.length, { timeout: 15_000 }).toBeGreaterThanOrEqual(before + 4);
  await expect(heading(page, '고친 제목')).toBeVisible();
});

test('실수유형의 이름을 못 불러와도 상세가 보인다', async ({ page }) => {
  const stocks = [full({ mistake_type_codes: ['EARLY', 'OLD', 'GONE'] })];
  const names = [
    { code: 'EARLY', code_name: '이른 매수', enabled: true },
    { code: 'OLD', code_name: '예전 유형', enabled: false },
  ];
  let release = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  let broken = false;
  await mock(page, ok(journal({ stocks })), async (route) => {
    await gate;
    await (broken ? fail(500) : ok(names))(route);
  });
  await page.goto(`${LIST}/1`);
  const tags = region(page, '예시종목 가 (EX0001)').locator('dd').last().getByRole('listitem');
  await expect(tags).toHaveText(['EARLY', 'OLD', 'GONE']);
  release();
  await expect(tags).toHaveText(['이른 매수', '예전 유형', 'GONE']);

  broken = true;
  await page.reload();
  await expect(page.getByText('이름을 불러오지 못해 코드로 표시합니다')).toBeVisible({
    timeout: 15_000,
  });
  await expect(tags).toHaveText(['EARLY', 'OLD', 'GONE']);
});

test('실수유형이 없으면 이름을 조회하지 않는다', async ({ page }) => {
  const sent = await mock(page, ok(journal()));
  await page.goto(`${LIST}/1`);
  await expect(heading(page, '예시 일지 1')).toBeVisible();
  expect(sent).toEqual(['/api/stocks/journals/1']);
});

const GRAMMAR = `# 하나
## 둘
### 셋
#### 넷

3~5일 보고 10~20% 목표 ~~취소~~ **굵게** *기울임* \`코드\`
다음 줄

- 목록
- [x] 한 일
- [ ] 할 일

1. 번호

> 인용

| 왼쪽 | 오른쪽 |
|---|--:|
| a | b |

\`\`\`
const a = 1;
\`\`\`

---

[링크](https://example.com/a) https://example.com/b 각주[^1]

[^1]: 각주 내용
`;

test('마크다운 문법을 전체 글과 종목별 내용에서 같게 보인다', async ({ page }) => {
  await mock(page, ok(journal({ content: GRAMMAR, stocks: [full({ content: GRAMMAR })] })));
  await page.goto(`${LIST}/1`);
  for (const [name, tags] of [
    ['전체 글', ['H3', 'H4', 'H5', 'H6', 'H4']],
    ['예시종목 가 (EX0001)', ['H4', 'H5', 'H6', 'H6', 'H5']],
  ] as const) {
    const text = note(page, name);
    const written = text.locator('[class^="level-"]');
    await expect(written).toHaveText(['하나', '둘', '셋', '넷', '각주']);
    expect(await written.evaluateAll((all) => all.map((item) => item.tagName))).toEqual(tags);
    await expect(text.locator('del')).toHaveText(['취소']);
    await expect(text.getByText('3~5일 보고 10~20% 목표')).toBeVisible();
    await expect(text.locator('p br')).toHaveCount(1);
    await expect(text.locator('strong')).toHaveText('굵게');
    await expect(text.locator('em')).toHaveText('기울임');
    await expect(text.getByRole('checkbox', { checked: true })).toBeDisabled();
    await expect(text.getByRole('checkbox', { checked: false })).toBeDisabled();
    await expect(text.locator('blockquote')).toHaveText(/인용/);
    await expect(text.getByRole('columnheader')).toHaveText(['왼쪽', '오른쪽']);
    await expect(text.getByRole('cell', { name: 'b' })).toHaveCSS('text-align', 'right');
    await expect(text.locator('pre')).toContainText('const a = 1;');
    await expect(text.locator('p + ul').first()).toHaveCSS('margin-top', '10px');
    await expect(text.locator('hr')).toHaveCount(1);
    await expect(text.getByRole('link')).toHaveText(['링크', 'https://example.com/b']);
    await expect(text.getByRole('link', { name: '링크' })).toHaveAttribute('target', '_blank');
    await expect(text.getByRole('link', { name: '링크' })).toHaveAttribute('rel', /noopener/);
  }
  // 같은 글이 두 번 있어도 id가 겹치지 않는다.
  const ids = await page.locator('main [id]').evaluateAll((all) => all.map((item) => item.id));
  expect(new Set(ids).size).toBe(ids.length);
});

const HOSTILE = `<script>window.hacked = 1</script>

<img src="https://evil.example/a.png" onerror="window.hacked = 1"> <b onclick="alert(1)">글</b>

> <div style="position:fixed">
> **그대로**
> </div>

<iframe src="https://evil.example"></iframe>

![설명](https://evil.example/b.png) ![](https://evil.example/c.png) ![숨김](data:image/png;base64,AA) ![참조][x]
[![안쪽](https://evil.example/d.png)](https://ok.example)

[가](javascript:window.hacked=1) [나](JaVaScRiPt:window.hacked=1) [다](&#106;avascript:window.hacked=1)
[라](data:text/html,1) [마](/stocks) [바](//evil.example) [사](#a) [아](mailto:a@b.example) [자](vbscript:x) [차][y]
<javascript:window.hacked=1> [정상](HTTPS://ok.example/1)

[x]: https://evil.example/e.png
[y]: javascript:window.hacked=1
`;

test('글 안의 HTML과 위험한 주소가 실행되지 않고 외부에 요청하지 않는다', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).hostname !== 'localhost') outside.push(request.url());
  });
  page.on('dialog', (dialog) => {
    outside.push(dialog.message());
    void dialog.dismiss();
  });
  await mock(page, ok(journal({ content: HOSTILE, stocks: [full({ content: HOSTILE })] })));
  await page.goto(`${LIST}/1`);

  for (const name of ['전체 글', '예시종목 가 (EX0001)']) {
    const text = note(page, name);
    await expect(text).toContainText('<script>window.hacked = 1</script>');
    await expect(text).toContainText('<b onclick="alert(1)">글</b>');
    await expect(text.locator('blockquote br')).toHaveCount(2);
    await expect(text.locator('img, iframe, script, b, a a, [style*="fixed"]')).toHaveCount(0);
    const links = await text
      .locator('a')
      .evaluateAll((all) => all.map((a) => [a.textContent, a.getAttribute('href')]));
    expect(links).toEqual([
      ['이미지: 설명', 'https://evil.example/b.png'],
      ['이미지: https://evil.example/c.png', 'https://evil.example/c.png'],
      ['이미지: 참조', 'https://evil.example/e.png'],
      ['이미지: 안쪽', 'https://ok.example'],
      ['정상', 'HTTPS://ok.example/1'],
    ]);
    await text.getByText('가', { exact: false }).first().click();
  }
  expect(await page.evaluate(() => 'hacked' in window)).toBe(false);
  expect(outside).toEqual([]);
});

test('종목 바로가기가 그 종목으로 화면과 초점을 옮긴다', async ({ page }) => {
  const stocks = Array.from({ length: 20 }, (_, i) =>
    full({ stock_code: `EX${i}`, stock_name: `예시종목 ${i}` }),
  );
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: 800 });
    await mock(page, ok(journal({ stocks })));
    await page.goto(`${LIST}/1`);
    await expect(page.getByText('종목 20개', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: '예시종목 12 (EX12)' }).press('Enter');
    const section = region(page, '예시종목 12 (EX12)');
    await expect(section).toBeFocused();
    // 고정된 위 줄에 가리지 않는다.
    const bar = await page.getByRole('link', { name: '목록', exact: true }).locator('..').boundingBox();
    const title = await section.getByRole('heading').first().boundingBox();
    expect(title?.y).toBeGreaterThan((bar?.y ?? 0) + (bar?.height ?? 0));
    expect(title?.y).toBeLessThan(200);
    await expect(page).toHaveURL(`${LIST}/1`);
  }
});

const WIDE = `${'https://example.com/'.padEnd(400, 'a')}

|${' 열 |'.repeat(20)}
|${'---|'.repeat(20)}
|${' 띄어쓰기없는값 |'.repeat(20)}

\`\`\`
${'긴코드'.repeat(100)}
\`\`\`
`;

for (const width of [320, 375, 800, 801, 1100, 1101, 1440]) {
  test(`폭 ${width}에서 긴 값이 있어도 페이지가 옆으로 밀리지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const extreme = full({
      stock_name: '띄어쓰기없는종목이름'.repeat(8),
      content: WIDE,
      buy_quantity: '123456789012.12345678',
      buy_price: '123456789012345.1234',
      sell_price: '123456789012345.1234',
      realized_pnl: '-123456789012345.1234',
      mistake_type_codes: Array.from({ length: 20 }, (_, i) => `LONG_MISTAKE_TYPE_CODE_${i}`),
    });
    await mock(
      page,
      ok(
        journal({
          title: '띄어쓰기없는제목'.repeat(25),
          content: WIDE,
          created_by: 'long-user-name'.repeat(4),
          total_realized_pnl: '-123456789012345.1234',
          stocks: [extreme, empty()],
        }),
      ),
    );
    await page.goto(`${LIST}/1`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await overflow(page)).toBe(0);
    // 작성자가 길어도 작성일시는 한 줄이다.
    const lines = await page
      .locator('h1 + dl')
      .getByText('2026-01-08 21:40')
      .evaluate((item) => {
        const range = document.createRange();
        range.selectNodeContents(item);
        return range.getClientRects().length;
      });
    expect(lines).toBe(1);
    // 표와 코드의 스크롤 영역 말고는 칸을 넘친 글자가 없다.
    const clipped = await page
      .locator('main :is(h1, h2, dt, dd, li, p, a, button)')
      .evaluateAll((all) =>
        all
          .filter((item) => !item.closest('.scroll-x') && item.scrollWidth > item.clientWidth + 1)
          .filter((item) => getComputedStyle(item).display !== 'inline')
          .map((item) => item.textContent?.slice(0, 40)),
      );
    expect(clipped).toEqual([]);

    const table = region(page, '전체 글').getByRole('region', { name: '글 안의 표' });
    expect(await table.evaluate((box) => box.scrollWidth > box.clientWidth)).toBe(true);
    await table.focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => table.evaluate((box) => box.scrollLeft)).toBeGreaterThan(0);
  });
}
