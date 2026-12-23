import Box from '@mui/material/Box';
import { type Ref, useRef, useState } from 'react';
import type { CandleSeries } from '../api';
import { type Candle, chartInterval, type JournalStock } from '../schema';
import type { ChartHandle } from './CandleChart';
import { candleTime, type ChartView, chartNotices, describeMarks } from './candles';
import { ChartBoundary } from './ChartBoundary';
import { ChartFoot } from './ChartFoot';
import { ChartHead } from './ChartHead';
import { ChartMessage } from './ChartMessage';
import { useNear, useStockCandles } from './useStockCandles';
import { visuallyHidden } from './visuallyHidden';

/** 저장된 봉과 선을 보기만 하는 차트. 불러오지 못해도 상세의 나머지는 그대로 보인다. */
export function StockChart({ stock }: { stock: JournalStock }) {
  const { ref, near } = useNear();
  const candles = useStockCandles(stock, near);
  const { series, failedSide } = candles;
  const handleRef = useRef<ChartHandle>(null);
  const look = useChartLook(candles);
  // 누른 버튼이 사라지므로 초점을 차트 구역으로 옮긴다.
  const retry = (run: () => void) => {
    ref.current?.focus();
    run();
  };

  return (
    <Box
      ref={ref}
      role="group"
      aria-label="차트"
      tabIndex={-1}
      sx={{ position: 'relative', borderTop: 1, borderColor: 'divider' }}
    >
      <ChartHead
        interval={chartInterval(stock)}
        candle={series ? (look.hovered ?? look.view?.last) : undefined}
        disabled={!series}
        onPan={(direction) => {
          look.startPan(direction);
          handleRef.current?.pan(direction);
        }}
        onZoom={(factor) => {
          look.startZoom();
          handleRef.current?.zoom(factor);
        }}
      />
      <Stage {...{ stock, candles, near, look, retry, handleRef }} />
      <ChartFoot
        notices={series ? chartNotices(series, stock, look) : []}
        failedSide={failedSide && failedSide.name}
        onRetry={() => failedSide && retry(failedSide.load)}
        series={series}
      />
      {series && <SpokenText stock={stock} series={series} look={look} />}
    </Box>
  );
}

/** 보이는 구간과, 버튼이나 끌기로 움직이는 중인지. */
function useChartLook({ series, loadMore }: ReturnType<typeof useStockCandles>) {
  const [view, setView] = useState<ChartView | null>(null);
  const [hovered, setHovered] = useState<Candle | null>(null);
  const [outside, setOutside] = useState(0);
  const [blocked, setBlocked] = useState<-1 | 1 | null>(null);
  // 처음 보이는 구간은 받은 끝까지라, 사용자가 움직이기 전에는 이어 받지 않는다.
  const [movedBy, setMovedBy] = useState<'pointer' | 'button' | null>(null);
  // 버튼으로 옮긴 뒤의 구간. 차트가 옮긴 다음에 정해야 옮기기 전의 구간을 읽지 않는다.
  const [announced, setAnnounced] = useState<ChartView | null>(null);

  const start = (by: 'pointer' | 'button') => {
    setMovedBy(by);
    setBlocked(null);
  };
  return {
    view,
    hovered,
    outside,
    blocked,
    announced,
    setHovered,
    setOutside,
    changeView: (next: ChartView) => {
      setView(next);
      if (movedBy === 'button') setAnnounced(next);
      if (movedBy) loadMore(next);
    },
    startDrag: () => {
      start('pointer');
      setAnnounced(null);
    },
    startZoom: () => start('button'),
    startPan: (direction: -1 | 1) => {
      start('button');
      if (!view) return;
      const [left, edge] =
        direction < 0 ? [view.before, series?.before] : [view.after, series?.after];
      // 이어 받을 봉이 있으면 아직 끝이 아니다.
      if (left <= 0 && edge !== 'more') setBlocked(direction);
      // 이미 끝이면 구간이 바뀌지 않아 알림이 오지 않는다.
      loadMore(view);
    },
  };
}

interface StageProps {
  stock: JournalStock;
  candles: ReturnType<typeof useStockCandles>;
  near: boolean;
  look: ReturnType<typeof useChartLook>;
  retry: (run: () => void) => void;
  handleRef: Ref<ChartHandle>;
}

/** 차트나 차트를 보이지 못하는 이유. 어느 쪽이든 높이가 같다. */
function Stage({ stock, candles, near, look, retry, handleRef }: StageProps) {
  const { series, state, Chart } = candles;
  const message = (shown: Exclude<typeof state, 'ready'>, run: () => void) => (
    <ChartMessage
      state={shown}
      interval={chartInterval(stock)}
      hasLines={stock.chart_lines.length > 0}
      onRetry={() => retry(run)}
    />
  );
  return (
    <Box
      sx={{ position: 'relative', height: { xs: 280, md: 340 } }}
      onPointerDown={look.startDrag}
    >
      {state !== 'ready' && message(state, candles.retry)}
      {/* 멀어지면 캔버스만 없앤다. 봉과 보던 구간은 남아 있어 돌아오면 그대로 그린다. */}
      {series && near && Chart && (
        <ChartBoundary fallback={(redraw) => message('undrawable', redraw)}>
          <Chart
            ref={handleRef}
            series={series}
            stock={stock}
            view={look.view}
            onView={look.changeView}
            onHover={look.setHovered}
            onOutside={look.setOutside}
          />
        </ChartBoundary>
      )}
    </Box>
  );
}

/** 캔버스는 화면 낭독기가 읽지 못하므로, 표시한 것과 버튼으로 옮긴 구간을 글로 알린다. */
function SpokenText({
  stock,
  series,
  look: { announced, blocked },
}: Pick<StageProps, 'stock' | 'look'> & { series: CandleSeries }) {
  const at = (candle: Candle) => candleTime(candle.time, series.interval);
  return (
    <Box sx={visuallyHidden}>
      {describeMarks(series, stock).join('. ')}
      <div role="status">
        {announced && `${at(announced.first)}부터 ${at(announced.last)}까지 보입니다`}
        {blocked && (blocked < 0 ? '. 왼쪽 끝입니다' : '. 오른쪽 끝입니다')}
      </div>
    </Box>
  );
}
