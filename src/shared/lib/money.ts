import { z } from 'zod';

/** 숫자 문자열. JavaScript 숫자로 바꾸면 자릿수를 잃으므로 문자열 그대로 다룬다. */
export const decimalSchema = z.templateLiteral([z.number()]);
export type Decimal = z.infer<typeof decimalSchema>;

/**
 * 입력한 글자에서 앞뒤 공백, 천 단위 쉼표, 앞자리 0을 뺀다. 예: ` 10,000 ` → `10000`
 * 숫자로 읽을 수 없는 글자는 그대로 두어 스키마가 거부하게 한다.
 */
export function toPlainNumber(text: string): string {
  const trimmed = text.trim();
  const grouped = /^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(trimmed);
  const plain = grouped ? trimmed.replaceAll(',', '') : trimmed;
  return plain.replace(/^(-?)0+(?=\d)/, '$1').replace(/^-0$/, '0');
}

/** 받은 숫자를 입력란에 보일 글자로 바꾼다. 소수 끝의 0을 뺀다. 예: `10000.5000` → `10000.5` */
export function toNumberInput(value: Decimal | null): string {
  return value?.includes('.') ? value.replace(/\.?0+$/, '') : (value ?? '');
}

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
  return formatAmount(value) + unit(currencyCode);
}

/** 차트의 축처럼 단위를 적지 않는 금액. 예: `10,000` */
export function formatAmount(value: Decimal): string {
  return amount.format(value);
}

/** 주식 수량. 예: `1,234주` */
export function formatQuantity(value: Decimal): string {
  return `${quantity.format(value)}주`;
}
