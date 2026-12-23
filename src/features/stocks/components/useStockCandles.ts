import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { candleChartQuery, candlesQuery } from '../api';
import type { ChartStock } from '../schema';
import type { ChartView } from './candles';

// 보이는 구간의 앞이나 뒤에 남은 봉이 이보다 적으면 이어 받는다.
const NEAR_EDGE = 50;

/**
 * `none`은 종목코드를 아직 넣지 않은 것, `unknown`은 봉을 제공하지 않는 종목,
 * `undrawable`은 라이브러리를 쓰지 못하는 경우다.
 */
export type ChartState =
  | 'none'
  | 'loading'
  | 'ready'
  | 'empty'
  | 'unknown'
  | 'failed'
  | 'undrawable';

/** 볼 종목이 없는 상태. 봉을 바꿔도 달라지지 않는다. */
export const hasNoChart = (state: ChartState) => state === 'none' || state === 'unknown';

/** 화면 위아래 400px 안에 있는지. 종목이 많아도 가까운 차트만 조회하고 그린다. */
export function useNear() {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      (entries) => setNear(entries.at(-1)?.isIntersecting ?? false),
      { rootMargin: '400px 0px' },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return { ref, near };
}

/** 종목의 봉과 차트 라이브러리를 불러오고, 차트를 움직이면 봉을 이어 받는다. */
export function useStockCandles(stock: ChartStock, near: boolean) {
  const enabled = near && stock.stock_code !== '';
  const chart = useQuery({ ...candleChartQuery, enabled });
  const query = useInfiniteQuery({ ...candlesQuery(stock), enabled });
  const series = query.data;
  const isEmpty = series?.candles.length === 0;

  let state: ChartState = 'ready';
  if (stock.stock_code === '') state = 'none';
  else if (query.isLoadingError) state = 'failed';
  else if (chart.isLoadingError) state = 'undrawable';
  else if (series === undefined || !chart.data || (isEmpty && query.isFetching)) state = 'loading';
  else if (series === null) state = 'unknown';
  else if (isEmpty) state = 'empty';

  const loadBefore = () => void query.fetchPreviousPage();
  const loadAfter = () => void query.fetchNextPage();
  return {
    state,
    /** 그릴 수 있을 때만 있다. */
    series: state === 'ready' && series ? series : null,
    Chart: chart.data,
    retry: () => {
      if (chart.isError) void chart.refetch();
      if (query.isError || isEmpty) void query.refetch();
    },
    /** 실패한 쪽은 사용자가 다시 시도할 때까지 두고, 겹쳐 조회하지 않는다. */
    loadMore: ({ before, after }: ChartView) => {
      if (query.isFetching) return;
      if (before < NEAR_EDGE && query.hasPreviousPage && !query.isFetchPreviousPageError) {
        loadBefore();
      } else if (after < NEAR_EDGE && query.hasNextPage && !query.isFetchNextPageError) {
        loadAfter();
      }
    },
    failedSide: query.isFetchPreviousPageError
      ? { name: '이전', load: loadBefore }
      : query.isFetchNextPageError && { name: '이후', load: loadAfter },
  };
}
