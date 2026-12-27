import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import type { Theme } from '@mui/material/styles';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useState } from 'react';
import { type Control, useWatch } from 'react-hook-form';
import { formatDateTime } from '@/shared/lib/date';
import { type Decimal, formatPrice, formatQuantity, toNumberInput } from '@/shared/lib/money';
import {
  isSameCode,
  type JournalFormValues,
  type JournalStock,
  linkedTradeId,
  stockTitle,
  type Trade,
  type Trades,
} from '../schema';
import { firstSection } from './columns';
import { TimeText } from './TimeText';
import { useTrades } from './useTrades';
import { visuallyHidden } from './visuallyHidden';

/** 펼치기 전에 보이는 줄 수. 제목 입력란이 멀리 밀리지 않게 한다. */
const SHOWN = 5;
// 날짜만 겨우 들어가게 칸을 줄이는 폭
const TINY = '@media (max-width: 359.95px)';

interface TradeActions {
  control: Control<JournalFormValues>;
  /** 매매를 아래의 종목에 채운다. */
  onLoad: (trade: Trade) => void;
  /** 그 순서의 종목으로 간다. */
  onShow: (index: number) => void;
}

interface TradePickerProps extends TradeActions {
  /** 수정할 때 받은 종목. 있으면 그중 매매와 연결되지 않은 종목의 매매만 보인다. */
  received?: JournalStock[];
  /** 불러온 결과. 화면 낭독기로만 읽힌다. */
  spoken: string;
}

/** 일지를 쓰지 않은 매매에서 골라 종목의 거래 정보를 채우는 구역. */
export function TradePicker({ received, spoken, ...actions }: TradePickerProps) {
  const { ref, data, isFetching, failed, retry } = useTrades();
  const items = data?.items.filter(
    (trade) =>
      !received ||
      received.some((one) => one.trade_id === null && isSameCode(one.stock_code, trade.stock_code)),
  );
  // 다른 것을 고치러 들어온 수정 화면에는 불러올 매매가 있을 때만 보인다.
  if (received && !items?.length) return null;

  return (
    <Box
      component="section"
      aria-label="매매 내역"
      ref={ref}
      tabIndex={-1}
      sx={{ ...firstSection, pb: 3 }}
    >
      <Typography variant="h2" sx={{ mb: 1 }}>
        매매 내역
      </Typography>
      {items && items.length > 0 && <TradeTable items={items} {...actions} />}
      {!items?.length && (
        <Typography color="textSecondary" role="status">
          {emptyText({ loaded: Boolean(data), waiting: isFetching || !failed })}
        </Typography>
      )}
      {failed && (
        <Button size="small" variant="outlined" sx={{ mt: 0.5 }} onClick={() => void retry()}>
          다시 시도
        </Button>
      )}
      {data && <TradeSource trades={data} />}
      {!received && items && items.length > 0 && (
        <Typography variant="caption" component="p" color="textSecondary">
          보유 중에 써 둔 일지가 있으면 그 일지의 수정 화면에서 불러올 수 있습니다.
        </Typography>
      )}
      <Box role="status" sx={visuallyHidden}>
        {spoken}
      </Box>
    </Box>
  );
}

function emptyText({ loaded, waiting }: { loaded: boolean; waiting: boolean }) {
  if (loaded) return '일지를 쓰지 않은 매매가 없습니다. 아래에 직접 입력해 주세요.';
  if (waiting) return '불러오는 중입니다';
  return '매매 내역을 불러오지 못했습니다. 아래에 직접 입력할 수 있습니다.';
}

function TradeSource({ trades: { source, as_of: asOf } }: { trades: Trades }) {
  const text = [source, asOf && `${formatDateTime(asOf)} 기준`].filter(Boolean).join(' · ');
  if (!text) return null;
  return (
    <Typography variant="caption" component="p" color="textSecondary" sx={{ mt: 1 }}>
      {text}
    </Typography>
  );
}

function TradeTable({ items, ...actions }: TradeActions & { items: Trade[] }) {
  const [open, setOpen] = useState(false);
  const narrow = useMediaQuery<Theme>((theme) => theme.breakpoints.down('md'));
  const rest = items.length - SHOWN;
  return (
    <>
      <Table aria-label="매매 내역" sx={{ tableLayout: 'fixed' }}>
        <TableHead>
          <TableRow>
            <TableCell>종목</TableCell>
            <TableCell align="right" sx={{ width: { xs: 116, md: 128, lg: 170 }, [TINY]: { width: 104 } }}>
              매수
            </TableCell>
            <TableCell align="right" sx={{ width: { xs: 108, md: 128, lg: 170 }, [TINY]: { width: 96 } }}>
              매도
            </TableCell>
            {!narrow && (
              <TableCell sx={{ width: { md: 116, lg: 200 }, position: 'relative' }}>
                <Box component="span" sx={visuallyHidden}>
                  불러오기
                </Box>
              </TableCell>
            )}
          </TableRow>
        </TableHead>
        <TableBody>
          {(open ? items : items.slice(0, SHOWN)).map((trade) => (
            <TradeRow key={trade.trade_id} {...{ trade, narrow }} {...actions} />
          ))}
        </TableBody>
      </Table>
      {rest > 0 && (
        <Button
          size="small"
          sx={{ mt: 1, ml: -1.25 }}
          aria-expanded={open}
          onClick={() => setOpen((now) => !now)}
        >
          {open ? '접기' : `나머지 ${rest}건 보기`}
        </Button>
      )}
    </>
  );
}

interface TradeRowProps extends TradeActions {
  trade: Trade;
  /** 버튼을 첫 칸에 넣는 폭인지 */
  narrow: boolean;
}

function TradeRow({ trade, narrow, ...actions }: TradeRowProps) {
  const { buy_quantity: bought, sell_quantity: sold } = trade;
  const isPartial = toNumberInput(sold) !== toNumberInput(bought);
  const action = <TradeAction trade={trade} {...actions} />;
  return (
    <TableRow hover>
      <TableCell sx={{ verticalAlign: 'top' }}>
        {stockTitle(trade)}
        <Typography color="textSecondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {formatQuantity(bought)}
          {isPartial && ` 중 ${formatQuantity(sold)} 매도`}
        </Typography>
        {narrow && <Box sx={{ mt: 0.5 }}>{action}</Box>}
      </TableCell>
      <DealCell time={trade.bought_at} price={trade.buy_price} />
      <DealCell time={trade.sold_at} price={trade.sell_price} />
      {!narrow && <TableCell align="right">{action}</TableCell>}
    </TableRow>
  );
}

function DealCell({ time, price }: { time: string; price: Decimal }) {
  return (
    <TableCell align="right" sx={{ verticalAlign: 'top', fontVariantNumeric: 'tabular-nums' }}>
      <TimeText time={time} />
      <div>{formatPrice(price, 'KRW')}</div>
    </TableCell>
  );
}

/** 줄의 버튼. 불러왔는지는 따로 기억하지 않고 폼의 종목에서 찾아, 제거하거나 코드를 바꿔도 맞는다. */
function TradeAction({ trade, control, onLoad, onShow }: TradeActions & { trade: Trade }) {
  const stocks = useWatch({
    control,
    name: 'stocks',
    compute: (all) => all.map(({ stock_code, trade: linked }) => ({ stock_code, trade: linked })),
  });
  const loaded = stocks.findIndex((stock) => linkedTradeId(stock) === trade.trade_id);
  const other = stocks.findIndex(
    (stock) => linkedTradeId(stock) !== null && isSameCode(stock.stock_code, trade.stock_code),
  );
  if (loaded < 0 && other >= 0) {
    return (
      <Typography variant="caption" component="p" color="textSecondary">
        종목 {other + 1}에 같은 종목이 있습니다. 다른 일지에 써 주세요.
      </Typography>
    );
  }
  const text = loaded < 0 ? '불러오기' : `종목 ${loaded + 1} 보기`;
  return (
    <Button
      size="small"
      variant="outlined"
      aria-label={`${stockTitle(trade)} ${formatDateTime(trade.bought_at)} 매수 ${text}`}
      onClick={() => (loaded < 0 ? onLoad(trade) : onShow(loaded))}
    >
      {text}
    </Button>
  );
}
