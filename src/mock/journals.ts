import dayjs from 'dayjs';
import { z } from 'zod';
import type { ChartLine } from '@/features/stocks/schema';
import { DAY, formatKoreanDate, startOfKoreanDay, toSeconds } from '@/shared/lib/date';
import type { Decimal } from '@/shared/lib/money';
import {
  exampleJournals,
  MISTAKE_TYPES,
  type SavedJournal,
  type SavedStock,
  stockName,
} from './examples';
import { type JournalBody, journalBodySchema, versionSchema } from './journalBody';
import { fail, refuse, reject } from './responses';
import { findTrade } from './trades';

// 화면을 새로고침하면 처음으로 돌아간다.
let saved = exampleJournals();

const NOT_FOUND = '일지를 찾을 수 없습니다.';
const writtenAt = (journal: SavedJournal) => journal.updated_at ?? journal.created_at;
type Coded = Pick<SavedStock, 'stock_code'>;
const isSameCode = (a: Coded, b: Coded) =>
  a.stock_code.toLowerCase() === b.stock_code.toLowerCase();

/** 일지에 연결된 매매의 번호 */
export const writtenTrades = () =>
  new Set(saved.flatMap(({ stocks }) => stocks.map((stock) => stock.trade_id)));

const SCALE = 4;
/** 금액의 합계. 숫자로 바꾸면 자릿수를 잃으므로 소수 4자리까지 정수로 바꿔 더한다. */
function sum(values: Decimal[]): Decimal {
  const total = values.reduce((sofar, value) => {
    const [whole = '', decimals = ''] = value.split('.');
    return sofar + BigInt(whole + decimals.padEnd(SCALE, '0'));
  }, 0n);
  const digits = `${total < 0n ? -total : total}`.padStart(SCALE + 1, '0');
  const text = `${digits.slice(0, -SCALE)}.${digits.slice(-SCALE)}`.replace(/\.?0+$/, '');
  return `${total < 0n ? '-' : ''}${text}` as Decimal;
}

function pnlOf({ stocks }: SavedJournal) {
  const values = stocks.map((stock) => stock.realized_pnl).filter((value) => value !== null);
  return {
    total_realized_pnl: values.length > 0 ? sum(values) : null,
    missing_pnl_count: stocks.length - values.length,
  };
}

// 고치는 사이에 1년이 지난 것으로 보는 일지
const expired = new Set<string>();

/** 매수일이 1년 안이면 봉과 선을 바꿀 수 있다. 1년 전에 같은 날짜가 없으면 2월 28일로 본다. */
function isChartEditable({ bought_at: bought }: SavedStock, journalId: string): boolean {
  if (expired.has(journalId)) return false;
  const today = formatKoreanDate(Date.now() / 1000);
  const limit = `${Number(today.slice(0, 4)) - 1}${today.slice(4).replace('-02-29', '-02-28')}`;
  return formatKoreanDate(toSeconds(bought)) >= limit;
}

function toResponse(journal: SavedJournal, status = 200): Response {
  const day = (time: string) => startOfKoreanDay(toSeconds(time));
  const stocks = journal.stocks.map((stock) => ({
    ...stock,
    stock_name: stockName(stock.stock_code),
    holding_days: stock.sold_at && (day(stock.sold_at) - day(stock.bought_at)) / DAY,
    chart_editable: isChartEditable(stock, journal.journal_id),
  }));
  const { total_realized_pnl } = pnlOf(journal);
  return Response.json({ ...journal, total_realized_pnl, stocks }, { status });
}

const listSchema = z
  .object({
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    title: z.string().default(''),
    stock_code: z.string().default(''),
    page: z.coerce.number().int().min(1).default(1),
    size: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine(({ from, to }) => !from || !to || from <= to, { path: ['to'] });

const includes = (text: string, part: string) => text.toLowerCase().includes(part.toLowerCase());

export function listJournals(search: URLSearchParams): Response {
  const query = listSchema.safeParse(Object.fromEntries(search));
  if (!query.success) return reject(query.error);

  const { from = '', to = '9999-12-31', title, stock_code: code, page, size } = query.data;
  const found = saved
    .filter((journal) => {
      const date = formatKoreanDate(toSeconds(writtenAt(journal)));
      return (
        date >= from &&
        date <= to &&
        includes(journal.title, title) &&
        journal.stocks.some((stock) => includes(stock.stock_code, code))
      );
    })
    .sort(
      (a, b) =>
        Date.parse(writtenAt(b)) - Date.parse(writtenAt(a)) ||
        Number(b.journal_id) - Number(a.journal_id),
    );
  const items = found.slice((page - 1) * size, page * size).map((journal) => ({
    journal_id: journal.journal_id,
    title: journal.title,
    currency_code: journal.currency_code,
    ...pnlOf(journal),
    created_at: journal.created_at,
    updated_at: journal.updated_at,
  }));
  return Response.json({ items, total_count: found.length });
}

const find = (journalId: string) => saved.find((journal) => journal.journal_id === journalId);

export function readJournal(journalId: string): Response {
  const journal = find(journalId);
  return journal ? toResponse(journal) : fail(404, NOT_FOUND);
}

const now = () => dayjs().format('YYYY-MM-DDTHH:mm:ss.SSSZ');

export function createJournal(sent: unknown): Response {
  const body = journalBodySchema.safeParse(sent);
  if (!body.success) return reject(body.error);
  const refused = refusedStocks(body.data);
  if (refused) return refuse(refused);

  const journal: SavedJournal = {
    ...body.data,
    journal_id: `${Math.max(...saved.map((one) => Number(one.journal_id))) + 1}`,
    created_by: 'sample-user',
    created_at: now(),
    updated_by: null,
    updated_at: null,
  };
  saved = [journal, ...saved];
  return toResponse(journal, 201);
}

const conflicted = new Set<string>();

export function updateJournal(journalId: string, sent: unknown): Response {
  const before = find(journalId);
  if (!before) return fail(404, NOT_FOUND);
  const body = journalBodySchema.and(versionSchema).safeParse(sent);
  if (!body.success) return reject(body.error);

  const { updated_at: version, ...values } = body.data;
  const replace = (over: Partial<SavedJournal>) => {
    const after = { ...before, ...over, updated_by: 'sample-user', updated_at: now() };
    saved = saved.map((journal) => (journal === before ? after : journal));
    return after;
  };
  // 이 예시는 처음 저장할 때 다른 곳에서 먼저 고친 것처럼 바뀐다.
  if (before.title.includes('저장 충돌') && !conflicted.has(journalId)) {
    conflicted.add(journalId);
    replace({ content: '다른 곳에서 먼저 고친 글입니다.' });
    return fail(409, '다른 곳에서 먼저 수정했습니다.');
  }
  if (version !== before.updated_at) return fail(409, '다른 곳에서 먼저 수정했습니다.');
  // 이 예시는 저장을 누를 때 매수한 지 1년이 지난다.
  if (before.title.includes('곧 1년')) expired.add(journalId);
  const refused = refusedStocks(values, before);
  return refused ? refuse(refused) : toResponse(replace(values));
}

/** 저장된 종목과 견주어야 알 수 있는 오류. 없으면 null이다. */
function refusedStocks({ stocks }: JournalBody, before?: SavedJournal) {
  const fields: Record<string, string> = {};
  stocks.forEach((stock, index) => {
    const old = before?.stocks.find((one) => isSameCode(one, stock));
    const allowed = stock.mistake_type_codes.every((code) =>
      MISTAKE_TYPES.some(
        (type) => type.code === code && (type.enabled || old?.mistake_type_codes.includes(code)),
      ),
    );
    if (!allowed) fields[`stocks.${index}.mistake_type_codes`] = '고를 수 없는 실수유형입니다.';
    const trade = findTrade(stock.trade_id);
    const isKept = stock.trade_id === null || stock.trade_id === old?.trade_id;
    if (!isKept && !(trade && isSameCode(trade, stock))) {
      fields[`stocks.${index}.trade_id`] = '이 종목의 매매가 아닙니다.';
    }
    if (old && before && !isChartEditable(old, before.journal_id) && chartValue(old) !== chartValue(stock)) {
      fields[`stocks.${index}.chart_editable`] = '매수한 지 1년이 지나 바꿀 수 없습니다.';
    }
  });
  return Object.keys(fields).length > 0 ? fields : null;
}

/** 봉과 선을 글자가 아니라 값으로 견줄 수 있게 적는다. */
function chartValue({ chart_interval: interval, chart_lines: lines }: SavedStock): string {
  const price = (text: string) =>
    text.replace(/^0+(?=\d)/, '').replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  const values = lines.map((line: ChartLine) =>
    line.type === 'horizontal'
      ? [price(line.price)]
      : line.points.map((point) => [Date.parse(point.time), price(point.price)]),
  );
  return JSON.stringify([interval, values]);
}
