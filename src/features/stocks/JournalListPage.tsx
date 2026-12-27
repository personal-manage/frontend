import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MuiLink from '@mui/material/Link';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { queryClient } from '@/shared/api/queryClient';
import { Page } from '@/shared/ui/Page';
import { journalListQuery, PAGE_SIZE } from './api';
import { JournalFilterForm } from './components/JournalFilterForm';
import { ListFooter } from './components/ListFooter';
import { Pnl } from './components/Pnl';
import { TimeText } from './components/TimeText';
import { useTrades } from './components/useTrades';
import { WriteButton } from './components/WriteButton';
import {
  EMPTY_FILTER,
  filledFilter,
  type JournalFilter,
  type JournalSummary,
  readJournalSearch,
  writtenAt,
} from './schema';

const listUrl = (filter: JournalFilter, page = 1) => {
  const search = new URLSearchParams({
    ...filledFilter(filter),
    ...(page > 1 && { page: String(page) }),
  }).toString();
  return search ? `/stocks/journals?${search}` : '/stocks/journals';
};

const isFiltered = (filter: JournalFilter) => Object.keys(filledFilter(filter)).length > 0;

export function JournalListPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { filter, page } = readJournalSearch(searchParams);
  const query = journalListQuery({ filter, page });
  const { data } = useSuspenseQuery(query);

  const search = (next: JournalFilter) => {
    const url = listUrl(next);
    const same = url === listUrl(filter, page);
    // 같은 조건이면 받아 둔 목록을 버려, loader가 다시 조회하고 진행과 실패를 알리게 한다.
    if (same) queryClient.removeQueries({ queryKey: query.queryKey, exact: true });
    void navigate(url, { replace: same });
  };

  return (
    <Page
      title="매매일지"
      footer={
        // 일지가 하나도 없으면 빈 화면 안에 "일지 쓰기"가 있다.
        (data.total_count > 0 || isFiltered(filter)) && (
          <ListFooter
            page={page}
            pageCount={data.items.length > 0 ? Math.ceil(data.total_count / PAGE_SIZE) : 0}
            pageUrl={(next) => listUrl(filter, next)}
          />
        )
      }
    >
      <TradeNotice />
      <JournalFilterForm filter={filter} onSearch={search} />
      {data.items.length > 0 ? (
        <>
          <ListSummary totalCount={data.total_count} />
          <JournalTable items={data.items} />
        </>
      ) : (
        <EmptyList filter={filter} totalCount={data.total_count} />
      )}
    </Page>
  );
}

/** 일지를 쓰지 않은 매매가 있다는 알림. 없거나 불러오는 중이면 비어 있다. */
function TradeNotice() {
  const { search } = useLocation();
  const { ref, data, isFetching, failed, retry } = useTrades();
  const count = data?.items.length ?? 0;
  return (
    // 늦게 온 알림도 읽히고, 다시 시도한 버튼이 사라져도 초점이 갈 곳이 있게 늘 둔다.
    <Box ref={ref} role="status" tabIndex={-1} sx={{ '&:empty': { outline: 'none' } }}>
      {count > 0 && (
        <Alert severity="info" role="presentation" sx={{ mb: 2 }}>
          일지를 쓰지 않은 매매가 {count}건 있습니다.{' '}
          {/* 취소하면 보던 조건으로 돌아오게 한다. */}
          <MuiLink component={Link} to="/stocks/journals/new" state={{ listSearch: search }}>
            불러와서 쓰기
          </MuiLink>
        </Alert>
      )}
      {failed && (
        <Alert severity="info" role="presentation" sx={{ mb: 2 }}>
          {isFetching
            ? '쓰지 않은 매매가 있는지 확인하는 중입니다.'
            : '쓰지 않은 매매가 있는지 확인하지 못했습니다.'}{' '}
          <MuiLink
            component="button"
            type="button"
            onClick={() => void retry()}
            sx={{ font: 'inherit', verticalAlign: 'baseline' }}
          >
            다시 시도
          </MuiLink>
        </Alert>
      )}
    </Box>
  );
}

function ListSummary({ totalCount }: { totalCount: number }) {
  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'space-between',
        pb: 1,
        typography: 'body2',
        fontWeight: 400,
        color: 'text.secondary',
      }}
    >
      <span>
        전체{' '}
        <Box component="b" sx={{ color: 'text.primary', fontVariantNumeric: 'tabular-nums' }}>
          {totalCount}
        </Box>
        건
      </span>
      <span>작성일시 최신순</span>
    </Box>
  );
}

function JournalTable({ items }: { items: JournalSummary[] }) {
  const { search } = useLocation();

  return (
    <Table aria-label="매매일지 목록">
      <TableHead>
        <TableRow>
          <TableCell>제목</TableCell>
          <TableCell align="right" sx={{ width: { xs: 112, md: 230 } }}>
            최종 실현손익
          </TableCell>
          <TableCell align="right" sx={{ width: { xs: 92, md: 170 } }}>
            작성일시
          </TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {items.map((journal) => (
          <TableRow key={journal.journal_id} hover>
            <TableCell>
              <MuiLink
                component={Link}
                to={`/stocks/journals/${journal.journal_id}`}
                // 상세의 "목록" 링크가 지금 조건으로 돌아오게 한다.
                state={{ listSearch: search }}
                underline="hover"
                sx={{
                  color: 'text.primary',
                  'tr:hover &': { color: 'primary.main', textDecoration: 'underline' },
                }}
              >
                {journal.title}
              </MuiLink>
            </TableCell>
            <TableCell align="right">
              <TotalPnl journal={journal} />
            </TableCell>
            <TableCell
              align="right"
              sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}
            >
              <TimeText time={writtenAt(journal)} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function TotalPnl({ journal }: { journal: JournalSummary }) {
  const { total_realized_pnl: pnl, missing_pnl_count: missing, currency_code: currency } = journal;

  return (
    <>
      {pnl !== null && missing > 0 && (
        <Typography
          variant="caption"
          sx={{
            display: { xs: 'block', md: 'inline' },
            mr: { md: 1.25 },
            color: 'text.secondary',
            whiteSpace: 'nowrap',
          }}
        >
          {missing}개 미입력
        </Typography>
      )}
      <Box component="span" sx={{ whiteSpace: { md: 'nowrap' } }}>
        <Pnl value={pnl} currency={currency} />
      </Box>
    </>
  );
}

function EmptyList({ filter, totalCount }: { filter: JournalFilter; totalCount: number }) {
  if (totalCount > 0) {
    return (
      <EmptyState
        title="이 쪽에는 매매일지가 없습니다"
        text={`조건에 맞는 매매일지는 모두 ${totalCount}건입니다.`}
        action={
          <Button variant="outlined" component={Link} to={listUrl(filter)}>
            1쪽으로 이동
          </Button>
        }
      />
    );
  }
  if (isFiltered(filter)) {
    return (
      <EmptyState
        title="조건에 맞는 매매일지가 없습니다"
        text="기간을 넓히거나 조건을 줄여 다시 조회해 주세요."
        action={
          <Button variant="outlined" component={Link} to={listUrl(EMPTY_FILTER)}>
            조건 초기화
          </Button>
        }
      />
    );
  }
  return (
    <EmptyState
      title="아직 작성한 매매일지가 없습니다"
      text="매매한 종목과 이유를 적어 두면 나중에 결과와 함께 다시 볼 수 있습니다."
      action={<WriteButton />}
    />
  );
}

function EmptyState({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action: ReactNode;
}) {
  return (
    <Box sx={{ px: 2, py: 3.5, textAlign: 'center' }}>
      <Typography variant="h3" component="h2">
        {title}
      </Typography>
      <Typography sx={{ mt: 0.5, mb: 2, color: 'text.secondary' }}>{text}</Typography>
      {action}
    </Box>
  );
}
