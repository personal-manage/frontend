import dayjs from 'dayjs';
import { z } from 'zod';
import { toDateTimeString, toOffsetTime } from '@/shared/lib/date';
import { decimalSchema, toPlainNumber } from '@/shared/lib/money';

const timeSchema = z.iso.datetime({ offset: true });

const journalSummarySchema = z.object({
  journal_id: z.string(),
  title: z.string(),
  currency_code: z.string(),
  total_realized_pnl: decimalSchema.nullable(),
  missing_pnl_count: z.int(),
  created_at: timeSchema,
  updated_at: timeSchema.nullable(),
});
export type JournalSummary = z.infer<typeof journalSummarySchema>;

export const journalListSchema = z.object({
  items: z.array(journalSummarySchema),
  total_count: z.int(),
});

const journalStockSchema = z.object({
  stock_code: z.string(),
  stock_name: z.string().nullable(),
  content: z.string().nullable(),
  bought_at: timeSchema,
  sold_at: timeSchema.nullable(),
  buy_quantity: decimalSchema,
  buy_price: decimalSchema.nullable(),
  sell_price: decimalSchema.nullable(),
  realized_pnl: decimalSchema.nullable(),
  holding_days: z.int().nullable(),
  plan_followed: z.boolean().nullable(),
  mistake_type_codes: z.array(z.string()),
});
export type JournalStock = z.infer<typeof journalStockSchema>;

// 목록에서 왔으면 그때의 조회 조건이 있다.
const listStateSchema = z.object({ listSearch: z.string() }).catch({ listSearch: '' });

/** 보던 조건의 목록으로 돌아가는 주소. `state`는 화면을 옮길 때 넘긴 값이다. */
export const listAddress = (state: unknown) => ({
  pathname: '/stocks/journals',
  search: listStateSchema.parse(state).listSearch,
});

/** 종목 이름(코드). 이름을 모르면 코드만 쓴다. */
export const stockTitle = ({ stock_name: name, stock_code: code }: JournalStock) =>
  name ? `${name} (${code})` : code;

export const journalSchema = z.object({
  journal_id: z.string(),
  title: z.string(),
  currency_code: z.string(),
  content: z.string().nullable(),
  total_realized_pnl: decimalSchema.nullable(),
  stocks: z.array(journalStockSchema).min(1),
  created_by: z.string(),
  created_at: timeSchema,
  updated_by: z.string().nullable(),
  updated_at: timeSchema.nullable(),
});
export type Journal = z.infer<typeof journalSchema>;

export const mistakeTypesSchema = z.array(
  z.object({ code: z.string(), code_name: z.string(), enabled: z.boolean() }),
);

/** 화면의 "작성일시". 목록의 조회와 정렬도 서버가 같은 값으로 한다. */
export const writtenAt = (journal: Pick<JournalSummary, 'created_at' | 'updated_at'>) =>
  journal.updated_at ?? journal.created_at;

const isDateTime = (text: string) => /^[12]\d{3}-\d\d-\d\dT\d\d:\d\d$/.test(text);

const dateTimeInput = z
  .string()
  .refine((text) => !text || isDateTime(text), '날짜와 시각을 끝까지 입력해 주세요.')
  .refine(
    (text) => !isDateTime(text) || text <= toDateTimeString(dayjs()),
    '지금보다 늦지 않은 시각을 입력해 주세요.',
  );

const numberInput = (pattern: RegExp, message: string) =>
  z.string().refine((text) => !text.trim() || pattern.test(toPlainNumber(text)), message);

const priceInput = numberInput(
  /^(?!0(\.0+)?$)\d{1,15}(\.\d{1,4})?$/,
  '0보다 큰 금액을 정수 15자리, 소수 4자리까지 입력해 주세요.',
);

const stockFormSchema = z.object({
  stock_code: z
    .string()
    .trim()
    .min(1, '종목코드를 입력해 주세요.')
    .max(20, '20자까지 입력할 수 있습니다.'),
  content: z.string(),
  bought_at: dateTimeInput.refine(Boolean, '매수일시를 입력해 주세요.'),
  sold_at: dateTimeInput,
  buy_quantity: numberInput(
    /^[1-9]\d{0,11}$/,
    '1 이상의 정수를 12자리까지 입력해 주세요.',
  ).refine((text) => text.trim(), '매수 수량을 입력해 주세요.'),
  buy_price: priceInput,
  sell_price: priceInput,
  realized_pnl: numberInput(/^-?\d{1,15}$/, '원 단위 정수를 15자리까지 입력해 주세요.'),
  plan_followed: z.boolean().nullable(),
  mistake_type_codes: z.array(z.string()),
});
export type StockFormValues = z.infer<typeof stockFormSchema>;

/** 작성 폼의 값. 숫자와 시각은 입력한 글자 그대로이고 `toJournalBody`가 보낼 값으로 바꾼다. */
export const journalFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, '제목을 입력해 주세요.')
      .max(200, '200자까지 입력할 수 있습니다.'),
    content: z.string(),
    stocks: z.array(stockFormSchema).min(1),
  })
  .superRefine(({ stocks }, context) => {
    const codes = new Set<string>();
    stocks.forEach(({ stock_code, bought_at: bought, sold_at: sold }, index) => {
      const report = (field: string, message: string) =>
        context.addIssue({ code: 'custom', path: ['stocks', index, field], message });
      const code = stock_code.toLowerCase();
      if (code && codes.has(code)) report('stock_code', '위에 같은 종목코드가 있습니다.');
      codes.add(code);
      if (isDateTime(bought) && isDateTime(sold) && sold < bought) {
        report('sold_at', '매수일시와 같거나 늦은 시각을 입력해 주세요.');
      }
    });
  });
export type JournalFormValues = z.infer<typeof journalFormSchema>;

export const EMPTY_STOCK: StockFormValues = {
  stock_code: '',
  content: '',
  bought_at: '',
  sold_at: '',
  buy_quantity: '',
  buy_price: '',
  sell_price: '',
  realized_pnl: '',
  plan_followed: null,
  mistake_type_codes: [],
};
export const EMPTY_JOURNAL: JournalFormValues = { title: '', content: '', stocks: [EMPTY_STOCK] };

/** 검사를 통과한 폼의 값을 저장 요청의 본문으로 바꾼다. 비운 값은 null로 보낸다. */
export function toJournalBody({ title, content, stocks }: JournalFormValues) {
  const writing = (text: string) => (text.trim() ? text : null);
  const number = (text: string) => toPlainNumber(text) || null;
  return {
    title,
    currency_code: 'KRW',
    content: writing(content),
    stocks: stocks.map((stock) => ({
      stock_code: stock.stock_code,
      content: writing(stock.content),
      bought_at: toOffsetTime(stock.bought_at),
      sold_at: stock.sold_at ? toOffsetTime(stock.sold_at) : null,
      buy_quantity: number(stock.buy_quantity),
      buy_price: number(stock.buy_price),
      sell_price: number(stock.sell_price),
      realized_pnl: number(stock.realized_pnl),
      plan_followed: stock.plan_followed,
      mistake_type_codes: stock.mistake_type_codes,
    })),
  };
}

// 화면에 놓인 순서. 첫 오류를 이 순서로 찾는다.
const STOCK_FIELDS = [
  'stock_code',
  'bought_at',
  'buy_price',
  'sold_at',
  'sell_price',
  'buy_quantity',
  'realized_pnl',
  'content',
  'plan_followed',
  'mistake_type_codes',
] as const satisfies (keyof StockFormValues)[];

/** 폼에 있는 모든 입력란의 이름을 화면에 놓인 순서로. 서버가 보내는 오류의 위치와 같다. */
export const journalFieldNames = (stockCount: number) => [
  'title' as const,
  'content' as const,
  ...Array.from({ length: stockCount }, (_, index) =>
    STOCK_FIELDS.map((field) => `stocks.${index}.${field}` as const),
  ).flat(),
];
export type JournalFieldName = ReturnType<typeof journalFieldNames>[number];

/** 저장을 거부한 400 응답. `fields`는 입력란의 위치와 문구다. */
export const rejectionSchema = z
  .object({ fields: z.record(z.string(), z.string()) })
  .catch({ fields: {} });

const isOrdered = ({ from, to }: { from: string; to: string }) => !from || !to || from <= to;

const dateSchema = z.literal('').or(z.iso.date('날짜를 끝까지 입력해 주세요.'));

/** 목록의 조회 조건. 빈 문자열은 조건이 없다는 뜻이다. */
export const journalFilterSchema = z
  .object({
    from: dateSchema,
    to: dateSchema,
    title: z.string().trim(),
    stock_code: z.string().trim(),
  })
  .refine(isOrdered, {
    path: ['to'],
    error: '시작일과 같거나 늦은 날짜를 입력해 주세요.',
    // 덜 넣은 날짜는 비교할 수 없으므로 그 날짜의 오류만 보인다.
    when: ({ issues }) => issues.length === 0,
  });
export type JournalFilter = z.infer<typeof journalFilterSchema>;

export const EMPTY_FILTER: JournalFilter = { from: '', to: '', title: '', stock_code: '' };

const pageSchema = z.coerce.number().int().min(1).catch(1);

/** 주소의 검색값을 읽는다. 틀린 값은 그 값만, 순서가 뒤집힌 기간은 두 날짜를 버린다. */
export function readJournalSearch(search: URLSearchParams) {
  const { shape } = journalFilterSchema;
  const filter: JournalFilter = {
    from: shape.from.catch('').parse(search.get('from')),
    to: shape.to.catch('').parse(search.get('to')),
    title: shape.title.catch('').parse(search.get('title')),
    stock_code: shape.stock_code.catch('').parse(search.get('stock_code')),
  };
  if (!isOrdered(filter)) Object.assign(filter, { from: '', to: '' });
  return { filter, page: pageSchema.parse(search.get('page')) };
}

/** 비워 둔 조건을 뺀다. 주소와 요청에 함께 쓴다. */
export function filledFilter(filter: JournalFilter): Partial<JournalFilter> {
  return Object.fromEntries(Object.entries(filter).filter(([, value]) => value));
}
