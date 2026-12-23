import Box from '@mui/material/Box';
import MuiLink from '@mui/material/Link';
import { formatDateTime } from '@/shared/lib/date';
import type { CandleSeries } from '../api';

/** 봉과 선이 저장됐는지. 작성·수정에만 있다. */
export interface ChartStatus {
  text: string;
  changed: boolean;
}

interface ChartHintProps {
  /** 지금 고른 도구의 사용법. 차트를 쓸 수 없으면 비어 있다. */
  text: string;
  /** 그리는 중인지 */
  isDrawing: boolean;
  status: ChartStatus | null;
}

/** 차트 바로 아래의 사용법과 저장 상태. */
export function ChartHint({ text, isDrawing, status }: ChartHintProps) {
  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'space-between',
        columnGap: 2,
        px: 1.5,
        pt: '5px',
        borderTop: 1,
        borderColor: 'divider',
        typography: 'caption',
        lineHeight: '20px',
        color: 'text.secondary',
        // 문구가 두세 줄이 되는 폭에서는, 바뀌어도 아래가 밀리지 않게 그만큼 비워 둔다.
        minHeight: { xs: 46, md: 26 },
        '@media (max-width: 359.95px)': { minHeight: 66 },
      }}
    >
      <Box role="status" sx={isDrawing ? { color: 'primary.main', fontWeight: 500 } : undefined}>
        {text}
      </Box>
      {status && (
        <Box sx={{ flex: 'none', ...(status.changed && { color: 'text.primary', fontWeight: 500 }) }}>
          {status.text}
        </Box>
      )}
    </Box>
  );
}

interface ChartFootProps {
  /** 도구가 있는 틀 안에 있는지. 사용법 줄 아래에 이어진다. */
  framed: boolean;
  /** 차트에 보이지 않는 것이 있으면 그 이유 */
  notices: string[];
  /** 이어 받지 못한 쪽 */
  failedSide: string | false;
  onRetry: () => void;
  series: CandleSeries | null;
}

/** 차트 아래의 안내, 출처와 기준 시각, 라이브러리의 저작권 표시. */
export function ChartFoot(props: ChartFootProps) {
  const { framed, notices, failedSide, onRetry, series } = props;
  const oneLine = framed ? FRAMED_ONE_LINE : ONE_LINE;
  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        columnGap: 2,
        pb: '5px',
        ...(framed ? { px: 1.5 } : { pt: '5px', borderTop: 1 }),
        borderColor: 'divider',
        typography: 'caption',
        lineHeight: '20px',
        color: 'text.secondary',
        [oneLine]: { flexWrap: 'nowrap' },
      }}
    >
      {/* 한 줄에 함께 들어가지 않는 폭에서는, 안내가 생겨도 아래가 밀리지 않게 줄을 비워 둔다. */}
      <Box
        sx={{
          flex: '1 1 0',
          minWidth: 0,
          minHeight: 20,
          [oneLine]: { flex: '0 1 auto', ...(!framed && { '&:empty': { display: 'none' } }) },
        }}
      >
        {notices.join(' · ')}
        {failedSide && (
          <>
            {notices.length > 0 && ' · '}
            {failedSide} 봉을 불러오지 못했습니다{' '}
            <MuiLink component="button" type="button" onClick={onRetry} sx={{ font: 'inherit' }}>
              다시 시도
            </MuiLink>
          </>
        )}
      </Box>
      <Source series={series} oneLine={oneLine} />
    </Box>
  );
}

const ONE_LINE = '@media (min-width: 1101px)';
// 틀 안은 안내와 출처가 한 줄에 들어가는 폭이 더 넓다.
const FRAMED_ONE_LINE = '@media (min-width: 1200px)';

function Source({ series, oneLine }: Pick<ChartFootProps, 'series'> & { oneLine: string }) {
  return (
    <Box sx={{ order: 1, flex: '0 0 100%', [oneLine]: { order: 0, flex: 'none' } }}>
      {/* 봉을 받기 전에도 좁은 화면의 한 줄을 비워 둔다. */}
      <Box
        component="span"
        sx={{ display: 'block', minHeight: 20, mr: 1.5, [oneLine]: { display: 'inline' } }}
      >
        {series?.source}
        {series?.asOf && ` · ${formatDateTime(series.asOf)} 기준`}
      </Box>
      <MuiLink href="https://www.tradingview.com/" target="_blank" rel="noreferrer">
        TradingView Lightweight Charts™
      </MuiLink>{' '}
      Copyright (c) 2025 TradingView, Inc.
    </Box>
  );
}
