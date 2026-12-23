import ClearIcon from '@mui/icons-material/DeleteSweepOutlined';
import UndoIcon from '@mui/icons-material/UndoOutlined';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { type Ref, useRef } from 'react';
import { flushSync } from 'react-dom';
import type { ChartInterval } from '../schema';
import type { Lines } from './useLines';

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
  disabled: boolean;
  onPick: (interval: ChartInterval) => void;
  /** 고른 봉의 버튼 */
  ref: Ref<HTMLButtonElement>;
  lines: Lines;
  /** 더 되돌릴 것이 없어 되돌리기 버튼이 막혔다. */
  onUndoneAll: () => void;
}

/** 작성·수정의 차트 위에 있는 도구. */
export function ChartTools(props: ChartToolsProps) {
  const { interval, disabled, onPick, ref, lines, onUndoneAll } = props;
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
        disabled={disabled}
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
      <LineTools lines={lines} onUndoneAll={onUndoneAll} />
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

function LineTools({ lines, onUndoneAll }: Pick<ChartToolsProps, 'lines' | 'onUndoneAll'>) {
  const undoRef = useRef<HTMLButtonElement>(null);
  const undo = () => {
    if (!flushSync(lines.undo)) onUndoneAll();
  };
  // 누른 버튼이 막히면 초점을 잃으므로 옆의 버튼으로 옮긴다.
  const clear = () => {
    flushSync(lines.clear);
    undoRef.current?.focus();
  };
  return (
    <Box
      role="group"
      aria-label="선 편집"
      sx={{
        display: 'flex',
        gap: '2px',
        pl: { md: 1 },
        ml: { md: 1 },
        borderLeft: { md: 1 },
        borderColor: { md: 'divider' },
      }}
    >
      <IconButton
        ref={undoRef}
        aria-label="되돌리기"
        title="되돌리기"
        disabled={!lines.canUndo}
        onClick={undo}
      >
        <UndoIcon />
      </IconButton>
      <IconButton
        aria-label="선 모두 지우기"
        title="선 모두 지우기"
        disabled={lines.lines.length === 0}
        onClick={clear}
      >
        <ClearIcon />
      </IconButton>
    </Box>
  );
}
