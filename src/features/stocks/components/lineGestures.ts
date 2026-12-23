import type { CandleSeries } from '../api';
import type { ChartLine, LinePoint } from '../schema';
import { placeLines } from './candles';
import { type ChartLines, REACH } from './chartLines';
import { type LinePart, movedLine, type Spot, toPoint } from './lineEdits';

export type LineTool = 'select' | ChartLine['type'];

/** 지금 그리거나 고른 것. */
export interface LineDrawing {
  tool: LineTool;
  /** 추세선의 첫 점 */
  start: LinePoint | null;
  /** 고른 선. 차트에 넘긴 선 가운데 몇 번째인지다. */
  selected: number | null;
  /** 바뀌면 하던 누르기와 끌기를 버린다. */
  round: string;
}

export interface LineEvents {
  /** 차트를 누르기 시작했다. 고치던 입력란을 벗어나게 한다. */
  onPress: () => void;
  /** 한 번 눌렀다. `order`는 그 자리에 있는 선이다. */
  onTap: (spot: Spot, order: number | null) => void;
  /** 선을 끌어다 놓았다. */
  onMove: (order: number, line: ChartLine) => void;
}

interface Surroundings extends LineEvents {
  layer: ChartLines;
  /** 차트 안의 자리가 가리키는 봉과 가격. 밖이면 가장 가까운 끝이다. */
  spotAt: (x: number, y: number) => Spot | null;
  /** 축을 뺀, 봉이 그려지는 곳인지 */
  isInside: (x: number, y: number) => boolean;
}

interface Press {
  x: number;
  y: number;
  /** 누르기 시작한 때(ms) */
  since: number;
  /** 누른 것으로 보기에는 많이 움직였다. */
  isMoved: boolean;
  /** 고른 선을 잡았으면 */
  grip: Grip | null;
  /** 끌어서 옮긴 선. 끌기 전에는 null이다. */
  next: ChartLine | null;
}
interface Grip {
  order: number;
  line: ChartLine;
  part: LinePart;
  from: Spot;
}

// 누른 것과 끈 것을 가르는 거리(px)
const TAP = 5;
const DRAG = 3;
// 터치에서 길게 누른 것으로 보는 시간(ms)
const LONG = 500;
const END_REACH = 12;
const TOUCH_REACH = 16;

const isTouch = (event: PointerEvent) => event.pointerType === 'touch';

/**
 * 차트 위의 누르기와 끌기를 받는다. 라이브러리의 클릭은 빠른 두 번째를 더블클릭으로 보고
 * 버리므로 직접 받는다. 끄는 동안에는 그림만 옮기고, 놓을 때 한 번 알린다.
 */
export class LineGestures {
  readonly #box: HTMLElement;
  readonly #around: Surroundings;
  readonly #stop = new AbortController();
  #drawing: LineDrawing = { tool: 'select', start: null, selected: null, round: '' };
  #shown: { series: CandleSeries; lines: ChartLine[] } | null = null;
  #press: Press | null = null;
  #hovered: Spot | null = null;

  constructor(box: HTMLElement, around: Surroundings) {
    this.#box = box;
    this.#around = around;
    // 라이브러리보다 먼저 받는다. 손은 차트 밖에서 뗄 수도 있다.
    const early = { signal: this.#stop.signal, capture: true };
    box.addEventListener('pointerdown', this.#down, early);
    box.addEventListener('pointermove', this.#move, early);
    document.addEventListener('pointerup', this.#up, early);
    document.addEventListener('pointercancel', this.#cancel, early);
    for (const type of ['contextmenu', 'lostpointercapture']) {
      box.addEventListener(type, this.#cancel, early);
    }
    for (const type of ['touchstart', 'mousedown']) {
      box.addEventListener(type, this.#hold, { ...early, passive: false });
    }
    document.addEventListener('keydown', this.#escape, early);
    box.addEventListener('pointerleave', this.#leave, { signal: this.#stop.signal });
  }

  stop() {
    this.#stop.abort();
  }

  /** 봉이나 선이 바뀌었다. 이전 봉만 붙었으면 끌던 것을 잇는다. */
  show(series: CandleSeries, lines: ChartLine[]) {
    if (this.#press?.grip && this.#shown?.lines !== lines) this.#cancel();
    this.#shown = { series, lines };
    this.#showMoved();
    this.#showDraft();
  }

  set(drawing: LineDrawing) {
    this.#drawing = drawing;
    this.#cancel();
    const { selected, tool } = drawing;
    this.#around.layer.setOverlay({ selected, pickable: tool === 'select' });
    this.#showDraft();
  }

  readonly #cancel = () => {
    this.#press = null;
    this.#showMoved();
  };

  readonly #down = (event: PointerEvent) => {
    this.#cancel();
    const isLink = event.target instanceof Element && event.target.closest('a');
    if (!event.isPrimary || event.button !== 0 || isLink) return;
    // 터치는 놓을 때 한다. 화면 자판이 닫히며 끄는 도중에 화면이 밀리지 않게 한다.
    if (!isTouch(event)) this.#around.onPress();
    const [x, y] = this.#inBox(event);
    if (!this.#around.isInside(x, y)) return;
    const grip = this.#gripAt(x, y, event);
    const { clientX, clientY, timeStamp: since } = event;
    this.#press = { x: clientX, y: clientY, since, isMoved: false, grip, next: null };
    if (grip) this.#box.setPointerCapture(event.pointerId);
  };

  readonly #move = (event: PointerEvent) => {
    if (this.#press?.grip) return this.#drag(this.#press, this.#press.grip, event);
    if (this.#press && distance(this.#press, event) > TAP) this.#press.isMoved = true;
    if (isTouch(event)) return;
    const [x, y] = this.#inBox(event);
    this.#hovered = this.#around.isInside(x, y) ? this.#around.spotAt(x, y) : null;
    this.#showDraft();
  };

  #drag(press: Press, { line, part, from }: Grip, event: PointerEvent) {
    // 창 밖에서 손을 떼어 놓친 것이다.
    if (event.pointerType === 'mouse' && (event.buttons & 1) === 0) return this.#cancel();
    const to = this.#around.spotAt(...this.#inBox(event));
    if (!this.#shown || !to || (!press.next && distance(press, event) < DRAG)) return;
    // 옮길 수 없는 곳이면 마지막으로 된 자리에 둔다.
    press.next = movedLine(this.#shown.series, line, part, from, to) ?? press.next ?? line;
    this.#showMoved();
  }

  readonly #up = (event: PointerEvent) => {
    if (!this.#press || !event.isPrimary) return;
    const { grip, next, isMoved } = this.#press;
    const { onPress, onMove, onTap, isInside, spotAt, layer } = this.#around;
    const [x, y] = this.#inBox(event);
    // 길게 누르면 라이브러리가 그 자리의 값을 보인다. contextmenu가 오지 않는 휴대폰도 있다.
    const isLong = isTouch(event) && event.timeStamp - this.#press.since > LONG;
    this.#press = null;
    const isTap = !next && !isMoved && !isLong && isInside(x, y);
    if (next || isTap) onPress();
    if (grip && next && JSON.stringify(next) !== JSON.stringify(grip.line)) onMove(grip.order, next);
    this.#showMoved();
    const spot = spotAt(x, y);
    // 고른 선을 다시 누른 것은 그대로 둔다.
    if (isTap && !grip && spot) onTap(spot, layer.lineAt(x, y, isTouch(event) ? TOUCH_REACH : REACH));
  };

  /** 고른 선을 끄는 동안 차트와 페이지가 움직이거나 글이 선택되지 않게 한다. */
  readonly #hold = (event: Event) => {
    if (this.#press?.grip) swallow(event);
  };

  readonly #escape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !this.#press?.next) return;
    swallow(event);
    this.#cancel();
  };

  readonly #leave = () => {
    this.#hovered = null;
    this.#showDraft();
  };

  #inBox({ clientX, clientY }: PointerEvent) {
    const { left, top } = this.#box.getBoundingClientRect();
    return [clientX - left, clientY - top] as const;
  }

  #gripAt(x: number, y: number, event: PointerEvent): Grip | null {
    const { tool, selected: order } = this.#drawing;
    const line = order === null ? undefined : this.#shown?.lines[order];
    if (tool !== 'select' || order === null || !line) return null;
    const [reach, endReach] = isTouch(event) ? [TOUCH_REACH, TOUCH_REACH] : [REACH, END_REACH];
    const part = this.#around.layer.gripAt(x, y, reach, endReach);
    const from = this.#around.spotAt(x, y);
    return part !== null && from ? { order, line, part, from } : null;
  }

  #place(line: ChartLine | null | undefined) {
    return (this.#shown && line && placeLines(this.#shown.series, [line]).placed[0]) ?? null;
  }

  #showMoved() {
    this.#around.layer.setOverlay({ moved: this.#place(this.#press?.next) });
  }

  #showDraft() {
    this.#around.layer.setOverlay({ draft: this.#place(draftOf(this.#drawing, this.#hovered)) });
  }
}

const distance = (press: Press, event: PointerEvent) =>
  Math.hypot(event.clientX - press.x, event.clientY - press.y);

function swallow(event: Event) {
  event.preventDefault();
  event.stopPropagation();
}

/** 그리는 중인 선. 터치처럼 가리킬 수 없으면 첫 점만 있다. */
function draftOf({ tool, start }: LineDrawing, hovered: Spot | null): ChartLine | null {
  const end = hovered && toPoint(hovered);
  if (tool === 'horizontal' && end) return { type: 'horizontal', price: end.price };
  if (tool === 'trend' && start) return { type: 'trend', points: [start, end ?? start] };
  return null;
}
