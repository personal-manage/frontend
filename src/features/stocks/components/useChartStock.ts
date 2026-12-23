import { useInfiniteQuery } from '@tanstack/react-query';
import { type FocusEvent, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { type Control, type UseFormReturn, useFormState, useWatch } from 'react-hook-form';
import { candlesQuery } from '../api';
import {
  type ChartInterval,
  type ChartStock,
  drawableLines,
  isSameCode,
  type JournalFormValues,
  type JournalStock,
  tradeTimes,
} from '../schema';
import { useReceivedStock } from './useReceivedStock';

interface ChartStockOptions {
  index: number;
  form: UseFormReturn<JournalFormValues>;
  /** 수정할 때 받은 종목. 작성할 때는 비어 있다. */
  saved: JournalStock[];
  /** 종목코드가 바뀌어 봉과 선을 통째로 바꾼다. */
  onReplace: () => void;
}

/**
 * 폼에서 차트에 보일 종목. 종목코드와 일시는 입력란을 벗어날 때의 값을 쓴다.
 * 넣는 도중의 값으로 조회하거나 묻지 않기 위해서다.
 */
export function useChartStock(options: ChartStockOptions) {
  const { index, form } = options;
  const { control, getValues } = form;
  const name = `stocks.${index}` as const;
  const [typedCode, chart_interval] = useWatch({
    control,
    name: [`${name}.stock_code`, `${name}.chart_interval`],
  });
  const chart_lines = useDrawnLines(control, index);
  const { owner, isFilled, changeOwner } = useChartOwner(options);
  const [shown, setShown] = useState(() => read(getValues(name), owner));
  const afterPress = useAfterPress();

  const show = (code: string) => {
    const next = read(getValues(name), code);
    afterPress(() => setShown((now) => (isSameShown(now, next) ? now : next)));
  };
  const change = () => {
    const code = getValues(`${name}.stock_code`).trim();
    changeOwner(code);
    show(code);
  };
  const { ask, codeDialog } = useCodeDialog({ index, form, owner, onConfirm: change });
  /** 입력란을 벗어날 때 부른다. 먼저 물어야 하면 false를 돌려준다. */
  const leave = () => {
    const { stock_code, chart_lines: lines } = getValues(name);
    const isKept = !stock_code.trim() || isSameCode(stock_code, owner);
    if (!isKept && lines.length > 0 && !isFilled) {
      ask(lines.length);
      return false;
    }
    if (isKept) show(owner);
    else change();
    return true;
  };

  const stock: ChartStock = { ...shown, chart_interval, chart_lines, stock_name: null };
  const stockName = useStockName(stock, control, index);
  return {
    stock: { ...stock, stock_name: stockName ?? null },
    /** 찾은 이름. 찾지 못했으면 null, 아직 모르면 undefined다. */
    stockName: isSameCode(typedCode, shown.stock_code) ? stockName : undefined,
    leave,
    leaveTimes: (event: FocusEvent) => {
      if (!staysInside(event)) leave();
    },
    codeDialog,
  };
}

/** 차트에 그릴 선. 선이 그대로면 같은 배열이라 차트가 다시 그리지 않는다. */
function useDrawnLines(control: Control<JournalFormValues>, index: number) {
  const name = `stocks.${index}` as const;
  const [received, chart_lines, chart_editable] = useWatch({
    control,
    name: [`${name}.received`, `${name}.chart_lines`, `${name}.chart_editable`],
  });
  return drawableLines({ received, chart_lines, chart_editable });
}

/** 봉과 선이 어느 종목의 것인지. 종목코드를 비워도 남아 있어 다시 넣으면 이어진다. */
function useChartOwner({ index, form, saved, onReplace }: ChartStockOptions) {
  const { getValues, setValue, clearErrors } = form;
  const name = `stocks.${index}` as const;
  const [owner, setOwner] = useState(() => getValues(`${name}.stock_code`).trim());
  // 종목코드를 바꿔 1년이 지난 종목의 봉과 선을 채웠으면, 그 전에 고른 봉
  const [replaced, setReplaced] = useState<{ interval: ChartInterval | null } | null>(null);
  return {
    owner,
    /** 채운 선은 그 종목코드를 넣으면 다시 나오므로, 지울 때 묻지 않는다. */
    isFilled: replaced !== null,
    changeOwner: (code: string) => {
      // 1년이 지난 종목은 봉과 선이 저장된 것과 같아야 저장된다.
      const locked = saved.find((one) => !one.chart_editable && isSameCode(one.stock_code, code));
      const [picked, editable] = getValues([`${name}.chart_interval`, `${name}.chart_editable`]);
      const interval = replaced ? replaced.interval : editable ? picked : null;
      const dirty = { shouldDirty: true };
      setValue(`${name}.chart_interval`, locked ? locked.chart_interval : interval, dirty);
      setValue(`${name}.chart_lines`, locked?.chart_lines ?? [], dirty);
      setValue(`${name}.chart_editable`, !locked, dirty);
      // 앞 종목의 봉과 선이 거부된 것은 새 종목과 관계없다.
      clearErrors([`${name}.chart_interval`, `${name}.chart_lines`, `${name}.chart_editable`]);
      onReplace();
      setReplaced(locked ? { interval } : null);
      setOwner(code);
    },
  };
}

interface CodeDialogOptions extends Pick<ChartStockOptions, 'index' | 'form'> {
  owner: string;
  onConfirm: () => void;
}

/** 종목코드를 바꾸면 선이 지워진다고 묻는 창. 답하면 입력란으로 돌아간다. */
function useCodeDialog({ index, form, owner, onConfirm }: CodeDialogOptions) {
  const { control, getValues, setValue, setFocus, trigger } = form;
  const { isSubmitted } = useFormState({ control });
  const name = `stocks.${index}.stock_code` as const;
  // 창이 닫히는 동안 문구가 바뀌지 않게 수를 남겨 둔다.
  const [asking, setAsking] = useState({ open: false, count: 0 });
  const answer = (run: () => void) => {
    flushSync(() => {
      setAsking(({ count }) => ({ open: false, count }));
      run();
    });
    setFocus(name);
  };
  const cancel = () => {
    setValue(name, owner, { shouldDirty: true });
    // 바꾼 코드가 다른 종목과 같았으면 그쪽의 오류도 없어져야 한다.
    if (isSubmitted) {
      void trigger(getValues('stocks').map((_, i) => `stocks.${i}.stock_code` as const));
    }
  };
  return {
    ask: (count: number) => setAsking({ open: true, count }),
    codeDialog: {
      open: asking.open,
      title: '종목코드를 바꿀까요?',
      text: `그린 선 ${asking.count}개를 지웁니다.`,
      confirmText: '바꾸기',
      cancelText: '취소',
      onConfirm: () => answer(onConfirm),
      onCancel: () => answer(cancel),
    },
  };
}

/** 봉 응답에서 찾은 이름. 봉을 바꾸는 동안에도 같은 종목이면 남긴다. */
function useStockName(stock: ChartStock, control: Control<JournalFormValues>, index: number) {
  const { stock_code: code } = stock;
  const received = useReceivedStock(control, index)?.stock_name;
  // 조회는 차트가 화면에 가까워질 때 한다. 여기서는 그 결과를 읽기만 한다.
  const { data } = useInfiniteQuery({ ...candlesQuery(stock), enabled: false });
  const [known, setKnown] = useState<{ code: string; name: string | null }>();
  if (data !== undefined) {
    const name = data?.stockName ?? null;
    if (known?.code !== code || known.name !== name) setKnown({ code, name });
  }
  if (received) return received;
  return known?.code === code ? known.name : undefined;
}

type Shown = ReturnType<typeof read>;

const read = (stock: JournalFormValues['stocks'][number], owner: string) => ({
  stock_code: stock.stock_code.trim() && owner,
  ...tradeTimes(stock),
});

const isSameShown = (a: Shown, b: Shown) =>
  a.stock_code === b.stock_code && a.bought_at === b.bought_at && a.sold_at === b.sold_at;

/** 일시의 칸 사이나 달력 안에서 옮겨 간 것인지. 아직 고치는 중이다. */
function staysInside({ target, relatedTarget }: FocusEvent) {
  const field = target.closest('[role="group"], [role="dialog"]');
  return field !== null && field.contains(relatedTarget);
}

/**
 * 다른 곳을 눌러 벗어났으면 손을 뗀 뒤에 한다.
 * 누르는 사이에 차트의 높이가 바뀌면 아래의 버튼이 밀려 누른 것이 사라진다.
 * `:active`는 터치에서 손을 뗀 뒤에도 남을 수 있어 쓰지 않는다.
 */
function useAfterPress() {
  const pressedRef = useRef(false);
  const waitingRef = useRef<() => void>(undefined);
  useEffect(() => {
    const stop = new AbortController();
    const options = { signal: stop.signal, capture: true };
    const press = () => (pressedRef.current = true);
    const release = () => {
      pressedRef.current = false;
      // 터치는 손을 뗀 다음에 click까지 한꺼번에 오므로, 그것이 끝난 뒤에 한다.
      setTimeout(() => {
        waitingRef.current?.();
        waitingRef.current = undefined;
      });
    };
    document.addEventListener('pointerdown', press, options);
    for (const type of ['pointerup', 'pointercancel', 'contextmenu']) {
      document.addEventListener(type, release, options);
    }
    return () => stop.abort();
  }, []);
  return (run: () => void) => {
    if (pressedRef.current) waitingRef.current = run;
    else setTimeout(run);
  };
}
