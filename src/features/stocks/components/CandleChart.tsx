import Box from '@mui/material/Box';
import { type Theme, useTheme } from '@mui/material/styles';
import {
  CandlestickSeries,
  type ChartOptions,
  createChart,
  createSeriesMarkers,
  CrosshairMode,
  type DeepPartial,
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
  type SeriesMarker,
  TickMarkType,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import { type Ref, useEffect, useEffectEvent, useImperativeHandle, useRef } from 'react';
import { formatAmount } from '@/shared/lib/money';
import type { CandleSeries } from '../api';
import {
  type Candle,
  type ChartInterval,
  type ChartLine,
  type ChartStock,
  stockTitle,
  type TradeTimes,
} from '../schema';
import {
  type ChartRange,
  type ChartView,
  candleTime,
  describeChart,
  firstRange,
  keptRange,
  pannedRange,
  placeLines,
  toView,
  tradeCandles,
  type TradeMarks,
  zoomedRange,
} from './candles';
import { ChartLines } from './chartLines';
import type { Spot } from './lineEdits';
import { type LineDrawing, type LineEvents, LineGestures } from './lineGestures';

export interface ChartHandle {
  /** 보이는 폭의 절반만큼 앞(-1)이나 뒤(1)로 옮긴다. */
  pan: (direction: -1 | 1) => void;
  zoom: (factor: number) => void;
}

interface ChartEvents {
  onView: (view: ChartView) => void;
  /** 가리킨 봉. 차트에서 벗어나면 null이다. */
  onHover: (candle: Candle | null) => void;
  onOutside: (count: number) => void;
}

interface CandleChartProps extends ChartEvents {
  series: CandleSeries;
  stock: ChartStock;
  /** 앞서 보던 구간. 화면에서 멀어져 없앴다가 다시 그릴 때 쓴다. */
  view: ChartView | null;
  /** 작성·수정에만 있다. 없으면 선을 고르거나 그릴 수 없다. */
  drawing?: ChartDrawing;
  ref: Ref<ChartHandle>;
}
export type ChartDrawing = LineDrawing & LineEvents;

export function CandleChart(props: CandleChartProps) {
  const { series, stock, drawing, ref } = props;
  const { boxRef, chartRef } = useChart(props);
  const lastView = useEffectEvent(() => props.view);

  // 폼에서는 다시 그릴 때마다 종목이 새 객체일 수 있어, 바뀐 것을 값마다 따로 본다.
  const { bought_at, sold_at, chart_lines: lines } = stock;
  useEffect(() => {
    chartRef.current?.show(series, { bought_at, sold_at }, lastView());
  }, [chartRef, series, bought_at, sold_at]);
  useEffect(() => {
    chartRef.current?.showLines(series, lines);
  }, [chartRef, series, lines]);
  const { tool = 'select', start = null, selected = null, round = '' } = drawing ?? {};
  useEffect(() => {
    chartRef.current?.showDrawing({ tool, start, selected, round });
  }, [chartRef, tool, start, selected, round]);

  useImperativeHandle(ref, () => ({
    pan: (direction) => chartRef.current?.move((...now) => pannedRange(...now, direction)),
    zoom: (factor) => chartRef.current?.move((...now) => zoomedRange(...now, factor)),
  }));

  const label = describeChart(series, stockTitle(stock), stock.chart_lines.length);
  const cursor = tool === 'select' ? undefined : 'crosshair';
  return <Box ref={boxRef} role="img" aria-label={label} sx={{ height: '100%', cursor }} />;
}

/** 차트를 만들고 없앤다. 봉과 선은 위의 effect들이 넣는다. */
function useChart({ series: { interval }, drawing, ...props }: CandleChartProps) {
  const theme = useTheme();
  const boxRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<ReturnType<typeof drawChart>>(null);
  const onView = useEffectEvent((view: ChartView) => props.onView(view));
  const onHover = useEffectEvent((candle: Candle | null) => props.onHover(candle));
  const onOutside = useEffectEvent((count: number) => props.onOutside(count));
  const onPress = useEffectEvent(() => drawing?.onPress());
  const onTap = useEffectEvent((...tap: Parameters<LineEvents['onTap']>) => drawing?.onTap(...tap));
  const onMove = useEffectEvent((...to: Parameters<LineEvents['onMove']>) => drawing?.onMove(...to));

  const isEditable = drawing !== undefined;
  useEffect(() => {
    if (!boxRef.current) return;
    const chart = drawChart(boxRef.current, theme, interval, {
      onView: (view) => onView(view),
      onHover: (candle) => onHover(candle),
      onOutside: (count) => onOutside(count),
      line: isEditable && {
        onPress: () => onPress(),
        onTap: (...tap) => onTap(...tap),
        onMove: (...to) => onMove(...to),
      },
    });
    chartRef.current = chart;
    // 가리킨 채 멀어져 없앤 차트를 다시 그리면 예전 봉의 값이 남아 있다.
    onHover(null);
    return () => {
      chart.remove();
      chartRef.current = null;
    };
  }, [theme, interval, isEditable]);
  return { boxRef, chartRef };
}

interface DrawEvents extends ChartEvents {
  line: LineEvents | false;
}

/** 빈 차트와, 그 위에 놓을 매수·매도 표시와 선. */
function createParts(box: HTMLElement, theme: Theme, interval: ChartInterval, events: DrawEvents) {
  const { primary, background } = theme.palette;
  const chart = createChart(box, chartOptions(theme, interval));
  const series = chart.addSeries(CandlestickSeries, seriesOptions(theme));
  const colors = { line: primary.main, label: primary.contrastText, surface: background.paper };
  const layer = new ChartLines(colors, events.onOutside);
  series.attachPrimitive(layer);
  // 기본값은 십자선이 종가에 붙어, 누를 자리의 가격과 다르게 보인다.
  if (events.line) chart.applyOptions({ crosshair: { mode: CrosshairMode.Normal } });
  // 차트는 이미지로 읽히므로 그 안의 링크에 초점을 두지 않는다. 같은 링크가 출처 줄에 있다.
  for (const link of box.querySelectorAll('a')) link.tabIndex = -1;
  return { chart, series, layer, markers: createSeriesMarkers(series, []) };
}

/** 라이브러리로 차트를 만들고 다룬다. 봉이 늘어도 차트를 다시 만들지 않는다. */
function drawChart(box: HTMLElement, theme: Theme, interval: ChartInterval, events: DrawEvents) {
  const { chart, series, layer, markers } = createParts(box, theme, interval, events);
  const scale = chart.timeScale();
  let candles: Candle[] = [];
  const pane = paneOf(chart, series, () => candles);
  const gestures = events.line && new LineGestures(box, { ...events.line, layer, ...pane });

  const report = (range: ChartRange | null) => {
    const view = range && toView(candles, range);
    if (view) events.onView(view);
  };
  scale.subscribeVisibleLogicalRangeChange(report);
  chart.subscribeCrosshairMove(({ point, logical }: MouseEventParams) =>
    events.onHover((point && candles[Math.round(logical ?? -1)]) ?? null),
  );

  return {
    remove: () => {
      if (gestures) gestures.stop();
      chart.remove();
    },
    move(change: (range: ChartRange, count: number) => ChartRange) {
      const range = scale.getVisibleLogicalRange();
      if (range) scale.setVisibleLogicalRange(change(range, candles.length));
    },
    showLines: (received: CandleSeries, lines: ChartLine[]) => {
      layer.setLines(placeLines(received, lines).placed);
      if (gestures) gestures.show(received, lines);
    },
    showDrawing: (drawing: LineDrawing) => {
      if (gestures) gestures.set(drawing);
    },
    show(received: CandleSeries, times: TradeTimes, view: ChartView | null) {
      const next = received.candles;
      const trades = tradeCandles(received, times);
      const now = scale.getVisibleLogicalRange();
      const seen = now && candles[0] ? { range: now, anchor: candles[0].time } : view;
      const range =
        (seen && keptRange(next, seen)) ?? firstRange(next.length, trades, box.clientWidth);
      // 봉을 바꾸는 동안의 알림은 순서가 아직 밀리지 않은 구간이다.
      scale.unsubscribeVisibleLogicalRangeChange(report);
      candles = next;
      series.setData(next.map((candle) => ({ ...candle, time: candle.time as UTCTimestamp })));
      markers.setMarkers(toMarkers(next, trades, theme.palette.text.primary));
      scale.setVisibleLogicalRange(range);
      scale.subscribeVisibleLogicalRangeChange(report);
      report(range);
    },
  };
}

/** 차트에서 봉이 그려지는 곳. 봉이 없는 자리는 가장 가까운 끝의 봉을 가리킨다. */
function paneOf(chart: IChartApi, series: ISeriesApi<'Candlestick'>, read: () => Candle[]) {
  const within = (value: number, size: number) => Math.min(size - 1, Math.max(0, value));
  return {
    isInside: (x: number, y: number) => {
      const { width, height } = chart.paneSize();
      return x >= 0 && y >= 0 && x < width && y < height;
    },
    spotAt: (x: number, y: number): Spot | null => {
      const { width, height } = chart.paneSize();
      const candles = read();
      const index = chart.timeScale().coordinateToLogical(within(x, width));
      const price = series.coordinateToPrice(within(y, height));
      const candle = index !== null && candles[within(Math.round(index), candles.length)];
      return candle && price !== null ? { time: candle.time, price } : null;
    },
  };
}

function toMarkers(candles: Candle[], trades: TradeMarks, color: string) {
  return trades.flatMap(({ name, found }): SeriesMarker<Time>[] => {
    const candle = typeof found === 'number' ? candles[found] : undefined;
    if (!candle) return [];
    const time = candle.time as UTCTimestamp;
    return name === '매수'
      ? [{ time, color, text: name, position: 'belowBar', shape: 'arrowUp' }]
      : [{ time, color, text: name, position: 'aboveBar', shape: 'arrowDown' }];
  });
}

const axisPrice = (price: number) => formatAmount(`${Math.round(price)}`);

const seriesOptions = ({ palette: { gain, loss } }: Theme) => ({
  upColor: gain,
  borderUpColor: gain,
  wickUpColor: gain,
  downColor: loss,
  borderDownColor: loss,
  wickDownColor: loss,
  priceLineVisible: false,
  lastValueVisible: false,
  priceFormat: { type: 'custom' as const, formatter: axisPrice, minMove: 1 },
});

function chartOptions(
  { palette, typography }: Theme,
  interval: ChartInterval,
): DeepPartial<ChartOptions> {
  const label = (time: Time) => candleTime(Number(time), interval);
  return {
    autoSize: true,
    layout: {
      background: { color: palette.background.paper },
      textColor: palette.text.secondary,
      fontFamily: typography.fontFamily,
      fontSize: 12,
      attributionLogo: true,
    },
    grid: { vertLines: { color: palette.chartGrid }, horzLines: { color: palette.chartGrid } },
    rightPriceScale: { borderColor: palette.divider, entireTextOnly: true, minimumWidth: 68 },
    timeScale: {
      borderColor: palette.divider,
      // 기본값 0.5로는 좁은 화면에 한 번에 받는 봉 500개가 들어가지 않는다.
      minBarSpacing: 0.2,
      timeVisible: interval !== '1d',
      secondsVisible: false,
      tickMarkFormatter: (time: Time, type: TickMarkType) => tickLabel(label(time), type),
    },
    localization: { locale: 'ko-KR', timeFormatter: label },
    // 휠은 페이지를 움직이는 데 쓴다.
    handleScroll: { mouseWheel: false, vertTouchDrag: false },
    handleScale: { mouseWheel: false },
  };
}

function tickLabel(text: string, type: TickMarkType) {
  if (type === TickMarkType.Year) return text.slice(0, 4);
  if (type === TickMarkType.Month) return `${Number(text.slice(5, 7))}월`;
  return type === TickMarkType.DayOfMonth ? text.slice(5, 10) : text.slice(11);
}
