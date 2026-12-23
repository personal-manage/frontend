import AddIcon from '@mui/icons-material/Add';
import LeftIcon from '@mui/icons-material/ChevronLeft';
import RightIcon from '@mui/icons-material/ChevronRight';
import RemoveIcon from '@mui/icons-material/Remove';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import { formatAmount } from '@/shared/lib/money';
import type { Candle, ChartInterval } from '../schema';
import { candleTime } from './candles';

interface ChartHeadProps {
  title: string | null;
  interval: ChartInterval;
  /** 값을 보일 봉 */
  candle: Candle | undefined;
  disabled: boolean;
  onPan: (direction: -1 | 1) => void;
  onZoom: (factor: number) => void;
}

/** 봉 이름, 봉 하나의 값, 이동과 확대 버튼. */
export function ChartHead(props: ChartHeadProps) {
  const { title, interval, candle, disabled, onPan, onZoom } = props;
  const buttons = [
    { name: '이전으로 이동', icon: <LeftIcon />, run: () => onPan(-1) },
    { name: '이후로 이동', icon: <RightIcon />, run: () => onPan(1) },
    { name: '축소', icon: <RemoveIcon />, run: () => onZoom(1.4) },
    { name: '확대', icon: <AddIcon />, run: () => onZoom(0.7) },
  ];
  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: 1.5,
        // 도구가 있는 틀 안에서는 테두리에 붙지 않게 한다.
        ...(title === null && { pl: { xs: 1, md: 1.5 }, pr: { xs: 0.5, md: 0.75 } }),
      }}
    >
      {title && (
        <Typography variant="body2" component="strong" sx={{ fontWeight: 600 }}>
          {title}
        </Typography>
      )}
      <Box
        sx={{
          // 좁은 화면에서는 아래로 내리고, 값이 바뀌어도 차트가 밀리지 않게 두 줄을 비워 둔다.
          order: { xs: 1, md: 0 },
          flex: { xs: '0 0 100%', md: '1 1 0' },
          minHeight: { xs: 40, md: 0 },
        }}
      >
        {candle && <CandleValues interval={interval} candle={candle} />}
      </Box>
      <Box
        role="group"
        aria-label="이동과 확대"
        sx={{ display: 'flex', alignItems: 'center', gap: '2px', minHeight: 36, ml: 'auto' }}
      >
        {buttons.map(({ name, icon, run }) => (
          <IconButton key={name} aria-label={name} title={name} disabled={disabled} onClick={run}>
            {icon}
          </IconButton>
        ))}
      </Box>
    </Box>
  );
}

function CandleValues({ interval, candle }: { interval: ChartInterval; candle: Candle }) {
  const { open, high, low, close } = candle;
  const color = close > open ? 'gain' : close < open ? 'loss' : 'flat';
  const values = { 시가: open, 고가: high, 저가: low, 종가: close };
  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        columnGap: { xs: 1.25, md: 1.75 },
        typography: 'caption',
        color: 'text.secondary',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <span>{candleTime(candle.time, interval)}</span>
      {Object.entries(values).map(([name, value]) => (
        <span key={name}>
          {name}{' '}
          <Box component="b" sx={{ fontWeight: 500, color }}>
            {formatAmount(`${value}`)}
          </Box>
        </span>
      ))}
    </Box>
  );
}
