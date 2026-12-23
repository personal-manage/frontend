import { z } from 'zod';
import type { ChartInterval } from '@/features/stocks/schema';
import {
  DAY,
  formatKoreanDate,
  startOfKoreanDay,
  toOffsetTime,
  toSeconds,
} from '@/shared/lib/date';
import { stockName } from './examples';
import { DAY_MINUTES, OPEN, priceAt, STEP, weekdayOf } from './prices';
import { fail, reject } from './responses';

const MINUTES: Record<ChartInterval, number> = {
  '5m': 5,
  '15m': 15,
  '1h': 60,
  '4h': 240,
  '1d': DAY_MINUTES,
};
const YEARS = 3;

const time = z.iso.datetime({ offset: true });
const querySchema = z
  .object({
    stock_code: z.string().trim().min(1),
    interval: z.enum(['5m', '15m', '1h', '4h', '1d']),
    before: time.optional(),
    after: time.optional(),
    limit: z.coerce.number().int().min(1).max(1000).default(500),
  })
  .refine(({ before, after }) => !(before && after), { path: ['after'] });

/** 과거의 봉. 가격은 모두 계산으로 만든 것이다. 예시의 종목코드마다 다른 상황을 보인다. */
export function readCandles(search: URLSearchParams): Response {
  const query = querySchema.safeParse(Object.fromEntries(search));
  if (!query.success) return reject(query.error);

  const { stock_code: stockCode, interval, before, after, limit } = query.data;
  const code = stockCode.toUpperCase();
  const name = stockName(code);
  if (code === 'EX0500') return fail(500, '봉을 받지 못했습니다.');
  if (code === 'EX0404' || !name) return fail(404, '봉을 제공하지 않는 종목코드입니다.');

  const days = code === 'EX0204' ? [] : tradingDays();
  const starts = days.flatMap((day) => startsOf(day, interval));
  // 거래가 있었는데 봉이 없는 기간. 석 달 전부터 한 달이다.
  const [lost, found] = code === 'EX0300' ? [90, 60].map((ago) => daysAgo(ago)) : [0, 0];
  const countBefore = (seconds = 0) => starts.filter((start) => start < seconds).length;
  const gap = { from: countBefore(lost), to: countBefore(found) };

  const { from, to } = cut(starts, gap, { before, after, limit });
  const edge = (index: number) => {
    if (index < 0 || index >= starts.length) return 'end';
    return index >= gap.from && index < gap.to ? 'gap' : 'more';
  };
  const candles = starts.slice(from, to).map((start) => makeCandle(start, interval));
  const lastDay = days.at(-1);
  return Response.json({
    stock_name: name,
    candles,
    before_edge: edge(from - 1),
    after_edge: edge(to),
    source: candles.length > 0 ? '예시 데이터' : null,
    as_of:
      candles.length > 0 && lastDay !== undefined
        ? `${formatKoreanDate(lastDay)}T16:00:00+09:00`
        : null,
  });
}

interface Cut {
  before?: string;
  after?: string;
  limit: number;
}

/** 보낼 봉의 순서. 빠진 구간을 만나면 거기서 멈춘다. 보낼 것이 없으면 요청한 시각의 자리다. */
function cut(starts: number[], gap: { from: number; to: number }, { before, after, limit }: Cut) {
  if (after) {
    const from = starts.filter((start) => start <= toSeconds(after)).length;
    if (from >= gap.to) return { from, to: Math.min(starts.length, from + limit) };
    return { from, to: Math.max(from, Math.min(gap.from, from + limit)) };
  }
  const to = before ? starts.filter((start) => start < toSeconds(before)).length : starts.length;
  if (to <= gap.from) return { from: Math.max(0, to - limit), to };
  return { from: Math.min(to, Math.max(gap.to, to - limit)), to };
}

const daysAgo = (count: number) => startOfKoreanDay(Date.now() / 1000) - count * DAY;

/** 어제까지의 평일. 오늘의 봉은 아직 받지 않은 것으로 본다. */
const tradingDays = () =>
  Array.from({ length: YEARS * 365 }, (_, index) => daysAgo(YEARS * 365 - index)).filter(
    (day) => weekdayOf(day) < 5,
  );

const startsOf = (day: number, interval: ChartInterval) =>
  Array.from(
    { length: Math.ceil(DAY_MINUTES / MINUTES[interval]) },
    (_, index) => day + (OPEN + index * MINUTES[interval]) * 60,
  );

function makeCandle(start: number, interval: ChartInterval) {
  const inDay = (start - startOfKoreanDay(start)) / 60 - OPEN;
  // 그날의 마지막 봉은 폐장에 맞춰 짧다.
  const steps = Math.min(MINUTES[interval], DAY_MINUTES - inDay) / STEP;
  const prices = Array.from({ length: steps + 1 }, (_, index) => priceAt(start, index * STEP));
  return {
    time: interval === '1d' ? formatKoreanDate(start) : toOffsetTime(start * 1000),
    open: prices[0],
    high: Math.max(...prices) + 6,
    low: Math.min(...prices) - 6,
    close: prices.at(-1),
  };
}
