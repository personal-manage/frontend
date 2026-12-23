import Box from '@mui/material/Box';
import { type KeyboardEvent, type ReactNode, type Ref, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { CandleSeries } from '../api';
import { type Candle, chartInterval, type ChartStock } from '../schema';
import type { ChartDrawing, ChartHandle } from './CandleChart';
import {
  candleTime,
  type ChartView,
  chartNotices,
  describeMarks,
  INTERVAL_NAMES,
} from './candles';
import { ChartBoundary } from './ChartBoundary';
import { ChartFoot, ChartHint, type ChartStatus } from './ChartFoot';
import { ChartHead } from './ChartHead';
import { ChartMessage } from './ChartMessage';
import { type ChartState, hasNoChart, useNear, useStockCandles } from './useStockCandles';
import { visuallyHidden } from './visuallyHidden';

interface StockChartProps {
  stock: ChartStock;
  /** 차트 자리의 높이. 정하지 않으면 상세의 높이다. */
  height?: ChartHeight;
  /** 작성·수정에만 있다. 없으면 저장된 봉과 선을 보기만 한다. */
  editor?: {
    /** 차트 위의 도구 */
    tools: (state: ChartState) => ReactNode;
    status: ChartStatus | null;
    drawing: Omit<ChartDrawing, 'onPress'> & { hint: string };
    /** 차트와 도구의 단축키. 차트가 보일 때만 부른다. */
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
    /** 차트 아래의 선 목록 */
    lineList: (state: ChartState) => ReactNode;
    /** 고른 봉의 데이터가 없을 때 일봉으로 바꾼다. */
    showDaily: () => void;
  };
}
type ChartHeight = Record<'xs' | 'md', number | string>;

/** 종목의 봉과 선. 불러오지 못해도 화면의 나머지는 그대로 보인다. */
export function StockChart({ stock, height = { xs: 280, md: 340 }, editor }: StockChartProps) {
  const { ref, near } = useNear();
  const candles = useStockCandles(stock, near);
  // 누른 버튼이 사라지므로 초점을 차트 구역으로 옮긴다.
  const retry = (run: () => void) => {
    ref.current?.focus();
    run();
  };
  const { stock_code: code, bought_at: bought, sold_at: sold } = stock;

  return (
    <Box
      ref={ref}
      role="group"
      aria-label="차트"
      tabIndex={-1}
      onKeyDown={candles.state === 'ready' ? editor?.onKeyDown : undefined}
      sx={{
        position: 'relative',
        ...(editor ? { border: 1, borderRadius: 1 } : { borderTop: 1 }),
        // border가 색까지 정하므로 뒤에 둔다.
        borderColor: 'divider',
      }}
    >
      {editor?.tools(candles.state)}
      {/* 봉이나 일시가 바뀌면 보던 구간을 버리고 처음 보일 구간부터 다시 보인다. */}
      <ChartBody
        key={[code, chartInterval(stock), bought, sold].join()}
        {...{ stock, candles, near, retry, height, editor }}
        // 고치던 입력란을 벗어난 것이 폼에 담긴 뒤에 누른 것을 처리한다.
        onPress={() => flushSync(() => ref.current?.focus({ preventScroll: true }))}
      />
      {editor?.lineList(candles.state)}
    </Box>
  );
}

interface ChartBodyProps extends Omit<StockChartProps, 'height'> {
  candles: ReturnType<typeof useStockCandles>;
  near: boolean;
  retry: (run: () => void) => void;
  height: ChartHeight;
  /** 차트로 초점을 옮긴다. */
  onPress: () => void;
}

function ChartBody({ stock, candles, near, retry, height, editor, onPress }: ChartBodyProps) {
  const { series, state, failedSide } = candles;
  const handleRef = useRef<ChartHandle>(null);
  const look = useChartLook(candles);
  const interval = chartInterval(stock);
  const stage = { stock, candles, near, look, retry, handleRef, editor, onPress };
  // 종목을 정하기 전에는 차트에 딸린 것 없이 이유만 보인다.
  if (editor && hasNoChart(state)) return <Stage {...stage} height={{ xs: 240, md: 280 }} />;

  return (
    <>
      <ChartHead
        // 도구가 있으면 눌린 버튼이 봉의 이름을 대신한다.
        title={editor ? null : INTERVAL_NAMES[interval]}
        interval={interval}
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
      <Stage {...stage} height={height} />
      {editor && (
        <ChartHint
          text={state === 'ready' ? editor.drawing.hint : ''}
          isDrawing={editor.drawing.tool !== 'select'}
          status={editor.status}
        />
      )}
      <ChartFoot
        framed={Boolean(editor)}
        notices={series ? chartNotices(series, stock, look) : []}
        failedSide={failedSide && failedSide.name}
        onRetry={() => failedSide && retry(failedSide.load)}
        series={series}
      />
      {series && <SpokenText stock={stock} series={series} look={look} />}
    </>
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

interface StageProps extends ChartBodyProps {
  look: ReturnType<typeof useChartLook>;
  handleRef: Ref<ChartHandle>;
}

/** 차트나 차트를 보이지 못하는 이유. 봉을 불러오는 동안에도 높이가 같다. */
function Stage(props: StageProps) {
  const { stock, candles, near, look, retry, handleRef, height, editor, onPress } = props;
  const { series, state, Chart } = candles;
  const message = (shown: Exclude<typeof state, 'ready'>, run: () => void) => (
    <ChartMessage
      state={shown}
      interval={chartInterval(stock)}
      hasLines={stock.chart_lines.length > 0}
      onRetry={() => retry(run)}
      onShowDaily={editor && (() => retry(editor.showDaily))}
    />
  );
  return (
    <Box sx={{ position: 'relative', height }} onPointerDown={look.startDrag}>
      {state !== 'ready' && message(state, candles.retry)}
      {/* 멀어지면 캔버스만 없앤다. 봉과 보던 구간은 남아 있어 돌아오면 그대로 그린다. */}
      {series && near && Chart && (
        <ChartBoundary fallback={(redraw) => message('undrawable', redraw)}>
          <Chart
            ref={handleRef}
            series={series}
            stock={stock}
            view={look.view}
            drawing={editor && { ...editor.drawing, onPress }}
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
