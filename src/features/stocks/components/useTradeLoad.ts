import { useState } from 'react';
import { flushSync } from 'react-dom';
import type { UseFormReturn } from 'react-hook-form';
import {
  isSameCode,
  type JournalFormValues,
  overwritesTrade,
  type StockFormValues,
  stockTitle,
  toTradeForm,
  TRADE_FIELDS,
  type Trade,
} from '../schema';
import { isEmpty } from './useStockList';

interface TradeLoadOptions {
  form: UseFormReturn<JournalFormValues>;
  /** 맨 아래에 빈 종목을 더한다. 초점은 옮기지 않는다. */
  append: () => void;
  /** 넣던 종목코드와 일시를 차트에 반영한다. 먼저 물을 것이 있으면 묻고 false를 돌려준다. */
  leaveAll: () => boolean;
}

/** 매매를 종목에 채운다. 사용자가 입력하고 입력란을 벗어난 것과 같게 한다. */
export function useTradeLoad({ form, append, leaveAll }: TradeLoadOptions) {
  const { getValues, setFocus, trigger } = form;
  const { isSubmitted } = form.formState;
  const [spoken, setSpoken] = useState('');

  const fill = (index: number, trade: Trade) => {
    setTrade(form, index, trade);
    leaveAll();
    // 저장해 본 뒤에는 다시 검사해, 채운 칸의 오류가 남지 않게 한다.
    if (isSubmitted) void trigger(TRADE_FIELDS.map((field) => `stocks.${index}.${field}` as const));
    setSpoken(`${stockTitle(trade)} 매매를 종목 ${index + 1}에 불러왔습니다`);
  };
  const { ask, loadDialog } = useOverwriteDialog(fill);

  const load = (trade: Trade) => {
    let ready = false;
    // 넣던 종목코드가 반영된 뒤의 종목에 채운다.
    flushSync(() => {
      setSpoken('');
      ready = leaveAll();
    });
    if (!ready) return;
    const stocks = getValues('stocks');
    const same = stocks.findIndex((stock) => isSameCode(stock.stock_code, trade.stock_code));
    const found = stocks[same];
    if (found && overwritesTrade(found, trade)) {
      ask(same, trade, overwriteText(found, trade));
      return;
    }
    const place = found ? same : stocks.findIndex(isEmpty);
    const index = place < 0 ? stocks.length : place;
    if (place < 0) flushSync(append);
    fill(index, trade);
  };

  const show = (index: number) => {
    setFocus(`stocks.${index}.stock_code`);
    // 초점만 옮기면 화면 맨 아래에 걸쳐 거래 정보가 보이지 않는다.
    document.activeElement?.scrollIntoView({ block: 'center' });
  };
  return { picker: { spoken, onLoad: load, onShow: show }, loadDialog };
}

/** 거래 정보와 연결만 바꾼다. 내 기록, 봉, 선은 그대로 둔다. */
function setTrade({ getValues, setValue }: TradeLoadOptions['form'], index: number, trade: Trade) {
  const { trade_id, stock_code } = trade;
  const values = toTradeForm(getValues(`stocks.${index}`), trade);
  const linked = { trade_id, stock_code, realized_pnl: values.realized_pnl ?? '' };
  setValue(`stocks.${index}.trade`, linked, { shouldDirty: true });
  for (const field of TRADE_FIELDS) {
    const value = values[field];
    if (value !== undefined) setValue(`stocks.${index}.${field}`, value, { shouldDirty: true });
  }
}

/** 무엇이 바뀌는지. 실현손익은 매매에 없을 수 있어 그때만 따로 알린다. */
function overwriteText(stock: StockFormValues, trade: Trade) {
  const next = toTradeForm(stock, trade).realized_pnl;
  let pnl = '';
  if (next === '') pnl = '실현손익은 앞서 불러온 매매의 값이라 비웁니다. ';
  else if (next === undefined && stock.realized_pnl.trim()) {
    pnl = '실현손익은 불러올 값이 없어 그대로 둡니다. ';
  }
  return `입력한 거래 정보를 불러온 값으로 바꿉니다. ${pnl}내 기록과 차트의 선은 그대로입니다.`;
}

/** 이미 넣은 거래 정보를 바꿀지 묻는 창. */
function useOverwriteDialog(onConfirm: (index: number, trade: Trade) => void) {
  // 창이 닫히는 동안 문구가 바뀌지 않게 남겨 둔다.
  const [asking, setAsking] = useState<{
    open: boolean;
    index: number;
    text: string;
    trade?: Trade;
  }>({ open: false, index: 0, text: '' });
  const close = () => setAsking((now) => ({ ...now, open: false }));
  return {
    ask: (index: number, trade: Trade, text: string) =>
      setAsking({ open: true, index, trade, text }),
    loadDialog: {
      open: asking.open,
      title: `종목 ${asking.index + 1}의 거래 정보를 바꿀까요?`,
      text: asking.text,
      confirmText: '바꾸기',
      cancelText: '취소',
      onConfirm: () => {
        close();
        if (asking.trade) onConfirm(asking.index, asking.trade);
      },
      onCancel: close,
    },
  };
}
