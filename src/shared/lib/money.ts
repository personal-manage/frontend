import { z } from 'zod';

/** 숫자 문자열. JavaScript 숫자로 바꾸면 자릿수를 잃으므로 문자열 그대로 다룬다. */
export const decimalSchema = z.templateLiteral([z.number()]);
export type Decimal = z.infer<typeof decimalSchema>;

const signed = new Intl.NumberFormat('ko-KR', {
  signDisplay: 'exceptZero',
  maximumFractionDigits: 4,
});

/** 손익을 부호와 단위까지 표시한다. 예: `+150,000원`, `-20,000원`, `0원` */
export function formatPnl(value: Decimal, currencyCode: string): string {
  return signed.format(value) + (currencyCode === 'KRW' ? '원' : ` ${currencyCode}`);
}
