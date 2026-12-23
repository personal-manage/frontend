import { DAY, startOfKoreanDay, toSeconds } from '@/shared/lib/date';

/** 정규장의 여는 시각(0시부터 센 분)과 길이(분). */
export const OPEN = 9 * 60;
export const DAY_MINUTES = 390;
/** 가격이 바뀌는 간격(분). 가장 짧은 봉과 같다. */
export const STEP = 5;

const FIRST_MONDAY = toSeconds('1970-01-05T00:00:00+09:00');

/** 0은 월요일, 6은 일요일. 시각은 초이고 한국 날짜로 본다. */
export const weekdayOf = (seconds: number) => dayNumber(seconds) % 7;

const dayNumber = (seconds: number) =>
  Math.round((startOfKoreanDay(seconds) - FIRST_MONDAY) / DAY);

/** 만든 가격이며 실제 가격이 아니다. 봉의 길이가 달라도 같은 시각에는 같은 가격이다. */
export function priceAt(seconds: number, minutesLater = 0): number {
  const day = dayNumber(seconds);
  const inDay = (seconds - startOfKoreanDay(seconds)) / 60 - OPEN;
  // 장이 열린 시간만 이어 센다.
  const minute = (Math.floor(day / 7) * 5 + (day % 7)) * DAY_MINUTES + inDay + minutesLater;
  const step = Math.floor(minute / STEP);
  const wave = (length: number, size: number) => size * Math.sin(minute / length);
  const random = Math.sin(step * 12.9898) * 43_758.5453;
  const noise = 50 * (random - Math.floor(random) - 0.5);
  return Math.round(10_000 + wave(6100, 330) + wave(1370, 120) + wave(173, 45) + noise);
}
