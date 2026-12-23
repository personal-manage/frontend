import Box from '@mui/material/Box';
import MuiLink from '@mui/material/Link';
import { formatDateTime } from '@/shared/lib/date';
import type { CandleSeries } from '../api';

/** 봉과 선이 저장됐는지. 작성·수정에만 있다. */
export interface ChartStatus {
  text: string;
  changed: boolean;
}

interface ChartFootProps {
  /** 도구가 있는 틀 안에 있는지 */
  framed: boolean;
  status: ChartStatus | null;
  /** 차트에 보이지 않는 것이 있으면 그 이유 */
  notices: string[];
  /** 이어 받지 못한 쪽 */
  failedSide: string | false;
  onRetry: () => void;
  series: CandleSeries | null;
}

/** 차트 아래의 안내, 출처와 기준 시각, 라이브러리의 저작권 표시. */
export function ChartFoot(props: ChartFootProps) {
  const { framed, status, notices, failedSide, onRetry, series } = props;
  const oneLine = framed ? FRAMED_ONE_LINE : ONE_LINE;
  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        columnGap: 2,
        py: '5px',
        px: framed ? 1.5 : 0,
        borderTop: 1,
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
      {status && (
        <Box sx={{ flex: 'none', ...(status.changed && { color: 'text.primary', fontWeight: 500 }) }}>
          {status.text}
        </Box>
      )}
    </Box>
  );
}

const ONE_LINE = '@media (min-width: 1101px)';
// 저장 상태까지 한 줄에 들어가는 폭이다.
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
