import {
  infiniteQueryOptions,
  type QueryClient,
  type QueryKey,
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { http } from '@/shared/api/http';
import { DAY, startOfKoreanDay, toOffsetTime, toSeconds } from '@/shared/lib/date';
import {
  type Candle,
  type CandlePage,
  type ChartInterval,
  type ChartStock,
  candlesSchema,
  chartInterval,
  filledFilter,
  type Journal,
  type JournalFilter,
  type JournalFormValues,
  journalListSchema,
  journalSchema,
  mistakeTypesSchema,
  toJournalBody,
  tradesSchema,
} from './schema';

export const PAGE_SIZE = 20;

const journals = ['stocks', 'journals'] as const;
const journalLists = [...journals, 'list'] as const;
const keys = {
  journals,
  journalLists,
  journalList: (filter: JournalFilter, page: number) => [...journalLists, filter, page] as const,
  journal: (journalId: string) => [...journals, 'detail', journalId] as const,
  trades: ['stocks', 'trades', { has_journal: false }] as const,
  mistakeTypes: ['stocks', 'mistake-types'] as const,
  candleChart: ['stocks', 'candle-chart'] as const,
  candles: (code: string, interval: ChartInterval, soldAt: string | null) =>
    ['stocks', 'candles', code, interval, soldAt] as const,
};

export const journalListQuery = ({ filter, page }: { filter: JournalFilter; page: number }) =>
  queryOptions({
    queryKey: keys.journalList(filter, page),
    queryFn: async ({ signal }) => {
      const params = { ...filledFilter(filter), page, size: PAGE_SIZE };
      const { data } = await http.get<unknown>('/stocks/journals', { params, signal });
      return journalListSchema.parse(data);
    },
  });

const foundOrMissing = (status: number) => (status >= 200 && status < 300) || status === 404;

/** 일지 하나. 없는 일지는 오류 화면과 다르게 알리므로 오류로 던지지 않고 null로 돌려준다. */
export const journalQuery = (journalId: string) =>
  queryOptions({
    queryKey: keys.journal(journalId),
    queryFn: async ({ signal }) => {
      if (!/^\d+$/.test(journalId)) return null;
      const { status, data } = await http.get<unknown>(`/stocks/journals/${journalId}`, {
        signal,
        validateStatus: foundOrMissing,
      });
      return status === 404 ? null : journalSchema.parse(data);
    },
  });

/** 일지를 쓰지 않은 매매. 하루에 한 번 바뀌므로 창을 볼 때마다 조회하지는 않는다. */
export const tradesQuery = queryOptions({
  queryKey: keys.trades,
  staleTime: 60_000,
  queryFn: async ({ signal }) => {
    const params = { has_journal: false };
    const { data } = await http.get<unknown>('/stocks/trades', { params, signal });
    return tradesSchema.parse(data);
  },
});

/** 차트 라이브러리와 그것을 쓰는 컴포넌트. 차트가 화면에 가까워질 때만 내려받는다. */
export const candleChartQuery = queryOptions({
  queryKey: keys.candleChart,
  queryFn: async () => (await import('./components/CandleChart')).CandleChart,
  staleTime: Infinity,
});

/** 그 시각의 앞이나 뒤를 조회한다. 초이고, 그 시각은 포함하지 않는다. 둘 다 없으면 최근이다. */
interface CandleRange {
  before?: number;
  after?: number;
}
const CANDLE_LIMIT = 500;
// 매도 뒤의 움직임도 보이게 매도일시에 더하는 여유(일).
const EXTRA_DAYS = { '5m': 3, '15m': 3, '1h': 14, '4h': 30, '1d': 90 };

/**
 * 종목 하나의 봉. 움직이면 앞뒤 쪽을 이어 받는다. 과거의 봉은 바뀌지 않으므로 다시 조회하지 않는다.
 * 봉을 제공하지 않는 종목코드는 다시 시도해도 같으므로 오류로 던지지 않고 null로 돌려준다.
 */
export const candlesQuery = (stock: ChartStock) => {
  const { stock_code: code, sold_at: soldAt } = stock;
  const interval = chartInterval(stock);
  return infiniteQueryOptions({
    queryKey: keys.candles(code, interval, soldAt),
    staleTime: Infinity,
    initialPageParam: null as CandleRange | null,
    queryFn: ({ pageParam, signal }) => {
      const read = (range: CandleRange) => readCandles(code, interval, range, signal);
      if (pageParam) return read(pageParam);
      return soldAt === null ? read({}) : readAroundSale(read, toSeconds(soldAt), interval);
    },
    getPreviousPageParam: (page): CandleRange | undefined =>
      page?.candles[0] && page.before_edge === 'more'
        ? { before: page.candles[0].time }
        : undefined,
    getNextPageParam: (page): CandleRange | undefined => {
      const last = page?.candles.at(-1);
      return last && page?.after_edge === 'more' ? { after: last.time } : undefined;
    },
    // 밖에 둔 함수라야 봉이 그대로일 때 같은 값을 돌려주고, 차트가 봉을 다시 넣지 않는다.
    select: joinPages,
  });
};

/** 이어 붙인 봉과, 그 앞뒤에 무엇이 있는지. */
export interface CandleSeries {
  /** 종목코드로 찾은 이름. 이름을 모르면 null이다. */
  stockName: string | null;
  interval: ChartInterval;
  candles: Candle[];
  before: CandlePage['before_edge'];
  after: CandlePage['after_edge'];
  source: string | null;
  asOf: string | null;
}

/** 이어 받은 쪽을 오래된 것부터 하나로 잇는다. */
function joinPages({
  pages,
}: {
  pages: Awaited<ReturnType<typeof readCandles>>[];
}): CandleSeries | null {
  const found = pages.filter((page) => page !== null);
  const [first, last] = [found[0], found.at(-1)];
  if (!first || !last) return null;
  // 봉이 없는 쪽에는 출처도 없다.
  const sourced = found.findLast(({ source }) => source !== null);
  return {
    stockName: first.stock_name,
    interval: first.interval,
    candles: found.flatMap(({ candles }) => candles),
    before: first.before_edge,
    after: last.after_edge,
    source: sourced?.source ?? null,
    asOf: sourced?.as_of ?? null,
  };
}

/** 매도한 종목에 처음 보일 봉. */
async function readAroundSale(
  read: (range: CandleRange) => ReturnType<typeof readCandles>,
  sold: number,
  interval: ChartInterval,
) {
  const end = sold + EXTRA_DAYS[interval] * DAY;
  const page = await read(end > Date.now() / 1000 ? {} : { before: end });
  const nextDay = startOfKoreanDay(sold) + DAY;
  if (page?.before_edge !== 'gap' || page.candles.some(({ time }) => time < nextDay)) return page;

  // 매도한 뒤의 하루만 빠져도 매도한 날에 닿지 못하므로, 그날까지의 봉을 한 번 더 찾는다.
  const earlier = await read({ before: nextDay });
  return earlier?.candles.length ? earlier : page;
}

async function readCandles(
  code: string,
  interval: ChartInterval,
  { before = Infinity, after = -Infinity }: CandleRange,
  signal: AbortSignal,
) {
  const { status, data } = await http.get<unknown>('/stocks/candles', {
    params: {
      stock_code: code,
      interval,
      before: before === Infinity ? undefined : toOffsetTime(before * 1000),
      after: after === -Infinity ? undefined : toOffsetTime(after * 1000),
      limit: CANDLE_LIMIT,
    },
    signal,
    validateStatus: foundOrMissing,
  });
  if (status === 404) return null;
  const page = candlesSchema(interval).parse(data);
  // 이어 붙일 때 시각이 겹치면 차트가 그리다 멈춘다.
  const candles = page.candles.filter(({ time }) => time > after && time < before);
  return { ...page, interval, candles };
}

export const useCreateJournal = () =>
  useSaveJournal((values) => http.post('/stocks/journals', toJournalBody(values)));

/** 일지를 고친다. `received`는 폼을 열 때 받은 일지이고, 그 뒤에 바뀌었으면 서버가 409로 거부한다. */
export const useUpdateJournal = (received: Journal) =>
  useSaveJournal((values) =>
    http.put(`/stocks/journals/${received.journal_id}`, {
      ...toJournalBody(values, received),
      updated_at: received.updated_at,
    }),
  );

/** 일지를 저장한다. 저장 중에 화면을 떠나도 목록과 상세는 새 값이 된다. */
function useSaveJournal(send: (values: JournalFormValues) => Promise<{ data: unknown }>) {
  const queryClient = useQueryClient();
  return useMutation({
    // 연결이 끊겼을 때 기다렸다 보내지 않고 바로 실패를 알린다.
    networkMode: 'always',
    mutationFn: async (values: JournalFormValues) => journalSchema.parse((await send(values)).data),
    onSuccess: (journal) => {
      const { queryKey } = journalQuery(journal.journal_id);
      queryClient.setQueryData(queryKey, journal);
      // 저장하기 전에 보낸 조회가 뒤늦게 예전 값으로 덮지 않게 한다.
      if (queryClient.isFetching({ queryKey }) > 0) refresh(queryClient, queryKey);
      // 다시 받기 전에도 방금 쓴 매매를 알리지 않게 한다.
      const written = new Set(journal.stocks.map((stock) => stock.trade_id));
      queryClient.setQueryData(
        tradesQuery.queryKey,
        (trades) =>
          trades && { ...trades, items: trades.items.filter((one) => !written.has(one.trade_id)) },
      );
    },
    onSettled: (_, error) => {
      // 실패로 보여도 저장됐을 수 있으므로 그때는 상세까지 새로 조회하게 한다.
      refresh(queryClient, error ? keys.journals : keys.journalLists);
      refresh(queryClient, keys.trades);
    },
  });
}

/** 받아 둔 것을 예전 것으로 표시한다. 보이는 것은 바로, 나머지는 다음에 열 때 loader가 조회한다. */
function refresh(queryClient: QueryClient, queryKey: QueryKey) {
  const loading = queryClient
    .getQueryCache()
    .findAll({ queryKey, type: 'inactive', fetchStatus: 'fetching' });
  void queryClient.invalidateQueries({ queryKey });
  for (const query of loading) {
    // 저장이 끝나기 전에 보낸 조회라 예전 값이 올 수 있다. 끊으면 이동이 실패하므로 끝난 뒤 표시한다.
    void Promise.allSettled([query.promise]).then(() =>
      queryClient.invalidateQueries({ queryKey: query.queryKey, exact: true }),
    );
  }
}

export const mistakeTypesQuery = queryOptions({
  queryKey: keys.mistakeTypes,
  queryFn: async ({ signal }) => {
    const { data } = await http.get<unknown>('/common-codes/MISTAKE_TYPE', { signal });
    return mistakeTypesSchema.parse(data);
  },
});
