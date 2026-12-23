import { type KeyboardEvent, useState } from 'react';
import { flushSync } from 'react-dom';
import { type UseFormReturn, useFormState } from 'react-hook-form';
import { formatPrice } from '@/shared/lib/money';
import {
  type ChartLine,
  type ChartStock,
  chartInterval,
  drawableOrders,
  isSameCode,
  type JournalFormValues,
  type LinePoint,
  MAX_LINES,
} from '../schema';
import { isSameTime, type Spot, toPoint } from './lineEdits';
import type { LineDrawing, LineTool } from './lineGestures';
import type { Lines } from './useLines';
import { useReceivedStock } from './useReceivedStock';

interface LineDrawingOptions {
  index: number;
  form: UseFormReturn<JournalFormValues>;
  stock: ChartStock;
  lines: Lines;
}

export type LineDrawingState = ReturnType<typeof useLineDrawing>;

/** 차트에서 선을 그리고 고르고 옮긴다. 그린 값은 선 목록과 같은 길로 폼에 담는다. */
export function useLineDrawing({ index, form, stock, lines }: LineDrawingOptions) {
  const { control, getValues } = form;
  const received = useReceivedStock(control, index);
  const { submitCount } = useFormState({ control });
  const interval = chartInterval(stock);
  const { stock_code: code } = stock;
  const isFull = lines.lines.length >= MAX_LINES;
  const { state, round, change } = useDrawing(code, `${interval},${submitCount}`, isFull);

  // 차트에 없는 선이 있으면 차트의 순서와 폼의 순서가 다르다.
  const orders = drawableOrders({ received, chart_lines: lines.lines, chart_editable: true });
  const at = state.selected === null ? -1 : lines.ids.indexOf(state.selected);
  const selected = orders.includes(at) ? orders.indexOf(at) : null;
  const { tool, start } = state;
  const drawing: LineDrawing = { tool, start, selected, round };
  // 차트를 눌러 벗어난 입력란에서 종목코드가 바뀌었으면, 보이는 것은 앞 종목의 차트다.
  const isStale = () => !isSameCode(getValues(`stocks.${index}.stock_code`), code);
  const draw = (line: ChartLine) => change({ ...IDLE, selected: lines.add(line, interval) });
  const pick = (next: LineTool) =>
    change({ ...IDLE, tool: next, ...(next !== 'select' && { selected: null }) });

  return {
    ...drawing,
    isFull,
    hint: hintOf(drawing, stock.chart_lines, isFull),
    pick,
    onTap: (spot: Spot, order: number | null) => {
      if (isStale()) return;
      const point = toPoint(spot);
      const pressed = order === null ? undefined : orders[order];
      if (tool === 'select') change({ selected: lines.ids[pressed ?? -1] ?? null });
      else if (tool === 'horizontal') draw({ type: tool, price: point.price });
      else if (!start) change({ start: point });
      else if (!isSameTime(start, point)) draw({ type: tool, points: [start, point] });
    },
    onMove: (order: number, line: ChartLine) => {
      const moved = orders[order];
      if (moved !== undefined && !isStale()) lines.replace(moved, line);
    },
    removeSelected: () => {
      if (selected === null) return;
      lines.remove(at);
      change({ selected: null });
    },
    /** 그리던 것을, 없으면 고른 것을 푼다. */
    cancel: () => (tool === 'select' ? change({ selected: null }) : pick('select')),
  };
}

interface Drawing {
  tool: LineTool;
  start: LinePoint | null;
  /** 고른 선의 번호. 순서는 앞의 선을 지우면 달라진다. */
  selected: number | null;
}
const IDLE = { tool: 'select', start: null } as const;

/**
 * 봉이나 종목이 바뀌거나, 저장을 누르거나, 선을 더 넣을 수 없으면 그리던 것을 버린다.
 * 고른 선은 종목이 바뀔 때만 푼다.
 */
function useDrawing(code: string, step: string, isFull: boolean) {
  const round = `${code},${step}`;
  const [state, setState] = useState<Drawing & { code: string; round: string }>({
    ...IDLE,
    selected: null,
    code,
    round,
  });
  if (state.round !== round || (isFull && state.tool !== 'select')) {
    setState({ ...IDLE, selected: state.code === code ? state.selected : null, code, round });
  }
  const change = (next: Partial<Drawing>) => setState((now) => ({ ...now, ...next }));
  return { state, round, change };
}

function hintOf({ tool, start, selected }: LineDrawing, lines: ChartLine[], isFull: boolean) {
  if (tool === 'horizontal') return '수평선 · 선을 둘 가격을 누르세요. Esc를 누르면 취소합니다';
  if (tool === 'trend') {
    const step = start ? '2/2 · 끝점을' : '1/2 · 시작점을';
    return `추세선 ${step} 누르세요. Esc를 누르면 취소합니다`;
  }
  const full = `선은 ${MAX_LINES}개까지 넣을 수 있습니다`;
  const line = selected === null ? undefined : lines[selected];
  if (line) {
    const name = line.type === 'trend' ? '추세선' : `수평선 ${formatPrice(line.price, 'KRW')}`;
    const how = isFull ? full : '끌어서 옮기고, Delete나 휴지통 버튼으로 지웁니다';
    return `${name} 선택됨 · ${how}`;
  }
  if (isFull) return full;
  return lines.length > 0
    ? '선을 누르면 옮기거나 지울 수 있습니다'
    : '추세선이나 수평선을 골라 차트에 그릴 수 있습니다';
}

/** 차트와 도구 줄의 단축키. 선 목록(`list`)과 거기서 띄운 달력에서 누른 키는 받지 않는다. */
export function handleLineKeys(
  event: KeyboardEvent<HTMLElement>,
  { cancel, removeSelected, tool, selected }: LineDrawingState,
  undo: () => void,
  list: Element | null,
) {
  const { key, ctrlKey, metaKey, shiftKey, altKey, currentTarget } = event;
  const target = event.target as Element;
  if (!currentTarget.contains(target) || list?.contains(target)) return;
  const run = (action: () => void) => {
    event.preventDefault();
    flushSync(action);
    // 초점이 있던 버튼이 막혔으면 차트에서 이어 간다.
    if (target.matches(':disabled')) currentTarget.focus({ preventScroll: true });
  };
  const isCommand = (ctrlKey || metaKey) && !shiftKey && !altKey;
  // 한글 자판이면 z 자리의 글자가 온다.
  if (isCommand && ['z', 'Z', 'ㅋ'].includes(key)) run(undo);
  else if (key === 'Escape' && (tool !== 'select' || selected !== null)) run(cancel);
  else if ((key === 'Delete' || key === 'Backspace') && selected !== null) run(removeSelected);
}
