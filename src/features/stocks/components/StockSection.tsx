import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { formatDateTime } from '@/shared/lib/date';
import { type Decimal, formatPrice, formatQuantity } from '@/shared/lib/money';
import { mistakeTypesQuery } from '../api';
import { type JournalStock, stockTitle } from '../schema';
import { railColumns, sevenColumns } from './columns';
import { MarkdownView } from './MarkdownView';
import { Missing, Pnl } from './Pnl';
import { Facts } from './Section';
import { StockChart } from './StockChart';

export function StockSection({
  id,
  stock,
  currency,
}: {
  id: string;
  stock: JournalStock;
  currency: string;
}) {
  const { stock_name: name, stock_code: code } = stock;

  return (
    <Box
      component="section"
      id={id}
      aria-label={stockTitle(stock)}
      // 종목 바로가기가 초점을 옮긴다.
      tabIndex={-1}
      sx={{
        pt: 2.5,
        pb: 3.5,
        borderTop: 1,
        borderColor: 'text.primary',
        // 고정된 위 줄이 제목을 가리지 않게 한다.
        scrollMarginTop: { xs: 64, md: 72 },
        '&:focus-visible': { outline: 0 },
      }}
    >
      <Typography variant="h2" sx={{ py: { xs: '7px', md: '3px' }, mb: 1 }}>
        {name ?? code}
        {name && (
          <Box component="span" sx={{ fontWeight: 400, color: 'text.secondary' }}>
            {` (${code})`}
          </Box>
        )}
      </Typography>
      <StockChart stock={stock} />
      <Part title="거래 정보">
        <TradeFacts stock={stock} currency={currency} />
      </Part>
      <Part title="내 기록">
        <Note stock={stock} />
      </Part>
    </Box>
  );
}

function Note({ stock }: { stock: JournalStock }) {
  return (
    <Box sx={{ display: { lg: 'grid' }, gridTemplateColumns: sevenColumns, gap: 1.5 }}>
      <Box sx={{ gridColumn: 'span 4' }}>
        <WrittenText text={stock.content} topHeading={4} />
      </Box>
      <Facts
        items={[
          ['계획 준수', planTexts[String(stock.plan_followed)]],
          ['실수유형', <MistakeTypes key="types" codes={stock.mistake_type_codes} />],
        ]}
        sx={{
          gridColumn: '5 / -1',
          gridTemplateColumns: { md: '1fr 2fr', lg: 'none' },
          mt: { xs: 2, lg: 0 },
        }}
      />
    </Box>
  );
}

const planTexts: Record<string, string> = {
  true: '지킴',
  false: '지키지 않음',
  null: '미평가',
};

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box
      sx={{ ...railColumns, pt: 2, '& + &': { mt: 2, borderTop: 1, borderColor: 'divider' } }}
    >
      <Typography variant="h3" sx={{ mb: { xs: 1, md: 0 } }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

/** 사용자가 쓴 글. 전체 글과 종목별 내용이 함께 쓴다. */
export function WrittenText({ text, topHeading }: { text: string | null; topHeading: 3 | 4 }) {
  if (!text?.trim()) {
    return <Typography color="textSecondary">작성한 글이 없습니다</Typography>;
  }
  return <MarkdownView text={text} topHeading={topHeading} />;
}

function TradeFacts({ stock, currency }: { stock: JournalStock; currency: string }) {
  const { sold_at: soldAt, sell_price: sellPrice, holding_days: days } = stock;
  const price = (value: Decimal | null) =>
    value === null ? <Missing /> : formatPrice(value, currency);
  const holding = days === null ? '보유 중' : days === 0 ? '당일' : `${days}일`;

  return (
    <Facts
      items={[
        ['매수일시', formatDateTime(stock.bought_at)],
        ['매수가', price(stock.buy_price)],
        ['매도일시', soldAt ? formatDateTime(soldAt) : '보유 중'],
        ['매도가', sellPrice === null && !soldAt ? '보유 중' : price(sellPrice)],
        ['보유기간', holding],
        ['매수 수량', formatQuantity(stock.buy_quantity)],
        ['실현손익', <Pnl key="pnl" value={stock.realized_pnl} currency={currency} />],
      ]}
      sx={{
        gridTemplateColumns: {
          md: 'repeat(2, minmax(0, 1.4fr) minmax(0, 1fr))',
          lg: sevenColumns,
        },
      }}
    />
  );
}

function MistakeTypes({ codes }: { codes: string[] }) {
  // 이름을 못 불러와도 상세는 보여야 하므로 loader가 기다리지 않고 여기서 조회한다.
  const { data, isLoadingError } = useQuery({ ...mistakeTypesQuery, enabled: codes.length > 0 });
  if (codes.length === 0) return '없음';

  return (
    <>
      <Box
        component="ul"
        sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, m: 0, p: 0, listStyle: 'none' }}
      >
        {codes.map((code) => (
          <Box
            component="li"
            key={code}
            sx={{
              px: 1,
              border: 1,
              borderColor: 'lineStrong',
              borderRadius: '2px',
              typography: 'body2',
              fontWeight: 400,
            }}
          >
            {data?.find((type) => type.code === code)?.code_name ?? code}
          </Box>
        ))}
      </Box>
      {isLoadingError && (
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          이름을 불러오지 못해 코드로 표시합니다
        </Typography>
      )}
    </>
  );
}
