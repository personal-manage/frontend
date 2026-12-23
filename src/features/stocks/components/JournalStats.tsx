import InfoIcon from '@mui/icons-material/InfoOutlined';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import type { Journal } from '../schema';
import { sevenColumns } from './columns';
import { Pnl } from './Pnl';
import { Section } from './Section';

export function JournalStats({ journal }: { journal: Journal }) {
  const { stocks, total_realized_pnl: total, currency_code: currency } = journal;
  const missing = stocks.filter((stock) => stock.realized_pnl === null).length;
  const count = (plan: boolean | null) =>
    stocks.filter((stock) => stock.plan_followed === plan).length;
  const unrated = count(null);
  const ratedNote = unrated > 0 && `평가한 ${stocks.length - unrated}개 종목 중`;

  return (
    <Section title="통계" sx={{ borderTop: 0, pt: 3.5 }}>
      <Box
        component="dl"
        sx={{
          display: { xs: 'block', md: 'grid' },
          gridTemplateColumns: sevenColumns,
          gap: 1.5,
          m: 0,
        }}
      >
        <Figure
          name={`최종 실현손익 (${currency})`}
          note={total !== null && missing > 0 && `${stocks.length}개 종목 중 ${missing}개 미입력`}
        >
          <Pnl value={total} currency={currency} />
        </Figure>
        <Figure name="계획 준수" note={ratedNote}>
          {count(true)}개
        </Figure>
        <Figure name="계획 미준수" note={ratedNote}>
          {count(false)}개
        </Figure>
      </Box>
      {unrated > 0 && <UnratedNote count={unrated} />}
    </Section>
  );
}

function UnratedNote({ count }: { count: number }) {
  return (
    <Typography
      variant="body2"
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 0.75,
        mt: 1.5,
        fontWeight: 400,
        color: 'text.secondary',
      }}
    >
      <InfoIcon fontSize="small" />
      미평가 {count}개 종목은 준수와 미준수 개수에 넣지 않았습니다.
    </Typography>
  );
}

function Figure({
  name,
  note,
  children,
}: {
  name: string;
  note: string | false;
  children: ReactNode;
}) {
  const small = { m: 0, typography: 'body2', fontWeight: 400, color: 'text.secondary' };

  return (
    <Box
      sx={{
        gridColumn: 'span 2',
        '&:last-of-type': { gridColumn: '5 / -1' },
        display: { xs: 'grid', md: 'block' },
        gridTemplateColumns: 'auto minmax(0, 1fr)',
        columnGap: 1.5,
        alignItems: 'baseline',
        py: { xs: 1, md: 0 },
        borderBottomStyle: 'solid',
        borderBottomWidth: { xs: 1, md: 0 },
        borderColor: 'divider',
      }}
    >
      <Box component="dt" sx={small}>
        {name}
      </Box>
      <Box
        component="dd"
        sx={{
          m: 0,
          typography: 'h4',
          fontVariantNumeric: 'tabular-nums',
          textAlign: { xs: 'right', md: 'left' },
          '& span': { fontWeight: 600 },
        }}
      >
        {children}
      </Box>
      {note && (
        <Box component="dd" sx={{ ...small, gridColumn: '1 / -1' }}>
          {note}
        </Box>
      )}
    </Box>
  );
}
