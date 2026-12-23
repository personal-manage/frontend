import type {
  ISeriesPrimitive,
  ISeriesPrimitiveAxisView,
  Logical,
  PrimitiveHoveredItem,
  SeriesAttachedParameter,
  Time,
} from 'lightweight-charts';
import type { PlacedLine } from './candles';
import type { LinePart } from './lineEdits';

interface LineColors {
  line: string;
  label: string;
  /** 고른 선의 둥근 점 안쪽 */
  surface: string;
}

/** 작성·수정에서만 바뀌는 모양. */
interface Overlay {
  /** 고른 선의 순서 */
  selected: number | null;
  /** 끄는 중인 자리. 고른 선 대신 그린다. */
  moved: PlacedLine | null;
  /** 그리는 중인 선 */
  draft: PlacedLine | null;
  /** 선을 누르면 고를 수 있는지 */
  pickable: boolean;
}

/** 마우스로 가리킨 것으로 보는 거리(px) */
export const REACH = 8;

/** 저장된 선을 봉 위에 그린다. 선 시리즈로 넣으면 봉이 없는 시각이 축에 생기므로 직접 그린다. */
export class ChartLines implements ISeriesPrimitive<Time> {
  readonly #colors: LineColors;
  readonly #onOutside: (count: number) => void;
  #lines: PlacedLine[] = [];
  #overlay: Overlay = { selected: null, moved: null, draft: null, pickable: false };
  #labels: ISeriesPrimitiveAxisView[] = [];
  // 처음 그릴 때는 0이어도 알려, 앞서 있던 차트의 수가 남지 않게 한다.
  #outside = -1;
  #target: SeriesAttachedParameter | undefined;
  readonly #views = [
    {
      zOrder: () => 'top' as const,
      renderer: () => ({ draw: (canvas: Canvas) => canvas.useMediaCoordinateSpace(this.#draw) }),
    },
  ];

  /** `onOutside`는 보이는 가격 범위 밖에 있는 선의 수가 바뀌면 부른다. */
  constructor(colors: LineColors, onOutside: (count: number) => void) {
    this.#colors = colors;
    this.#onOutside = onOutside;
  }

  attached(target: SeriesAttachedParameter) {
    this.#target = target;
  }

  detached() {
    this.#target = undefined;
  }

  paneViews() {
    return this.#views;
  }

  priceAxisViews() {
    return this.#labels;
  }

  /** 누를 수 있는 선 위에서 손 모양을 보인다. */
  hitTest(x: number, y: number): PrimitiveHoveredItem | null {
    if (!this.#overlay.pickable || this.lineAt(x, y, REACH) === null) return null;
    return { externalId: 'line', zOrder: 'top', cursorStyle: 'pointer' };
  }

  setLines(lines: PlacedLine[]) {
    this.#lines = lines;
    this.#refresh();
  }

  setOverlay(change: Partial<Overlay>) {
    this.#overlay = { ...this.#overlay, ...change };
    this.#refresh();
  }

  /** 그 자리에 있는 선의 순서. 겹치면 이미 고른 선, 그다음 나중에 그린 선이다. */
  lineAt(x: number, y: number, reach: number): number | null {
    const near = this.#lines.filter((line) => this.#distance(line, x, y) < reach);
    const found = near.find(({ order }) => order === this.#overlay.selected) ?? near.at(-1);
    return found?.order ?? null;
  }

  /** 고른 선에서 잡은 곳. 잡히지 않는 자리면 null이다. */
  gripAt(x: number, y: number, reach: number, endReach: number): LinePart | null {
    const line = this.#lines.find(({ order }) => order === this.#overlay.selected);
    if (!line) return null;
    if (line.type === 'trend') {
      const [first = Infinity, second = Infinity] = this.#ends(line).map((end) =>
        Math.hypot(end.x - x, end.y - y),
      );
      if (Math.min(first, second) < endReach) return first < second ? 0 : 1;
    }
    return this.#distance(line, x, y) < reach ? 'whole' : null;
  }

  #refresh() {
    this.#labels = this.#shown().flatMap((line) =>
      line.type === 'horizontal'
        ? [
            {
              coordinate: () => this.#y(line.price),
              text: () => line.label,
              textColor: () => this.#colors.label,
              backColor: () => this.#colors.line,
            },
          ]
        : [],
    );
    this.#target?.requestUpdate();
  }

  #shown(): PlacedLine[] {
    const { selected, moved, draft } = this.#overlay;
    const lines = this.#lines.map((line) => (moved && line.order === selected ? moved : line));
    return draft ? [...lines, draft] : lines;
  }

  #y(price: number): number {
    return this.#target?.series.priceToCoordinate(price) ?? -100;
  }

  /** 봉의 순서를 가로 위치로 바꾼다. 라이브러리는 정수만 받으므로 소수는 다음 봉까지의 비율로 잰다. */
  #x(at: number): number {
    const scale = this.#target?.chart.timeScale();
    const index = Math.floor(at);
    const start = scale?.logicalToCoordinate(index as Logical) ?? 0;
    const next = scale?.logicalToCoordinate((index + 1) as Logical) ?? 0;
    return start + (at - index) * (next - start);
  }

  #ends(line: PlacedLine): Dot[] {
    if (line.type === 'trend') {
      return line.points.map(({ at, price }) => ({ x: this.#x(at), y: this.#y(price) }));
    }
    const width = this.#target?.chart.timeScale().width() ?? 0;
    return [0, width].map((x) => ({ x, y: this.#y(line.price) }));
  }

  #distance(line: PlacedLine, x: number, y: number): number {
    const [a, b] = this.#ends(line);
    if (!a || !b) return Infinity;
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const along = ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1);
    const t = Math.min(1, Math.max(0, along));
    return Math.hypot(a.x + t * dx - x, a.y + t * dy - y);
  }

  readonly #draw = ({ context, mediaSize: { height } }: Surface) => {
    const { selected, moved, draft } = this.#overlay;
    let outside = 0;
    for (const line of this.#shown()) {
      const ends = this.#ends(line);
      const isDraft = line === draft;
      const isActive = isDraft || line === moved || line.order === selected;
      const isOut = ends.every(({ y }) => y < 0) || ends.every(({ y }) => y > height);
      if (isOut && !isDraft) outside += 1;
      this.#drawLine(context, ends, isActive, isDraft);
      if (isActive) this.#drawDots(context, line.type === 'trend' ? ends : [middleOf(ends)]);
    }
    if (outside === this.#outside) return;
    this.#outside = outside;
    this.#onOutside(outside);
  };

  #drawLine(context: CanvasRenderingContext2D, ends: Dot[], isActive: boolean, isDashed: boolean) {
    context.strokeStyle = this.#colors.line;
    context.lineWidth = isActive ? 2 : 1.5;
    context.setLineDash(isDashed ? [5, 4] : []);
    context.beginPath();
    for (const { x, y } of ends) context.lineTo(x, y);
    context.stroke();
    context.setLineDash([]);
  }

  /** 잡아서 끌 수 있는 둥근 점. */
  #drawDots(context: CanvasRenderingContext2D, dots: Dot[]) {
    context.fillStyle = this.#colors.surface;
    for (const { x, y } of dots) {
      context.beginPath();
      context.arc(x, y, 4.5, 0, Math.PI * 2);
      context.fill();
      context.stroke();
    }
  }
}

interface Dot {
  x: number;
  y: number;
}
const middleOf = (dots: Dot[]): Dot => ({
  x: dots.reduce((sum, { x }) => sum + x, 0) / dots.length,
  y: dots.reduce((sum, { y }) => sum + y, 0) / dots.length,
});

interface Surface {
  context: CanvasRenderingContext2D;
  mediaSize: { width: number; height: number };
}
interface Canvas {
  useMediaCoordinateSpace: (draw: (surface: Surface) => void) => void;
}
