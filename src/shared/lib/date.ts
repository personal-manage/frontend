import dayjs, { type Dayjs } from 'dayjs';

/** `YYYY-MM-DD`를 브라우저 시간대의 날짜로 바꾼다. 빈 값은 null이다. */
export function toDate(date: string): Dayjs | null {
  // dayjs(문자열)은 연도 0002를 1902년으로 읽어, 연도를 한 글자씩 넣을 때 값이 바뀐다.
  return date ? dayjs(new Date(`${date}T00:00:00`)) : null;
}

/** 날짜를 `YYYY-MM-DD`로 바꾼다. 다 넣지 않은 날짜는 스키마가 거부하는 문자열이 된다. */
export function toDateString(date: Dayjs | null): string {
  return date ? date.format('YYYY-MM-DD') : '';
}

/** 오프셋이 있는 시각을 브라우저 시간대의 `YYYY-MM-DD HH:mm`으로 바꾼다. */
export function formatDateTime(time: string): string {
  return dayjs(time).format('YYYY-MM-DD HH:mm');
}
