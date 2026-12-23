import { type CDPSession, expect, type Page, test } from '@playwright/test';
import { page as candlePage } from './candles';
import { canvas, chart, code, DETAIL, give, interval, LINES, locked, market, open1, openEdit, other } from './chartForm';
import { dialog, mock, reject, type Respond, save, stock, title } from './journalForm';

test.use({ timezoneId: 'Asia/Seoul', viewport: { width: 1280, height: 1100 } });

const button = (page: Page, name: string, n = 1) => chart(page, n).getByRole('button', { name, exact: true });
const toggle = (page: Page) => chart(page, 1).getByRole('button', { name: /^선 목록/ });
const hint = (page: Page, n = 1) => chart(page, n).getByRole('status').filter({ hasText: /누르|선택됨|그릴|개까지/ });
const row = (page: Page, name: string) => chart(page, 1).getByRole('group', { name, exact: true });

type Spot = readonly [number, number];
/** 차트의 왼쪽 위에서 잰 자리. 화면이 스크롤돼도 맞게 매번 다시 잰다. */
const at = async (page: Page, [x, y]: Spot, n = 1): Promise<[number, number]> => {
  const box = await canvas(page, n).boundingBox();
  return [(box?.x ?? 0) + x, (box?.y ?? 0) + y];
};
const click = async (page: Page, spot: Spot, n = 1) => page.mouse.click(...(await at(page, spot, n)));
const grab = async (page: Page, from: Spot, to: Spot) => {
  await page.mouse.move(...(await at(page, from)));
  await page.mouse.down();
  await page.mouse.move(...(await at(page, to)), { steps: 6 });
};
const drag = async (page: Page, from: Spot, to: Spot) => {
  await grab(page, from, to);
  await page.mouse.up();
};
const drawLevel = async (page: Page, spot: Spot) => {
  await button(page, '수평선').click();
  await click(page, spot);
  await expect(hint(page)).toContainText('수평선');
  await expect(hint(page)).toContainText('선택됨');
};
const drawTrend = async (page: Page, from: Spot, to: Spot) => {
  await button(page, '추세선').click();
  await click(page, from);
  await click(page, to);
  await expect(hint(page)).toContainText('추세선 선택됨');
};
/** 캔버스는 읽을 수 없으므로 화면 낭독기용 글에서 선의 값을 읽는다. */
const spoken = async (page: Page, n = 1) =>
  ((await chart(page, n).textContent()) ?? '').match(/수평선: [\d,.]+원|추세선: [^.]*?까지/g) ?? [];
const price = (text = '') => Number(/([\d,]+)원/.exec(text)?.[1]?.replaceAll(',', ''));
const ends = (text = '') =>
  [...text.matchAll(/(\d{4}-\d{2}-\d{2} \d{2}:\d{2}) ([\d,]+)원/g)].map(([, time, won]) => ({
    time,
    won: Number(won?.replaceAll(',', '')),
  }));

const empty = { ...open1, chart_lines: [] };
const A: Spot = [200, 200];
const B: Spot = [500, 100];

/** 폼을 열고 차트가 그려지기를 기다린다. */
const start = async (page: Page, ...stocks: Record<string, unknown>[]) => {
  const server = await mock(page, { detail: give(...stocks) });
  await openEdit(page);
  await expect(canvas(page, 1)).toBeVisible();
  return server;
};

test('두 종류의 선을 그리면 저장한 값, 상세, 다시 연 폼이 같다', async ({ page }) => {
  const server = await start(page, { ...empty, chart_interval: null });
  await interval(page, 1, '1시간').click();
  await expect(hint(page)).toHaveText('추세선이나 수평선을 골라 차트에 그릴 수 있습니다');
  await expect(button(page, '선택')).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, '선택한 선 삭제')).toBeDisabled();

  await button(page, '추세선').click();
  await expect(button(page, '추세선')).toHaveAttribute('aria-pressed', 'true');
  await expect(hint(page)).toHaveText('추세선 1/2 · 시작점을 누르세요. Esc를 누르면 취소합니다');
  await click(page, A);
  await expect(hint(page)).toHaveText('추세선 2/2 · 끝점을 누르세요. Esc를 누르면 취소합니다');
  await expect(chart(page, 1)).toContainText('선 목록 0개');
  await click(page, B);
  await expect(hint(page)).toContainText('추세선 선택됨');
  await expect(button(page, '선택')).toHaveAttribute('aria-pressed', 'true');
  await drawLevel(page, [650, 60]);
  await expect(button(page, '선택한 선 삭제')).toBeEnabled();
  await expect(chart(page, 1)).toContainText('선 2개 · 저장 전');
  const drawn = await spoken(page);
  expect(drawn).toHaveLength(2);
  expect(server.bodies).toHaveLength(0);

  server.detail = undefined;
  await save(page).click();
  await expect(page).toHaveURL(DETAIL);
  const [trend, level] = server.bodies[0]!.stocks[0]!.chart_lines as [
    { points: { time: string; price: string }[] },
    { price: string },
  ];
  expect(server.bodies[0]?.stocks[0]?.chart_interval).toBe('1h');
  const [first, last] = trend.points;
  // 누른 봉의 시작 시각과 원 단위 가격이다.
  for (const point of trend.points) {
    expect(point.time).toMatch(/T(09|1[0-5]):00:00\+09:00$/);
    expect(point.price).toMatch(/^\d+$/);
  }
  expect(first!.time < last!.time).toBe(true);
  expect(Number(first!.price)).toBeLessThan(Number(last!.price));
  expect(level.price).toMatch(/^\d+$/);

  await expect.poll(async () => (await page.locator('main').textContent())?.includes(drawn[0]!)).toBe(true);
  await expect(page.locator('main')).toContainText(drawn[1]!);
  await expect(page.getByRole('button', { name: /추세선|수평선|선택|되돌리기|선 목록/ })).toHaveCount(0);
  await page.getByRole('link', { name: '수정' }).click();
  await expect.poll(() => spoken(page)).toEqual(drawn);
  await toggle(page).click();
  await expect(row(page, '수평선 2').getByRole('textbox')).toHaveValue(level.price);
  await expect(row(page, '추세선 1').getByRole('textbox', { name: '시작 가격' })).toHaveValue(first!.price);
});

test('봉을 고르지 않고 그리면 보던 봉이 고른 것이 되고 일봉의 점은 09:00이다', async ({ page }) => {
  const server = await start(page, { ...empty, chart_interval: null });
  // 두 점을 이어서 빠르게 찍는다.
  await button(page, '추세선').click();
  const [from, to] = [await at(page, A), await at(page, B)];
  await page.mouse.click(...from);
  await page.mouse.click(...to);
  await expect(hint(page)).toContainText('추세선 선택됨');
  await save(page).click();
  await expect(page).toHaveURL(DETAIL);
  expect(server.bodies[0]?.stocks[0]?.chart_interval).toBe('1d');
  expect(JSON.stringify(server.bodies[0]).match(/T09:00:00\+09:00","price/g)).toHaveLength(2);
});

test('그리기를 취소하고, 그릴 수 없는 곳은 받지 않는다', async ({ page }) => {
  await start(page, empty);
  await button(page, '추세선').click();
  await click(page, A);
  await page.keyboard.press('Escape');
  await expect(button(page, '선택')).toHaveAttribute('aria-pressed', 'true');
  // 고른 도구를 다시 눌러도 취소된다.
  await button(page, '수평선').click();
  await button(page, '수평선').click();
  await expect(button(page, '선택')).toHaveAttribute('aria-pressed', 'true');

  // 같은 봉, 가격 축, 시간 축, 오른쪽 버튼, 끌기는 점이 되지 않는다.
  await button(page, '추세선').click();
  const box = (await canvas(page, 1).boundingBox())!;
  await click(page, [box.width - 20, 100]);
  await click(page, [200, box.height - 8]);
  await page.mouse.click(...(await at(page, A)), { button: 'right' });
  await drag(page, A, [260, 200]);
  await expect(hint(page)).toContainText('1/2');
  await click(page, A);
  await click(page, [A[0], 60]);
  await expect(hint(page)).toContainText('2/2');
  await expect(toggle(page)).toHaveText('선 목록 0개');
  await click(page, B);
  await expect(toggle(page)).toHaveText('선 목록 1개');
  await expect(button(page, '되돌리기')).toBeEnabled();
  await button(page, '되돌리기').click();
  await expect(toggle(page)).toHaveText('선 목록 0개');
  await expect(button(page, '되돌리기')).toBeDisabled();
});

test('봉이 없는 오른쪽을 누르면 마지막 봉에 찍는다', async ({ page }) => {
  await start(page, empty);
  const pane = (await canvas(page, 1).boundingBox())!.width - 75;
  await drawTrend(page, A, [pane - 4, 100]);
  await expect.poll(async () => ends((await spoken(page))[0])[1]?.time).toBe('2026-01-09 15:00');
});

test('수평선은 가격만, 추세선은 끝점이나 전체를 옮기고 한 단계씩 되돌린다', async ({ page }) => {
  await start(page, empty);
  await drawTrend(page, A, B);
  await drawLevel(page, [650, 60]);
  const first = await spoken(page);
  // 가로로도 끌었지만 가격만 바뀐다.
  await drag(page, [650, 60], [500, 160]);
  await expect.poll(async () => price((await spoken(page))[1])).toBeLessThan(price(first[1]));
  const second = await spoken(page);
  expect(second[0]).toBe(first[0]);

  await click(page, [350, 150]);
  await expect(hint(page)).toContainText('추세선 선택됨');
  // 끝점만
  await drag(page, B, [600, 130]);
  await expect.poll(() => spoken(page)).not.toEqual(second);
  const third = await spoken(page);
  const [was, now] = [ends(second[0]), ends(third[0])];
  expect(now[0]).toEqual(was[0]);
  expect(now[1]!.time! > was[1]!.time!).toBe(true);
  expect(now[1]!.won).toBeLessThan(was[1]!.won);
  // 전체: 두 점의 가격이 같은 만큼 바뀐다.
  await drag(page, [400, 165], [360, 145]);
  await expect.poll(() => spoken(page)).not.toEqual(third);
  const fourth = ends((await spoken(page))[0]);
  expect(fourth[0]!.time! < now[0]!.time!).toBe(true);
  expect(fourth[1]!.won - now[1]!.won).toBe(fourth[0]!.won - now[0]!.won);
  expect(fourth[0]!.won).toBeGreaterThan(now[0]!.won);

  // 옮긴 뒤에도 골라져 있고, 초점이 차트에 있어 단축키를 바로 쓴다.
  for (const [index, before] of [third, second, first].entries()) {
    await page.keyboard.press(index === 1 ? 'Meta+z' : 'Control+z');
    await expect.poll(() => spoken(page)).toEqual(before);
  }
  await page.keyboard.press('Control+Shift+z');
  expect(await spoken(page)).toEqual(first);
});

test('받은 선을 옮기면 움직이지 않은 값은 받은 글자 그대로다', async ({ page }) => {
  const server = await start(page, { ...open1, chart_lines: [LINES[1]] });
  // 받은 추세선의 자리를 찾는다. 손 모양이 나오는 곳이 선이다.
  const cursor = async (spot: Spot) => {
    const [x, y] = await at(page, spot);
    await page.mouse.move(x, y);
    await page.waitForTimeout(20);
    return page.evaluate(([px, py]) => getComputedStyle(document.elementFromPoint(px!, py!)!).cursor, [x, y]);
  };
  const pane = (await canvas(page, 1).boundingBox())!.width - 75;
  const x = Math.round(pane * 0.72);
  let line: Spot | undefined;
  for (let y = 8; y < 285 && !line; y += 8) if ((await cursor([x, y])) === 'pointer') line = [x, y];
  expect(line).toBeDefined();
  await click(page, line!);
  await expect(hint(page)).toContainText('추세선 선택됨');
  // 끌었다가 제자리에 놓으면 바뀐 것이 없다.
  await grab(page, line!, [line![0] + 60, line![1] + 40]);
  await page.mouse.move(...(await at(page, line!)), { steps: 4 });
  await page.mouse.up();
  await expect(button(page, '되돌리기')).toBeDisabled();
  await expect(chart(page, 1)).toContainText('선 1개 · 저장됨');
  // 세로로만 끈다.
  await drag(page, line!, [line![0], line![1] - 30]);
  await expect(button(page, '되돌리기')).toBeEnabled();
  await save(page).click();
  await expect(page).toHaveURL(DETAIL);
  const [sent] = server.bodies[0]!.stocks[0]!.chart_lines as [{ points: { time: string; price: string }[] }];
  expect(sent.points.map(({ time }) => time)).toEqual(['2026-01-05T00:00:00Z', '2026-01-07T09:00:00+09:00']);
  expect(sent.points.every(({ price: won }) => /^\d+$/.test(won))).toBe(true);
});

test('옮길 수 없는 곳에서는 마지막으로 되는 자리에 멈춘다', async ({ page }) => {
  // 가장 낮은 가격이 0 가까이 내려가, 차트의 아래쪽은 0보다 낮다.
  await mock(page, {
    detail: give(empty),
    candles: (route) => {
      const answer = candlePage(route.request().url());
      const last = answer.candles.at(-1);
      if (last) last.low = 1;
      return route.fulfill({ json: answer });
    },
  });
  await openEdit(page);
  await expect(canvas(page, 1)).toBeVisible();
  await drawLevel(page, [300, 100]);
  await drag(page, [300, 100], [300, 283]);
  await expect.poll(() => spoken(page)).toEqual(['수평선: 1원']);
  await button(page, '선택한 선 삭제').click();
  await expect(button(page, '되돌리기')).toBeFocused();

  // 끝점을 다른 점과 같은 봉으로 끌면 그 앞에서 멈춘다.
  await drawTrend(page, [300, 60], [500, 100]);
  await drag(page, [500, 100], [300, 140]);
  const [line] = await spoken(page);
  expect(ends(line)[0]!.time).not.toBe(ends(line)[1]!.time);
  // 전체를 오른쪽 끝 너머로 끌면 마지막 봉까지만 간다.
  await page.keyboard.press('Control+z');
  await drag(page, [400, 80], [1100, 80]);
  await expect.poll(async () => ends((await spoken(page))[0])[1]?.time).toBe('2026-01-09 15:00');
  const [moved] = await spoken(page);
  expect(ends(moved)[0]!.time! < '2026-01-09').toBe(true);
});

test('겹친 선은 고른 것이 먼저이고, 단축키는 차트에서만 받는다', async ({ page }) => {
  await start(page, empty);
  await drawTrend(page, [200, 100], [600, 100]);
  await drawLevel(page, [650, 100]);
  // 방금 그린 수평선이 골라져 있어, 겹친 곳을 눌러도 그대로다.
  await click(page, [400, 101]);
  await expect(hint(page)).toContainText('수평선');
  await click(page, [400, 220]);
  await expect(hint(page)).toHaveText('선을 누르면 옮기거나 지울 수 있습니다');
  await click(page, [400, 101]);
  await expect(hint(page)).toContainText('수평선');
  await page.keyboard.press('Escape');
  await expect(button(page, '선택한 선 삭제')).toBeDisabled();
  await page.keyboard.press('Delete');
  await expect(toggle(page)).toHaveText('선 목록 2개');

  // 앞의 선을 목록에서 지워도 고른 선이 바뀌지 않는다.
  await click(page, [650, 100]);
  await toggle(page).click();
  await button(page, '추세선 1 삭제').click();
  await expect(hint(page)).toContainText('수평선');
  // 목록의 입력란에서 누른 키는 글을 고친다.
  const input = row(page, '수평선 1').getByRole('textbox');
  await input.fill('10000');
  await input.press('End');
  await input.press('Backspace');
  await input.press('Delete');
  await input.press('Escape');
  await expect(input).toHaveValue('1000');
  await input.press('Control+z');
  await expect(toggle(page)).toHaveText('선 목록 1개');
  await expect(hint(page)).toContainText('선택됨');
  // 도구에 초점이 있으면 받는다. 초점이 있던 버튼이 막히면 차트로 간다.
  await button(page, '선택한 선 삭제').focus();
  await page.keyboard.press('Backspace');
  await expect(toggle(page)).toHaveText('선 목록 0개');
  await expect(chart(page, 1)).toBeFocused();
});

test('봉을 모두 바꿔도 그린 값이 그대로이고 그리던 것은 버린다', async ({ page }) => {
  const server = await start(page, { ...empty, chart_interval: '5m' });
  await drawTrend(page, A, B);
  await drawLevel(page, [650, 60]);
  const drawn = await spoken(page);
  await button(page, '추세선').click();
  await click(page, A);
  for (const name of ['15분', '1시간', '4시간', '일봉', '5분']) {
    await interval(page, 1, name).click();
    await expect(button(page, '선택')).toHaveAttribute('aria-pressed', 'true');
    await expect(canvas(page, 1)).toHaveAccessibleName(/선 2개$/);
    await expect.poll(() => spoken(page)).toEqual(drawn);
  }
  await save(page).click();
  await expect(page).toHaveURL(DETAIL);
  const [trend] = server.bodies[0]!.stocks[0]!.chart_lines as [{ points: { time: string }[] }];
  expect(trend.points.map(({ time }) => time.slice(0, 16).replace('T', ' '))).toEqual(
    ends(drawn[0]).map(({ time }) => time),
  );
});

test('바꾼 종목코드에 앞 종목의 차트에서 누른 선이 들어가지 않는다', async ({ page }) => {
  const { answer } = market();
  await mock(page, { detail: give(empty, other), candles: answer });
  await openEdit(page);
  await expect(canvas(page, 1)).toBeVisible();
  await button(page, '수평선').click();
  await code(page, 1).fill('EX0009');
  await click(page, A);
  await expect(canvas(page, 1)).toHaveAccessibleName(/\(EX0009\).*선 0개$/);
  await expect(button(page, '선택')).toHaveAttribute('aria-pressed', 'true');

  // 선이 있으면 확인을 먼저 받고, 취소하면 그대로다.
  await drawLevel(page, A);
  await button(page, '수평선').click();
  await code(page, 1).fill('EX0008');
  await click(page, B);
  await expect(dialog(page)).toContainText('그린 선 1개를 지웁니다.');
  await dialog(page).getByRole('button', { name: '취소' }).click();
  await expect(toggle(page)).toHaveText('선 목록 1개');
  // 바꾸면 고른 것도 없어진다. 되돌리기로 앞 종목의 선이 살아나지 않는다.
  await button(page, '선택').click();
  await click(page, A);
  await expect(hint(page)).toContainText('선택됨');
  await code(page, 1).fill('EX0008');
  await code(page, 1).press('Tab');
  await dialog(page).getByRole('button', { name: '바꾸기' }).click();
  await expect(canvas(page, 1)).toHaveAccessibleName(/\(EX0008\).*선 0개$/);
  await expect(button(page, '선택한 선 삭제')).toBeDisabled();
  await click(page, [400, 250]);
  await page.keyboard.press('Control+z');
  await expect(toggle(page)).toHaveText('선 목록 0개');
  // 다른 종목의 차트에는 영향이 없다.
  await expect(chart(page, 2)).toContainText('선 목록 0개');
});

test('끌다가 저장하거나 Esc를 누르면 원래 자리로 돌아간다', async ({ page }) => {
  const server = await start(page, empty);
  await title(page).fill('고친 제목');
  await drawLevel(page, A);
  const drawn = await spoken(page);
  await grab(page, A, [200, 80]);
  await page.keyboard.press('Escape');
  await page.mouse.move(...(await at(page, [200, 60])));
  await page.mouse.up();
  expect(await spoken(page)).toEqual(drawn);
  await expect(hint(page)).toContainText('선택됨');

  // 초점을 옮기지 않은 저장
  server.save = reject(500);
  await grab(page, A, [200, 80]);
  await save(page).evaluate((element: HTMLElement) => element.click());
  await expect.poll(() => server.bodies.length).toBe(1);
  await page.mouse.up();
  await expect(page.getByRole('alert')).toBeVisible();
  expect(await spoken(page)).toEqual(drawn);
  expect(server.bodies[0]?.stocks[0]?.chart_lines).toEqual([
    { type: 'horizontal', price: String(price(drawn[0])) },
  ]);
  // 그 뒤에는 다시 옮길 수 있다. 차트 밖에서 놓아도 된다.
  await grab(page, A, [200, 80]);
  await page.mouse.move(5, 5);
  await page.mouse.up();
  await expect.poll(() => spoken(page)).not.toEqual(drawn);
  await expect(button(page, '되돌리기')).toBeEnabled();
});

test('끄는 동안 이전 봉이 붙어도 끈 만큼만 옮겨진다', async ({ page }) => {
  const results: string[][] = [];
  for (const isLate of [false, true]) {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    let asked = 0;
    const answer: Respond = async (route) => {
      asked += 1;
      if (isLate && asked > 1) await held;
      await route.fulfill({ json: candlePage(route.request().url()) });
    };
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await mock(page, { detail: give(empty), candles: answer });
    await openEdit(page);
    await expect(canvas(page, 1)).toBeVisible();
    const first = (await canvas(page, 1).getAttribute('aria-label'))?.split('부터')[0] ?? '';
    // 남은 봉이 50개보다 적어지면 이전 봉을 받기 시작한다.
    for (let i = 0; i < 12 && asked === 1; i += 1) {
      await button(page, '이전으로 이동').click();
      await page.waitForTimeout(100);
    }
    await expect.poll(() => asked).toBe(2);
    if (!isLate) await expect(canvas(page, 1)).not.toHaveAccessibleName(new RegExp(first.slice(-16)));
    await drawTrend(page, A, B);
    const name = await canvas(page, 1).getAttribute('aria-label');
    await grab(page, [350, 150], [380, 140]);
    release();
    if (isLate) await expect(canvas(page, 1)).not.toHaveAccessibleName(name!);
    await page.mouse.move(...(await at(page, [420, 120])), { steps: 3 });
    await page.mouse.up();
    results.push(await spoken(page));
  }
  expect(results[0]).toHaveLength(1);
  expect(results[1]).toEqual(results[0]);
});

test('선이 50개면 그리기를 막고 이유를 알리며, 있는 선은 옮긴다', async ({ page }) => {
  const many = Array.from({ length: 49 }, () => ({ type: 'horizontal', price: '100' }));
  await start(page, { ...open1, chart_lines: many });
  await drawLevel(page, A);
  await expect(hint(page)).toContainText('선은 50개까지 넣을 수 있습니다');
  await expect(button(page, '추세선')).toBeDisabled();
  await expect(button(page, '수평선')).toBeDisabled();
  const before = (await spoken(page)).at(-1);
  await drag(page, A, [200, 100]);
  await expect.poll(async () => (await spoken(page)).at(-1)).not.toBe(before);
  await click(page, [300, 250]);
  await expect(hint(page)).toHaveText('선은 50개까지 넣을 수 있습니다');
  await expect(toggle(page)).toHaveText('선 목록 50개');
});

test('그리는 중에 선이 50개가 되면 그리던 것을 버리고, 선을 지워도 되살리지 않는다', async ({ page }) => {
  const many = Array.from({ length: 49 }, () => ({ type: 'horizontal', price: '100' }));
  await start(page, { ...open1, chart_lines: many });
  await toggle(page).click();
  for (const free of ['수평선 50 삭제', '되돌리기']) {
    await button(page, '추세선').click();
    await click(page, A);
    await expect(hint(page)).toContainText('2/2');
    await button(page, '수평선 추가').click();
    await expect(toggle(page)).toHaveText('선 목록 50개');
    await expect(button(page, '선택')).toHaveAttribute('aria-pressed', 'true');

    await button(page, free).click();
    await expect(toggle(page)).toHaveText('선 목록 49개');
    await expect(button(page, '추세선')).toBeEnabled();
    await expect(button(page, '선택')).toHaveAttribute('aria-pressed', 'true');
    await expect(hint(page)).toHaveText('선을 누르면 옮기거나 지울 수 있습니다');
    await click(page, B);
    await expect(toggle(page)).toHaveText('선 목록 49개');
  }
});

test('1년이 지난 종목과 상세의 차트에서는 고르거나 옮길 수 없다', async ({ page }) => {
  await start(page, locked);
  await expect(chart(page, 1).getByRole('button', { name: /추세선|수평선|선택/ })).toHaveCount(0);
  const before = await spoken(page);
  for (let y = 20; y < 280; y += 20) await click(page, [500, y]);
  await drag(page, [500, 100], [500, 200]);
  await page.keyboard.press('Delete');
  expect(await spoken(page)).toEqual(before);
  await page.goto(DETAIL);
  await expect(page.getByRole('img', { name: /차트\. / })).toBeVisible();
  await expect(page.getByRole('button', { name: /추세선|수평선|선택|선 목록/ })).toHaveCount(0);
});

test('초점을 옮기지 않은 click으로 도구를 고르고, 고치던 값과 함께 저장한다', async ({ page }) => {
  const server = await start(page, { ...open1, chart_lines: [LINES[0]] });
  await toggle(page).click();
  const input = row(page, '수평선 1').getByRole('textbox');
  await input.fill('9999');
  await button(page, '수평선').evaluate((element: HTMLElement) => element.click());
  await expect(input).toBeFocused();
  // 입력란에 초점이 있는 채로 차트를 눌러 그린다.
  await click(page, A);
  await expect(chart(page, 1)).toBeFocused();
  await expect(toggle(page)).toHaveText('선 목록 2개');
  await button(page, '선택한 선 삭제').evaluate((element: HTMLElement) => element.click());
  await expect(toggle(page)).toHaveText('선 목록 1개');
  await page.keyboard.press('Control+z');
  await expect(toggle(page)).toHaveText('선 목록 2개');
  for (let i = 0; i < 2; i += 1) await page.keyboard.press('Control+z');
  await expect(input).toHaveValue('10000');
  await input.fill('9998');
  await save(page).evaluate((element: HTMLElement) => element.click());
  await expect(page).toHaveURL(DETAIL);
  expect(server.bodies[0]?.stocks[0]?.chart_lines).toEqual([{ type: 'horizontal', price: '9998' }]);
});

test.describe('터치 기기', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 800 } });

  /** 손가락 하나로 누르고, 옮기고, 뗀다. 브라우저의 스크롤까지 실제처럼 일어난다. */
  const finger = (page: Page, cdp: CDPSession) => ({
    down: async (spot: Spot) => {
      const [x, y] = await at(page, spot);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      return async (dx: number, dy: number) => {
        for (let i = 1; i <= 8; i += 1) {
          const point = { x: x + (dx * i) / 8, y: y + (dy * i) / 8 };
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
          await page.waitForTimeout(16);
        }
      };
    },
    up: () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
    cancel: () => cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }),
  });
  const tap = async (page: Page, spot: Spot) => page.touchscreen.tap(...(await at(page, spot)));
  const scrolled = (page: Page) => page.evaluate(() => window.scrollY);
  /** 스크롤이 막힌 것과 스크롤할 곳이 없는 것을 가르도록 차트를 화면 가운데에 둔다. */
  const center = (page: Page) =>
    canvas(page, 1).evaluate((element) => element.scrollIntoView({ block: 'center' }));

  test('그리고, 고르고, 끄는 동안 페이지와 차트가 움직이지 않는다', async ({ page }) => {
    const server = await start(page, empty);
    const cdp = await page.context().newCDPSession(page);
    const touch = finger(page, cdp);
    // 입력란에 초점이 있을 때 바로 도구와 차트를 누른다.
    await title(page).tap();
    await title(page).fill('고친 제목');
    await button(page, '추세선').tap();
    await center(page);
    await title(page).evaluate((element: HTMLElement) => element.focus({ preventScroll: true }));
    await tap(page, [80, 180]);
    await expect(chart(page, 1)).toBeFocused();
    // 한 번 누른 것은 점 하나다.
    await expect(hint(page)).toContainText('2/2');
    await tap(page, [200, 100]);
    await expect(hint(page)).toContainText('추세선 선택됨');
    await expect(toggle(page)).toHaveText('선 목록 1개');
    const drawn = await spoken(page);

    const top = await scrolled(page);
    expect(top).toBeGreaterThan(0);
    for (const [dx, dy] of [[0, 60], [50, 0], [-40, -50]] as const) {
      const before = await spoken(page);
      const move = await touch.down([140, 140]);
      await move(dx, dy);
      expect(await scrolled(page)).toBe(top);
      await touch.up();
      await expect.poll(() => spoken(page)).not.toEqual(before);
      // 차트가 함께 움직이지 않았으면, 되돌린 선을 같은 자리에서 다시 잡을 수 있다.
      await page.keyboard.press('Control+z');
      await expect.poll(() => spoken(page)).toEqual(before);
    }
    expect(await spoken(page)).toEqual(drawn);
    // 끌기가 취소되면 돌아가고, 누른 상태가 남지 않는다.
    const move = await touch.down([140, 140]);
    await move(0, 50);
    await touch.cancel();
    expect(await spoken(page)).toEqual(drawn);
    await tap(page, [260, 230]);
    await expect(hint(page)).toHaveText('선을 누르면 옮기거나 지울 수 있습니다');
    // 터치는 조금 떨어진 곳을 눌러도 골라진다.
    await tap(page, [140, 152]);
    await expect(hint(page)).toContainText('추세선 선택됨');
    await save(page).tap();
    await expect(page).toHaveURL(DETAIL);
    expect(server.bodies[0]?.stocks[0]?.chart_lines).toHaveLength(1);
  });

  test('그리기 도구를 골라도 페이지와 차트를 움직이고, 길게 누르면 찍지 않는다', async ({ page }) => {
    await start(page, empty);
    const cdp = await page.context().newCDPSession(page);
    const touch = finger(page, cdp);
    await button(page, '수평선').tap();
    await center(page);
    const top = await scrolled(page);
    const swipe = await touch.down([120, 200]);
    await swipe(0, -120);
    await touch.up();
    await expect.poll(() => scrolled(page)).toBeGreaterThan(top + 50);
    await expect(toggle(page)).toHaveText('선 목록 0개');

    // 좌우로 끌면 차트가 움직인다. 오른쪽으로 끌면 이전 봉이 이어진다.
    await center(page);
    const name = await canvas(page, 1).getAttribute('aria-label');
    for (let i = 0; i < 8; i += 1) await button(page, '축소').tap();
    await center(page);
    await expect(canvas(page, 1)).toHaveAccessibleName(name!);
    const pull = await touch.down([40, 150]);
    await pull(200, 0);
    await touch.up();
    await expect(canvas(page, 1)).not.toHaveAccessibleName(name!);
    await expect(toggle(page)).toHaveText('선 목록 0개');

    await touch.down([120, 150]);
    await page.waitForTimeout(900);
    await touch.up();
    await expect(toggle(page)).toHaveText('선 목록 0개');
    await expect(hint(page)).toContainText('수평선 · 선을 둘 가격을 누르세요');
    // 길게 누른 뒤에도 다음 한 번이 그대로 처리된다.
    await tap(page, [160, 120]);
    await expect(toggle(page)).toHaveText('선 목록 1개');
    await button(page, '선택한 선 삭제').tap();
    await expect(toggle(page)).toHaveText('선 목록 0개');
    await expect(stock(page, 1)).toBeVisible();
  });
});
