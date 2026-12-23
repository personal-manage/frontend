import { z } from 'zod';

/** 숫자 문자열. JavaScript 숫자로 바꾸면 자릿수를 잃으므로 문자열 그대로 다룬다. */
export const decimalSchema = z.templateLiteral([z.number()]);
export type Decimal = z.infer<typeof decimalSchema>;

const signed = new Intl.NumberFormat('ko-KR', {
  signDisplay: 'exceptZero',
  maximumFractionDigits: 4,
});
const amount = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 4 });
const quantity = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 8 });

const unit = (currencyCode: string) => (currencyCode === 'KRW' ? '원' : ` ${currencyCode}`);

/** 손익을 부호와 단위까지 표시한다. 예: `+150,000원`, `-20,000원`, `0원` */
export function formatPnl(value: Decimal, currencyCode: string): string {
  return signed.format(value) + unit(currencyCode);
}

/** 매수가와 매도가처럼 부호가 없는 금액. 예: `10,000원`, `1.5 USD` */
export function formatPrice(value: Decimal, currencyCode: string): string {
  return amount.format(value) + unit(currencyCode);
}

/** 주식 수량. 예: `1,234주` */
export function formatQuantity(value: Decimal): string {
  return `${quantity.format(value)}주`;
}
