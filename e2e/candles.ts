import type { Route } from '@playwright/test';

export type Interval = '5m' | '15m' | '1h' | '4h' | '1d';

const MINUTES: Record<Interval, number> = { '5m': 5, '15m': 15, '1h': 60, '4h': 240, '1d': 390 };
const KOREA = 9 * 3600;
const DAY = 86_400;
const seconds = (time: string) => Date.parse(time) / 1000;

const utcTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'UTC',
  dateStyle: 'short',
  timeStyle: 'medium',
});
const utc = (time: number) => utcTime.format(time * 1000).replace(' ', 'T');

interface Market {
  /** 봉이 있는 첫날과 마지막 날. 한국 날짜다. */
  first?: string;
  last?: string;
  /** 거래가 있었는데 봉이 없는 날 */
  gaps?: string[];
  /** 봉의 가격에 곱할 값 */
  scale?: number;
}

/** 만든 봉이며 실제 가격이 아니다. 평일 09:00~15:30을 봉의 길이로 자른다. */
function build(interval: Interval, { first, last, gaps, scale }: Required<Market>) {
  const list: { at: number; day: string; time: string; [price: string]: number | string }[] = [];
  for (let start = seconds(first); start <= seconds(last); start += DAY) {
    const day = utc(start).slice(0, 10);
    const weekday = new Date(start * 1000).getUTCDay();
    if (weekday === 0 || weekday === 6 || gaps.includes(day)) continue;
    for (let minute = 0; minute < 390; minute += MINUTES[interval]) {
      const at = start + minute * 60;
      const n = at / (MINUTES[interval] * 60);
      const price = (x: number) => 10_000 + 900 * Math.sin(x / 37) + 260 * Math.sin(x / 7);
      const [open, close] = [price(n), price(n + 1)];
      list.push({
        at,
        day,
        time: interval === '1d' ? day : `${utc(at + KOREA)}+09:00`,
        open: Math.round(open * scale),
        high: Math.round((Math.max(open, close) + 40) * scale),
        low: Math.round((Math.min(open, close) - 40) * scale),
        close: Math.round(close * scale),
      });
    }
  }
  return list;
}

/** 계약대로 앞이나 뒤의 봉을 `limit`개까지, 빠진 날을 넘지 않고 돌려준다. */
export function page(url: string, market: Market = {}) {
  const query = new URL(url).searchParams;
  const interval = query.get('interval') as Interval;
  const limit = Number(query.get('limit') ?? 500);
  const { first = '2024-01-01', last = '2026-01-09', gaps = [], scale = 1 } = market;
  const all = build(interval, { first, last, gaps, scale });
  const gapTimes = gaps.map(seconds);
  const [before, after] = [query.get('before'), query.get('after')];
  const isSplit = (a: number, b: number) => gapTimes.some((gap) => gap > a - DAY / 2 && gap < b);

  const found: typeof all = [];
  // 요청한 시각에서 가까운 봉부터 모은다.
  let at = before ? seconds(before) : after ? seconds(after) : Infinity;
  const rest = after ? all.filter((one) => one.at > at) : all.filter((one) => one.at < at).reverse();
  let stopped = false;
  for (const one of rest) {
    const isJump = after ? isSplit(at, one.at) : at !== Infinity && isSplit(one.at, at);
    if (isJump) stopped = true;
    if (isJump || found.length === limit) break;
    found.push(one);
    at = one.at;
  }
  if (!after) found.reverse();
  const [oldest, newest] = [found[0]?.at ?? at, found.at(-1)?.at ?? at];
  const beside = (side: 'before' | 'after') => {
    if ((side === 'after') === Boolean(after) && stopped) return 'gap';
    const next = side === 'before' ? all.findLast((c) => c.at < oldest) : all.find((c) => c.at > newest);
    if (!next) return 'end';
    const split = side === 'before' ? isSplit(next.at, oldest) : isSplit(newest, next.at);
    return split ? 'gap' : 'more';
  };
  return {
    stock_name: null,
    candles: found.map(({ time, open, high, low, close }) => ({ time, open, high, low, close })),
    before_edge: beside('before'),
    after_edge: beside('after'),
    source: found.length > 0 ? '예시 출처' : null,
    as_of: found.length > 0 ? '2026-01-09T16:00:00+09:00' : null,
  };
}

export const candles =
  (market?: Market) =>
  (route: Route): Promise<void> =>
    route.fulfill({ json: page(route.request().url(), market) });
