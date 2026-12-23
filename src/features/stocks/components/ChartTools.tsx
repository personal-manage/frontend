import Box from '@mui/material/Box';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import type { Ref } from 'react';
import type { ChartInterval } from '../schema';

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
}

/** 작성·수정의 차트 위에 있는 도구. */
export function ChartTools({ interval, disabled, onPick, ref }: ChartToolsProps) {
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
