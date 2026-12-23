import { expect, type Route, test } from '@playwright/test';
import {
  accept,
  dialog,
  fillStock,
  LIST,
  mock,
  open,
  reject,
  type Respond,
  save,
  summary,
  title,
} from './journalForm';

test.use({ timezoneId: 'Asia/Seoul' });

/** 열어 줄 때까지 응답을 붙잡는다. */
function hold() {
  let release = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  return { gate, release: () => release() };
}
const listOf = (count: number) => ({
  items: Array.from({ length: count }, (_, i) => summary(i + 1)),
  total_count: count,
});

for (const [name, answer, count] of [
  ['성공', accept, 2],
  ['실패', reject(500), 1],
] satisfies [string, Respond, number][]) {
  test(`목록을 불러오는 동안 저장이 끝나도 새 목록이 나온다: 저장 ${name}`, async ({ page }) => {
    const saving = hold();
    const loading = hold();
    const lists: Route[] = [];
    const server = await mock(page, {
      save: async (route) => {
        await saving.gate;
        await answer(route);
      },
      // 첫 조회에는 저장한 일지가 아직 없다.
      list: async (route) => {
        lists.push(route);
        if (lists.length > 1) return route.fulfill({ json: listOf(count) });
        await loading.gate;
        return route.fulfill({ json: listOf(1) });
      },
    });
    // 목록을 본 적 없이 연다.
    await open(page);
    await title(page).fill('제목');
    await fillStock(page, 1, 'EX1');
    await save(page).click();
    await expect.poll(() => server.bodies.length).toBe(1);
    await page.getByRole('link', { name: '취소' }).click();
    await dialog(page).getByRole('button', { name: '나가기' }).click();
    await expect.poll(() => lists.length).toBe(1);

    const answered = page.waitForResponse((response) => response.request().method() === 'POST');
    saving.release();
    await answered;
    // 저장의 결과가 화면에 반영될 때까지 목록을 붙잡아 둔다.
    await page.waitForTimeout(200);
    await expect(page.getByText('화면을 불러오지 못했습니다')).toHaveCount(0);
    loading.release();
    await expect(page.getByText(`전체 ${count}건`)).toBeVisible();
    await expect(page).toHaveURL(LIST);
  });
}
