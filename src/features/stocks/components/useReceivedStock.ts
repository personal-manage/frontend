import { type Control, useWatch } from 'react-hook-form';
import type { JournalFormValues } from '../schema';

/** 수정할 때 받은 종목. 새로 넣었거나 다른 종목코드로 바꾼 종목은 null이다. */
export function useReceivedStock(control: Control<JournalFormValues>, index: number) {
  const [received, code] = useWatch({
    control,
    name: [`stocks.${index}.received`, `stocks.${index}.stock_code`],
  });
  return received?.stock_code.toLowerCase() === code.trim().toLowerCase() ? received : null;
}
