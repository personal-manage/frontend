import { expect, type Page, type Route } from '@playwright/test';

export const LIST = '/stocks/journals';
export const NEW = `${LIST}/new`;
const NOW = new Date('2026-01-10T12:00:30+09:00');

export const TYPES = [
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
export const summary = (id: number) => ({
  journal_id: String(id),
  title: `예시 일지 ${id}`,
  currency_code: 'KRW',
  total_realized_pnl: null,
  missing_pnl_count: 1,
  created_at: '2026-01-02T20:00:00+09:00',
  updated_at: null,
});

export type Respond = (route: Route) => unknown;
export const accept: Respond = (route) =>
  route.fulfill({ status: 201, json: saved(route.request().postDataJSON() as Body) });
export const reject = (status: number, fields?: Record<string, string>): Respond => {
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
export async function mock(page: Page, over: Partial<Server> = {}): Promise<Server> {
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

export const stock = (page: Page, n: number) => page.getByRole('region', { name: `종목 ${n}`, exact: true });
export const field = (page: Page, n: number, name: string) =>
  stock(page, n).getByRole('textbox', { name, exact: true });
export const title = (page: Page) => page.getByRole('textbox', { name: '제목', exact: true });
export const overall = (page: Page) => page.getByRole('textbox', { name: '전체 글' });
export const save = (page: Page) => page.getByRole('button', { name: '저장', exact: true });
export const add = (page: Page) => page.getByRole('button', { name: '종목 추가' });
export const removeButton = (page: Page, n: number) =>
  stock(page, n).getByRole('button', { name: /제거$/ });
export const time = (page: Page, n: number, name: '매수일시' | '매도일시') =>
  stock(page, n).getByRole('group', { name });
/** 연도부터 한 글자씩 넣는다. */
export async function typeTime(page: Page, n: number, name: '매수일시' | '매도일시', digits: string) {
  await time(page, n, name).getByRole('spinbutton').first().click();
  await page.keyboard.type(digits);
}
/** 저장할 수 있는 가장 적은 값을 채운다. */
export async function fillStock(page: Page, n: number, code: string) {
  await field(page, n, '종목코드').fill(code);
  await typeTime(page, n, '매수일시', '202601050910');
  await field(page, n, '매수 수량').fill('10');
}
export async function open(page: Page) {
  await page.goto(NEW);
  await expect(title(page)).toBeVisible();
}
/** 목록에서 연다. 목록에도 "제목" 입력란이 있어 화면이 바뀌는 것까지 기다린다. */
export async function openFromList(page: Page) {
  await page.getByRole('link', { name: '일지 쓰기' }).click();
  await expect(page.getByRole('heading', { name: '일지 쓰기' })).toBeVisible();
}
export const dialog = (page: Page) => page.getByRole('dialog');
