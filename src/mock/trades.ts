import { z } from 'zod';
import type { Trade } from '@/features/stocks/schema';
import { toSeconds } from '@/shared/lib/date';
import { at, near, stockName } from './examples';
import { reject } from './responses';

type Example = Pick<Trade, 'trade_id' | 'stock_code' | 'bought_at' | 'sold_at'> & Partial<Trade>;

/** 가격은 차트에 맞춘다. 수수료와 세금을 모르는 것이 많아 실현손익은 대개 없다. */
const trade = (example: Example): Trade => ({
  stock_name: stockName(example.stock_code),
  buy_quantity: '10',
  sell_quantity: '10',
  buy_price: `${near(example.bought_at)}`,
  sell_price: `${near(example.sold_at)}`,
  realized_pnl: null,
  ...example,
});

/** 상황마다 하나씩. 모두 만든 것이며 실제 거래가 아니다. */
const TRADES: Trade[] = [
  // 당일 매매. 실현손익까지 안다.
  trade({
    trade_id: '107',
    stock_code: 'EX0001',
    bought_at: at(1, '09:40'),
    sold_at: at(1, '14:20'),
    realized_pnl: '-1250',
  }),
  // 보유 중으로 써 둔 예시 일지('여러 종목을 함께 매매')의 종목을 팔았다.
  trade({
    trade_id: '106',
    stock_code: 'EX0005',
    bought_at: at(2, '09:20'),
    sold_at: at(1, '11:00'),
  }),
  // 며칠에 걸쳐 나눠 사고팔아 평균 단가에 소수가 있다.
  trade({
    trade_id: '105',
    stock_code: 'EX0003',
    bought_at: at(9, '10:05'),
    sold_at: at(3, '11:30'),
    buy_quantity: '1230',
    sell_quantity: '1230',
    buy_price: '9876.5432',
    sell_price: '10012.5000',
  }),
  // 일부만 팔았다.
  trade({
    trade_id: '104',
    stock_code: 'EX0002',
    bought_at: at(8, '13:15'),
    sold_at: at(4, '10:10'),
    sell_quantity: '4',
  }),
  // 정규장이 끝난 뒤에 팔았다.
  trade({
    trade_id: '103',
    stock_code: 'EX0004',
    bought_at: at(6, '14:50'),
    sold_at: at(6, '18:10'),
    sell_price: `${near(at(6, '15:25'))}`,
  }),
  // 첫 예시와 같은 종목의 앞선 매매
  trade({
    trade_id: '102',
    stock_code: 'EX0001',
    bought_at: at(12, '09:30'),
    sold_at: at(9, '13:00'),
  }),
  // 이름과 봉을 모르는 종목
  trade({
    trade_id: '101',
    stock_code: 'EX0404',
    bought_at: at(13, '09:10'),
    sold_at: at(12, '15:00'),
  }),
];

export const findTrade = (tradeId: string | null) =>
  TRADES.find((one) => one.trade_id === tradeId);

const querySchema = z.object({
  has_journal: z.literal('false', 'false만 쓸 수 있습니다.'),
});

/** 매매를 매도일시 최신순으로 보낸다. `written`은 일지에 연결된 매매의 번호다. */
export function listTrades(search: URLSearchParams, written: Set<string | null>): Response {
  const query = querySchema.safeParse(Object.fromEntries(search));
  if (!query.success) return reject(query.error);

  const items = TRADES.filter((one) => !written.has(one.trade_id)).sort(
    (a, b) =>
      toSeconds(b.sold_at) - toSeconds(a.sold_at) || Number(b.trade_id) - Number(a.trade_id),
  );
  return Response.json({ items, source: '예시 데이터', as_of: at(1, '20:30') });
}
