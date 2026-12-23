import RemoveIcon from '@mui/icons-material/DeleteOutlined';
import ClearIcon from '@mui/icons-material/DeleteSweepOutlined';
import UndoIcon from '@mui/icons-material/UndoOutlined';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import SvgIcon from '@mui/material/SvgIcon';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { type ReactNode, type Ref, useRef } from 'react';
import { flushSync } from 'react-dom';
import type { ChartInterval } from '../schema';
import type { LineTool } from './lineGestures';
import type { LineDrawingState } from './useLineDrawing';
import type { Lines } from './useLines';
import { type ChartState, hasNoChart } from './useStockCandles';

const INTERVALS: [ChartInterval, string][] = [
  ['5m', '5분'],
  ['15m', '15분'],
  ['1h', '1시간'],
  ['4h', '4시간'],
  ['1d', '일봉'],
];

interface ChartToolsProps {
  /** 지금 보이는 봉 */
  interval: ChartInterval;
  state: ChartState;
  onPick: (interval: ChartInterval) => void;
  /** 고른 봉의 버튼 */
  ref: Ref<HTMLButtonElement>;
  lines: Lines;
  drawing: LineDrawingState;
  /** 더 되돌릴 것이 없어 되돌리기 버튼이 막혔다. */
  onUndoneAll: () => void;
}

/** 작성·수정의 차트 위에 있는 도구. */
export function ChartTools(props: ChartToolsProps) {
  const { interval, state, onPick, ref } = props;
  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        rowGap: 0.5,
        p: { xs: 0.5, md: '4px 6px' },
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <ToggleButtonGroup
        exclusive
        aria-label="봉 간격"
        value={interval}
        disabled={hasNoChart(state)}
        // 이미 보이는 봉을 누르면 null이 온다. 그 봉을 고른 것으로 한다.
        onChange={(_, next: ChartInterval | null) => onPick(next ?? interval)}
        sx={{ flex: { xs: '1 0 100%', md: 'none' } }}
      >
        {INTERVALS.map(([value, name]) => (
          <ToggleButton key={value} value={value} ref={value === interval ? ref : undefined}>
            {name}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <DrawTools {...props} />
      <LineTools {...props} />
      <Typography
        variant="caption"
        sx={{
          flex: { xs: '1 0 100%', md: 'none' },
          ml: 'auto',
          p: { xs: '0 8px 4px', md: '0 6px 0 0' },
          color: 'text.secondary',
        }}
      >
        봉과 선은 일지를 저장할 때 함께 저장됩니다
      </Typography>
    </Box>
  );
}

const DRAW_TOOLS: [LineTool, string, ReactNode][] = [
  ['select', '선택', <path key="select" d="M5 3l14 8-6 1.8L10 19z" />],
  [
    'trend',
    '추세선',
    <path key="trend" d="M4.5 17.5a2 2 0 1 0 0 .1M19.5 6.5a2 2 0 1 0 0 .1M6 16L18 8" />,
  ],
  [
    'horizontal',
    '수평선',
    <path key="horizontal" d="M3 12h18M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4" />,
  ],
];

/** 묶음 사이의 세로 선. 좁은 폭에서는 줄이 나뉘므로 없다. */
const divided = {
  pl: { md: 1 },
  ml: { md: 1 },
  borderLeft: { md: 1 },
  borderColor: { md: 'divider' },
};

function DrawTools({ state, drawing }: ChartToolsProps) {
  const { tool, isFull, pick } = drawing;
  return (
    <ToggleButtonGroup
      exclusive
      aria-label="그리기"
      value={state === 'ready' ? tool : null}
      disabled={state !== 'ready'}
      // 고른 도구를 다시 누르면 선택으로 돌아간다.
      onChange={(_, next: LineTool | null) => pick(next ?? 'select')}
      sx={divided}
    >
      {DRAW_TOOLS.map(([value, name, path]) => (
        <ToggleButton
          key={value}
          value={value}
          aria-label={name}
          title={name}
          disabled={state !== 'ready' || (isFull && value !== 'select')}
          sx={{ gap: '5px', width: { xs: 40, md: 'auto' } }}
        >
          <SvgIcon
            sx={{
              fill: 'none',
              stroke: 'currentColor',
              strokeWidth: 1.6,
              strokeLinecap: 'round',
              strokeLinejoin: 'round',
            }}
          >
            {path}
          </SvgIcon>
          <Box component="span" sx={{ display: { xs: 'none', md: 'inline' } }}>
            {name}
          </Box>
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

function LineTools({ state, lines, drawing, onUndoneAll }: ChartToolsProps) {
  const undoRef = useRef<HTMLButtonElement>(null);
  const undo = () => {
    if (!flushSync(lines.undo)) onUndoneAll();
  };
  // 누른 버튼이 막히면 초점을 잃으므로 옆의 버튼으로 옮긴다.
  const drop = (run: () => void) => () => {
    flushSync(run);
    undoRef.current?.focus();
  };
  const buttons = [
    { name: '되돌리기', Icon: UndoIcon, disabled: !lines.canUndo, onClick: undo, ref: undoRef },
    {
      name: '선택한 선 삭제',
      Icon: RemoveIcon,
      disabled: state !== 'ready' || drawing.selected === null,
      onClick: drop(drawing.removeSelected),
    },
    {
      name: '선 모두 지우기',
      Icon: ClearIcon,
      disabled: lines.lines.length === 0,
      onClick: drop(lines.clear),
    },
  ];
  return (
    <Box role="group" aria-label="선 편집" sx={{ display: 'flex', gap: '2px', ...divided }}>
      {buttons.map(({ name, Icon, ...button }) => (
        <IconButton key={name} aria-label={name} title={name} {...button}>
          <Icon />
        </IconButton>
      ))}
    </Box>
  );
}
