import { z } from 'zod';
import { decimalSchema } from '@/shared/lib/money';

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
