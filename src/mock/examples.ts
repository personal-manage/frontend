import type { ChartLine, Journal, JournalStock } from '@/features/stocks/schema';
import { DAY, formatKoreanDate, toSeconds } from '@/shared/lib/date';
import { priceAt, weekdayOf } from './prices';

/** 서버가 저장하는 값. 이름, 보유기간, 합계는 응답할 때 계산한다. */
export type SavedStock = Omit<JournalStock, 'stock_name' | 'holding_days' | 'chart_editable'>;
export interface SavedJournal extends Omit<Journal, 'total_realized_pnl' | 'stocks'> {
  stocks: SavedStock[];
}

const NAMES: Record<string, string> = {
  EX0001: '예시전자',
  EX0002: '예시식품',
  EX0003: '예시건설',
  EX0004: '예시화학',
  EX0005: '예시통신',
  EX0204: '예시신규 (봉 없음)',
  EX0300: '예시중공업 (빠진 봉)',
  EX0500: '예시항공 (봉 오류)',
};
export const stockName = (code: string) => NAMES[code.toUpperCase()] ?? null;

export const MISTAKE_TYPES = [
  { code: 'EARLY_BUY', code_name: '성급한 매수', enabled: true },
  { code: 'LATE_SELL', code_name: '늦은 손절', enabled: true },
  { code: 'CHASING', code_name: '추격 매수', enabled: true },
  { code: 'TOO_LARGE', code_name: '과한 비중', enabled: true },
  { code: 'OLD_TYPE', code_name: '예전 유형', enabled: false },
];

/** 오늘에서 그만큼 앞선 날의 한국 시각. 주말이면 그 앞의 금요일이다. */
export function at(daysAgo: number, clock: string): string {
  const seconds = Date.now() / 1000 - daysAgo * DAY;
  const friday = seconds - Math.max(0, weekdayOf(seconds) - 4) * DAY;
  return `${formatKoreanDate(friday)}T${clock}:00+09:00`;
}

const QUANTITY = 10;
/** 차트의 그 시각 가격. 10원 단위로 맞춘다. */
export const near = (time: string) => Math.round(priceAt(toSeconds(time)) / 10) * 10;

/** 매수가, 매도가, 실현손익은 차트의 가격에 맞춘다. 그래서 날마다 조금씩 다르다. */
function stock(code: string, daysAgo: number, over: Partial<SavedStock> = {}): SavedStock {
  const times = { bought_at: at(daysAgo, '09:20'), sold_at: at(daysAgo, '14:10'), ...over };
  const buy = near(times.bought_at);
  const sell = times.sold_at === null ? null : near(times.sold_at);
  return {
    stock_code: code,
    content: '## 매매 이유\n\n- 예시로 쓴 이유입니다.\n- 계획한 가격에서 매수했습니다.',
    buy_quantity: `${QUANTITY}`,
    buy_price: `${buy}`,
    sell_price: sell === null ? null : `${sell}`,
    realized_pnl: sell === null ? null : `${(sell - buy) * QUANTITY}`,
    plan_followed: sell === null ? null : true,
    mistake_type_codes: [],
    trade_id: null,
    chart_interval: null,
    chart_lines: [],
    ...times,
  };
}

/** 두 시각을 잇는 추세선과, 처음 가격의 수평선. */
const lines = (from: string, to: string): ChartLine[] => [
  { type: 'horizontal', price: `${near(from)}` },
  {
    type: 'trend',
    points: [
      { time: from, price: `${near(from)}` },
      { time: to, price: `${near(to)}` },
    ],
  },
];

const LONG_TEXT = `## 전체 복기

예시로 쓴 글입니다. **굵은 글**, *기울인 글*, \`글 속 코드\`와 [링크](https://example.com)가 있습니다.

### 잘한 점

1. 계획한 가격에서만 매수했습니다.
2. 한 종목에 몰지 않았습니다.
   - 비중을 미리 정했습니다.

### 고칠 점

- [x] 매도 기준을 먼저 적기
- [ ] 장 시작 직후에는 기다리기

> 서두르지 않는다.

| 항목 | 계획 | 결과 |
| --- | --- | --- |
| 매수 | 한 번에 | 지킴 |
| 매도 | 나눠서 | 못 지킴 |
`;

type Situation = [title: string, stocks: SavedStock[], over?: Partial<SavedJournal>];

/** 상황마다 하나씩. 앞의 것이 최근이다. */
const situations = (): Situation[] => [
  [
    '당일 매매와 그린 선',
    [
      stock('EX0001', 1, {
        chart_interval: '5m',
        chart_lines: lines(at(1, '09:20'), at(1, '14:10')),
      }),
    ],
    { content: LONG_TEXT },
  ],
  [
    '여러 종목을 함께 매매',
    [
      stock('EX0002', 9, { sold_at: at(2, '10:30') }),
      stock('EX0003', 2, {
        mistake_type_codes: ['EARLY_BUY', 'LATE_SELL'],
        plan_followed: false,
      }),
      stock('EX0004', 2, { realized_pnl: '0', content: null }),
      stock('EX0005', 2, { sold_at: null }),
    ],
  ],
  [
    '보유 중인 종목',
    [
      stock('EX0001', 120, {
        sold_at: null,
        chart_interval: '1d',
        chart_lines: lines(at(120, '09:20'), at(30, '09:00')),
      }),
    ],
  ],
  [
    '계획을 지키지 못한 매매',
    [stock('EX0003', 4, { mistake_type_codes: ['CHASING'], plan_followed: false })],
  ],
  [
    '글을 쓰지 않은 일지',
    [stock('EX0002', 5, { content: null, plan_followed: null })],
    { content: null },
  ],
  ['이름과 봉을 모르는 종목', [stock('EX0404', 6)]],
  [
    '봉을 볼 수 없는 종목',
    [
      stock('EX0204', 7),
      stock('EX0500', 7),
      stock('EX0300', 75, { sold_at: at(50, '10:00'), chart_interval: '1d' }),
    ],
  ],
  [
    '원화가 아닌 일지',
    [stock('EX0005', 8, { buy_price: '100.5', sell_price: '102.75', realized_pnl: '22.5' })],
    { currency_code: 'USD' },
  ],
  [
    '사용하지 않는 실수유형',
    [stock('EX0004', 9, { mistake_type_codes: ['OLD_TYPE', 'TOO_LARGE'] })],
  ],
  [
    '매수한 지 1년이 지난 종목',
    [
      stock('EX0001', 400, {
        sold_at: at(330, '11:00'),
        chart_interval: '1d',
        chart_lines: lines(at(400, '09:20'), at(330, '09:00')),
      }),
    ],
  ],
  ['저장 충돌을 보는 일지', [stock('EX0002', 11)]],
  [
    '매수한 지 곧 1년이 되는 종목',
    [
      stock('EX0003', 360, {
        sold_at: at(300, '11:00'),
        chart_interval: '1d',
        chart_lines: lines(at(360, '09:20'), at(300, '09:00')),
      }),
    ],
  ],
  [
    '선이 50개인 종목',
    [
      stock('EX0001', 13, {
        chart_interval: '1h',
        chart_lines: Array.from({ length: 25 }, (_, day) =>
          lines(at(day + 14, '09:00'), at(day + 13, '13:00')),
        ).flat(),
      }),
    ],
  ],
];

const COUNT = 45;

/** 예시 일지. 오늘을 기준으로 만들어 늘 최근으로 보인다. */
export function exampleJournals(): SavedJournal[] {
  const examples = situations();
  return Array.from({ length: COUNT }, (_, index) => {
    const daysAgo = index + 1;
    const [title, stocks, over] = examples[index] ?? [
      `예시 복기 ${COUNT - index}`,
      [stock(`EX000${(index % 5) + 1}`, daysAgo + 1)],
    ];
    const date = formatKoreanDate(Date.now() / 1000 - daysAgo * DAY);
    // 고친 일지도 섞는다.
    const edited = index % 4 === 1;
    return {
      journal_id: `${COUNT - index}`,
      title,
      currency_code: 'KRW',
      content: '예시로 쓴 전체 글입니다.',
      stocks,
      created_by: 'sample-user',
      created_at: `${date}T19:30:00.123456+09:00`,
      updated_by: edited ? 'sample-user' : null,
      updated_at: edited ? `${date}T20:10:00.654321+09:00` : null,
      ...over,
    };
  });
}
