import dayjs from 'dayjs';
import { z } from 'zod';
import {
  startOfKoreanDay,
  toDateTime,
  toDateTimeString,
  toOffsetTime,
  toSeconds,
} from '@/shared/lib/date';
import { decimalSchema, toNumberInput, toPlainNumber } from '@/shared/lib/money';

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

const chartIntervalSchema = z.enum(['5m', '15m', '1h', '4h', '1d']);
export type ChartInterval = z.infer<typeof chartIntervalSchema>;

const linePointSchema = z.object({ time: timeSchema, price: decimalSchema });
export type LinePoint = z.infer<typeof linePointSchema>;
const chartLineSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('horizontal'), price: decimalSchema }),
  z.object({ type: z.literal('trend'), points: z.tuple([linePointSchema, linePointSchema]) }),
]);
export type ChartLine = z.infer<typeof chartLineSchema>;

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
  trade_id: z.string().nullable(),
  chart_interval: chartIntervalSchema.nullable(),
  chart_lines: z.array(chartLineSchema),
  chart_editable: z.boolean(),
});
export type JournalStock = z.infer<typeof journalStockSchema>;

/** 한 종목을 사기 시작해 모두 팔 때까지. 매수와 매도가 모두 있고, 일부만 판 것도 있다. */
const tradeSchema = z.object({
  trade_id: z.string(),
  stock_code: z.string(),
  stock_name: z.string().nullable(),
  bought_at: timeSchema,
  sold_at: timeSchema,
  buy_quantity: decimalSchema,
  sell_quantity: decimalSchema,
  buy_price: decimalSchema,
  sell_price: decimalSchema,
  realized_pnl: decimalSchema.nullable(),
});
export type Trade = z.infer<typeof tradeSchema>;

export const tradesSchema = z.object({
  items: z.array(tradeSchema),
  source: z.string().nullable(),
  as_of: timeSchema.nullable(),
});
export type Trades = z.infer<typeof tradesSchema>;

/** 매수와 매도 시각. 작성하는 중이면 매수일시도 아직 없을 수 있다. */
export interface TradeTimes {
  bought_at: string | null;
  sold_at: string | null;
}

/** 차트가 종목에서 쓰는 값. 상세에서는 받은 종목을, 폼에서는 입력한 것을 모아 넘긴다. */
export type ChartStock = TradeTimes &
  Pick<JournalStock, 'stock_code' | 'stock_name' | 'chart_interval' | 'chart_lines'>;

/** 차트에 보일 봉. 고르지 않았으면 당일 매매는 5분, 그 밖과 보유 중은 일봉이다. */
export function chartInterval(stock: ChartStock): ChartInterval {
  const { chart_interval: chosen, bought_at: bought, sold_at: sold } = stock;
  if (chosen) return chosen;
  const day = (time: string) => startOfKoreanDay(toSeconds(time));
  return bought && sold && day(bought) === day(sold) ? '5m' : '1d';
}

const edgeSchema = z.enum(['more', 'gap', 'end']);

/** 봉 조회의 응답. 봉의 시각은 초로 바꾼다. 순서가 틀린 봉은 차트가 그리다 멈추므로 거부한다. */
export const candlesSchema = (interval: ChartInterval) =>
  z.object({
    stock_name: z.string().nullable(),
    candles: z
      .array(
        z.object({
          time: (interval === '1d' ? z.iso.date() : timeSchema).transform(toSeconds),
          open: z.number(),
          high: z.number(),
          low: z.number(),
          close: z.number(),
        }),
      )
      .refine((candles) =>
        candles.every(({ time }, index) => time > (candles[index - 1]?.time ?? -Infinity)),
      ),
    before_edge: edgeSchema,
    after_edge: edgeSchema,
    source: z.string().nullable(),
    as_of: timeSchema.nullable(),
  });
export type CandlePage = z.infer<ReturnType<typeof candlesSchema>>;
export type Candle = CandlePage['candles'][number];

// 목록에서 왔으면 그때의 조회 조건이 있다.
const listStateSchema = z.object({ listSearch: z.string() }).catch({ listSearch: '' });

/** 보던 조건의 목록으로 돌아가는 주소. `state`는 화면을 옮길 때 넘긴 값이다. */
export const listAddress = (state: unknown) => ({
  pathname: '/stocks/journals',
  search: listStateSchema.parse(state).listSearch,
});

/** 종목 이름(코드). 이름을 모르면 코드만 쓴다. */
export const stockTitle = ({
  stock_name: name,
  stock_code: code,
}: Pick<JournalStock, 'stock_name' | 'stock_code'>) => (name ? `${name} (${code})` : code);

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

const typedInputs = {
  bought_at: dateTimeInput.refine(Boolean, '매수일시를 입력해 주세요.'),
  sold_at: dateTimeInput,
  buy_quantity: numberInput(
    /^[1-9]\d{0,11}$/,
    '1 이상의 정수를 12자리까지 입력해 주세요.',
  ).refine((text) => text.trim(), '매수 수량을 입력해 주세요.'),
  buy_price: priceInput,
  sell_price: priceInput,
  realized_pnl: numberInput(/^-?\d{1,15}$/, '원 단위 정수를 15자리까지 입력해 주세요.'),
};
const TYPED_FIELDS = Object.keys(typedInputs) as (keyof typeof typedInputs)[];

const pointFormSchema = z.object({ time: z.string(), price: z.string() });
/** 폼의 선. 가격은 넣은 글자이고, 고친 일시는 `YYYY-MM-DDTHH:mm`이다. 고치지 않은 값은 받은 그대로다. */
const lineFormSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('horizontal'), price: z.string() }),
  z.object({ type: z.literal('trend'), points: z.tuple([pointFormSchema, pointFormSchema]) }),
]);
export type LineFormValues = z.infer<typeof lineFormSchema>;

export const MAX_LINES = 50;

const lineInputs = {
  price: priceInput.refine((text) => text.trim(), '가격을 입력해 주세요.'),
  time: z
    .string()
    .refine((text) => isDateTime(toTimeInput(text)), '날짜와 시각을 끝까지 입력해 주세요.'),
};

/** 선의 틀린 값. 받은 그대로인 값은 검사하지 않는다. */
function lineIssues(line: LineFormValues, received: JournalStock | null) {
  const kept = JSON.stringify(received?.chart_lines ?? []);
  const check = (field: 'price' | 'time', value: string, path: (string | number)[]) => {
    if (value && kept.includes(`"${field}":${JSON.stringify(value)}`)) return [];
    const [issue] = lineInputs[field].safeParse(value).error?.issues ?? [];
    return issue ? [{ path: [...path, field], message: issue.message }] : [];
  };
  if (line.type === 'horizontal') return check('price', line.price, []);
  const issues = line.points.flatMap(({ time, price }, index) => [
    ...check('time', time, ['points', index]),
    ...check('price', price, ['points', index]),
  ]);
  const [start, end] = line.points;
  if (toSeconds(start.time) === toSeconds(end.time)) {
    issues.push({ path: ['points', 1, 'time'], message: '시작점과 다른 시각을 입력해 주세요.' });
  }
  return issues;
}

const stockFormSchema = z
  .object({
    /** 수정할 때 받은 값. 화면에 보이지 않고, 새로 넣은 종목은 null이다. */
    received: z.custom<JournalStock>().nullable(),
    /**
     * 연결한 매매. 종목코드를 바꾸면 보내지 않고, 되돌리면 다시 보내려고 매매의 코드도 둔다.
     * `realized_pnl`은 이 화면에서 매매로 채운 실현손익이다. 채우지 않았거나 모르면 비어 있다.
     */
    trade: z
      .object({ trade_id: z.string(), stock_code: z.string(), realized_pnl: z.string() })
      .nullable(),
    stock_code: z
      .string()
      .trim()
      .min(1, '종목코드를 입력해 주세요.')
      .max(20, '20자까지 입력할 수 있습니다.'),
    content: z.string(),
    bought_at: z.string(),
    sold_at: z.string(),
    buy_quantity: z.string(),
    buy_price: z.string(),
    sell_price: z.string(),
    realized_pnl: z.string(),
    plan_followed: z.boolean().nullable(),
    mistake_type_codes: z.array(z.string()),
    chart_interval: chartIntervalSchema.nullable(),
    chart_lines: z.array(lineFormSchema),
    /** 봉과 선을 바꿀 수 있는지. 서버가 정한 값이며 보내지 않는다. */
    chart_editable: z.boolean(),
  })
  .superRefine((stock, context) => {
    const shown = stock.received && toStockForm(stock.received);
    for (const field of TYPED_FIELDS) {
      // 저장된 값은 화면이 받는 것보다 자릿수가 많을 수 있어, 고치지 않았으면 검사하지 않는다.
      if (stock[field] === shown?.[field]) continue;
      const [issue] = typedInputs[field].safeParse(stock[field]).error?.issues ?? [];
      if (issue) context.addIssue({ code: 'custom', path: [field], message: issue.message });
    }
    // 1년이 지난 종목의 선은 고칠 수 없다.
    if (!stock.chart_editable) return;
    stock.chart_lines.forEach((line, index) => {
      for (const { path, message } of lineIssues(line, stock.received)) {
        context.addIssue({ code: 'custom', path: ['chart_lines', index, ...path], message });
      }
    });
  });
export type StockFormValues = z.infer<typeof stockFormSchema>;

/** 작성·수정 폼의 값. 숫자와 시각은 입력한 글자 그대로이고 `toJournalBody`가 보낼 값으로 바꾼다. */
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
  received: null,
  trade: null,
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
  chart_interval: null,
  chart_lines: [],
  chart_editable: true,
};
export const EMPTY_JOURNAL: JournalFormValues = { title: '', content: '', stocks: [EMPTY_STOCK] };

// 입력란은 줄바꿈을 `\n`으로 바꾸므로, 미리 바꿔 두어야 고친 것으로 보이지 않는다.
const toTextInput = (text: string | null) => (text ?? '').replace(/\r\n?/g, '\n');
const toTimeInput = (time: string | null) => toDateTimeString(toDateTime(time ?? ''));

const toStockForm = (stock: JournalStock): StockFormValues => ({
  received: stock,
  trade:
    stock.trade_id === null
      ? null
      : { trade_id: stock.trade_id, stock_code: stock.stock_code, realized_pnl: '' },
  stock_code: stock.stock_code,
  content: toTextInput(stock.content),
  bought_at: toTimeInput(stock.bought_at),
  sold_at: toTimeInput(stock.sold_at),
  buy_quantity: toNumberInput(stock.buy_quantity),
  buy_price: toNumberInput(stock.buy_price),
  sell_price: toNumberInput(stock.sell_price),
  realized_pnl: toNumberInput(stock.realized_pnl),
  plan_followed: stock.plan_followed,
  mistake_type_codes: stock.mistake_type_codes,
  chart_interval: stock.chart_interval,
  chart_lines: stock.chart_lines,
  chart_editable: stock.chart_editable,
});

/** 받은 일지를 수정 폼의 처음 값으로 바꾼다. */
export const toJournalForm = ({ title, content, stocks }: Journal): JournalFormValues => ({
  title,
  content: toTextInput(content),
  stocks: stocks.map(toStockForm),
});

/** 수정할 수 없는 이유. 저장하면 통화가 KRW로 바뀌어 금액의 뜻이 달라진다. */
export const editBlock = ({ currency_code: currency }: Journal) =>
  currency === 'KRW' ? null : `통화가 ${currency}인 일지는 수정할 수 없습니다`;

/**
 * 고치지 않은 값은 받은 글자 그대로 보낸다.
 * 폼에는 초와 소수 끝의 0이 보이지 않아, 보이는 글자로 다시 만들면 값이 달라진다.
 */
function untouched(stock: StockFormValues): Partial<JournalStock> {
  const { received } = stock;
  if (!received) return {};
  const shown = toStockForm(received);
  const same = STOCK_FIELDS.filter((field) => String(stock[field]) === String(shown[field]));
  return Object.fromEntries(same.map((field) => [field, received[field]]));
}

/** 폼의 매수와 매도 시각. 덜 넣은 것과 매수보다 빠른 매도는 뺀다. */
export function tradeTimes(stock: StockFormValues): TradeTimes {
  const kept = untouched(stock);
  const read = (field: 'bought_at' | 'sold_at') =>
    isDateTime(stock[field]) ? (kept[field] ?? toOffsetTime(stock[field])) : null;
  const bought = read('bought_at');
  const isOrdered = bought !== null && stock.sold_at >= stock.bought_at;
  return { bought_at: bought, sold_at: isOrdered ? read('sold_at') : null };
}

const toWriting = (text: string) => (text.trim() ? text : null);
const toNumber = (text: string) => toPlainNumber(text) || null;

/** 같은 종목의 코드인지. 대소문자와 앞뒤 공백은 가리지 않는다. */
export const isSameCode = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/** 폼의 종목에 연결된 매매의 번호. 다른 종목코드로 바꿨으면 연결하지 않는다. */
export const linkedTradeId = ({
  trade,
  stock_code: code,
}: Pick<StockFormValues, 'trade' | 'stock_code'>) =>
  trade && isSameCode(trade.stock_code, code) ? trade.trade_id : null;

/** 매매를 불러오면 바뀌는 입력란 */
export const TRADE_FIELDS = [
  'stock_code',
  'bought_at',
  'buy_price',
  'sold_at',
  'sell_price',
  'buy_quantity',
  'realized_pnl',
] as const satisfies (keyof StockFormValues)[];

/** 입력한 글자를 매매로 채운 글자와 견줄 수 있게 바꾼다. 쉼표와 소수 끝의 0이 없어진다. */
const toComparable = (text: string) => toNumberInput(toPlainNumber(text));

/** 매매의 실현손익을 모를 때 넣을 값. 앞서 불러온 매매의 값이면 비우고, 직접 넣은 값은 undefined로 둔다. */
const unknownPnl = ({ trade, realized_pnl: typed }: StockFormValues) =>
  trade?.realized_pnl && toComparable(typed) === trade.realized_pnl ? '' : undefined;

/** 종목에 매매를 불러오면 입력란에 들어갈 글자. undefined인 입력란은 그대로 둔다. */
export const toTradeForm = (
  stock: StockFormValues,
  trade: Trade,
): Partial<Record<(typeof TRADE_FIELDS)[number], string>> => ({
  stock_code: trade.stock_code,
  bought_at: toTimeInput(trade.bought_at),
  buy_price: toNumberInput(trade.buy_price),
  sold_at: toTimeInput(trade.sold_at),
  sell_price: toNumberInput(trade.sell_price),
  buy_quantity: toNumberInput(trade.buy_quantity),
  realized_pnl: trade.realized_pnl === null ? unknownPnl(stock) : toNumberInput(trade.realized_pnl),
});

/** 매매를 불러오면 이미 넣은 거래 정보가 달라지는지. 쉼표나 소수 끝의 0만 다른 것은 같다. */
export function overwritesTrade(stock: StockFormValues, trade: Trade) {
  const next = toTradeForm(stock, trade);
  return TRADE_FIELDS.some((field) => {
    const typed = toComparable(stock[field]);
    return field !== 'stock_code' && typed && next[field] !== undefined && typed !== next[field];
  });
}

const toPointBody = ({ time, price }: z.infer<typeof pointFormSchema>) => ({
  time: isDateTime(time) ? toOffsetTime(time) : time,
  price: toPlainNumber(price),
});
/** 선을 보낼 값으로 바꾼다. 고치지 않은 값은 받은 글자 그대로다. */
const toLineBody = (line: LineFormValues) =>
  line.type === 'horizontal'
    ? { ...line, price: toPlainNumber(line.price) }
    : { ...line, points: line.points.map(toPointBody) };

type LinesOfStock = Pick<StockFormValues, 'received' | 'chart_lines' | 'chart_editable'>;

/** 차트에 그릴 선과, 폼에서 그 선의 순서. 덜 넣었거나 틀린 선은 뺀다. */
function findDrawable(stock: LinesOfStock): { line: ChartLine; at: number }[] {
  return stock.chart_lines.flatMap((typed, at) => {
    if (stock.chart_editable && lineIssues(typed, stock.received).length > 0) return [];
    const line = chartLineSchema.safeParse(toLineBody(typed)).data;
    return line ? [{ line, at }] : [];
  });
}
export const drawableLines = (stock: LinesOfStock) => findDrawable(stock).map(({ line }) => line);
/** `drawableLines`의 선마다 폼에서 몇 번째인지. */
export const drawableOrders = (stock: LinesOfStock) => findDrawable(stock).map(({ at }) => at);

/** 입력란에 보이는 값이 같은 선들인지. 쉼표나 소수 끝의 0만 다른 것은 같다. */
export function isSameLines(a: LineFormValues[], b: LineFormValues[]) {
  const price = (text: string) => toNumberInput(toPlainNumber(text));
  const look = (lines: LineFormValues[]) =>
    JSON.stringify(
      lines.map((line) =>
        line.type === 'horizontal'
          ? price(line.price)
          : line.points.map((point) => [toTimeInput(point.time), price(point.price)]),
      ),
    );
  return look(a) === look(b);
}

function toStockBody(stock: StockFormValues) {
  const kept = untouched(stock);
  const boughtAt = kept.bought_at ?? toOffsetTime(stock.bought_at);
  const soldAt = stock.sold_at ? toOffsetTime(stock.sold_at) : null;
  return {
    stock_code: stock.stock_code,
    content: toWriting(stock.content),
    bought_at: boughtAt,
    // 매수일시에 보이지 않는 초가 있으면, 같은 분에 판 시각이 매수보다 빨라진다.
    sold_at: stock.sold_at === stock.bought_at ? boughtAt : soldAt,
    buy_quantity: toNumber(stock.buy_quantity),
    buy_price: toNumber(stock.buy_price),
    sell_price: toNumber(stock.sell_price),
    realized_pnl: toNumber(stock.realized_pnl),
    plan_followed: stock.plan_followed,
    mistake_type_codes: stock.mistake_type_codes,
    trade_id: linkedTradeId(stock),
    chart_interval: stock.chart_interval,
    chart_lines: stock.chart_lines.map(toLineBody),
    ...kept,
  };
}

/** 검사를 통과한 폼의 값을 저장 요청의 본문으로 바꾼다. 비운 값은 null로 보낸다. */
export function toJournalBody({ title, content, stocks }: JournalFormValues, received?: Journal) {
  const same = received && content === toTextInput(received.content);
  return {
    title,
    currency_code: 'KRW',
    content: same ? received.content : toWriting(content),
    stocks: stocks.map(toStockBody),
  };
}

/** 글자로 견줄 수 있는 입력란. 봉과 선은 따로 다룬다. */
export const STOCK_FIELDS = [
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

// 화면에 놓인 순서. 첫 오류를 이 순서로 찾는다.
const ERROR_FIELDS = [
  'stock_code' as const,
  'chart_editable' as const,
  'chart_interval' as const,
  'chart_lines' as const,
];
const OTHER_FIELDS = STOCK_FIELDS.filter((field) => field !== 'stock_code');

/** 선 하나에서 오류가 날 수 있는 곳. 종류에 맞지 않는 값의 오류도 받는다. */
export const LINE_FIELDS = [
  'points.0.time',
  'points.0.price',
  'points.1.time',
  'points.1.price',
  'price',
  'points',
  'type',
] as const;
export type LineField = (typeof LINE_FIELDS)[number];

/**
 * 폼에 있는 모든 입력란의 이름을 화면에 놓인 순서로. 서버가 보내는 오류의 위치와 같다.
 * `lineCounts`는 종목마다 선의 수다.
 */
export const journalFieldNames = (lineCounts: number[]) => [
  'title' as const,
  'content' as const,
  ...lineCounts.flatMap((lineCount, index) => {
    const at = `stocks.${index}` as const;
    return [
      ...ERROR_FIELDS.map((field) => `${at}.${field}` as const),
      ...Array.from({ length: lineCount }, (_, line) =>
        LINE_FIELDS.map((field) => `${at}.chart_lines.${line}.${field}` as const),
      ).flat(),
      ...OTHER_FIELDS.map((field) => `${at}.${field}` as const),
    ];
  }),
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
