import Box from '@mui/material/Box';
import MuiLink from '@mui/material/Link';
import { formatDateTime } from '@/shared/lib/date';
import type { CandleSeries } from '../api';

interface ChartFootProps {
  /** 차트에 보이지 않는 것이 있으면 그 이유 */
  notices: string[];
  /** 이어 받지 못한 쪽 */
  failedSide: string | false;
  onRetry: () => void;
  series: CandleSeries | null;
}

/** 차트 아래의 안내, 출처와 기준 시각, 라이브러리의 저작권 표시. */
export function ChartFoot({ notices, failedSide, onRetry, series }: ChartFootProps) {
  return (
    <Box
      sx={{
        display: { lg: 'flex' },
        justifyContent: 'space-between',
        columnGap: 2,
        py: '5px',
        borderTop: 1,
        borderColor: 'divider',
        typography: 'caption',
        lineHeight: '20px',
        color: 'text.secondary',
      }}
    >
      {/* 한 줄에 함께 들어가지 않는 폭에서는, 안내가 생겨도 아래가 밀리지 않게 줄을 비워 둔다. */}
      <Box sx={{ minHeight: 20, '&:empty': { display: { lg: 'none' } } }}>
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
      <Box sx={{ flexShrink: 0 }}>
        {/* 봉을 받기 전에도 좁은 화면의 한 줄을 비워 둔다. */}
        <Box component="span" sx={{ display: { xs: 'block', lg: 'inline' }, minHeight: 20, mr: 1.5 }}>
          {series?.source}
          {series?.asOf && ` · ${formatDateTime(series.asOf)} 기준`}
        </Box>
        <MuiLink href="https://www.tradingview.com/" target="_blank" rel="noreferrer">
          TradingView Lightweight Charts™
        </MuiLink>{' '}
        Copyright (c) 2025 TradingView, Inc.
      </Box>
    </Box>
  );
}
