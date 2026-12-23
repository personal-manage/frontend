import { toOffsetTime, toSeconds } from '@/shared/lib/date';
import type { CandleSeries } from '../api';
import type { ChartLine, LinePoint } from '../schema';
import { locate, timeWithin } from './candles';

/** 차트에서 가리킨 곳. `time`은 그 봉의 시작 시각(초)이고 `price`는 반올림하기 전이다. */
export interface Spot {
  time: number;
  price: number;
}

/** 선에서 잡은 곳. 추세선의 끝점이면 그 순서다. */
export type LinePart = 'whole' | 0 | 1;

/** 가리킨 곳을 선의 점으로 바꾼다. 가격은 원 단위이고 1원보다 낮아지지 않는다. */
export const toPoint = ({ time, price }: Spot): LinePoint => ({
  time: toOffsetTime(time * 1000),
  price: `${Math.max(1, Math.round(price))}`,
});

/** 두 점의 시각이 같으면 선이 되지 않는다. */
export const isSameTime = (a: LinePoint, b: LinePoint) => toSeconds(a.time) === toSeconds(b.time);

/**
 * `from`에서 `to`까지 끈 만큼 옮긴 선. 움직이지 않은 쪽의 값은 받은 글자 그대로 둔다.
 * 옮길 수 없는 곳이면 null이다.
 */
export function movedLine(
  series: CandleSeries,
  line: ChartLine,
  part: LinePart,
  from: Spot,
  to: Spot,
): ChartLine | null {
  const wanted = Math.round(to.price - from.price);
  if (line.type === 'horizontal') {
    return { ...line, price: raised(line.price, riseWithin([line], wanted)) };
  }
  const isHeld = (index: number) => part === 'whole' || part === index;
  const held = line.points.filter((_, index) => isHeld(index));
  const rise = riseWithin(held, wanted);
  const step = stepWithin(series, held, from, to);
  if (step === null) return null;
  const move = (point: LinePoint, index: number): LinePoint =>
    isHeld(index)
      ? { time: shifted(series, point.time, step, part), price: raised(point.price, rise) }
      : point;
  const points: [LinePoint, LinePoint] = [move(line.points[0], 0), move(line.points[1], 1)];
  return isSameTime(...points) ? null : { type: 'trend', points };
}

/** 끈 가격. 가장 낮은 것이 1원 아래로 내려가기 전에 멈춘다. */
function riseWithin(points: Pick<LinePoint, 'price'>[], wanted: number) {
  const lowest = Math.min(...points.map(({ price }) => Number(price)));
  return wanted < 0 ? Math.min(0, Math.max(wanted, Math.ceil(1 - lowest))) : wanted;
}

const raised = (price: LinePoint['price'], rise: number): LinePoint['price'] =>
  rise === 0 ? price : `${Math.round(Number(price) + rise)}`;

/** 끈 봉의 수. 받은 봉의 끝을 넘지 않는다. */
function stepWithin(series: CandleSeries, points: LinePoint[], from: Spot, to: Spot) {
  const times = [from.time, to.time, ...points.map(({ time }) => toSeconds(time))];
  const found = times.flatMap((time) => {
    const place = locate(series, time);
    return typeof place === 'object' && place ? [place.index] : [];
  });
  const [start, end, ...at] = found;
  if (start === undefined || end === undefined || found.length < times.length) return null;
  const last = series.candles.length - 1;
  return Math.min(last - Math.max(...at), Math.max(-Math.min(...at), end - start));
}

/** 끝점은 옮긴 봉의 시작에 두고, 선 전체를 옮길 때는 봉 안에서의 위치를 유지한다. */
function shifted(series: CandleSeries, time: string, step: number, part: LinePart) {
  const place = locate(series, toSeconds(time));
  if (step === 0 || typeof place !== 'object' || !place) return time;
  const ratio = part === 'whole' ? place.ratio : 0;
  return toOffsetTime(timeWithin(series, place.index + step, ratio) * 1000);
}
