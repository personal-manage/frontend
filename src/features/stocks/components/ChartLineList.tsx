import AddIcon from '@mui/icons-material/Add';
import OpenIcon from '@mui/icons-material/ExpandMore';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { type Ref, type RefObject, useId, useImperativeHandle, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { type Control, useController, useFormState } from 'react-hook-form';
import {
  type ChartInterval,
  type JournalFormValues,
  LINE_FIELDS,
  type LineField,
  type LineFormValues,
  MAX_LINES,
} from '../schema';
import { ChartLineRow, type FocusTarget } from './ChartLineRow';
import { type Lines, NEW_LINES } from './useLines';
import { type ChartState, hasNoChart } from './useStockCandles';
import { visuallyHidden } from './visuallyHidden';

interface ChartLineListProps {
  index: number;
  control: Control<JournalFormValues>;
  lines: Lines;
  /** 지금 보이는 봉 */
  interval: ChartInterval;
  state: ChartState;
  /** 목록을 펴고 접는 버튼 */
  toggleRef: RefObject<HTMLButtonElement | null>;
}

/** 선의 값을 넣고 고치는 목록. 차트를 볼 수 없거나 키보드로 쓸 때도 선을 다룰 수 있다. */
export function ChartLineList(props: ChartLineListProps) {
  const { index, control, lines, state, toggleRef } = props;
  const id = useId();
  const { field } = useController({ control, name: `stocks.${index}.chart_lines` });
  const { errorOf, wrong, findWrong } = useLineErrors(control, index, lines.lines.length);
  const { opened, setOpened, attach, focus } = useRowFocus(wrong, toggleRef);
  const isOpen = opened === 'open';
  const { add, remove } = lineActions(props, focus);
  useImperativeHandle(field.ref as Ref<FocusTarget>, () => ({
    // 저장할 때 틀린 값이 있으면 목록을 펴고 그 입력란으로 간다.
    focus: () => {
      const [first] = findWrong();
      if (first) flushSync(() => setOpened('open'));
      focus(first, first?.replace(/\..*/, '.remove'));
    },
  }));

  return (
    <Box sx={{ px: { xs: 1, md: 1.5 }, py: 0.5, borderTop: 1, borderColor: 'divider' }}>
      <ToggleList
        ref={toggleRef}
        {...{ id, isOpen }}
        count={lines.lines.length}
        isWrong={wrong.length > 0}
        onClick={() => setOpened(isOpen ? 'closed' : 'open')}
      />
      {/* 접어도 덜 넣은 일시가 남게 숨기기만 한다. */}
      <div id={id} hidden={!isOpen}>
        {opened !== 'never' &&
          lines.lines.map((line, at) => (
            <ChartLineRow
              key={lines.ids[at]}
              order={at + 1}
              line={line}
              errorOf={(name) => errorOf(at, name)}
              onEdit={(name, next) => lines.edit(at, name, next)}
              onLeave={lines.finishEdit}
              onRemove={() => remove(at)}
              attach={(name) => attach(`${at}.${name}`)}
            />
          ))}
        <AddButtons count={lines.lines.length} state={state} onAdd={add} />
      </div>
      <Box role="status" sx={visuallyHidden}>
        {lines.spoken}
      </Box>
    </Box>
  );
}

interface ToggleListProps {
  /** 펴고 접는 목록의 id */
  id: string;
  isOpen: boolean;
  count: number;
  isWrong: boolean;
  onClick: () => void;
  ref: Ref<HTMLButtonElement>;
}

function ToggleList({ id, isOpen, count, isWrong, onClick, ref }: ToggleListProps) {
  return (
    <Button
      ref={ref}
      size="small"
      color={isWrong ? 'error' : 'inherit'}
      endIcon={<OpenIcon sx={{ transform: isOpen ? 'rotate(180deg)' : undefined }} />}
      aria-expanded={isOpen}
      aria-controls={id}
      onClick={onClick}
      sx={{ ml: -1.25 }}
    >
      선 목록 {count}개
    </Button>
  );
}

/** 추가하면 새 선의 첫 입력란으로, 삭제하면 다음 선의 삭제 버튼으로 초점을 옮긴다. */
function lineActions(
  { lines, interval }: Pick<ChartLineListProps, 'lines' | 'interval'>,
  focus: (...keys: string[]) => void,
) {
  return {
    add: (type: LineFormValues['type']) => {
      const at = lines.lines.length;
      flushSync(() => lines.add(NEW_LINES[type], interval));
      focus(type === 'horizontal' ? `${at}.price` : `${at}.points.0.time`);
    },
    remove: (at: number) => {
      flushSync(() => lines.remove(at));
      focus(`${at}.remove`);
    },
  };
}

/** 선의 오류. `wrong`은 오류가 있는 `<순서>.<입력란>`을 화면에 놓인 순서로 모은 것이다. */
function useLineErrors(control: Control<JournalFormValues>, index: number, count: number) {
  const name = `stocks.${index}.chart_lines` as const;
  const formState = useFormState({ control, name });
  const read = (line: number, field: LineField, from?: typeof formState) =>
    control.getFieldState(`${name}.${line}.${field}`, from).error?.message;
  const find = (from?: typeof formState) =>
    Array.from({ length: count }, (_, line) =>
      LINE_FIELDS.filter((field) => read(line, field, from) !== undefined).map(
        (field) => `${line}.${field}`,
      ),
    ).flat();
  return {
    errorOf: (line: number, field: LineField) => read(line, field, formState),
    wrong: find(formState),
    /** 아직 그려지지 않은 오류까지 찾는다. */
    findWrong: () => find(),
  };
}

/** 목록이 펴져 있는지와 초점을 옮길 수 있는 곳. 새 오류가 생기면 편다. */
function useRowFocus(wrong: string[], toggleRef: ChartLineListProps['toggleRef']) {
  const [opened, setOpened] = useState<'never' | 'open' | 'closed'>('never');
  const [seen, setSeen] = useState('');
  const now = wrong.join();
  if (now !== seen) {
    setSeen(now);
    if (now) setOpened('open');
  }
  const targetsRef = useRef(new Map<string, NonNullable<FocusTarget>>());
  return {
    opened,
    setOpened,
    attach: (key: string) => (target: FocusTarget) => {
      if (target) targetsRef.current.set(key, target);
      else targetsRef.current.delete(key);
    },
    /** 앞의 것부터 있는 곳으로 옮기고, 모두 없으면 "선 목록" 버튼으로 옮긴다. */
    focus: (...keys: (string | undefined)[]) => {
      const found = keys.find((key) => key !== undefined && targetsRef.current.has(key));
      (found === undefined ? toggleRef.current : targetsRef.current.get(found))?.focus();
    },
  };
}

interface AddButtonsProps {
  count: number;
  state: ChartState;
  onAdd: (type: LineFormValues['type']) => void;
}

function AddButtons({ count, state, onAdd }: AddButtonsProps) {
  const id = useId();
  let reason = '';
  if (state === 'none') reason = '종목코드를 입력하면 선을 추가할 수 있습니다';
  else if (hasNoChart(state)) reason = '차트를 볼 수 없는 종목코드에는 선을 추가할 수 없습니다';
  else if (count >= MAX_LINES) reason = `선은 ${MAX_LINES}개까지 넣을 수 있습니다`;
  const common = {
    size: 'small',
    variant: 'outlined',
    startIcon: <AddIcon />,
    disabled: reason !== '',
    'aria-describedby': reason ? id : undefined,
  } as const;
  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 1,
        py: 1.5,
        borderTop: 1,
        borderColor: 'divider',
      }}
    >
      <Button {...common} onClick={() => onAdd('horizontal')}>
        수평선 추가
      </Button>
      <Button {...common} onClick={() => onAdd('trend')}>
        추세선 추가
      </Button>
      {reason && (
        <Typography id={id} variant="caption" sx={{ color: 'text.secondary' }}>
          {reason}
        </Typography>
      )}
    </Box>
  );
}
