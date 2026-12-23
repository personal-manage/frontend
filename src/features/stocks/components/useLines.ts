import { useState } from 'react';
import { type UseFormReturn, useFormState, useWatch } from 'react-hook-form';
import {
  type ChartInterval,
  isSameLines,
  type JournalFormValues,
  type LineFormValues,
} from '../schema';

const EMPTY_POINT = { time: '', price: '' };
/** 값을 넣기 전의 선 */
export const NEW_LINES: Record<LineFormValues['type'], LineFormValues> = {
  horizontal: { type: 'horizontal', price: '' },
  trend: { type: 'trend', points: [EMPTY_POINT, EMPTY_POINT] },
};

export type Lines = ReturnType<typeof useLines>;

/** 종목 하나의 선을 바꾸고 한 단계씩 되돌린다. */
export function useLines(index: number, form: UseFormReturn<JournalFormValues>) {
  const { control, getValues, setValue, clearErrors } = form;
  const name = `stocks.${index}` as const;
  const lines = useWatch({ control, name: `${name}.chart_lines` });
  const { isSubmitted } = useFormState({ control });
  const write = (next: LineFormValues[]) => {
    clearErrors([`${name}.chart_interval`, `${name}.chart_editable`]);
    // 저장해 본 뒤에는 다시 검사해, 지운 선의 오류가 옆의 선에 남지 않게 한다.
    setValue(`${name}.chart_lines`, next, { shouldDirty: true, shouldValidate: isSubmitted });
  };
  const { record, ...history } = useLineHistory(lines, write);
  const { ids, nextId, editing } = history;

  return {
    ...history,
    lines,
    clear: () => {
      record({ ids: [], spoken: '선을 모두 지웠습니다' });
      write([]);
    },
    /** 선을 더하고 그 번호를 돌려준다. 봉을 고르지 않았으면 보던 봉을 고른 것으로 한다. */
    add: (line: LineFormValues, shown: ChartInterval) => {
      record({ ids: [...ids, nextId], nextId: nextId + 1 });
      if (getValues(`${name}.chart_interval`) === null) {
        setValue(`${name}.chart_interval`, shown, { shouldDirty: true });
      }
      write([...lines, line]);
      return nextId;
    },
    /** 차트에서 옮긴 선으로 바꾼다. */
    replace: (line: number, next: LineFormValues) => {
      record({ ids });
      write(lines.map((one, at) => (at === line ? next : one)));
    },
    remove: (line: number) => {
      record({ ids: ids.filter((_, at) => at !== line) });
      write(lines.filter((_, at) => at !== line));
    },
    /** `field`는 고치는 입력란이다. 벗어날 때까지 이어 고친 것은 한 단계로 적는다. */
    edit: (line: number, field: string, next: LineFormValues) => {
      const step = `${ids[line]}.${field}`;
      if (step !== editing) record({ ids, editing: step });
      write(lines.map((one, at) => (at === line ? next : one)));
    },
  };
}

interface Rows {
  /** 선마다의 번호. 받은 선에는 없다. */
  ids: number[];
  nextId: number;
  /** 바꾸기 전의 선. 뒤의 것이 최근이다. */
  past: { lines: LineFormValues[]; ids: number[] }[];
  /** 고치는 중인 입력란. 벗어날 때까지가 한 단계다. */
  editing: string | null;
  /** 화면 낭독기에 알릴 결과 */
  spoken: string;
}
const START: Rows = { ids: [], nextId: 0, past: [], editing: null, spoken: '' };

function useLineHistory(lines: LineFormValues[], write: (next: LineFormValues[]) => void) {
  const [{ ids: known, nextId, past, editing, spoken }, setRows] = useState(START);
  const ids = lines.map((_, line) => known[line] ?? -1 - line);
  const before = past.at(-1);

  return {
    ids,
    nextId,
    editing,
    spoken,
    canUndo: past.length > 0,
    /** 선을 바꾸기 전에 지금의 선을 적어 둔다. */
    record: (over: Partial<Rows>) => {
      const now = { lines, ids };
      setRows((rows) => ({
        ...rows,
        past: [...rows.past, now],
        editing: null,
        spoken: '',
        ...over,
      }));
    },
    /** 되돌리고, 더 되돌릴 것이 남았는지 알린다. */
    undo: () => {
      if (!before) return false;
      const left = past.length - 1;
      const spokenNow = `되돌렸습니다. 선 ${before.lines.length}개, 남은 되돌리기 ${left}번`;
      write(before.lines);
      setRows({ ids: before.ids, nextId, past: past.slice(0, -1), editing: null, spoken: spokenNow });
      return left > 0;
    },
    /** 입력란을 벗어났다. 보이는 값이 고치기 전과 같으면 없던 일로 한다. */
    finishEdit: () => {
      if (!editing || !before) return;
      const isSame = isSameLines(before.lines, lines);
      if (isSame) write(before.lines);
      setRows({ ids, nextId, past: isSame ? past.slice(0, -1) : past, editing: null, spoken });
    },
    /** 봉과 선을 통째로 바꿀 때 부른다. 남겨 두면 되돌릴 때 다른 종목의 선이 살아난다. */
    forget: () => setRows({ ...START, nextId }),
  };
}
