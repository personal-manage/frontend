import { z } from 'zod';

const time = z.iso.datetime({ offset: true, error: '시각을 확인해 주세요.' });
const digits = (whole: number, decimals: number) =>
  new RegExp(`^\\d{1,${whole}}(\\.\\d{1,${decimals}})?$`);
const isPositive = (text: string) => /[1-9]/.test(text);

const positive = (whole: number, decimals: number) =>
  z
    .templateLiteral([z.number()], '숫자를 입력해 주세요.')
    .refine(
      (text) => digits(whole, decimals).test(text) && isPositive(text),
      `0보다 큰 값을 정수 ${whole}자리, 소수 ${decimals}자리까지 입력해 주세요.`,
    );
const price = positive(15, 4);
const pnl = z
  .templateLiteral([z.number()], '숫자를 입력해 주세요.')
  .refine(
    (text) => digits(15, 4).test(text.replace(/^-/, '')),
    '정수 15자리, 소수 4자리까지 입력해 주세요.',
  );

const none = z.never('이 선에 쓸 수 없는 값입니다.').optional();
const chartLine = z.discriminatedUnion(
  'type',
  [
    z.object({ type: z.literal('horizontal'), price, points: none }),
    z.object({
      type: z.literal('trend'),
      price: none,
      points: z
        .tuple([z.object({ time, price }), z.object({ time, price })], '점은 두 개여야 합니다.')
        .refine(([a, b]) => Date.parse(a.time) !== Date.parse(b.time), '두 점의 시각이 같습니다.'),
    }),
  ],
  '모르는 선입니다.',
);

const stock = z.object({
  stock_code: z
    .string()
    .trim()
    .min(1, '종목코드를 입력해 주세요.')
    .max(20, '20자까지 입력할 수 있습니다.'),
  content: z.string().nullable(),
  bought_at: time,
  sold_at: time.nullable(),
  buy_quantity: positive(12, 8),
  buy_price: price.nullable(),
  sell_price: price.nullable(),
  realized_pnl: pnl.nullable(),
  plan_followed: z.boolean().nullable(),
  mistake_type_codes: z
    .array(z.string())
    .refine((codes) => new Set(codes).size === codes.length, '같은 실수유형이 두 번 있습니다.'),
  trade_id: z.string('매매를 확인해 주세요.').nullable(),
  chart_interval: z.enum(['5m', '15m', '1h', '4h', '1d'], '모르는 봉입니다.').nullable(),
  chart_lines: z.array(chartLine).max(50, '선은 50개까지 저장할 수 있습니다.'),
});

/** 저장 요청의 본문. 화면의 검사를 쓰지 않고 계약대로 따로 검사해야 화면의 잘못이 드러난다. */
export const journalBodySchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, '제목을 입력해 주세요.')
      .max(200, '200자까지 입력할 수 있습니다.'),
    currency_code: z.literal('KRW', 'KRW만 저장할 수 있습니다.'),
    content: z.string().nullable(),
    stocks: z.array(stock).min(1, '종목을 하나 이상 넣어 주세요.'),
  })
  .superRefine(({ stocks }, context) => {
    const codes = new Set<string>();
    stocks.forEach(({ stock_code: stockCode, bought_at: bought, sold_at: sold }, index) => {
      const report = (field: string, message: string) =>
        context.addIssue({ code: 'custom', path: ['stocks', index, field], message });
      const code = stockCode.toLowerCase();
      if (codes.has(code)) report('stock_code', '같은 종목코드가 두 번 있습니다.');
      codes.add(code);
      if (sold && Date.parse(sold) < Date.parse(bought)) {
        report('sold_at', '매도일시는 매수일시보다 빠를 수 없습니다.');
      }
    });
  });
export type JournalBody = z.infer<typeof journalBodySchema>;

/** 수정 요청에만 있는 값. */
export const versionSchema = z.object({ updated_at: time.nullable() });
