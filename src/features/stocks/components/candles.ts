import {
  DAY,
  formatDateTime,
  formatKoreanDate,
  startOfKoreanDay,
  toSeconds,
} from '@/shared/lib/date';
import { formatAmount, formatPrice } from '@/shared/lib/money';
import type { CandleSeries } from '../api';
import type { Candle, ChartInterval, ChartLine, ChartStock, TradeTimes } from '../schema';

export const INTERVAL_NAMES: Record<ChartInterval, string> = {
  '5m': '5분봉',
  '15m': '15분봉',
  '1h': '1시간봉',
  '4h': '4시간봉',
  '1d': '일봉',
};

/** 보이는 구간. 앞에 봉이 붙으면 순서가 밀리므로 그때의 첫 봉을 함께 기억한다. */
export interface ChartView {
  range: ChartRange;
  anchor: number;
  /** 보이는 첫 봉과 마지막 봉 */
  first: Candle;
  last: Candle;
  /** 보이는 구간의 앞과 뒤에 남은 봉의 수 */
  before: number;
  after: number;
}
/** 봉의 순서로 적은 구간. 봉 사이는 소수이고, 봉이 없는 곳까지 넘어갈 수 있다. */
export interface ChartRange {
  from: number;
  to: number;
}

const MINUTE = 60;
const LENGTHS: Record<ChartInterval, number> = {
  '5m': 5 * MINUTE,
  '15m': 15 * MINUTE,
  '1h': 60 * MINUTE,
  '4h': 240 * MINUTE,
  '1d': DAY,
};
// 보통의 정규장. 한국 날짜 0시부터 센 초다.
const OPEN = 9 * 60 * MINUTE;
const CLOSE = 15.5 * 60 * MINUTE;

const inDay = (time: number) => time - startOfKoreanDay(time);
const isSameDay = (a: number, b: number) => startOfKoreanDay(a) === startOfKoreanDay(b);

/** 봉이 끝나는 시각. 그날의 마지막 봉은 폐장에 맞춰 짧다. */
function endOf(start: number, interval: ChartInterval): number {
  const end = start + LENGTHS[interval];
  const close = startOfKoreanDay(start) + CLOSE;
  return start < close ? Math.min(end, close) : end;
}

/**
 * 그 시각이 든 봉의 순서. 같은 날의 봉만 보고, 장 시작 전이면 그날의 첫 봉이다.
 * 아직 불러오지 않은 쪽에 있으면 그 방향을, 봉이 없으면 null을 돌려준다.
 */
export function findCandle(
  { interval, candles, before, after }: CandleSeries,
  time: number,
): number | 'before' | 'after' | null {
  const first = candles[0]?.time;
  const last = candles.at(-1)?.time;
  if (first === undefined || last === undefined) return null;

  if (time < first) {
    // 그날의 봉이 앞에서 잘렸으면 첫 봉이라고 할 수 없다.
    const isFirstOfDay = before === 'end' || inDay(first) === OPEN;
    if (isSameDay(time, first) && isFirstOfDay) return 0;
    return before === 'more' ? 'before' : null;
  }
  const end = endOf(last, interval);
  if (time >= end) {
    const isLastOfDay = after === 'end' || inDay(end) >= CLOSE;
    if (isSameDay(time, last) && isLastOfDay) return candles.length - 1;
    return after === 'more' ? 'after' : null;
  }
  const index = lastStarted(candles, time);
  if (isSameDay(time, candles[index]?.time ?? 0)) return index;
  return isSameDay(time, candles[index + 1]?.time ?? 0) ? index + 1 : null;
}

/** 그 시각이나 그 전에 시작한 마지막 봉의 순서. */
function lastStarted(candles: Candle[], time: number): number {
  let low = 0;
  let high = candles.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if ((candles[middle]?.time ?? 0) <= time) low = middle;
    else high = middle - 1;
  }
  return low;
}

/** 그 시각(초)이 든 봉의 순서와, 봉 안에서 지난 비율. 봉이 없으면 `findCandle`과 같다. */
export function locate(series: CandleSeries, time: number) {
  const index = findCandle(series, time);
  if (typeof index !== 'number') return index;
  const start = series.candles[index]?.time ?? 0;
  const ratio = (time - start) / (endOf(start, series.interval) - start);
  return { index, ratio: Math.min(1, Math.max(0, ratio)) };
}

/** 그 봉에서 비율만큼 지난 시각(초). */
export function timeWithin({ interval, candles }: CandleSeries, index: number, ratio: number) {
  const start = candles[index]?.time ?? 0;
  return start + Math.round(ratio * (endOf(start, interval) - start));
}

/**
 * 차트에 놓을 선. `at`은 봉의 순서이고, 소수는 그 봉 안에서 지난 비율이다.
 * `order`는 그 종목의 선 가운데 몇 번째인지다.
 */
export type PlacedLine = { order: number } & (
  | { type: 'horizontal'; price: number; label: string }
  | { type: 'trend'; points: { at: number; price: number }[] }
);

/** 저장된 선을 놓을 곳을 찾는다. 받은 봉 밖에 있는 선은 그리지 않고 방향마다 센다. */
export function placeLines(series: CandleSeries, lines: ChartLine[]) {
  const placed: PlacedLine[] = [];
  const missing = { before: 0, after: 0, never: 0 };
  for (const [order, line] of lines.entries()) {
    if (line.type === 'horizontal') {
      const { type, price } = line;
      placed.push({ order, type, price: Number(price), label: formatAmount(price) });
      continue;
    }
    const points = line.points.map(({ time, price }) => {
      const found = locate(series, toSeconds(time)) ?? 'never';
      if (typeof found === 'string') return found;
      return { at: found.index + found.ratio, price: Number(price) };
    });
    const lost = (['never', 'before', 'after'] as const).find((side) => points.includes(side));
    if (lost) missing[lost] += 1;
    else {
      const ends = points.filter((point) => typeof point === 'object');
      placed.push({ order, type: 'trend', points: ends });
    }
  }
  return { placed, missing };
}

/** 매수와 매도, 그리고 그것을 표시할 봉. */
export type TradeMarks = ReturnType<typeof tradeCandles>;

// 마지막 봉 뒤에 비워 두는 봉의 수
const TAIL = 2;

/** 처음 보일 구간. 매수 조금 앞부터 받은 끝까지이고, 매수가 없으면 끝부분이다. */
export function firstRange(count: number, trades: TradeMarks, width: number): ChartRange {
  const least = width < 500 ? 46 : width < 800 ? 70 : 100;
  const to = count + TAIL;
  const bought = trades.find(({ name }) => name === '매수')?.found;
  const from = typeof bought === 'number' ? bought - Math.max(4, (count - bought) * 0.1) : to;
  return { from: Math.min(from, to - least), to };
}

/** 보이는 폭의 절반만큼 옮긴다. 받은 봉의 끝을 넘지 않는다. */
export function pannedRange({ from, to }: ChartRange, count: number, direction: -1 | 1) {
  const half = (to - from) / 2;
  const step =
    direction < 0
      ? Math.min(0, Math.max(-half, -from))
      : Math.max(0, Math.min(half, count + TAIL - to));
  return { from: from + step, to: to + step };
}

/** 가운데를 그대로 두고 넓히거나 좁힌다. */
export function zoomedRange({ from, to }: ChartRange, count: number, factor: number) {
  const least = 12;
  const length = Math.min(Math.max(count, least), Math.max(least, (to - from) * factor));
  const middle = (from + to) / 2;
  return { from: middle - length / 2, to: middle + length / 2 };
}

/** 앞에 붙은 봉의 수만큼 옮겨 보던 구간을 유지한다. 다른 봉으로 바뀌었으면 null이다. */
export function keptRange(candles: Candle[], { range, anchor }: Pick<ChartView, 'range' | 'anchor'>) {
  const shift = candles.findIndex(({ time }) => time === anchor);
  return shift < 0 ? null : { from: range.from + shift, to: range.to + shift };
}

export function toView(candles: Candle[], range: ChartRange): ChartView | null {
  const end = candles.length - 1;
  const from = Math.round(range.from);
  const to = Math.round(range.to);
  const at = (index: number) => candles[Math.min(end, Math.max(0, index))];
  const [oldest, first, last] = [at(0), at(from), at(to)];
  if (!oldest || !first || !last) return null;
  return { range, anchor: oldest.time, first, last, before: from, after: end - to };
}

/** 봉의 시각. 일봉은 날짜라서 어느 시간대에서도 같고, 분봉은 거래 정보처럼 브라우저 시간대다. */
export const candleTime = (time: number, interval: ChartInterval) =>
  interval === '1d' ? formatKoreanDate(time) : formatDateTime(time * 1000);

/** 화면 낭독기에 알릴 차트의 요약. */
export function describeChart({ interval, candles }: CandleSeries, name: string, lines: number) {
  const [first, last] = [candles[0], candles.at(-1)];
  if (!first || !last) return `${name} ${INTERVAL_NAMES[interval]} 차트`;
  const at = (time: number) => candleTime(time, interval);
  const won = (price: number) => formatPrice(`${price}`, 'KRW');
  return (
    `${name} ${INTERVAL_NAMES[interval]} 차트. ${at(first.time)}부터 ${at(last.time)}까지, ` +
    `처음 종가 ${won(first.close)}, 마지막 종가 ${won(last.close)}, 선 ${lines}개`
  );
}

/** 캔버스에만 그려져 읽을 수 없는 매수·매도 표시와 선을 글로 적는다. */
export function describeMarks(series: CandleSeries, stock: ChartStock): string[] {
  const { interval, candles } = series;
  const trades = tradeCandles(series, stock).map(({ name, found }) => {
    const candle = typeof found === 'number' ? candles[found] : undefined;
    return candle && `${name} 표시: ${candleTime(candle.time, interval)}`;
  });
  const lines = stock.chart_lines.map((line) =>
    line.type === 'horizontal'
      ? `수평선: ${formatPrice(line.price, 'KRW')}`
      : `추세선: ${line.points
          .map(({ time, price }) => `${formatDateTime(time)} ${formatPrice(price, 'KRW')}`)
          .join('부터 ')}까지`,
  );
  return [...trades, ...lines].filter((text) => text !== undefined);
}

interface ChartLook {
  view: ChartView | null;
  /** 보이는 가격 범위 밖에 있는 선의 수 */
  outside: number;
  /** 더 옮길 수 없는데 버튼으로 옮기려 한 방향 */
  blocked: -1 | 1 | null;
}

/** 차트에 보이지 않는 것이 있으면 그 이유. */
export function chartNotices(
  series: CandleSeries,
  stock: ChartStock,
  { view, outside, blocked }: ChartLook,
) {
  const { missing } = placeLines(series, stock.chart_lines);
  const atStart = view !== null && view.before <= 0;
  const atEnd = view !== null && view.after <= 0;
  const notices = [
    atStart && series.before === 'gap' && '왼쪽은 여기서부터 데이터가 없습니다',
    atEnd && series.after === 'gap' && '오른쪽은 여기서부터 데이터가 없습니다',
    blocked === -1 && series.before === 'end' && '더 이전의 봉이 없습니다',
    blocked === 1 && series.after === 'end' && '더 이후의 봉이 없습니다',
    ...tradeCandles(series, stock).map(({ name, found }) => {
      if (found === null) return `${name}한 날의 봉이 없어 표시하지 못했습니다`;
      if (typeof found === 'number') return false;
      return `${name} 시점은 ${found === 'before' ? '왼쪽' : '오른쪽'}으로 더 이동하면 보입니다`;
    }),
    missing.before > 0 && `선 ${missing.before}개는 왼쪽으로 더 이동하면 보입니다`,
    missing.after > 0 && `선 ${missing.after}개는 오른쪽으로 더 이동하면 보입니다`,
    missing.never > 0 && `이 봉에서 표시할 수 없는 선 ${missing.never}개`,
    outside > 0 && `선 ${outside}개는 가격 범위 밖에 있습니다`,
  ];
  return notices.filter((notice) => notice !== false);
}

/** 매수와 매도를 표시할 봉. 보유 중이면 매수만 있다. */
export function tradeCandles(series: CandleSeries, times: TradeTimes) {
  return [
    { name: '매수' as const, time: times.bought_at },
    { name: '매도' as const, time: times.sold_at },
  ].flatMap(({ name, time }) =>
    time ? [{ name, found: findCandle(series, toSeconds(time)) }] : [],
  );
}
