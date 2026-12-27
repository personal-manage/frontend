import { useState } from 'react';
import { flushSync } from 'react-dom';
import { useFieldArray, type UseFormReturn } from 'react-hook-form';
import {
  EMPTY_STOCK,
  type JournalFormValues,
  STOCK_FIELDS,
  type StockFormValues,
} from '../schema';

/** 종목의 추가와 제거. 제거하면 다음 종목으로 초점을 옮긴다. */
export function useStockList(form: UseFormReturn<JournalFormValues>) {
  const { control, getValues, setFocus, trigger } = form;
  const { isSubmitted } = form.formState;
  const { fields, append, remove } = useFieldArray({ control, name: 'stocks' });
  // 창이 닫히는 동안 문구가 바뀌지 않게 순서를 남겨 둔다.
  const [asking, setAsking] = useState({ open: false, index: 0 });

  const removeAt = (index: number) => {
    flushSync(() => {
      setAsking({ open: false, index });
      remove(index);
    });
    const left = fields.length - 1;
    setFocus(`stocks.${Math.min(index, left - 1)}.stock_code`);
    // 같은 코드라는 오류는 제거한 종목 때문이었을 수 있다.
    if (isSubmitted) {
      void trigger(Array.from({ length: left }, (_, i) => `stocks.${i}.stock_code` as const));
    }
  };

  return {
    fields,
    add: () => append(EMPTY_STOCK, { focusName: `stocks.${fields.length}.stock_code` }),
    /** 빈 종목을 더하고 초점은 그대로 둔다. */
    addQuietly: () => append(EMPTY_STOCK, { shouldFocus: false }),
    /** 입력한 것이 있으면 묻고, 없으면 바로 제거한다. */
    askRemove: (index: number) => {
      if (isEmpty(getValues(`stocks.${index}`))) removeAt(index);
      else setAsking({ open: true, index });
    },
    removeDialog: {
      open: asking.open,
      title: '이 종목을 제거할까요?',
      text: `종목 ${asking.index + 1}에 입력한 내용이 모두 지워집니다.`,
      confirmText: '제거',
      cancelText: '취소',
      onConfirm: () => removeAt(asking.index),
      onCancel: () => setAsking({ open: false, index: asking.index }),
    },
  };
}

/** 아무것도 넣지 않은 종목인지 */
export const isEmpty = (stock: StockFormValues) =>
  !stock.received &&
  stock.chart_interval === null &&
  stock.chart_lines.length === 0 &&
  STOCK_FIELDS.every((field) => String(stock[field]) === String(EMPTY_STOCK[field]));
