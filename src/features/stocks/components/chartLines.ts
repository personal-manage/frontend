import type {
  ISeriesPrimitive,
  ISeriesPrimitiveAxisView,
  Logical,
  SeriesAttachedParameter,
  Time,
} from 'lightweight-charts';
import type { PlacedLine } from './candles';

/** 저장된 선을 봉 위에 그린다. 선 시리즈로 넣으면 봉이 없는 시각이 축에 생기므로 직접 그린다. */
export class ChartLines implements ISeriesPrimitive<Time> {
  readonly #color: string;
  readonly #labelColor: string;
  readonly #onOutside: (count: number) => void;
  #lines: PlacedLine[] = [];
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
  constructor(color: string, labelColor: string, onOutside: (count: number) => void) {
    this.#color = color;
    this.#labelColor = labelColor;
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

  setLines(lines: PlacedLine[]) {
    this.#lines = lines;
    this.#labels = lines.flatMap((line) =>
      line.type === 'horizontal'
        ? [
            {
              coordinate: () => this.#y(line.price),
              text: () => line.label,
              textColor: () => this.#labelColor,
              backColor: () => this.#color,
            },
          ]
        : [],
    );
    this.#target?.requestUpdate();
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

  readonly #draw = ({ context, mediaSize: { width, height } }: Surface) => {
    let outside = 0;
    context.strokeStyle = this.#color;
    context.lineWidth = 1.5;
    for (const line of this.#lines) {
      const ends =
        line.type === 'horizontal'
          ? [0, width].map((x) => ({ x, y: this.#y(line.price) }))
          : line.points.map(({ at, price }) => ({ x: this.#x(at), y: this.#y(price) }));
      if (ends.every(({ y }) => y < 0) || ends.every(({ y }) => y > height)) outside += 1;
      context.beginPath();
      for (const { x, y } of ends) context.lineTo(x, y);
      context.stroke();
    }
    if (outside === this.#outside) return;
    this.#outside = outside;
    this.#onOutside(outside);
  };
}

interface Surface {
  context: CanvasRenderingContext2D;
  mediaSize: { width: number; height: number };
}
interface Canvas {
  useMediaCoordinateSpace: (draw: (surface: Surface) => void) => void;
}
