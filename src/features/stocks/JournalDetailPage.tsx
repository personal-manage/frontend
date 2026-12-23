import ArrowBack from '@mui/icons-material/ArrowBack';
import EditIcon from '@mui/icons-material/Edit';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MuiLink from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link, type To, useLocation, useParams } from 'react-router';
import { formatDateTime } from '@/shared/lib/date';
import { Page } from '@/shared/ui/Page';
import { journalQuery } from './api';
import { railColumns, sevenColumns } from './components/columns';
import { JournalNotFound } from './components/JournalNotFound';
import { JournalStats } from './components/JournalStats';
import { Facts, Section } from './components/Section';
import { StockSection, WrittenText } from './components/StockSection';
import { editBlock, type Journal, listAddress, stockTitle, writtenAt } from './schema';

export function JournalDetailPage() {
  const { journalId = '' } = useParams();
  const { data: journal } = useSuspenseQuery(journalQuery(journalId));
  const { state } = useLocation();

  if (!journal) return <JournalNotFound />;

  const blocked = editBlock(journal);
  return (
    <Page
      back={<ListLink to={listAddress(state)} />}
      actions={
        blocked ? (
          <Typography variant="body2" sx={{ fontWeight: 400, color: 'text.secondary' }}>
            {blocked}
          </Typography>
        ) : (
          <Button
            variant="outlined"
            startIcon={<EditIcon />}
            component={Link}
            to={`/stocks/journals/${journalId}/edit`}
            state={state}
          >
            수정
          </Button>
        )
      }
    >
      <JournalHeader journal={journal} />
      <JournalStats journal={journal} />
      <Section title="전체 글">
        <WrittenText text={journal.content} topHeading={3} />
      </Section>
      <StockJumps stocks={journal.stocks} />
      {journal.stocks.map((stock, index) => (
        <StockSection
          key={stock.stock_code}
          id={stockId(index)}
          stock={stock}
          currency={journal.currency_code}
        />
      ))}
      <JournalRecord journal={journal} />
    </Page>
  );
}

const stockId = (index: number) => `stock-${index}`;

function ListLink({ to }: { to: To }) {
  return (
    <MuiLink
      component={Link}
      to={to}
      underline="none"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        minHeight: { xs: 40, md: 32 },
        fontWeight: 500,
        color: 'text.secondary',
        '&:hover': { color: 'primary.main' },
      }}
    >
      <ArrowBack />
      목록
    </MuiLink>
  );
}

function JournalHeader({ journal }: { journal: Journal }) {
  const items = [
    ['작성자', journal.created_by],
    ['작성일시', formatDateTime(writtenAt(journal))],
  ];

  return (
    <>
      <Typography variant="h1" sx={{ pb: 1.5, borderBottom: 1, borderColor: 'text.primary' }}>
        {journal.title}
      </Typography>
      <Box
        component="dl"
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: 2,
          m: 0,
          mt: 1.25,
          typography: 'body2',
          fontWeight: 400,
          // 작성자가 길어도 작성일시는 나누지 않는다.
          '& > :last-of-type': { flex: 'none' },
        }}
      >
        {items.map(([name, value]) => (
          <Box key={name} sx={{ display: 'flex', gap: 1 }}>
            <Box component="dt" sx={{ flex: 'none', color: 'text.secondary' }}>
              {name}
            </Box>
            <Box component="dd" sx={{ m: 0, fontVariantNumeric: 'tabular-nums' }}>
              {value}
            </Box>
          </Box>
        ))}
      </Box>
    </>
  );
}

function StockJumps({ stocks }: { stocks: Journal['stocks'] }) {
  const jump = (index: number) => {
    const section = document.getElementById(stockId(index));
    section?.scrollIntoView();
    section?.focus({ preventScroll: true });
  };

  return (
    <Box
      component="nav"
      aria-label="종목 바로가기"
      sx={{
        ...railColumns,
        alignItems: 'baseline',
        pb: 1.5,
        typography: 'body2',
        fontWeight: 400,
      }}
    >
      <Box component="span" sx={{ color: 'text.secondary' }}>
        종목 {stocks.length}개
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2 }}>
        {stocks.map((stock, index) => (
          <MuiLink
            key={stock.stock_code}
            component="button"
            type="button"
            onClick={() => jump(index)}
            sx={{ minHeight: 28, font: 'inherit', textAlign: 'left' }}
          >
            {stockTitle(stock)}
          </MuiLink>
        ))}
      </Box>
    </Box>
  );
}

function JournalRecord({ journal }: { journal: Journal }) {
  const never = '수정한 적 없음';

  return (
    <Section title="기록 정보">
      <Facts
        items={[
          ['일지 번호', journal.journal_id],
          ['작성자', journal.created_by],
          ['최초 작성일시', formatDateTime(journal.created_at)],
          ['수정자', journal.updated_by ?? never],
          ['수정일시', journal.updated_at ? formatDateTime(journal.updated_at) : never],
        ]}
        sx={{
          gridTemplateColumns: { md: 'repeat(3, minmax(0, 1fr))', lg: sevenColumns },
          '& > :last-of-type': { gridColumn: { lg: '5 / -1' } },
        }}
      />
    </Section>
  );
}
