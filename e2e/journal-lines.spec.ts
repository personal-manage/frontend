import { expect, type Locator, type Page, test } from '@playwright/test';
import { page as candlePage } from './candles';
import {
  canvas,
  chart,
  code,
  DETAIL,
  enterCode,
  give,
  interval,
  LINES,
  locked,
  open1,
  openEdit,
  other,
} from './chartForm';
import {
  add as addStock,
  dialog,
  field,
  fillStock,
  mock,
  open,
  overall,
  reject,
  removeButton,
  save,
  stock,
  title,
} from './journalForm';

test.use({ timezoneId: 'Asia/Seoul' });

const button = (page: Page, n: number, name: string | RegExp) =>
  chart(page, n).getByRole('button', { name, exact: true });
const toggle = (page: Page, n = 1) => chart(page, n).getByRole('button', { name: /^선 목록/ });
const undo = (page: Page, n = 1) => button(page, n, '되돌리기');
const clear = (page: Page, n = 1) => button(page, n, '선 모두 지우기');
const row = (page: Page, name: string, n = 1) => chart(page, n).getByRole('group', { name, exact: true });
const price = (line: Locator, name = '가격') => line.getByRole('textbox', { name, exact: true });
const lineTime = (line: Locator, name: '시작 일시' | '끝 일시') => line.getByRole('group', { name });
const typeLineTime = async (page: Page, line: Locator, name: '시작 일시' | '끝 일시', digits: string) => {
  await lineTime(line, name).getByRole('spinbutton').first().click();
  await page.keyboard.type(digits);
};
/** 보조 기술처럼 초점을 옮기지 않고 누른다. */
const press = (target: Locator) => target.evaluate((element: HTMLElement) => element.click());
const year = (line: Locator, name: '시작 일시' | '끝 일시') =>
  lineTime(line, name).getByRole('spinbutton').first();

const H = (value: string) => ({ type: 'horizontal', price: value });
const mine = { ...open1, chart_lines: [H('10000.0'), H('10100'), H('10200')] };

test('키보드만으로 선을 추가하고 고치고 지우고 되돌리고 저장한다', async ({ page }) => {
  const server = await mock(page);
  await open(page);
  await title(page).fill('예시');
  await fillStock(page, 1, 'EX0001');
  await field(page, 1, '매수 수량').press('Tab');
  await expect(canvas(page, 1)).toBeVisible();
  await expect(undo(page)).toBeDisabled();
  await expect(clear(page)).toBeDisabled();
  await expect(toggle(page)).toHaveText('선 목록 0개');
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');

  await toggle(page).focus();
  await page.keyboard.press('Enter');
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  await expect(button(page, 1, '수평선 추가')).toBeFocused();
  await page.keyboard.press('Enter');
  const level = row(page, '수평선 1');
  await expect(price(level)).toBeFocused();
  await page.keyboard.type('10,000.50');
  await expect(price(level)).toHaveValue('10,000.50');
  await expect(canvas(page, 1)).toHaveAccessibleName(/선 1개$/);
  await expect(chart(page, 1)).toContainText('수평선: 10,000.5원');
  // 삭제, 수평선 추가, 추세선 추가 차례다.
  for (let i = 0; i < 3; i += 1) await page.keyboard.press('Tab');
  await expect(button(page, 1, '추세선 추가')).toBeFocused();
  await page.keyboard.press('Enter');

  const trend = row(page, '추세선 2');
  await expect(year(trend, '시작 일시')).toBeFocused();
  await page.keyboard.type('202601050900');
  await expect(chart(page, 1)).toContainText('선 2개 · 저장 전');
  await expect(canvas(page, 1)).toHaveAccessibleName(/선 1개$/);
  await price(trend, '시작 가격').focus();
  await page.keyboard.type('9900');
  await year(trend, '끝 일시').focus();
  await page.keyboard.type('202601070930');
  await price(trend, '끝 가격').focus();
  await page.keyboard.type('10100');
  await expect(canvas(page, 1)).toHaveAccessibleName(/선 2개$/);

  await level.getByRole('button', { name: '수평선 1 삭제' }).focus();
  await page.keyboard.press('Enter');
  await expect(button(page, 1, '추세선 1 삭제')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(toggle(page)).toBeFocused();
  await expect(toggle(page)).toHaveText('선 목록 0개');
  await undo(page).focus();
  await page.keyboard.press('Enter');
  await expect(undo(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(toggle(page)).toHaveText('선 목록 2개');

  await save(page).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(DETAIL);
  expect(server.bodies[0]?.stocks[0]).toMatchObject({
    chart_interval: '1d',
    chart_lines: [
      H('10000.50'),
      {
        type: 'trend',
        points: [
          { time: '2026-01-05T09:00:00+09:00', price: '9900' },
          { time: '2026-01-07T09:30:00+09:00', price: '10100' },
        ],
      },
    ],
  });
  await expect(page.getByText('수평선: 10,000.5원')).toBeAttached();
  await expect(page.getByRole('button', { name: /선 목록|되돌리기|선 모두 지우기/ })).toHaveCount(0);
});

test('추가, 고치기, 삭제, 모두 지우기를 한 단계씩 되돌린다', async ({ page }) => {
  await mock(page, { detail: give(mine) });
  await openEdit(page);
  await toggle(page).click();
  const values = () =>
    chart(page, 1)
      .getByRole('textbox', { name: '가격', exact: true })
      .evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value));
  await expect(price(row(page, '수평선 1'))).toHaveValue('10000');

  await button(page, 1, '수평선 추가').click();
  await price(row(page, '수평선 4')).pressSequentially('123');
  await price(row(page, '수평선 2')).fill('5');
  await price(row(page, '수평선 2')).press('End');
  await price(row(page, '수평선 2')).pressSequentially('55');
  await button(page, 1, '수평선 1 삭제').click();
  await expect(button(page, 1, '수평선 1 삭제')).toBeFocused();
  await clear(page).click();
  await expect(undo(page)).toBeFocused();
  await expect(chart(page, 1).getByText('선을 모두 지웠습니다')).toBeAttached();
  expect(await values()).toEqual([]);

  const steps = [
    ['555', '10200', '123'],
    ['10000', '555', '10200', '123'],
    ['10000', '10100', '10200', '123'],
    ['10000', '10100', '10200', ''],
    ['10000', '10100', '10200'],
  ];
  for (const [index, step] of steps.entries()) {
    await undo(page).click();
    await expect.poll(values).toEqual(step);
    await expect(
      chart(page, 1).getByText(`선 ${step.length}개, 남은 되돌리기 ${steps.length - index - 1}번`),
    ).toBeAttached();
  }
  await expect(undo(page)).toBeDisabled();
  await expect(toggle(page)).toBeFocused();
  await expect(chart(page, 1)).toContainText('선 3개 · 저장됨');
  // 모두 되돌리면 바꾼 것이 없으므로 나갈 때 묻지 않는다.
  await page.getByRole('link', { name: '취소' }).click();
  await expect(page).toHaveURL(DETAIL);
});

test('고쳤다가 같은 값으로 돌아오면 기록하지 않고 받은 글자를 보낸다', async ({ page }) => {
  const server = await mock(page, { detail: give(open1) });
  await openEdit(page);
  await toggle(page).click();
  const trend = row(page, '추세선 2');
  await expect(price(trend, '시작 가격')).toHaveValue('9900.5');
  await price(trend, '시작 가격').fill('1');
  await expect(undo(page)).toBeEnabled();
  await price(trend, '시작 가격').fill('9,900.50');
  await price(trend, '시작 가격').press('Tab');
  await expect(undo(page)).toBeDisabled();
  await expect(price(trend, '시작 가격')).toHaveValue('9900.5');
  // 두 번째 점의 시각은 `+09:00`이고 첫 점은 UTC로 받았다.
  await typeLineTime(page, trend, '시작 일시', '2025');
  await typeLineTime(page, trend, '시작 일시', '202601050900');
  await price(trend, '끝 가격').click();
  await expect(undo(page)).toBeDisabled();

  await price(row(page, '수평선 1')).fill('12000');
  await save(page).click();
  await expect(page).toHaveURL(DETAIL);
  expect(server.bodies[0]?.stocks[0]?.chart_lines).toEqual([H('12000'), LINES[1]]);
});

test('글 입력란의 Ctrl+Z는 선을 바꾸지 않고, 되돌리기는 종목마다 따로다', async ({ page }) => {
  await mock(page, { detail: give(mine, { ...mine, stock_code: 'EX0002' }) });
  await openEdit(page);
  await clear(page, 1).click();
  await clear(page, 2).click();
  await overall(page).pressSequentially('예시');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(toggle(page, 1)).toHaveText('선 목록 0개');
  await undo(page, 2).click();
  await expect(toggle(page, 2)).toHaveText('선 목록 3개');
  await expect(toggle(page, 1)).toHaveText('선 목록 0개');
});

test('다른 종목코드로 바꾸거나 종목을 빼면 앞의 선을 되살릴 수 없다', async ({ page }) => {
  await mock(page, { detail: give(mine, { ...locked, stock_code: 'EX0002' }, other) });
  await openEdit(page);
  const change = async (value: string) => {
    await enterCode(page, 1, value);
    await dialog(page).getByRole('button', { name: '바꾸기' }).click();
    await expect(dialog(page)).toHaveCount(0);
  };
  await toggle(page).click();
  await button(page, 1, '수평선 1 삭제').click();
  // 비웠다가 같은 코드를 넣으면 이어서 되돌린다.
  await enterCode(page, 1, '');
  await expect(button(page, 1, '수평선 추가')).toBeDisabled();
  await expect(price(row(page, '수평선 1'))).toHaveValue('10100');
  await enterCode(page, 1, 'EX0001');
  await expect(undo(page)).toBeEnabled();
  await change('EX0009');
  await expect(undo(page)).toBeDisabled();
  await expect(toggle(page)).toHaveText('선 목록 0개');

  // 1년이 지난 종목의 선이 채워졌다가 벗어나도 그 선이나 앞의 선이 남지 않는다.
  await button(page, 1, '수평선 추가').click();
  await removeButton(page, 2).click();
  await dialog(page).getByRole('button', { name: '제거' }).click();
  await change('EX0002');
  await expect(toggle(page)).toHaveCount(0);
  await enterCode(page, 1, 'EX0009');
  await expect(toggle(page)).toHaveText('선 목록 0개');
  await expect(undo(page)).toBeDisabled();

  // 종목을 빼고 새로 넣으면 기록이 없고, 남은 종목의 기록은 자리를 옮겨도 그대로다.
  await toggle(page, 2).click();
  await button(page, 2, '수평선 추가').click();
  await clear(page, 2).click();
  await removeButton(page, 1).click();
  const confirm = dialog(page).getByRole('button', { name: '제거' });
  await confirm.click();
  await expect(code(page, 1)).toHaveValue('EX0002');
  await addStock(page).click();
  await enterCode(page, 2, 'EX0005');
  await expect(undo(page, 2)).toBeDisabled();
  await undo(page, 1).click();
  await expect(toggle(page, 1)).toHaveText('선 목록 1개');
});

test('1년이 지나 되돌리거나 최신 내용을 불러오면 고친 선을 되살릴 수 없다', async ({ page }) => {
  const refuse = reject(400, { 'stocks.0.chart_editable': '매수한 지 1년이 지났습니다.' });
  const server = await mock(page, { detail: give(mine), save: refuse });
  await openEdit(page);
  await clear(page).click();
  await save(page).click();
  await stock(page, 1).getByRole('button', { name: '저장된 봉과 선으로 되돌리기' }).click();
  await expect(canvas(page, 1)).toHaveAccessibleName(/선 3개$/);
  await expect(undo(page)).toHaveCount(0);
  await enterCode(page, 1, 'EX0009');
  await dialog(page).getByRole('button', { name: '바꾸기' }).click();
  await expect(undo(page)).toBeDisabled();

  server.save = reject(409);
  await toggle(page).click();
  await button(page, 1, '수평선 추가').click();
  await price(row(page, '수평선 1')).fill('77');
  await save(page).click();
  await page.getByRole('button', { name: '최신 내용 불러오기' }).click();
  await dialog(page).getByRole('button', { name: '불러오기' }).click();
  await expect(toggle(page)).toHaveText('선 목록 3개');
  await expect(undo(page)).toBeDisabled();
});

test('틀린 선은 저장하지 않고 목록을 펴서 그 입력란으로 간다', async ({ page }) => {
  const server = await mock(page, { detail: give(open1) });
  await openEdit(page);
  await toggle(page).click();
  const level = row(page, '수평선 1');
  const trend = row(page, '추세선 2');
  for (const [text, message] of [
    ['', '가격을 입력해 주세요.'],
    ['0', /^0보다 큰 금액/],
    ['1e3', /^0보다 큰 금액/],
    ['1.12345', /^0보다 큰 금액/],
    ['-1', /^0보다 큰 금액/],
  ] as const) {
    await price(level).fill(text);
    await expect(canvas(page, 1)).toHaveAccessibleName(/선 1개$/);
    await toggle(page).click();
    await expect(level).toBeHidden();
    await save(page).click();
    await expect(price(level)).toBeFocused();
    await expect(price(level)).toHaveAccessibleDescription(message);
    await expect(page.getByText('확인할 입력란 1개')).toBeVisible();
  }
  await price(level).fill('1000');
  await expect(page.getByText('확인할 입력란')).toHaveCount(0);

  // 덜 넣은 일시와 같은 두 일시
  await year(trend, '끝 일시').click();
  await page.keyboard.press('Backspace');
  await save(page).click();
  await expect(year(trend, '끝 일시')).toBeFocused();
  await expect(trend.getByText('날짜와 시각을 끝까지 입력해 주세요.')).toBeVisible();
  await typeLineTime(page, trend, '끝 일시', '202601050900');
  await expect(trend.getByText('시작점과 다른 시각을 입력해 주세요.')).toBeVisible();
  await save(page).click();
  await expect(year(trend, '끝 일시')).toBeFocused();
  expect(server.bodies).toHaveLength(0);
  // 미래의 시각은 막지 않는다.
  await typeLineTime(page, trend, '끝 일시', '203001050900');
  await expect(page.getByText('확인할 입력란')).toHaveCount(0);
  await save(page).click();
  await expect(page).toHaveURL(DETAIL);
});

test('처음 넣는 일시를 덜 넣고 접었다 펴도 남고, 앞의 선을 지워도 제 줄에 남는다', async ({ page }) => {
  const server = await mock(page, { detail: give(mine) });
  await openEdit(page);
  await toggle(page).click();
  await button(page, 1, '추세선 추가').click();
  await expect(year(row(page, '추세선 4'), '시작 일시')).toBeFocused();
  await page.keyboard.type('202601');
  await button(page, 1, '추세선 추가').click();
  await toggle(page).click();
  await toggle(page).click();
  await button(page, 1, '수평선 1 삭제').click();
  await expect(year(row(page, '추세선 3'), '시작 일시')).toHaveText('2026');
  await expect(year(row(page, '추세선 4'), '시작 일시')).not.toHaveText('2026');
  await save(page).click();
  await expect(year(row(page, '추세선 3'), '시작 일시')).toBeFocused();
  await expect(page.getByText('확인할 입력란 8개')).toBeVisible();
  // 지운 선의 오류가 다음 선에 붙지 않는다.
  await button(page, 1, '추세선 3 삭제').click();
  await button(page, 1, '추세선 3 삭제').click();
  await expect(page.getByText('확인할 입력란')).toHaveCount(0);
  expect(server.bodies).toHaveLength(0);
});

test('서버가 거부한 선은 위치마다 맞는 곳에 보인다', async ({ page }) => {
  const at = 'stocks.1.chart_lines';
  const server = await mock(page, { detail: give(other, { ...open1, stock_code: 'EX0003' }) });
  await openEdit(page);
  await title(page).fill('고친 제목');
  const trend = row(page, '추세선 2', 2);
  const cases: [string, () => Locator][] = [
    [`${at}.0.price`, () => price(row(page, '수평선 1', 2))],
    [`${at}.1.points.0.time`, () => year(trend, '시작 일시')],
    [`${at}.1.points.1.price`, () => price(trend, '끝 가격')],
    [`${at}.1.points`, () => button(page, 2, '추세선 2 삭제')],
    [`${at}.0.type`, () => button(page, 2, '수평선 1 삭제')],
    [`${at}.1.price`, () => button(page, 2, '추세선 2 삭제')],
    [at, () => toggle(page, 2)],
  ];
  for (const [index, [name, target]] of cases.entries()) {
    if ((await toggle(page, 2).getAttribute('aria-expanded')) === 'true') await toggle(page, 2).click();
    server.save = reject(400, { [name]: `서버 문구 ${index}` });
    await save(page).click();
    await expect(chart(page, 2).getByText(`서버 문구 ${index}`)).toBeVisible();
    await expect(target()).toBeFocused();
    await expect(page.getByText('확인할 입력란 1개')).toBeVisible();
  }
  await expect(toggle(page, 2)).toHaveAttribute('aria-expanded', 'false');
  // 앞의 선을 지우면 뒤의 선으로 옮겨 가지 않고 없어진다.
  server.save = reject(400, { [`${at}.0.price`]: '첫 선', [`${at}.1.points.0.price`]: '둘째 선' });
  await save(page).click();
  await expect(page.getByText('확인할 입력란 2개')).toBeVisible();
  await button(page, 2, '수평선 1 삭제').click();
  await expect(page.getByText('확인할 입력란')).toHaveCount(0);
  // 선이 거부된 뒤 종목코드를 바꾸면 앞 종목의 오류가 남지 않는다.
  server.save = reject(400, { [at]: '선 전체' });
  await save(page).click();
  await expect(chart(page, 2).getByText('선 전체')).toBeVisible();
  await enterCode(page, 2, 'EX0009');
  await dialog(page).getByRole('button', { name: '바꾸기' }).click();
  await expect(page.getByText('확인할 입력란')).toHaveCount(0);
});

test('1년이 지난 종목의 봉과 선이 거부되면 폼 위에서 이유를 알린다', async ({ page }) => {
  const server = await mock(page, { detail: give({ ...locked, stock_code: 'EX0005' }, open1) });
  await openEdit(page);
  await title(page).fill('고친 제목');
  const alert = page.getByRole('alert').filter({ hasText: '서버 문구' });
  for (const [index, field] of ['chart_lines.0.price', 'chart_lines', 'chart_interval'].entries()) {
    server.save = reject(400, { [`stocks.0.${field}`]: `서버 문구 ${index}` });
    await save(page).click();
    await expect(alert).toContainText(`서버 문구 ${index}`);
    await expect(alert).toBeFocused();
    await expect(page.getByText('확인할 입력란')).toHaveCount(0);
  }
  // 바꿀 수 있는 종목의 것은 입력란에 보인다.
  server.save = reject(400, { 'stocks.0.chart_lines': '앞 종목', 'stocks.1.chart_lines.0.price': '뒤 종목' });
  await save(page).click();
  await expect(chart(page, 2).getByText('뒤 종목')).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: '앞 종목' })).toBeVisible();
});

for (const [name, answer, blocked] of [
  ['500', reject(500), false],
  ['404', reject(404), true],
] as const) {
  test(`봉을 못 받아도(${name}) 선을 고치고 지우고 되돌려 저장한다`, async ({ page }) => {
    const server = await mock(page, { detail: give(mine), candles: answer });
    await openEdit(page);
    await toggle(page).click();
    await expect(button(page, 1, '수평선 추가')).toBeEnabled({ enabled: !blocked });
    await expect(button(page, 1, '추세선 추가')).toBeEnabled({ enabled: !blocked });
    await clear(page).click();
    await undo(page).click();
    await price(row(page, '수평선 2')).fill('10150');
    await button(page, 1, '수평선 3 삭제').click();
    await save(page).click();
    await expect(page).toHaveURL(DETAIL);
    expect(server.bodies[0]?.stocks[0]?.chart_lines).toEqual([H('10000.0'), H('10150')]);
  });
}

test('선은 50개까지만 추가한다', async ({ page }) => {
  const many = Array.from({ length: 49 }, (_, index) => H(`${10_000 + index}`));
  await mock(page, { detail: give({ ...open1, chart_lines: many }) });
  await openEdit(page);
  await toggle(page).click();
  await button(page, 1, '추세선 추가').click();
  await expect(year(row(page, '추세선 50'), '시작 일시')).toBeFocused();
  for (const name of ['수평선 추가', '추세선 추가']) {
    await expect(button(page, 1, name)).toBeDisabled();
    await expect(button(page, 1, name)).toHaveAccessibleDescription('선은 50개까지 넣을 수 있습니다');
  }
  await undo(page).click();
  await expect(button(page, 1, '수평선 추가')).toBeEnabled();
});

test('선만 바꾸고 나가면 묻고, 추가할 때 보던 봉을 고른 것이 된다', async ({ page }) => {
  await mock(page, { detail: give(other) });
  await openEdit(page);
  await expect(chart(page, 1)).not.toContainText('저장 전');
  await toggle(page).click();
  await button(page, 1, '수평선 추가').click();
  await expect(chart(page, 1)).toContainText('선 1개 · 저장 전');
  await expect(interval(page, 1, '일봉')).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: '취소' }).click();
  await expect(dialog(page)).toContainText('저장하지 않고 나갈까요?');
});

test('초점을 옮기지 않은 click으로도 고치던 것까지 되돌리고 저장한다', async ({ page }) => {
  const server = await mock(page, { detail: give(mine) });
  await openEdit(page);
  await press(toggle(page));
  await press(button(page, 1, '수평선 추가'));
  await expect(price(row(page, '수평선 4'))).toBeFocused();
  await page.keyboard.type('77');
  await press(undo(page));
  await expect(price(row(page, '수평선 4'))).toHaveValue('');
  await price(row(page, '수평선 4')).focus();
  await page.keyboard.type('88');
  await press(button(page, 1, '수평선 1 삭제'));
  await expect(price(row(page, '수평선 3'))).toHaveValue('88');
  await price(row(page, '수평선 1')).fill('10111');
  await press(save(page));
  await expect(page).toHaveURL(DETAIL);
  expect(server.bodies[0]?.stocks[0]?.chart_lines).toEqual([H('10111'), H('10200'), H('88')]);
});

test('다른 입력란에 글을 쓰는 동안 봉을 다시 조회하지 않고 선도 그대로다', async ({ page }) => {
  let asked = 0;
  await mock(page, {
    detail: give(open1),
    candles: (route) => {
      asked += 1;
      return route.fulfill({ json: candlePage(route.request().url()) });
    },
  });
  await openEdit(page);
  await expect(canvas(page, 1)).toHaveAccessibleName(/선 2개$/);
  const before = asked;
  await toggle(page).click();
  await price(row(page, '수평선 1')).fill('9990');
  await undo(page).click();
  await clear(page).click();
  await expect(canvas(page, 1)).toHaveAccessibleName(/선 0개$/);
  expect(asked).toBe(before);
});

test.describe('터치 기기', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 800 } });

  test('선을 추가하고 고치고 지우고 되돌려 저장한다', async ({ page }) => {
    const server = await mock(page, { detail: give(open1) });
    await openEdit(page);
    await toggle(page).tap();
    await button(page, 1, '수평선 추가').tap();
    await expect(price(row(page, '수평선 3'))).toBeFocused();
    await price(row(page, '수평선 3')).fill('10300');
    // 고치던 입력란에서 바로 다른 버튼을 눌러도 한 번에 눌린다.
    await undo(page).tap();
    await expect(price(row(page, '수평선 3'))).toHaveValue('');
    await price(row(page, '수평선 3')).tap();
    await price(row(page, '수평선 3')).fill('10400');
    await button(page, 1, '수평선 1 삭제').tap();
    await expect(toggle(page)).toHaveText('선 목록 2개');

    const trend = row(page, '추세선 1');
    await trend.getByRole('button', { name: '끝 일시 달력 열기' }).tap();
    await dialog(page).getByRole('gridcell', { name: '6', exact: true }).tap();
    await dialog(page).getByRole('button', { name: '다음', exact: true }).tap();
    await dialog(page).getByRole('button', { name: '확인' }).tap();
    await expect(dialog(page)).toHaveCount(0);
    await expect(chart(page, 1)).toContainText('부터 2026-01-06 09:00');
    await clear(page).tap();
    await expect(toggle(page)).toHaveText('선 목록 0개');
    await undo(page).tap();
    // 달력에서 고른 것은 한 단계다.
    await undo(page).tap();
    await expect(chart(page, 1)).toContainText('부터 2026-01-07 09:00');
    await save(page).tap();
    await expect(page).toHaveURL(DETAIL);
    expect(server.bodies[0]?.stocks[0]?.chart_lines).toEqual([LINES[1], H('10400')]);
  });
});
